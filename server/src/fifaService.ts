import axios from 'axios';
import crypto from 'node:crypto';
import type { Player } from '../../shared/types';
import { getOvrBonus, getMaxPlus, getAllSeasons, ovrBonusMap } from './excelParser';
import { PlayerSnapshotStore } from './playerStore';
import { getSeasonMetadataMaps, getFallbackPresentation, type SeasonMetadataMaps } from './seasonMetadata';

export interface PlayerSearchFilters {
  cardClass?: string;
  pos?: string;
  playername?: string;
  minOvr?: string | number;
  maxOvr?: string | number;
  minSalary?: string | number;
  maxSalary?: string | number;
}

export interface FifaAddictRawPlayer {
  uid: string | number;
  name: string;
  pos?: string;
  pos1?: string;
  pos1val?: string | number;
  attrA?: string | number;
  attrB?: string | number;
  year?: string | number;
  year_short?: string;
  team_name?: string;
  team_id?: string | number;
  foot_right_set?: string | number;
  foot_left_set?: string | number;
  foot_pref?: string;
  nation_squad_id?: string | number;
  foot_left?: string | number;
  foot_right?: string | number;
  skill_level?: string | number;
  trait_gold_name?: string;
  trait_gold_id?: string | number;
}

export const FIFAADDICT_BASE_URL = 'https://en.fifaaddict.com';
const DEFAULT_API_RESULT_LIMIT = 200;

let handshakeToken: string | null = null;
let lastHandshakeTime = 0;
const cache = new Map<string, Player[]>();
let snapshotStore = PlayerSnapshotStore.loadFromFile();

if (snapshotStore.isLoaded()) {
  console.log(`📦 Loaded ${snapshotStore.size()} players from local snapshot`);
}

const FIFAADDICT_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Referer': `${FIFAADDICT_BASE_URL}/fo4db`,
  'X-Requested-With': 'XMLHttpRequest'
};

export function reloadPlayerSnapshot(filePath?: string): PlayerSnapshotStore {
  snapshotStore = PlayerSnapshotStore.loadFromFile(filePath);
  return snapshotStore;
}

export function getPlayerSnapshotStore(): PlayerSnapshotStore {
  return snapshotStore;
}

export async function getHandshakeToken(forceRefresh = false): Promise<string | null> {
  const now = Date.now();
  if (!forceRefresh && handshakeToken && now - lastHandshakeTime < 600000) {
    return handshakeToken;
  }

  try {
    const t = crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '') : Date.now().toString(36);
    const res = await axios.get<string>(`${FIFAADDICT_BASE_URL}/api2?rq=araiwa&t=${t}`, {
      headers: FIFAADDICT_HEADERS,
      timeout: 8000
    });

    const token = typeof res.data === 'string' ? res.data.trim().replace(/^"|"$/g, '') : res.data;
    if (token && typeof token === 'string' && token.length === 64) {
      handshakeToken = token;
      lastHandshakeTime = now;
      console.log('🔑 FIFAaddict Handshake Token refreshed successfully');
      return handshakeToken;
    }
  } catch (err) {
    console.error('❌ Failed to get FIFAaddict handshake token:', err instanceof Error ? err.message : err);
  }
  return handshakeToken;
}

export function buildSalaryRange(minSalary?: string | number | null, maxSalary?: string | number | null): string {
  const parsedMin = minSalary === undefined || minSalary === null || minSalary === ''
    ? null
    : parseInt(String(minSalary), 10);
  const parsedMax = maxSalary === undefined || maxSalary === null || maxSalary === ''
    ? null
    : parseInt(String(maxSalary), 10);
  const min = parsedMin !== null && Number.isFinite(parsedMin) && parsedMin >= 0 ? parsedMin : null;
  const max = parsedMax !== null && Number.isFinite(parsedMax) && parsedMax >= 0 ? parsedMax : null;

  if (min !== null && max !== null) return max >= min ? `${min}-${max}` : '';
  if (min !== null) return String(min);
  if (max !== null) return `0-${max}`;
  return '';
}

export function buildPlayerSearchParams(filters: PlayerSearchFilters = {}): URLSearchParams {
  const {
    cardClass = '',
    pos = '',
    playername = '',
    minSalary,
    maxSalary
  } = filters;
  const params = new URLSearchParams({ q: 'fo4db', locale: 'vn' });

  if (cardClass && cardClass.toLowerCase() !== 'all') {
    params.append('class', cardClass.toLowerCase().trim());
  } else {
    params.append('class', getAllSeasons().map((season) => season.id).join(','));
  }
  if (playername && playername.trim()) params.append('playername', playername.trim());
  if (pos && pos.toLowerCase() !== 'all') params.set('pos', pos.toLowerCase().trim());

  const salaryRange = buildSalaryRange(minSalary, maxSalary);
  if (salaryRange) params.set('fp', salaryRange);

  return params;
}

