import type { DraftTeam, Player, TeamKey, ValidationResult } from '../../shared/types';
import { LINEUP_SALARY_CAP, MatchBanRoom, getFormationSlots } from './banEngine';
import type { DraftRoom, RoomBroadcaster } from './draftEngine';
import { getPlayerSnapshotStore } from './fifaService';
import type { RoomManager, RoomRecord } from './roomManager';

const FALLBACK_POSITIONS = ['ST', 'LW', 'RW', 'CAM', 'CM', 'CDM', 'LM', 'RM', 'CB', 'LB', 'RB'];

function createFallbackBotPool(): Player[] {
  const pool: Player[] = Array.from({ length: 12 }, (_, idx) => ({
    id: `bot-fallback-gk-${idx}`,
    name: `Bot Keeper ${idx + 1}`,
    pos: 'GK',
    salary: 12 + (idx % 6),
    ovr: 118 - idx,
    season: '26ts',
    seasonName: '26 TOTS'
  }));
  for (let i = 0; i < 120; i += 1) {
    pool.push({
      id: `bot-fallback-of-${i}`,
      name: `Bot Outfield ${i + 1}`,
      pos: FALLBACK_POSITIONS[i % FALLBACK_POSITIONS.length],
      salary: 16 + (i % 12),
      ovr: 124 - (i % 25),
      season: '26ts',
      seasonName: '26 TOTS'
    });
  }
  return pool;
}

const FALLBACK_BOT_POOL = createFallbackBotPool();

export function selectBotDraftPick(draftRoom: DraftRoom, team: DraftTeam, pool: Player[]): Player | null {
  const config = draftRoom.getCurrentConfig();
  if (!config) return null;

  const missing = draftRoom.getMissingPicks(team, config.phase);
  if (missing <= 0) return null;

  const phaseGkCount = draftRoom.getPhaseGkCount(team, config.phase);
  const mustPickGk = missing === 1 && phaseGkCount === 0;
  const forbidGk = phaseGkCount >= 1;

  const remainingBudget = config.phase === 'MAIN' ? 305 - team.totalSalaryMain : Number.POSITIVE_INFINITY;
  const minReserveForRest = config.phase === 'MAIN' ? Math.max(0, (missing - 1) * 5) : 0;
  const strictMaxSalary = config.phase === 'MAIN' ? Math.max(5, remainingBudget - minReserveForRest) : Number.POSITIVE_INFINITY;
  const targetMaxSalary = config.phase === 'MAIN'
    ? Math.min(strictMaxSalary, Math.max(12, Math.floor(remainingBudget / missing) + 6))
    : Number.POSITIVE_INFINITY;

  const filterCandidates = (maxAllowedSalary: number) =>
    pool.filter((player) => {
      const isGk = String(player.pos).toUpperCase() === 'GK';
      if (mustPickGk && !isGk) return false;
      if (forbidGk && isGk) return false;
      if (config.phase === 'MAIN' && (Number(player.salary) || 0) > maxAllowedSalary) return false;
      return draftRoom.validatePick(player, team.id).valid;
    });

  let candidates = filterCandidates(targetMaxSalary);
  if (candidates.length === 0) {
    candidates = filterCandidates(strictMaxSalary);
  }
  if (candidates.length === 0) {
    candidates = filterCandidates(remainingBudget);
  }
  if (candidates.length === 0) return null;

  return candidates[0];
}

export function selectBotBanPick(banRoom: MatchBanRoom, teamKey: TeamKey): Player | null {
  const opponentKey: TeamKey = teamKey === 'teamA' ? 'teamB' : 'teamA';
  const banningTeamId = banRoom.getCurrentTurnTeamId();
  if (!banningTeamId) return null;

  const opponentRoster = [...banRoom.getRosterByKey(opponentKey)].sort(
    (a, b) => b.ovr - a.ovr || a.salary - b.salary
  );

  for (const player of opponentRoster) {
    if (banRoom.validateBanSelection(player, banningTeamId).valid) {
      return player;
    }
  }
  return null;
}

export function buildBotLineup(banRoom: MatchBanRoom, teamId: number): ValidationResult {
  const teamKey = banRoom.getTeamKey(teamId);
  if (!teamKey) return { valid: false, error: 'Đội không thuộc cặp đấu Ban.' };

  const bannedIds = new Set(banRoom.getBansAgainstTeam(teamKey).map((player) => String(player.id)));
  const roster = banRoom.getRosterByKey(teamKey).filter((player) => !bannedIds.has(String(player.id)));
  const gks = roster
    .filter((player) => String(player.pos).toUpperCase() === 'GK')
    .sort((a, b) => a.salary - b.salary || b.ovr - a.ovr);
  const outfield = roster
    .filter((player) => String(player.pos).toUpperCase() !== 'GK')
    .sort((a, b) => b.ovr - a.ovr || a.salary - b.salary);

  const gk = gks[0];
  if (!gk || outfield.length < 10) {
    return { valid: false, error: 'Không đủ cầu thủ hợp lệ cho đội hình Bot.' };
  }

  // Start with the 10 highest-OVR outfielders, then swap the priciest for the
  // cheapest available unused outfielder if salary exceeds LINEUP_SALARY_CAP.
  const chosenOutfield = outfield.slice(0, 10);
  const reserveOutfield = outfield.slice(10).sort((a, b) => a.salary - b.salary || b.ovr - a.ovr);
  const totalSalary = () => gk.salary + chosenOutfield.reduce((sum, p) => sum + (Number(p.salary) || 0), 0);

  while (totalSalary() > LINEUP_SALARY_CAP && reserveOutfield.length > 0) {
    let priciestIdx = 0;
    for (let i = 1; i < chosenOutfield.length; i += 1) {
      if (chosenOutfield[i].salary > chosenOutfield[priciestIdx].salary) priciestIdx = i;
    }
    const cheaper = reserveOutfield.shift();
    if (!cheaper || cheaper.salary >= chosenOutfield[priciestIdx].salary) break;
    chosenOutfield[priciestIdx] = cheaper;
  }

  const clearRes = banRoom.clearLineup(teamId);
  if (!clearRes.valid) return clearRes;

  const slots = getFormationSlots(banRoom.lineups[teamKey].formation);
  const gkSlot = slots.find((slot) => slot.position === 'GK');
  if (!gkSlot) return { valid: false, error: 'Thiếu slot GK trong sơ đồ.' };

  const setGk = banRoom.setLineupPlayer(teamId, gkSlot.id, gk.id);
  if (!setGk.valid) return setGk;

  const outfieldSlots = slots.filter((slot) => slot.position !== 'GK');
  for (let i = 0; i < outfieldSlots.length; i += 1) {
    const res = banRoom.setLineupPlayer(teamId, outfieldSlots[i].id, chosenOutfield[i].id);
    if (!res.valid) return res;
  }

  return banRoom.lockLineup(teamId);
}

