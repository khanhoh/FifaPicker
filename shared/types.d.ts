export type UserRole = 'referee' | 'team' | 'spectator';

export type TeamId = 1 | 2 | 3 | 4;
export type TeamCode = 'AMT' | 'NK' | 'FFB' | 'TAG' | string;
export type TeamKey = 'teamA' | 'teamB';

export type DraftStatus = 'waiting' | 'ready' | 'drafting' | 'paused' | 'completed';
export type DraftPhase = 'MAIN' | 'SUB';
export type DraftDirection = 'FORWARD' | 'REVERSE';

export type BanStatus = 'idle' | 'selecting' | 'banning' | 'lineup' | 'lineup_complete';
export type PositionCategory = 'FW' | 'MF' | 'DF' | 'GK' | 'OTHER';
export type LineupEndAction = 'resume' | 'reset';

export interface SeasonOption {
  id: string;
  name: string;
  maxPlus: number;
  bonus: number;
  seasonId?: number | null;
  seasonLogoUrl?: string;
  cardBackgroundUrl?: string;
}

export interface Player {
  id: string | number;
  name: string;
  pos: string;
  baseOvr?: number;
  bonusOvr?: number;
  ovr: number;
  maxPlus?: number;
  salary: number;
  season: string;
  seasonId?: number | null;
  seasonName?: string;
  seasonLogoUrl?: string;
  cardBackgroundUrl?: string;
  clubName?: string;
  teamId?: string | number | null;
  avatarUrl?: string;
  clubCrestUrl?: string;
  preferredFoot?: string;
  nationId?: string | number | null;
  nationUrl?: string;
  weakFoot?: string;
  skill?: string | number;
  trait?: string;
  traitId?: number | null;
  traitIconUrl?: string;
}

export interface PickRecord extends Player {
  roundLabel: string;
  roundNum: number;
  subSlotIndex: number;
  pickedByTeamId: number;
  pickedByTeamName: string;
  phase: DraftPhase;
  timestamp: number;
}

export interface TeamOption {
  id: TeamId;
  code: TeamCode;
  name: string;
  logoUrl: string;
  color: string;
}

export interface TeamSeed {
  id: number;
  code: string;
  name: string;
  captainName: string;
  logoUrl: string | null;
  color: string;
  occupied: boolean;
  connected: boolean;
  isBot?: boolean;
}

export type RoundPicksMap = Record<string, Array<PickRecord | null>>;

export interface DraftTeam extends TeamSeed {
  startingXI: PickRecord[];
  subs: PickRecord[];
  roundPicks: RoundPicksMap;
  totalSalaryMain: number;
  gkCount: number;
  mainGkCount: number;
  subGkCount: number;
}

export interface RoundConfig {
  roundNum: number;
  label: string;
  subLabel?: string;
  phase: DraftPhase;
  picksPerTurn: number;
  timeLimit: number;
  direction: DraftDirection;
  isCompensate?: boolean;
}

export interface PickedIdentityEntry {
  name: string;
  teamId: number;
  teamName: string;
  season?: string;
}

export interface PhaseProgressEntry {
  teamId: number;
  count: number;
  gkCount: number;
}

export interface DraftState {
  status: DraftStatus;
  currentRound: RoundConfig | null;
  currentTeam: DraftTeam | undefined;
  currentRoundIdx: number;
  currentTeamTurnIdx: number;
  picksInCurrentTurn: number;
  neededPicks: number;
  turnPickTarget: number;
  turnRoundPickOffset: number;
  timeLeft: number;
  phaseProgress: {
    MAIN: PhaseProgressEntry[];
    SUB: PhaseProgressEntry[];
  };
  teams: DraftTeam[];
  pickedIds: Array<string | number>;
  pickedIdentities: Array<[string, PickedIdentityEntry]>;
  history: PickRecord[];
}

export interface LineupState {
  formation: string;
  slots: Record<string, Player | null>;
  locked: boolean;
  ended: boolean;
  salary?: number;
  playerCount?: number;
}

export interface LineupEndRequest {
  teamKey: TeamKey;
  teamId: number;
  teamName: string;
  teamCode: string;
  captainName: string;
  requestedAt: number;
}

export interface BanGameHistoryEntry {
  game: number;
  teamABans?: Player[];
  teamBBans?: Player[];
  timestamp?: number;
  lineups?: Partial<Record<TeamKey, LineupState>>;
  lineupLockedAt?: number;
  lineupEndedAt?: number;
  lineupForcedEnd?: boolean;
}

export interface BanState {
  status: BanStatus;
  teamAId: number | null;
  teamBId: number | null;
  teamA: DraftTeam | undefined;
  teamB: DraftTeam | undefined;
  currentGame: number;
  currentBans: Record<TeamKey, Player[]>;
  currentTurnKey: TeamKey | null;
  currentTurnTeamId: number | null;
  timeLeft: number;
  gameHistory: Record<number, BanGameHistoryEntry>;
  banLimitPerTeam: number;
  banTurnSeconds: number;
  lineups: Partial<Record<TeamKey, LineupState>>;
  lineupSalaryCap: number;
  formations: string[];
  lineupEndRequests: Record<TeamKey, LineupEndRequest | null>;
  allLineupsLocked: boolean;
}

export interface PublicLobbyPlayer extends Omit<TeamOption, 'id'> {
  id: string | null;
  teamId: TeamId;
  teamName: string;
  captainName: string | null;
  connected: boolean;
  isBot?: boolean;
}

export interface RoomPublicState {
  code: string;
  status: DraftStatus;
  createdAt: number;
  referee: {
    name: string;
    connected: boolean;
  };
  players: PublicLobbyPlayer[];
  connectedPlayers: number;
  spectatorCount: number;
  canStart: boolean;
}

export interface SessionPayload {
  token: string;
  roomCode: string;
  role: UserRole;
  participantId: string;
  teamId: number | null;
  name: string;
  teamName: string | null;
  teamCode: string | null;
  logoUrl: string | null;
  color: string | null;
}

export interface RuntimeInfo {
  instanceId: string;
  processId: number;
  startedAt: string;
  mode: string;
  roomCount: number;
  playerSnapshotLoaded?: boolean;
  playerSnapshotCount?: number;
}

export interface FormationSlot {
  id: string;
  position: string;
  x?: number;
  y?: number;
}

export interface FormationGroup {
  label: string;
  ids: string[];
}

export type ValidationResult<TExtra extends object = object> =
  | ({ valid: true } & TExtra)
  | { valid: false; error: string };
