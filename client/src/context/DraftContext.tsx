import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type {
  BanState,
  DraftState,
  LineupEndAction,
  PickRecord,
  Player,
  RoomPublicState,
  RuntimeInfo,
  SessionPayload,
  UserRole
} from '../../../shared/types';

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

export interface PickErrorNotice {
  message: string;
  playerName: string;
}

export type CurrentUser =
  | SessionPayload
  | {
      role: 'guest' | UserRole;
      teamId: number | null;
      name: string;
      participantId?: string;
    };

export interface RoomActionResponse {
  success: boolean;
  room: RoomPublicState;
  session: SessionPayload;
}

export interface DraftContextValue {
  session: SessionPayload | null;
  resumeSession?: SessionPayload | null;
  lobbyState: RoomPublicState | null;
  draftState: DraftState | null;
  banState: BanState | null;
  currentUser: CurrentUser;
  connectionStatus: ConnectionStatus;
  createRoom?: (payload: { refereeName: string }) => Promise<RoomActionResponse>;
  joinRoom?: (payload: { roomCode: string; captainName: string }) => Promise<RoomActionResponse>;
  watchRoom?: (payload: { roomCode: string; spectatorName: string }) => Promise<RoomActionResponse>;
  resumeRoom?: (payload?: { roomCode?: string }) => Promise<RoomActionResponse>;
  forgetResumeSession?: () => void;
  clearLocalSession?: () => void;
  exitRoom: () => void;
  leaveRoom: () => void;
  startDraft: () => boolean | void;
  confirmDraftStart: () => boolean | void;
  pauseDraft: () => boolean | void;
  resumeDraft: () => boolean | void;
  resetDraft: () => boolean | void;
  manualNextTurn: () => boolean | void;
  swapTeam: (targetTeamId: number) => boolean | void;
  randomizeTeams: () => boolean | void;
  fillBots: () => boolean | void;
  destroyRoom: () => boolean | void;
  removePlayer: (playerId: string) => boolean | void;
  pickPlayer: (player: Player) => boolean | void;
  pickError: PickErrorNotice | null;
  dismissPickError: () => void;
  openBanStage: () => boolean | void;
  setupBanPhase: (payload: { teamAId: number; teamBId: number }) => boolean | void;
  toggleBanPlayer: (player: Player) => boolean | void;
  restartBanSelection: () => boolean | void;
  requestLineupEnd: () => boolean | void;
  resolveLineupEnd: (teamId: number, action: LineupEndAction) => boolean | void;
  setLineupFormation: (formationId: string) => boolean | void;
  setLineupPlayer: (slotId: string, playerId: string | number | null) => boolean | void;
  moveLineupPlayer: (sourceSlotId: string, targetSlotId: string) => boolean | void;
  clearLineup: () => boolean | void;
  lockLineup: () => boolean | void;
  backendInfo: Partial<RuntimeInfo> | null;
  errorMsg: string;
  successMsg: string;
}

const DraftContext = createContext<DraftContextValue | null>(null);
const SESSION_STORAGE_KEY = 'fifa_draft_room_session';
const RESUME_STORAGE_KEY = 'fifa_draft_room_resume';

function loadStoredValue<T>(key: string): T | null {
  try {
    const saved = localStorage.getItem(key);
    return saved ? (JSON.parse(saved) as T) : null;
  } catch {
    return null;
  }
}

function loadStoredSession(): SessionPayload | null {
  return loadStoredValue<SessionPayload>(SESSION_STORAGE_KEY);
}

function loadStoredResumeSession(): SessionPayload | null {
  return loadStoredValue<SessionPayload>(RESUME_STORAGE_KEY) || loadStoredSession();
}

async function requestJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const data = (await response.json().catch(() => ({}))) as T & { success?: boolean; message?: string };
  if (!response.ok || !data.success) {
    throw new Error(data.message || 'Yêu cầu không thành công.');
  }
  return data;
}

