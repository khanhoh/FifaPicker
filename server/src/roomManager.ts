import crypto from 'node:crypto';
import type {
  RoomPublicState,
  SessionPayload,
  TeamId,
  TeamOption,
  UserRole,
  ValidationResult
} from '../../shared/types';
import { DraftRoom, createEmptyTeam } from './draftEngine';
import { MatchBanRoom } from './banEngine';
import type { RoomStore } from './persistence/roomStore';

export const ROOM_SIZE = 4;
export const DEFAULT_ROOM_IDLE_TTL_MS = 2 * 60 * 60 * 1000;
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const TEAM_OPTIONS: readonly TeamOption[] = Object.freeze([
  Object.freeze({ id: 1 as TeamId, code: 'AMT', name: 'AMITA FCO', logoUrl: '/logos/AMT.png', color: '#ffffff' }),
  Object.freeze({ id: 2 as TeamId, code: 'NK', name: 'NK FC ONLINE', logoUrl: '/logos/NK.png', color: '#ef4444' }),
  Object.freeze({ id: 3 as TeamId, code: 'FFB', name: 'FOR FUN BROTHER', logoUrl: '/logos/FFB.png', color: '#ea580c' }),
  Object.freeze({ id: 4 as TeamId, code: 'TAG', name: 'TA Global', logoUrl: '/logos/TAG.png', color: '#f97316' })
]);

export interface RefereeMember {
  id: string;
  name: string;
  token: string;
  connected: boolean;
  socketId: string | null;
}

export interface TeamParticipant {
  id: string;
  token: string;
  teamId: TeamId;
  captainName: string;
  connected: boolean;
  socketId: string | null;
  isBot?: boolean;
}

export interface SpectatorMember {
  id: string;
  token: string;
  name: string;
  connected: boolean;
  socketId: string | null;
}

export type RoomOwner = RefereeMember | TeamParticipant | SpectatorMember;

export interface RoomRecord {
  code: string;
  createdAt: number;
  lastActiveAt: number;
  referee: RefereeMember;
  participants: TeamParticipant[];
  spectators: Map<string, SpectatorMember>;
  draftRoom: DraftRoom;
  banRoom: MatchBanRoom;
}

export interface AuthContext {
  token: string;
  room: RoomRecord;
  role: UserRole;
  owner: RoomOwner;
  teamId: TeamId | null;
}

interface StoredSession {
  roomCode: string;
  role: UserRole;
  ownerId: string;
}

function cleanText(value: unknown, maxLength: number, fallback = ''): string {
  const cleaned = String(value || '').replace(/\s+/g, ' ').trim().slice(0, maxLength);
  return cleaned || fallback;
}

export function normalizeRoomCode(value: unknown): string {
  return String(value || '').replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 6);
}

export function getTeamOption(teamId: number | string | null | undefined): TeamOption | null {
  return TEAM_OPTIONS.find((team) => team.id === Number(teamId)) || null;
}

function shuffled<T>(values: readonly T[]): T[] {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const target = crypto.randomInt(0, index + 1);
    [result[index], result[target]] = [result[target], result[index]];
  }
  return result;
}

export class RoomManager {
  rooms = new Map<string, RoomRecord>();
  sessions = new Map<string, StoredSession>();
  private roomStore?: RoomStore;

  constructor(options: { roomStore?: RoomStore } = {}) {
    this.roomStore = options.roomStore;
    this.hydrateFromStore();
  }

  private hydrateFromStore(): void {
    if (!this.roomStore) return;
    for (const saved of this.roomStore.loadAll()) {
      const draftRoom = DraftRoom.restore(saved.draftState);
      const banRoom = new MatchBanRoom(draftRoom);
      banRoom.restore(saved.banState);

      const spectators = new Map<string, SpectatorMember>();
      for (const spectator of saved.spectators || []) {
        spectators.set(spectator.id, {
          ...spectator,
          connected: false,
          socketId: null
        });
        this.sessions.set(spectator.token, { roomCode: saved.code, role: 'spectator', ownerId: spectator.id });
      }

      const participants: TeamParticipant[] = (saved.participants || []).map((participant) => {
        const isBot = Boolean(participant.isBot);
        this.sessions.set(participant.token, { roomCode: saved.code, role: 'team', ownerId: participant.id });
        draftRoom.setTeamConnection(participant.teamId, isBot);
        return {
          ...participant,
          isBot,
          connected: isBot,
          socketId: null
        };
      });

      this.sessions.set(saved.referee.token, {
        roomCode: saved.code,
        role: 'referee',
        ownerId: saved.referee.id
      });

      const room: RoomRecord = {
        code: saved.code,
        createdAt: saved.createdAt,
        lastActiveAt: saved.lastActiveAt,
        referee: {
          ...saved.referee,
          connected: false,
          socketId: null
        },
        participants,
        spectators,
        draftRoom,
        banRoom
      };
      this.rooms.set(room.code, room);
    }
  }

