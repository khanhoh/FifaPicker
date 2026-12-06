import axios from 'axios';
import fs from 'node:fs';
import path from 'node:path';

const SEASON_METADATA_URL = 'https://open.api.nexon.com/static/fconline/meta/seasonid.json';
const CARD_ASSET_BASE_URL = 'https://ssl.nexon.com/s2/game/fc/online/obt/externalAssets/new/card';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
export const DEFAULT_SEASONS_SNAPSHOT_PATH = path.resolve(__dirname, '../data/seasons.json');

export interface SeasonPresentation {
  seasonId: number | null;
  className: string;
  seasonImg: string;
  assetCode: string;
  cardBackgroundUrl: string;
}

export interface SeasonMetadataMaps {
  byId: Map<number, SeasonPresentation>;
  byAssetCode: Map<string, SeasonPresentation>;
}

export interface NexonSeasonRow {
  seasonId?: number | string;
  className?: string;
  seasonImg?: string;
}

let metadataCache: SeasonMetadataMaps | null = null;
let metadataCacheTime = 0;
let metadataRequest: Promise<SeasonMetadataMaps> | null = null;

export function seasonTagToAssetCode(seasonTag = ''): string {
  const tag = String(seasonTag).trim().toLowerCase();
  const totyMatch = tag.match(/^(\d{2})ty$/);
  if (totyMatch) return `${totyMatch[1]}toty`;

  const nomineeMatch = tag.match(/^(\d{2})tyn$/);
  if (nomineeMatch) return `${nomineeMatch[1]}totn`;

  const totsMatch = tag.match(/^(\d{2})ts$/);
  if (totsMatch) return `${totsMatch[1]}tots`;

  return tag;
}

export function getAssetCodeFromUrl(url = ''): string {
  const match = String(url).match(/\/([^/?]+)\.png(?:\?|$)/i);
  return match ? match[1].toLowerCase() : '';
}

export function buildCardBackgroundUrl(assetCode = ''): string {
  return assetCode ? `${CARD_ASSET_BASE_URL}/${assetCode}.png` : '';
}

export function buildMetadataMaps(rows: NexonSeasonRow[] = []): SeasonMetadataMaps {
  const byId = new Map<number, SeasonPresentation>();
  const byAssetCode = new Map<string, SeasonPresentation>();

  rows.forEach((row) => {
    const assetCode = getAssetCodeFromUrl(row.seasonImg);
    const normalized: SeasonPresentation = {
      seasonId: Number(row.seasonId),
      className: row.className || '',
      seasonImg: row.seasonImg || '',
      assetCode,
      cardBackgroundUrl: buildCardBackgroundUrl(assetCode)
    };

    if (normalized.seasonId) byId.set(normalized.seasonId, normalized);
    if (assetCode) byAssetCode.set(assetCode, normalized);
  });

  return { byId, byAssetCode };
}

function loadSeasonsSnapshotRows(filePath: string = DEFAULT_SEASONS_SNAPSHOT_PATH): NexonSeasonRow[] {
  if (!fs.existsSync(filePath)) return [];
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as NexonSeasonRow[] | { rows?: NexonSeasonRow[] };
    return Array.isArray(parsed) ? parsed : Array.isArray(parsed.rows) ? parsed.rows : [];
  } catch {
    return [];
  }
}

export function saveSeasonsSnapshotRows(rows: NexonSeasonRow[], filePath: string = DEFAULT_SEASONS_SNAPSHOT_PATH): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(rows), 'utf8');
}

export async function getSeasonMetadataMaps(forceRefresh = false): Promise<SeasonMetadataMaps> {
  const now = Date.now();
  if (!forceRefresh && metadataCache && now - metadataCacheTime < CACHE_TTL_MS) {
    return metadataCache;
  }
  if (!forceRefresh && metadataRequest) return metadataRequest;

  if (!forceRefresh) {
    const snapshotRows = loadSeasonsSnapshotRows();
    if (snapshotRows.length > 0 && !metadataCache) {
      metadataCache = buildMetadataMaps(snapshotRows);
      metadataCacheTime = now;
      return metadataCache;
    }
  }

  metadataRequest = axios
    .get<NexonSeasonRow[]>(SEASON_METADATA_URL, { timeout: 10000 })
    .then((response) => {
      const rows = Array.isArray(response.data) ? response.data : [];
      metadataCache = buildMetadataMaps(rows);
      metadataCacheTime = Date.now();
      return metadataCache;
    })
    .catch((error: unknown) => {
      console.error('Failed to load official FC Online season metadata:', error instanceof Error ? error.message : error);
      if (metadataCache) return metadataCache;
      const snapshotRows = loadSeasonsSnapshotRows();
      return buildMetadataMaps(snapshotRows);
    })
    .finally(() => {
      metadataRequest = null;
    });

  return metadataRequest;
}

export function getFallbackPresentation(seasonTag = ''): SeasonPresentation {
  const assetCode = seasonTagToAssetCode(seasonTag);
  return {
    seasonId: null,
    className: String(seasonTag).toUpperCase(),
    seasonImg: assetCode
      ? `https://ssl.nexon.com/s2/game/fc/online/obt/externalAssets/new/season/${assetCode}.png`
      : '',
    assetCode,
    cardBackgroundUrl: buildCardBackgroundUrl(assetCode)
  };
}
