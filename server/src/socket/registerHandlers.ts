import type { Server, Socket } from 'socket.io';
import type { Player, UserRole } from '../../../shared/types';
import type { BotRunner } from '../botRunner';
import type { AuthContext, RoomManager, RoomRecord } from '../roomManager';
import {
  socketBanPlayerSchema,
  socketMoveLineupPlayerSchema,
  socketPickPlayerSchema,
  socketRemovePlayerSchema,
  socketResolveLineupEndSchema,
  socketSetFormationSchema,
  socketSetLineupPlayerSchema,
  socketSetupBanSchema,
  socketSwapTeamSchema
} from '../validation';

export interface SocketBroadcasters {
  broadcastLobby: (room: RoomRecord) => void;
  broadcastBanState: (room: RoomRecord) => void;
  broadcastAllState: (room: RoomRecord) => void;
}

export function createSocketBroadcasters(io: Server, roomManager: RoomManager): SocketBroadcasters {
  const emitSessionUpdates = (room: RoomRecord): void => {
    const owners = [room.referee, ...room.participants, ...room.spectators.values()];
    owners.forEach((owner) => {
      if (!owner.socketId) return;
      const session = roomManager.getSessionPayload(owner.token);
      if (session) io.to(owner.socketId).emit('session_update', session);
    });
  };

  const broadcastLobby = (room: RoomRecord): void => {
    io.to(room.code).emit('room_lobby_update', roomManager.getPublicRoom(room));
    emitSessionUpdates(room);
  };

  const broadcastBanState = (room: RoomRecord): void => {
    const owners = [room.referee, ...room.participants, ...room.spectators.values()];
    owners.forEach((owner) => {
      if (!owner.socketId) return;
      const context = roomManager.getAuthContext(owner.token);
      if (!context) return;
      io.to(owner.socketId).emit(
        'ban_state_update',
        room.banRoom.getStateForViewer(context.role, context.teamId)
      );
    });
  };

  const broadcastAllState = (room: RoomRecord): void => {
    broadcastLobby(room);
    room.draftRoom.broadcastState(io);
    broadcastBanState(room);
  };

  return { broadcastLobby, broadcastBanState, broadcastAllState };
}

export function sweepExpiredRooms(
  io: Server,
  roomManager: RoomManager,
  botRunner: BotRunner,
  now = Date.now(),
  idleTtlMs?: number
): string[] {
  const removedCodes = roomManager.cleanup(now, idleTtlMs);
  for (const roomCode of removedCodes) {
    botRunner.clearRoom(roomCode);
    io.to(roomCode).emit('session_revoked', { message: `Room ${roomCode} đã hết hạn do không hoạt động.` });
    io.in(roomCode).disconnectSockets(true);
    console.log(`🧹 Room ${roomCode} expired after idle TTL`);
  }
  return removedCodes;
}