export class BotRunner {
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly delayMs: number;
  private readonly roomManager: RoomManager;
  private readonly io: RoomBroadcaster;
  private readonly onBanStateChanged: (room: RoomRecord) => void;

  constructor(options: {
    roomManager: RoomManager;
    io: RoomBroadcaster;
    onBanStateChanged: (room: RoomRecord) => void;
    delayMs?: number;
  }) {
    this.roomManager = options.roomManager;
    this.io = options.io;
    this.onBanStateChanged = options.onBanStateChanged;
    this.delayMs = options.delayMs ?? 550;
  }

  clearRoom(roomCode: string): void {
    const existing = this.timers.get(roomCode);
    if (existing) {
      clearTimeout(existing);
      this.timers.delete(roomCode);
    }
  }

  clearAll(): void {
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
  }

  private getPool(): Player[] {
    const store = getPlayerSnapshotStore();
    if (store.isLoaded()) return store.search({});
    return FALLBACK_BOT_POOL;
  }

  schedule(room: RoomRecord): void {
    this.clearRoom(room.code);
    if (!this.roomManager.getRoom(room.code)) return;

    const draftStatus = room.draftRoom.status;
    if (draftStatus === 'drafting') {
      const currentTeam = room.draftRoom.getCurrentTeam();
      if (!currentTeam || !this.roomManager.isBotTeam(room, currentTeam.id)) return;

      const timer = setTimeout(() => {
        this.timers.delete(room.code);
        if (!this.roomManager.getRoom(room.code) || room.draftRoom.status !== 'drafting') return;
        const turnTeam = room.draftRoom.getCurrentTeam();
        if (!turnTeam || !this.roomManager.isBotTeam(room, turnTeam.id)) return;

        const pick = selectBotDraftPick(room.draftRoom, turnTeam, this.getPool());
        if (pick) {
          room.draftRoom.executePick(pick, turnTeam.id, this.io);
          this.roomManager.touchRoom(room);
          this.schedule(room);
        }
      }, this.delayMs);
      timer.unref?.();
      this.timers.set(room.code, timer);
      return;
    }

    if (draftStatus === 'completed' && room.banRoom.status === 'banning') {
      const turnTeamId = room.banRoom.getCurrentTurnTeamId();
      const turnKey = room.banRoom.currentTurnKey;
      if (!turnTeamId || !turnKey || !this.roomManager.isBotTeam(room, turnTeamId)) return;

      const timer = setTimeout(() => {
        this.timers.delete(room.code);
        if (!this.roomManager.getRoom(room.code) || room.banRoom.status !== 'banning') return;
        const activeTurnId = room.banRoom.getCurrentTurnTeamId();
        const activeKey = room.banRoom.currentTurnKey;
        if (!activeTurnId || !activeKey || !this.roomManager.isBotTeam(room, activeTurnId)) return;

        const target = selectBotBanPick(room.banRoom, activeKey);
        if (target) {
          room.banRoom.banPlayer(target, activeTurnId, this.io);
          this.roomManager.touchRoom(room);
          this.onBanStateChanged(room);
          this.schedule(room);
        }
      }, this.delayMs);
      timer.unref?.();
      this.timers.set(room.code, timer);
      return;
    }

    if (draftStatus === 'completed' && room.banRoom.status === 'lineup') {
      const pendingBotTeamIds: number[] = [];
      const teamAId = room.banRoom.teamAId;
      const teamBId = room.banRoom.teamBId;
      if (teamAId && this.roomManager.isBotTeam(room, teamAId) && !room.banRoom.lineups.teamA.locked && !room.banRoom.lineups.teamA.ended) {
        pendingBotTeamIds.push(teamAId);
      }
      if (teamBId && this.roomManager.isBotTeam(room, teamBId) && !room.banRoom.lineups.teamB.locked && !room.banRoom.lineups.teamB.ended) {
        pendingBotTeamIds.push(teamBId);
      }
      if (pendingBotTeamIds.length === 0) return;

      const timer = setTimeout(() => {
        this.timers.delete(room.code);
        if (!this.roomManager.getRoom(room.code) || room.banRoom.status !== 'lineup') return;
        let changed = false;
        for (const botTeamId of pendingBotTeamIds) {
          const res = buildBotLineup(room.banRoom, botTeamId);
          if (res.valid) changed = true;
        }
        if (changed) {
          this.roomManager.touchRoom(room);
          this.onBanStateChanged(room);
        }
      }, this.delayMs);
      timer.unref?.();
      this.timers.set(room.code, timer);
    }
  }
}