  persistRoom(room: RoomRecord): void {
    this.roomStore?.saveRoom(room);
  }

  generateRoomCode(): string {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      let code = '';
      for (let index = 0; index < 6; index += 1) {
        code += ROOM_CODE_ALPHABET[crypto.randomInt(0, ROOM_CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    throw new Error('Không thể tạo mã room duy nhất. Vui lòng thử lại.');
  }

  createSession(roomCode: string, role: UserRole, ownerId: string): string {
    const token = crypto.randomBytes(32).toString('base64url');
    this.sessions.set(token, { roomCode, role, ownerId });
    return token;
  }

  createRoom({ refereeName }: { refereeName?: string } = {}): { room: RoomPublicState; session: SessionPayload } {
    const code = this.generateRoomCode();
    const refereeId = crypto.randomUUID();
    const token = this.createSession(code, 'referee', refereeId);
    const draftRoom = new DraftRoom(code);
    const room: RoomRecord = {
      code,
      createdAt: Date.now(),
      lastActiveAt: Date.now(),
      referee: {
        id: refereeId,
        name: cleanText(refereeName, 32, 'Trọng tài'),
        token,
        connected: false,
        socketId: null
      },
      participants: [],
      spectators: new Map(),
      draftRoom,
      banRoom: new MatchBanRoom(draftRoom)
    };
    this.syncDraftTeams(room);
    this.rooms.set(code, room);
    this.persistRoom(room);

    const session = this.getSessionPayload(token);
    if (!session) throw new Error('Failed to initialize referee session');

    return {
      room: this.getPublicRoom(room),
      session
    };
  }

  joinRoom({
    roomCode,
    captainName
  }: {
    roomCode?: string;
    captainName?: string;
  }): ValidationResult<{ room: RoomPublicState; session: SessionPayload }> {
    const room = this.getRoom(roomCode);
    if (!room) return { valid: false, error: 'Không tìm thấy room.' };
    if (room.draftRoom.status !== 'waiting') {
      return { valid: false, error: 'Room đã bắt đầu, không thể thêm đội mới.' };
    }
    if (room.participants.length >= ROOM_SIZE) {
      return { valid: false, error: 'Room đã đủ 4 đội.' };
    }

    const usedSlots = new Set(room.participants.map((participant) => participant.teamId));
    const availableSlots = TEAM_OPTIONS.filter((team) => !usedSlots.has(team.id));
    const teamId = availableSlots[crypto.randomInt(0, availableSlots.length)].id;
    const playerId = crypto.randomUUID();
    const token = this.createSession(room.code, 'team', playerId);

    room.participants.push({
      id: playerId,
      token,
      teamId,
      captainName: cleanText(captainName, 32, `Người chơi ${room.participants.length + 1}`),
      connected: false,
      socketId: null,
      isBot: false
    });
    room.lastActiveAt = Date.now();
    this.syncDraftTeams(room);
    this.persistRoom(room);

    const session = this.getSessionPayload(token);
    if (!session) return { valid: false, error: 'Không thể khởi tạo phiên người chơi.' };

    return {
      valid: true,
      room: this.getPublicRoom(room),
      session
    };
  }

  fillWithBots(room: RoomRecord): ValidationResult<{ addedCount: number }> {
    if (room.draftRoom.status !== 'waiting') {
      return { valid: false, error: 'Không thể thêm Bot sau khi Draft đã bắt đầu.' };
    }
    const usedSlots = new Set(room.participants.map((participant) => participant.teamId));
    const availableSlots = TEAM_OPTIONS.filter((team) => !usedSlots.has(team.id));
    if (availableSlots.length === 0) {
      return { valid: false, error: 'Room đã đủ 4 đội.' };
    }

    for (const slot of availableSlots) {
      const botId = crypto.randomUUID();
      const token = this.createSession(room.code, 'team', botId);
      room.participants.push({
        id: botId,
        token,
        teamId: slot.id,
        captainName: `Bot ${slot.code}`,
        connected: true,
        socketId: null,
        isBot: true
      });
    }

    room.lastActiveAt = Date.now();
    this.syncDraftTeams(room);
    this.persistRoom(room);
    return { valid: true, addedCount: availableSlots.length };
  }

  isBotTeam(room: RoomRecord, teamId: number | null | undefined): boolean {
    if (!teamId) return false;
    return Boolean(room.participants.find((participant) => participant.teamId === Number(teamId))?.isBot);
  }

  watchRoom({
    roomCode,
    spectatorName
  }: {
    roomCode?: string;
    spectatorName?: string;
  }): ValidationResult<{ room: RoomPublicState; session: SessionPayload }> {
    const room = this.getRoom(roomCode);
    if (!room) return { valid: false, error: 'Không tìm thấy room.' };

    const spectatorId = crypto.randomUUID();
    const token = this.createSession(room.code, 'spectator', spectatorId);
    room.spectators.set(spectatorId, {
      id: spectatorId,
      token,
      name: cleanText(spectatorName, 32, 'Khán giả'),
      connected: false,
      socketId: null
    });
    room.lastActiveAt = Date.now();
    this.persistRoom(room);

    const session = this.getSessionPayload(token);
    if (!session) return { valid: false, error: 'Không thể khởi tạo phiên khán giả.' };

    return {
      valid: true,
      room: this.getPublicRoom(room),
      session
    };
  }

  resumeRoom({
    roomCode,
    token
  }: {
    roomCode?: string;
    token?: string;
  }): ValidationResult<{ room: RoomPublicState; session: SessionPayload }> {
    const room = this.getRoom(roomCode);
    if (!room) return { valid: false, error: 'Không tìm thấy room.' };

    const context = this.getAuthContext(token);
    if (!context || context.room.code !== room.code) {
      return { valid: false, error: 'Phiên cũ không còn hợp lệ cho room này.' };
    }

    const session = this.getSessionPayload(token);
    if (!session) return { valid: false, error: 'Phiên cũ không còn hợp lệ cho room này.' };

    room.lastActiveAt = Date.now();
    return {
      valid: true,
      room: this.getPublicRoom(room),
      session
    };
  }

  getRoom(roomCode?: string): RoomRecord | null {
    return this.rooms.get(normalizeRoomCode(roomCode)) || null;
  }

  getAuthContext(token?: string | null): AuthContext | null {
    const tokenKey = String(token || '');
    const session = this.sessions.get(tokenKey);
    if (!session) return null;
    const room = this.rooms.get(session.roomCode);
    if (!room) return null;

    if (session.role === 'referee' && room.referee.id === session.ownerId) {
      return { token: tokenKey, room, role: 'referee', owner: room.referee, teamId: null };
    }
    if (session.role === 'team') {
      const participant = room.participants.find((item) => item.id === session.ownerId);
      if (!participant) return null;
      return { token: tokenKey, room, role: 'team', owner: participant, teamId: participant.teamId };
    }
    if (session.role === 'spectator') {
      const spectator = room.spectators.get(session.ownerId);
      if (!spectator) return null;
      return { token: tokenKey, room, role: 'spectator', owner: spectator, teamId: null };
    }
    return null;
  }

  getSessionPayload(token?: string | null): SessionPayload | null {
    const context = this.getAuthContext(token);
    if (!context) return null;
    const { room, role, owner, teamId } = context;
    const team = role === 'team' ? getTeamOption(teamId) : null;
    const displayName = role === 'team' ? (owner as TeamParticipant).captainName : (owner as RefereeMember).name;
    return {
      token: context.token,
      roomCode: room.code,
      role,
      participantId: owner.id,
      teamId,
      name: displayName,
      teamName: team?.name || null,
      teamCode: team?.code || null,
      logoUrl: team?.logoUrl || null,
      color: team?.color || null
    };
  }

  connect(token: string, socketId: string): (AuthContext & { previousSocketId: string | null }) | null {
    const context = this.getAuthContext(token);
    if (!context) return null;
    const previousSocketId = context.owner.socketId;
    context.owner.connected = true;
    context.owner.socketId = socketId;
    context.room.lastActiveAt = Date.now();
    if (context.role === 'team' && context.teamId) {
      context.room.draftRoom.setTeamConnection(context.teamId, true);
    }
    return { ...context, previousSocketId };
  }

  disconnect(token: string, socketId: string): AuthContext | null {
    const context = this.getAuthContext(token);
    if (!context || context.owner.socketId !== socketId) return null;
    context.owner.connected = false;
    context.owner.socketId = null;
    context.room.lastActiveAt = Date.now();
    if (context.role === 'team' && context.teamId) {
      context.room.draftRoom.setTeamConnection(context.teamId, false);
    }
    return context;
  }

  swapParticipant(room: RoomRecord, participantId: string, targetTeamId: number | string | undefined): ValidationResult {
    if (room.draftRoom.status !== 'waiting') {
      return { valid: false, error: 'Không thể đổi đội sau khi Draft đã bắt đầu.' };
    }
    const participant = room.participants.find((item) => item.id === participantId);
    const targetId = Number(targetTeamId) as TeamId;
    if (!participant) return { valid: false, error: 'Không tìm thấy người chơi trong room.' };
    if (!getTeamOption(targetId)) return { valid: false, error: 'Vị trí đội không hợp lệ.' };
    if (participant.teamId === targetId) return { valid: true };

    const previousTeamId = participant.teamId;
    const targetParticipant = room.participants.find((item) => item.teamId === targetId);
    participant.teamId = targetId;
    if (targetParticipant) targetParticipant.teamId = previousTeamId;
    room.lastActiveAt = Date.now();
    this.syncDraftTeams(room);
    this.persistRoom(room);
    return { valid: true };
  }

  randomizeParticipants(room: RoomRecord): ValidationResult {
    if (room.draftRoom.status !== 'waiting') {
      return { valid: false, error: 'Không thể random vị trí sau khi Draft đã bắt đầu.' };
    }
    const randomizedTeamIds = shuffled(TEAM_OPTIONS.map((team) => team.id));
    room.participants.forEach((participant, index) => {
      participant.teamId = randomizedTeamIds[index];
    });
    room.lastActiveAt = Date.now();
    this.syncDraftTeams(room);
    this.persistRoom(room);
    return { valid: true };
  }

  removeParticipant(room: RoomRecord, playerId: string): ValidationResult<{ participant: TeamParticipant }> {
    if (room.draftRoom.status !== 'waiting') {
      return { valid: false, error: 'Không thể rời hoặc xóa đội sau khi Draft đã bắt đầu.' };
    }
    const index = room.participants.findIndex((participant) => participant.id === playerId);
    if (index < 0) return { valid: false, error: 'Không tìm thấy đội trong room.' };
    const [participant] = room.participants.splice(index, 1);
    this.sessions.delete(participant.token);
    room.lastActiveAt = Date.now();
    this.syncDraftTeams(room);
    this.persistRoom(room);
    return { valid: true, participant };
  }

  syncDraftTeams(room: RoomRecord): void {
    const teams = TEAM_OPTIONS.map((teamOption) => {
      const participant = room.participants.find((item) => item.teamId === teamOption.id);
      return {
        ...createEmptyTeam(teamOption.id),
        ...teamOption,
        captainName: participant?.captainName || '',
        occupied: Boolean(participant),
        connected: Boolean(participant?.connected),
        isBot: Boolean(participant?.isBot)
      };
    });
    room.draftRoom.setTeams(teams);
  }

  canStart(room: RoomRecord): boolean {
    return room.draftRoom.status === 'waiting'
      && room.participants.length === ROOM_SIZE
      && room.participants.every((participant) => participant.connected);
  }

  getPublicRoom(room: RoomRecord): RoomPublicState {
    const participantsBySlot = new Map(room.participants.map((participant) => [participant.teamId, participant]));
    return {
      code: room.code,
      status: room.draftRoom.status,
      createdAt: room.createdAt,
      referee: {
        name: room.referee.name,
        connected: room.referee.connected
      },
      players: TEAM_OPTIONS.map((team) => {
        const participant = participantsBySlot.get(team.id);
        return {
          ...team,
          id: participant?.id || null,
          teamId: team.id,
          teamName: team.name,
          captainName: participant?.captainName || null,
          connected: Boolean(participant?.connected),
          isBot: Boolean(participant?.isBot)
        };
      }),
      connectedPlayers: room.participants.filter((participant) => participant.connected).length,
      spectatorCount: Array.from(room.spectators.values()).filter((spectator) => spectator.connected).length,
      canStart: this.canStart(room)
    };
  }

  destroyRoom(roomCode: string): boolean {
    const room = this.getRoom(roomCode);
    if (!room) return false;
    if (room.draftRoom.timerInterval) {
      clearInterval(room.draftRoom.timerInterval);
      room.draftRoom.timerInterval = undefined;
    }
    room.banRoom.dispose();
    this.sessions.delete(room.referee.token);
    room.participants.forEach((participant) => this.sessions.delete(participant.token));
    room.spectators.forEach((spectator) => this.sessions.delete(spectator.token));
    this.rooms.delete(room.code);
    this.roomStore?.deleteRoom(room.code);
    return true;
  }

  touchRoom(room: RoomRecord, now = Date.now()): void {
    room.lastActiveAt = now;
    this.persistRoom(room);
  }

  cleanup(now = Date.now(), idleTtlMs = DEFAULT_ROOM_IDLE_TTL_MS): string[] {
    const expiredCodes: string[] = [];
    for (const room of this.rooms.values()) {
      if (now - room.lastActiveAt > idleTtlMs) {
        expiredCodes.push(room.code);
      }
    }
    expiredCodes.forEach((code) => {
      this.destroyRoom(code);
    });
    return expiredCodes;
  }
}