export function DraftProvider({ children }: { children: React.ReactNode }) {
  const socketRef = useRef<Socket | null>(null);
  const errorTimerRef = useRef<number | null>(null);
  const successTimerRef = useRef<number | null>(null);
  const [session, setSession] = useState<SessionPayload | null>(loadStoredSession);
  const [resumeSession, setResumeSession] = useState<SessionPayload | null>(loadStoredResumeSession);
  const [lobbyState, setLobbyState] = useState<RoomPublicState | null>(null);
  const [draftState, setDraftState] = useState<DraftState | null>(null);
  const [banState, setBanState] = useState<BanState | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>(session ? 'connecting' : 'idle');
  const [errorNotice, setErrorNotice] = useState<{ message: string; roomCode: string | null }>({ message: '', roomCode: null });
  const [pickError, setPickError] = useState<PickErrorNotice | null>(null);
  const [successNotice, setSuccessNotice] = useState<{ message: string; roomCode: string | null }>({ message: '', roomCode: null });
  const [backendInfo, setBackendInfo] = useState<RuntimeInfo | null>(null);

  const persistSession = (nextSession: SessionPayload | null) => {
    setSession(nextSession);
    if (nextSession) {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(nextSession));
      localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify(nextSession));
      setResumeSession(nextSession);
      localStorage.removeItem('fifa_draft_user');
    } else {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  };

  const forgetResumeSession = () => {
    localStorage.removeItem(RESUME_STORAGE_KEY);
    setResumeSession(null);
  };

  const resetRoomState = () => {
    setLobbyState(null);
    setDraftState(null);
    setBanState(null);
    setPickError(null);
  };

  const clearError = () => {
    if (errorTimerRef.current) window.clearTimeout(errorTimerRef.current);
    errorTimerRef.current = null;
    setErrorNotice({ message: '', roomCode: null });
  };

  const clearSuccess = () => {
    if (successTimerRef.current) window.clearTimeout(successTimerRef.current);
    successTimerRef.current = null;
    setSuccessNotice({ message: '', roomCode: null });
  };

  const clearNotices = () => {
    clearError();
    clearSuccess();
  };

  const showError = (message: string, timeout = 4000, roomCode: string | null = session?.roomCode || null) => {
    clearError();
    const nextNotice = { message: message || 'Có lỗi xảy ra.', roomCode };
    setErrorNotice(nextNotice);
    if (timeout) {
      errorTimerRef.current = window.setTimeout(() => {
        setErrorNotice((current) => (current === nextNotice ? { message: '', roomCode: null } : current));
        errorTimerRef.current = null;
      }, timeout);
    }
  };

  const showSuccess = (message: string, timeout = 4000, roomCode: string | null = session?.roomCode || null) => {
    clearSuccess();
    const nextNotice = { message, roomCode };
    setSuccessNotice(nextNotice);
    if (timeout) {
      successTimerRef.current = window.setTimeout(() => {
        setSuccessNotice((current) => (current === nextNotice ? { message: '', roomCode: null } : current));
        successTimerRef.current = null;
      }, timeout);
    }
  };

  useEffect(() => () => {
    if (errorTimerRef.current) window.clearTimeout(errorTimerRef.current);
    if (successTimerRef.current) window.clearTimeout(successTimerRef.current);
  }, []);

  useEffect(() => {
    let active = true;
    requestJson<{ success: boolean; runtime: RuntimeInfo }>('/api/health')
      .then((data) => { if (active) setBackendInfo(data.runtime); })
      .catch(() => { if (active) setBackendInfo(null); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const token = session?.token;
    const roomCode = session?.roomCode || null;
    if (!token) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      setConnectionStatus('idle');
      return undefined;
    }

    const socketUrl = window.location.port === '3000' ? 'http://localhost:5000' : window.location.origin;
    const socket = io(socketUrl, {
      auth: { token },
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 500,
      reconnectionDelayMax: 3000
    });
    socketRef.current = socket;
    setConnectionStatus('connecting');

    socket.on('connect', () => setConnectionStatus('connected'));
    socket.on('disconnect', (reason) => {
      setConnectionStatus(reason === 'io server disconnect' ? 'disconnected' : 'reconnecting');
    });
    socket.on('connect_error', (error: Error) => {
      if (error.message === 'INVALID_ROOM_SESSION') {
        persistSession(null);
        forgetResumeSession();
        resetRoomState();
        showError('Room không còn tồn tại hoặc phiên tham gia đã hết hạn.', 0, roomCode);
      } else {
        setConnectionStatus('reconnecting');
      }
    });

    socket.on('session_update', (nextSession: SessionPayload) => persistSession(nextSession));
    socket.on('room_lobby_update', setLobbyState);
    socket.on('draft_state_update', setDraftState);
    socket.on('ban_state_update', setBanState);
    socket.on('ban_timer_tick', ({ timeLeft, currentTurnTeamId }: { timeLeft: number; currentTurnTeamId: number | null }) => {
      setBanState((previous) => (previous ? { ...previous, timeLeft, currentTurnTeamId } : previous));
    });
    socket.on('timer_tick', ({ timeLeft }: { timeLeft: number }) => {
      setDraftState((previous) => (previous ? { ...previous, timeLeft } : previous));
    });
    socket.on('player_picked_event', ({ pick, team }: { pick: PickRecord; team: { name: string } }) => {
      showSuccess(`Đội ${team.name} vừa chọn ${pick.name} (${pick.pos} ${pick.ovr} - Mùa ${pick.season?.toUpperCase()})`);
    });
    socket.on('pick_rejected', ({ message, playerName }: { message?: string; playerName?: string }) => {
      setPickError({
        message: message || 'Lựa chọn này không hợp lệ.',
        playerName: playerName || ''
      });
    });
    socket.on('action_error', ({ message }: { message: string }) => showError(message));
    socket.on('draft_completed', ({ message }: { message: string }) => showSuccess(message, 0));
    socket.on('session_revoked', ({ message }: { message?: string }) => {
      persistSession(null);
      forgetResumeSession();
      resetRoomState();
      showError(message || 'Phiên tham gia room đã bị thu hồi.', 0, roomCode);
    });
    socket.on('session_replaced', ({ message }: { message?: string }) => {
      persistSession(null);
      forgetResumeSession();
      resetRoomState();
      showError(message || 'Phiên đã được mở trên thiết bị khác.', 0, roomCode);
    });

    return () => {
      socket.disconnect();
      if (socketRef.current === socket) socketRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.token]);

  const createRoom = async ({ refereeName }: { refereeName: string }) => {
    clearNotices();
    const data = await requestJson<RoomActionResponse>('/api/rooms', {
      method: 'POST',
      body: JSON.stringify({ refereeName })
    });
    setLobbyState(data.room);
    persistSession(data.session);
    return data;
  };

  const joinRoom = async ({ roomCode, captainName }: { roomCode: string; captainName: string }) => {
    clearNotices();
    const normalizedCode = String(roomCode || '').replace(/[^a-z0-9]/gi, '').toUpperCase();
    if (resumeSession?.token && resumeSession.roomCode === normalizedCode) {
      return resumeRoom({ roomCode: normalizedCode });
    }
    const data = await requestJson<RoomActionResponse>(`/api/rooms/${normalizedCode}/join`, {
      method: 'POST',
      body: JSON.stringify({ captainName })
    });
    setLobbyState(data.room);
    persistSession(data.session);
    return data;
  };

  const resumeRoom = async ({ roomCode = resumeSession?.roomCode }: { roomCode?: string } = {}) => {
    clearNotices();
    const normalizedCode = String(roomCode || '').replace(/[^a-z0-9]/gi, '').toUpperCase();
    if (!resumeSession?.token || !normalizedCode) throw new Error('Không có phiên room để tiếp tục.');
    try {
      const data = await requestJson<RoomActionResponse>(`/api/rooms/${normalizedCode}/resume`, {
        method: 'POST',
        body: JSON.stringify({ token: resumeSession.token })
      });
      setLobbyState(data.room);
      persistSession(data.session);
      return data;
    } catch (error) {
      forgetResumeSession();
      throw error;
    }
  };

  const watchRoom = async ({ roomCode, spectatorName }: { roomCode: string; spectatorName: string }) => {
    clearNotices();
    const normalizedCode = String(roomCode || '').replace(/[^a-z0-9]/gi, '').toUpperCase();
    const data = await requestJson<RoomActionResponse>(`/api/rooms/${normalizedCode}/watch`, {
      method: 'POST',
      body: JSON.stringify({ spectatorName })
    });
    setLobbyState(data.room);
    persistSession(data.session);
    return data;
  };

  const emit = (eventName: string, payload?: unknown): boolean => {
    if (!socketRef.current?.connected) {
      showError('Đang mất kết nối tới room. Vui lòng chờ kết nối lại.');
      return false;
    }
    socketRef.current.emit(eventName, payload);
    return true;
  };

  const clearLocalSession = () => {
    socketRef.current?.disconnect();
    persistSession(null);
    forgetResumeSession();
    resetRoomState();
    clearNotices();
  };

  const exitRoom = () => {
    if (!session) return;
    localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify(session));
    setResumeSession(session);
    socketRef.current?.disconnect();
    persistSession(null);
    resetRoomState();
    clearNotices();
    setConnectionStatus('idle');
  };

  const currentUser: CurrentUser = useMemo(() => session || {
    role: 'guest',
    teamId: null,
    name: 'Khách'
  }, [session]);

  const value: DraftContextValue = {
    session,
    resumeSession,
    lobbyState,
    draftState,
    banState,
    currentUser,
    connectionStatus,
    createRoom,
    joinRoom,
    watchRoom,
    resumeRoom,
    forgetResumeSession,
    clearLocalSession,
    exitRoom,
    leaveRoom: exitRoom,
    startDraft: () => emit('start_draft'),
    confirmDraftStart: () => emit('confirm_draft_start'),
    pauseDraft: () => emit('pause_draft'),
    resumeDraft: () => emit('resume_draft'),
    resetDraft: () => emit('reset_draft'),
    manualNextTurn: () => emit('manual_next_turn'),
    swapTeam: (targetTeamId) => emit('swap_team', { targetTeamId }),
    randomizeTeams: () => emit('randomize_teams'),
    fillBots: () => emit('fill_bots'),
    destroyRoom: () => emit('destroy_room'),
    removePlayer: (playerId) => emit('remove_player', { playerId }),
    pickPlayer: (player) => {
      setPickError(null);
      return emit('pick_player', { player });
    },
    pickError,
    dismissPickError: () => setPickError(null),
    openBanStage: () => emit('open_ban_stage'),
    setupBanPhase: (payload) => emit('setup_ban_phase', payload),
    toggleBanPlayer: (player) => emit('toggle_ban_player', { player }),
    restartBanSelection: () => emit('restart_ban_selection'),
    requestLineupEnd: () => emit('request_lineup_end'),
    resolveLineupEnd: (teamId, action) => emit('resolve_lineup_end', { teamId, action }),
    setLineupFormation: (formationId) => emit('set_lineup_formation', { formationId }),
    setLineupPlayer: (slotId, playerId) => emit('set_lineup_player', { slotId, playerId }),
    moveLineupPlayer: (sourceSlotId, targetSlotId) => emit('move_lineup_player', { sourceSlotId, targetSlotId }),
    clearLineup: () => emit('clear_lineup'),
    lockLineup: () => emit('lock_lineup'),
    backendInfo,
    errorMsg: errorNotice.message && (!session?.roomCode || !errorNotice.roomCode || errorNotice.roomCode === session.roomCode)
      ? errorNotice.message
      : '',
    successMsg: successNotice.message && (!session?.roomCode || !successNotice.roomCode || successNotice.roomCode === session.roomCode)
      ? successNotice.message
      : ''
  };

  return <DraftContext.Provider value={value}>{children}</DraftContext.Provider>;
}

// Static provider used by /smoke. It deliberately skips every room/session
// effect above, so previewing the UI never opens a socket or mutates a room.
export function DraftPreviewProvider({ value, children }: { value: DraftContextValue; children: React.ReactNode }) {
  return <DraftContext.Provider value={value}>{children}</DraftContext.Provider>;
}

export function useDraft(): DraftContextValue {
  const context = useContext(DraftContext);
  if (!context) throw new Error('useDraft must be used within DraftProvider');
  return context;
}