export function registerSocketHandlers(
  io: Server,
  roomManager: RoomManager,
  botRunner: BotRunner,
  broadcasters: SocketBroadcasters
): void {
  const { broadcastLobby, broadcastBanState, broadcastAllState } = broadcasters;

  const getSocketContext = (socket: Socket): AuthContext | null => {
    const token = (socket.data as { token?: string }).token;
    const context = roomManager.getAuthContext(token);
    if (!context) {
      socket.emit('session_revoked', { message: 'Phiên tham gia room không còn hợp lệ.' });
      return null;
    }
    roomManager.touchRoom(context.room);
    return context;
  };

  const requireRole = (socket: Socket, role: UserRole, message: string): AuthContext | null => {
    const context = getSocketContext(socket);
    if (!context) return null;
    if (context.role !== role) {
      socket.emit('action_error', { message });
      return null;
    }
    return context;
  };

  io.use((socket, next) => {
    const auth = socket.handshake.auth as { token?: string } | undefined;
    const token = auth?.token;
    if (!roomManager.getAuthContext(token)) return next(new Error('INVALID_ROOM_SESSION'));
    (socket.data as { token?: string }).token = token;
    return next();
  });

  io.on('connection', (socket) => {
    const token = String((socket.data as { token?: string }).token || '');
    const connected = roomManager.connect(token, socket.id);
    if (!connected) {
      socket.disconnect(true);
      return;
    }

    const { room, role, owner, teamId, previousSocketId } = connected;
    if (previousSocketId && previousSocketId !== socket.id) {
      const previousSocket = io.sockets.sockets.get(previousSocketId);
      if (previousSocket) {
        previousSocket.emit('session_replaced', { message: 'Phiên này đã được mở ở một kết nối khác.' });
        previousSocket.disconnect(true);
      }
    }

    socket.join(room.code);
    socket.emit('session_update', roomManager.getSessionPayload(token));
    socket.emit('room_lobby_update', roomManager.getPublicRoom(room));
    socket.emit('draft_state_update', room.draftRoom.getState());
    socket.emit('ban_state_update', room.banRoom.getStateForViewer(role, teamId));
    broadcastLobby(room);
    console.log(`🔌 ${role} connected to room ${room.code}: ${owner.id}`);

    // Re-arm draft turn timer & bot runner if this room was hydrated from disk after a restart
    if (room.draftRoom.status === 'drafting' && !room.draftRoom.timerInterval) {
      room.draftRoom.startTurnTimer(io, true);
      botRunner.schedule(room);
    } else if (room.draftRoom.status === 'completed' && ['banning', 'lineup'].includes(room.banRoom.status)) {
      botRunner.schedule(room);
    }

    // Lobby & room lifecycle handlers
    socket.on('fill_bots', () => {
      const context = requireRole(socket, 'referee', 'Chỉ Trọng tài mới có quyền thêm Bot!');
      if (!context) return;
      const result = roomManager.fillWithBots(context.room);
      if (!result.valid) return socket.emit('action_error', { message: result.error });
      broadcastAllState(context.room);
    });

    socket.on('swap_team', (payload: unknown = {}) => {
      const context = requireRole(socket, 'team', 'Chỉ người chơi mới có thể tự đổi đội!');
      if (!context) return;
      const parsed = socketSwapTeamSchema.safeParse(payload ?? {});
      if (!parsed.success) return socket.emit('action_error', { message: 'Vị trí đội không hợp lệ.' });
      const result = roomManager.swapParticipant(context.room, context.owner.id, parsed.data.targetTeamId);
      if (!result.valid) return socket.emit('action_error', { message: result.error });
      broadcastAllState(context.room);
    });

    socket.on('randomize_teams', () => {
      const context = requireRole(socket, 'referee', 'Chỉ Trọng tài mới có quyền random vị trí!');
      if (!context) return;
      const result = roomManager.randomizeParticipants(context.room);
      if (!result.valid) return socket.emit('action_error', { message: result.error });
      broadcastAllState(context.room);
    });

    socket.on('remove_player', (payload: unknown = {}) => {
      const context = requireRole(socket, 'referee', 'Chỉ Trọng tài mới có quyền xóa đội khỏi Lobby!');
      if (!context) return;
      const parsed = socketRemovePlayerSchema.safeParse(payload ?? {});
      if (!parsed.success) return socket.emit('action_error', { message: 'Thiếu mã người chơi cần xóa.' });
      const playerId = parsed.data.playerId;
      const player = context.room.participants.find((participant) => participant.id === playerId);
      const result = roomManager.removeParticipant(context.room, playerId);
      if (!result.valid) return socket.emit('action_error', { message: result.error });
      if (player?.socketId) {
        io.to(player.socketId).emit('session_revoked', { message: 'Trọng tài đã xóa đội khỏi room.' });
        io.sockets.sockets.get(player.socketId)?.disconnect(true);
      }
      broadcastAllState(context.room);
    });

    socket.on('destroy_room', () => {
      const context = requireRole(socket, 'referee', 'Chỉ Trọng tài mới có quyền hủy room!');
      if (!context) return;
      const roomCode = context.room.code;
      botRunner.clearRoom(roomCode);
      io.to(roomCode).emit('session_revoked', { message: `Room ${roomCode} đã bị Trọng tài hủy.` });
      roomManager.destroyRoom(roomCode);
      io.in(roomCode).disconnectSockets(true);
      console.log(`🗑️ Room ${roomCode} destroyed by referee`);
    });

    socket.on('leave_room', () => {
      const context = getSocketContext(socket);
      if (!context) return;
      socket.emit('room_exit_ready', { roomCode: context.room.code });
      socket.disconnect(true);
    });

    // Draft handlers
    socket.on('start_draft', () => {
      const context = requireRole(socket, 'referee', 'Chỉ Trọng tài mới có quyền bắt đầu Draft!');
      if (!context) return;
      if (!roomManager.canStart(context.room)) {
        socket.emit('action_error', { message: 'Cần đủ 4 đội đang online trước khi bắt đầu.' });
        return;
      }
      const result = context.room.draftRoom.prepareDraft(io);
      if (!result.valid) return socket.emit('action_error', { message: result.error });
      roomManager.persistRoom(context.room);
      broadcastLobby(context.room);
    });

    socket.on('confirm_draft_start', () => {
      const context = requireRole(socket, 'referee', 'Chỉ Trọng tài mới có quyền xác nhận bắt đầu Draft!');
      if (!context) return;
      const result = context.room.draftRoom.startDraft(io);
      if (!result.valid) return socket.emit('action_error', { message: result.error });
      roomManager.persistRoom(context.room);
      broadcastLobby(context.room);
      botRunner.schedule(context.room);
    });

    socket.on('pause_draft', () => {
      const context = requireRole(socket, 'referee', 'Chỉ Trọng tài mới có quyền tạm dừng!');
      if (!context) return;
      context.room.draftRoom.pauseDraft(io);
      botRunner.clearRoom(context.room.code);
      roomManager.persistRoom(context.room);
      broadcastLobby(context.room);
    });

    socket.on('resume_draft', () => {
      const context = requireRole(socket, 'referee', 'Chỉ Trọng tài mới có quyền tiếp tục!');
      if (!context) return;
      context.room.draftRoom.resumeDraft(io);
      roomManager.persistRoom(context.room);
      broadcastLobby(context.room);
      botRunner.schedule(context.room);
    });

    socket.on('reset_draft', () => {
      const context = requireRole(socket, 'referee', 'Chỉ Trọng tài mới có quyền đặt lại Draft!');
      if (!context) return;
      botRunner.clearRoom(context.room.code);
      context.room.draftRoom.reset();
      context.room.banRoom.reset();
      roomManager.persistRoom(context.room);
      broadcastAllState(context.room);
    });

    socket.on('manual_next_turn', () => {
      const context = requireRole(socket, 'referee', 'Chỉ Trọng tài mới có quyền chuyển lượt!');
      if (!context) return;
      const result = context.room.draftRoom.nextTurn(io);
      if (!result.valid) return socket.emit('action_error', { message: result.error });
      roomManager.persistRoom(context.room);
      botRunner.schedule(context.room);
    });

    socket.on('pick_player', (payload: unknown = {}) => {
      const context = requireRole(socket, 'team', 'Chỉ Captain của đội mới có quyền Pick cầu thủ!');
      if (!context) return;
      const parsed = socketPickPlayerSchema.safeParse(payload ?? {});
      if (!parsed.success) {
        socket.emit('pick_rejected', { message: 'Dữ liệu cầu thủ không hợp lệ!', playerName: '' });
        return;
      }
      const player = parsed.data.player as Player;
      const result = context.room.draftRoom.executePick(player, context.teamId, io);
      if (!result.valid) {
        socket.emit('pick_rejected', {
          message: result.error,
          playerName: String(player.name || '').trim()
        });
        return;
      }
      roomManager.persistRoom(context.room);
      botRunner.schedule(context.room);
    });

    // Ban & lineup handlers
    socket.on('setup_ban_phase', (payload: unknown = {}) => {
      const context = requireRole(socket, 'referee', 'Chỉ Trọng tài mới có quyền thiết lập phiên Cấm cầu thủ!');
      if (!context) return;
      const parsed = socketSetupBanSchema.safeParse(payload ?? {});
      if (!parsed.success) {
        socket.emit('action_error', { message: parsed.error.issues[0]?.message || 'Cần chọn đúng 2 đội khác nhau!' });
        return;
      }
      const result = context.room.banRoom.setup(parsed.data, io);
      if (!result.valid) return socket.emit('action_error', { message: result.error });
      roomManager.persistRoom(context.room);
      broadcastBanState(context.room);
      botRunner.schedule(context.room);
    });

    socket.on('open_ban_stage', () => {
      const context = requireRole(socket, 'referee', 'Chỉ Trọng tài mới có quyền mở giai đoạn Ban!');
      if (!context) return;
      const result = context.room.banRoom.openSelection();
      if (!result.valid) return socket.emit('action_error', { message: result.error });
      roomManager.persistRoom(context.room);
      broadcastBanState(context.room);
    });

    socket.on('toggle_ban_player', (payload: unknown = {}) => {
      const context = requireRole(socket, 'team', 'Chỉ Captain mới có quyền chọn cầu thủ cấm!');
      if (!context) return;
      const parsed = socketBanPlayerSchema.safeParse(payload ?? {});
      if (!parsed.success) return socket.emit('action_error', { message: 'Dữ liệu cầu thủ không hợp lệ!' });
      const result = context.room.banRoom.banPlayer(parsed.data.player as Partial<Player>, context.teamId, io);
      if (!result.valid) return socket.emit('action_error', { message: result.error });
      roomManager.persistRoom(context.room);
      broadcastBanState(context.room);
      botRunner.schedule(context.room);
    });

    socket.on('restart_ban_selection', () => {
      const context = requireRole(socket, 'referee', 'Chỉ Trọng tài mới có quyền Ban lại!');
      if (!context) return;
      botRunner.clearRoom(context.room.code);
      const result = context.room.banRoom.restartBanSelection();
      if (!result.valid) return socket.emit('action_error', { message: result.error });
      roomManager.persistRoom(context.room);
      broadcastBanState(context.room);
    });

    socket.on('request_lineup_end', () => {
      const context = requireRole(socket, 'team', 'Chỉ Captain mới có thể xin kết thúc lineup!');
      if (!context) return;
      const result = context.room.banRoom.requestLineupEnd(context.teamId);
      if (!result.valid) return socket.emit('action_error', { message: result.error });
      roomManager.persistRoom(context.room);
      broadcastBanState(context.room);
    });

    socket.on('resolve_lineup_end', (payload: unknown = {}) => {
      const context = requireRole(socket, 'referee', 'Chỉ Trọng tài mới có quyền xử lý yêu cầu kết thúc lineup!');
      if (!context) return;
      const parsed = socketResolveLineupEndSchema.safeParse(payload ?? {});
      if (!parsed.success) return socket.emit('action_error', { message: 'Cách xử lý yêu cầu lineup không hợp lệ!' });
      const result = context.room.banRoom.resolveLineupEndRequest(parsed.data.teamId, parsed.data.action);
      if (!result.valid) return socket.emit('action_error', { message: result.error });
      roomManager.persistRoom(context.room);
      broadcastBanState(context.room);
      botRunner.schedule(context.room);
    });

    socket.on('set_lineup_formation', (payload: unknown = {}) => {
      const context = requireRole(socket, 'team', 'Chỉ Captain mới có quyền đổi sơ đồ!');
      if (!context) return;
      const parsed = socketSetFormationSchema.safeParse(payload ?? {});
      if (!parsed.success) return socket.emit('action_error', { message: 'Sơ đồ đội hình không hợp lệ!' });
      const result = context.room.banRoom.setLineupFormation(context.teamId, parsed.data.formationId);
      if (!result.valid) return socket.emit('action_error', { message: result.error });
      roomManager.persistRoom(context.room);
      broadcastBanState(context.room);
    });

    socket.on('set_lineup_player', (payload: unknown = {}) => {
      const context = requireRole(socket, 'team', 'Chỉ Captain mới có quyền xếp đội hình!');
      if (!context) return;
      const parsed = socketSetLineupPlayerSchema.safeParse(payload ?? {});
      if (!parsed.success) return socket.emit('action_error', { message: 'Vị trí đội hình không hợp lệ!' });
      const result = context.room.banRoom.setLineupPlayer(context.teamId, parsed.data.slotId, parsed.data.playerId);
      if (!result.valid) return socket.emit('action_error', { message: result.error });
      roomManager.persistRoom(context.room);
      broadcastBanState(context.room);
    });

    socket.on('move_lineup_player', (payload: unknown = {}) => {
      const context = requireRole(socket, 'team', 'Chỉ Captain mới có quyền đổi vị trí cầu thủ!');
      if (!context) return;
      const parsed = socketMoveLineupPlayerSchema.safeParse(payload ?? {});
      if (!parsed.success) return socket.emit('action_error', { message: 'Vị trí đội hình không hợp lệ!' });
      const result = context.room.banRoom.moveLineupPlayer(
        context.teamId,
        parsed.data.sourceSlotId,
        parsed.data.targetSlotId
      );
      if (!result.valid) return socket.emit('action_error', { message: result.error });
      roomManager.persistRoom(context.room);
      broadcastBanState(context.room);
    });

    socket.on('clear_lineup', () => {
      const context = requireRole(socket, 'team', 'Chỉ Captain mới có quyền xóa đội hình!');
      if (!context) return;
      const result = context.room.banRoom.clearLineup(context.teamId);
      if (!result.valid) return socket.emit('action_error', { message: result.error });
      roomManager.persistRoom(context.room);
      broadcastBanState(context.room);
    });

    socket.on('lock_lineup', () => {
      const context = requireRole(socket, 'team', 'Chỉ Captain mới có quyền khóa đội hình!');
      if (!context) return;
      const result = context.room.banRoom.lockLineup(context.teamId);
      if (!result.valid) return socket.emit('action_error', { message: result.error });
      roomManager.persistRoom(context.room);
      broadcastBanState(context.room);
    });

    socket.on('disconnect', () => {
      const context = roomManager.disconnect(token, socket.id);
      if (!context) return;
      console.log(`❌ ${context.role} disconnected from room ${context.room.code}`);
      broadcastLobby(context.room);
      context.room.draftRoom.broadcastState(io);
    });
  });
}
