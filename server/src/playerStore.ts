import fs from 'node:fs';
import path from 'node:path';
import type { Player } from '../../shared/types';
import { getMaxPlus, getOvrBonus, ovrBonusMap } from './excelParser';

export interface SnapshotSearchFilters {
  cardClass?: string;
  pos?: string;
  playername?: string;
  minOvr?: string | number;
  maxOvr?: string | number;
  minSalary?: string | number;
  maxSalary?: string | number;
  limit?: number;
}

export interface PlayerSnapshotFile {
  source: string;
  generatedAt: string;
  count: number;
  players: Player[];
}

export const DEFAULT_PLAYERS_SNAPSHOT_PATH = path.resolve(__dirname, '../data/players.json');

function normalizeText(value: unknown): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function enrichWithWorkbookRules(player: Player): Player {
  const seasonTag = String(player.season || '').trim().toLowerCase();
  const baseOvr = Number.isFinite(Number(player.baseOvr))
    ? Number(player.baseOvr)
    : Number(player.ovr) || 100;
  const bonusOvr = getOvrBonus(seasonTag);
  const maxPlus = getMaxPlus(seasonTag);
  return {
    ...player,
    season: seasonTag,
    pos: String(player.pos || 'ST').toUpperCase(),
    baseOvr,
    bonusOvr,
    ovr: baseOvr + bonusOvr,
    maxPlus,
    salary: Number(player.salary) || 0
  };
}

export class PlayerSnapshotStore {
  private readonly players: Player[];
  private readonly loaded: boolean;

  constructor(players: Player[] = [], loaded = players.length > 0) {
    const validSeasons = new Set(Object.keys(ovrBonusMap));
    const normalized = players
      .map(enrichWithWorkbookRules)
      .filter((p) => validSeasons.size === 0 || validSeasons.has(p.season));

    normalized.sort((a, b) => (
      b.ovr - a.ovr || a.salary - b.salary || a.name.localeCompare(b.name, 'vi')
    ));

    this.players = normalized;
    this.loaded = loaded && normalized.length > 0;
  }

  isLoaded(): boolean {
    return this.loaded;
  }

  size(): number {
    return this.players.length;
  }

  search(filters: SnapshotSearchFilters = {}): Player[] {
    const {
      cardClass = '',
      pos = '',
      playername = '',
      minOvr,
      maxOvr,
      minSalary,
      maxSalary,
      limit
    } = filters;

    const seasonList = cardClass && cardClass.toLowerCase() !== 'all'
      ? new Set(
          cardClass
            .split(',')
            .map((item) => item.trim().toLowerCase())
            .filter(Boolean)
        )
      : null;

    const posList = pos && pos.toLowerCase() !== 'all'
      ? new Set(
          pos
            .split(',')
            .map((item) => item.trim().toUpperCase())
            .filter(Boolean)
        )
      : null;

    const queryName = normalizeText(playername);
    const parsedMinOvr = minOvr !== undefined && minOvr !== '' ? parseInt(String(minOvr), 10) : null;
    const parsedMaxOvr = maxOvr !== undefined && maxOvr !== '' ? parseInt(String(maxOvr), 10) : null;
    const parsedMinSalary = minSalary !== undefined && minSalary !== '' ? parseInt(String(minSalary), 10) : null;
    const parsedMaxSalary = maxSalary !== undefined && maxSalary !== '' ? parseInt(String(maxSalary), 10) : null;

    const matched = this.players.filter((player) => {
      if (seasonList && !seasonList.has(player.season)) return false;
      if (posList && !posList.has(player.pos)) return false;
      if (queryName && !normalizeText(player.name).includes(queryName)) return false;
      if (parsedMinOvr !== null && Number.isFinite(parsedMinOvr) && player.ovr < parsedMinOvr) return false;
      if (parsedMaxOvr !== null && Number.isFinite(parsedMaxOvr) && player.ovr > parsedMaxOvr) return false;
      if (parsedMinSalary !== null && Number.isFinite(parsedMinSalary) && player.salary < parsedMinSalary) return false;
      if (parsedMaxSalary !== null && Number.isFinite(parsedMaxSalary) && player.salary > parsedMaxSalary) return false;
      return true;
    });

    if (typeof limit === 'number' && limit > 0) {
      return matched.slice(0, limit);
    }
    return matched;
  }

  static loadFromFile(filePath: string = DEFAULT_PLAYERS_SNAPSHOT_PATH): PlayerSnapshotStore {
    if (!fs.existsSync(filePath)) {
      return new PlayerSnapshotStore([], false);
    }
    try {
      const raw = fs.readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PlayerSnapshotFile> | Player[];
      const players = Array.isArray(parsed) ? parsed : Array.isArray(parsed.players) ? parsed.players : [];
      return new PlayerSnapshotStore(players, players.length > 0);
    } catch (err) {
      console.error('❌ Failed to load player snapshot:', err instanceof Error ? err.message : err);
      return new PlayerSnapshotStore([], false);
    }
  }

  static saveToFile(
    filePath: string,
    players: Player[],
    meta: { source?: string } = {}
  ): PlayerSnapshotFile {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const payload: PlayerSnapshotFile = {
      source: meta.source || 'en.fifaaddict.com',
      generatedAt: new Date().toISOString(),
      count: players.length,
      players
    };
    fs.writeFileSync(filePath, JSON.stringify(payload), 'utf8');
    return payload;
  }
}