export function mapRawFifaPlayer(
  raw: FifaAddictRawPlayer,
  fallbackCardClass: string,
  seasonMetadata: SeasonMetadataMaps
): Player {
  const seasonTag = (raw.year_short || fallbackCardClass || '').toLowerCase().trim();
  const baseOvr = parseInt(String(raw.pos1val ?? raw.attrB ?? ''), 10) || 100;
  const bonus = getOvrBonus(seasonTag);
  const calculatedOvr = baseOvr + bonus;
  const maxPlus = getMaxPlus(seasonTag);
  const salary = parseInt(String(raw.attrA ?? ''), 10) || 0;
  const seasonId = parseInt(String(raw.year ?? ''), 10) || null;
  const presentation = (seasonId ? seasonMetadata.byId.get(seasonId) : undefined) || getFallbackPresentation(seasonTag);
  const traitId = parseInt(String(raw.trait_gold_id ?? ''), 10) || null;

  return {
    id: raw.uid,
    name: raw.name,
    pos: (raw.pos1 || raw.pos || 'ST').toUpperCase(),
    baseOvr,
    bonusOvr: bonus,
    ovr: calculatedOvr,
    maxPlus,
    salary,
    season: seasonTag,
    seasonId,
    seasonName: presentation.className,
    seasonLogoUrl: presentation.seasonImg,
    cardBackgroundUrl: presentation.cardBackgroundUrl,
    clubName: raw.team_name || '',
    teamId: raw.team_id ?? null,
    avatarUrl: `https://s1.fifaaddict.com/fo4/players/${raw.uid}.png`,
    clubCrestUrl: raw.team_id ? `https://s1.fifaaddict.com/fo4/crests/dark/d${raw.team_id}.png` : '',
    preferredFoot: Number(raw.foot_right_set) === 1
      ? 'right'
      : Number(raw.foot_left_set) === 1
        ? 'left'
        : String(raw.foot_pref || '').toLowerCase(),
    nationId: raw.nation_squad_id ?? null,
    nationUrl: raw.nation_squad_id && String(raw.nation_squad_id) !== '-1'
      ? `https://s1.fifaaddict.com/fo4/countries/${raw.nation_squad_id}.png`
      : '',
    weakFoot: `${raw.foot_left || 5}-${raw.foot_right || 5}`,
    skill: raw.skill_level || '5',
    trait: raw.trait_gold_name ? raw.trait_gold_name.trim() : '',
    traitId,
    traitIconUrl: traitId
      ? `https://s1.fifaaddict.com/fo4/traits/trait_icon_${traitId}.png?20260720`
      : ''
  };
}

export async function fetchRawFifaPlayers(
  filters: PlayerSearchFilters = {},
  allowTokenRefresh = true
): Promise<FifaAddictRawPlayer[]> {
  const token = await getHandshakeToken();
  const params = buildPlayerSearchParams(filters);
  const queryUrl = `${FIFAADDICT_BASE_URL}/api2?${params.toString()}`;

  try {
    const res = await axios.get<{ db?: FifaAddictRawPlayer[] }>(queryUrl, {
      headers: {
        ...FIFAADDICT_HEADERS,
        'X-ARAIWA': token || ''
      },
      timeout: 12000
    });
    return res.data?.db || [];
  } catch (err) {
    if (axios.isAxiosError(err) && err.response?.status === 401 && allowTokenRefresh) {
      console.warn('⚠️ Token 401 Unauthorized, refreshing handshake token...');
      await getHandshakeToken(true);
      return fetchRawFifaPlayers(filters, false);
    }
    throw err;
  }
}

export async function searchPlayers(filters: PlayerSearchFilters = {}): Promise<Player[]> {
  if (snapshotStore.isLoaded()) {
    return snapshotStore.search({ ...filters, limit: DEFAULT_API_RESULT_LIMIT });
  }

  const {
    cardClass = '',
    pos = '',
    playername = '',
    minOvr,
    maxOvr,
    minSalary,
    maxSalary
  } = filters;

  const cacheKey = JSON.stringify({ cardClass, pos, playername, minOvr, maxOvr, minSalary, maxSalary });
  const cached = cache.get(cacheKey);
  if (cached) {
    return cached;
  }

  try {
    const rawList = await fetchRawFifaPlayers({ cardClass, pos, playername, minSalary, maxSalary });
    const validSeasonsSet = new Set(Object.keys(ovrBonusMap));
    const seasonMetadata = await getSeasonMetadataMaps();

    let players = rawList.map((p) => mapRawFifaPlayer(p, cardClass, seasonMetadata));
    players = players.filter((p) => validSeasonsSet.has(p.season));

    if (minOvr) players = players.filter((p) => p.ovr >= parseInt(String(minOvr), 10));
    if (maxOvr) players = players.filter((p) => p.ovr <= parseInt(String(maxOvr), 10));
    if (minSalary) players = players.filter((p) => p.salary >= parseInt(String(minSalary), 10));
    if (maxSalary) players = players.filter((p) => p.salary <= parseInt(String(maxSalary), 10));

    if (players.length > 0) {
      cache.set(cacheKey, players);
      const cacheTimer = setTimeout(() => cache.delete(cacheKey), 120000);
      cacheTimer.unref?.();
    }

    return players;
  } catch (err) {
    console.error('❌ FIFAaddict API search error:', err instanceof Error ? err.message : err);
    return [];
  }
}
