import axios from 'axios';
import type { Player } from '../../../shared/types';
import { getAllSeasons, ovrBonusMap } from '../excelParser';
import { fetchRawFifaPlayers, mapRawFifaPlayer } from '../fifaService';
import { DEFAULT_PLAYERS_SNAPSHOT_PATH, PlayerSnapshotStore } from '../playerStore';
import {
  buildMetadataMaps,
  saveSeasonsSnapshotRows,
  type NexonSeasonRow,
  type SeasonMetadataMaps
} from '../seasonMetadata';

const POSITION_GROUPS = [
  ['gk'],
  ['cb', 'lb', 'rb', 'lwb', 'rwb'],
  ['cam', 'cm', 'cdm', 'lm', 'rm'],
  ['st', 'cf', 'lw', 'rw']
];

const SALARY_BANDS: Array<[number, number]> = [
  [0, 12],
  [13, 17],
  [18, 21],
  [22, 25],
  [26, 30],
  [31, 99]
];

const REQUEST_DELAY_MS = 80;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchSeasonRowsWithSplit(
  seasonId: string,
  positions: string[],
  seasonMetadata: SeasonMetadataMaps,
  byId: Map<string, Player>
): Promise<number> {
  await sleep(REQUEST_DELAY_MS);
  const raw = await fetchRawFifaPlayers({ cardClass: seasonId, pos: positions.join(',') });
  let requests = 1;

  if (raw.length >= 100 && positions.length > 1) {
    for (const singlePos of positions) {
      requests += await fetchSeasonRowsWithSplit(seasonId, [singlePos], seasonMetadata, byId);
    }
    return requests;
  }

  if (raw.length >= 100 && positions.length === 1) {
    for (const [minSalary, maxSalary] of SALARY_BANDS) {
      await sleep(REQUEST_DELAY_MS);
      const bandRaw = await fetchRawFifaPlayers({
        cardClass: seasonId,
        pos: positions[0],
        minSalary,
        maxSalary
      });
      requests += 1;
      for (const item of bandRaw) {
        const mapped = mapRawFifaPlayer(item, seasonId, seasonMetadata);
        byId.set(String(mapped.id), mapped);
      }
    }
    return requests;
  }

  for (const item of raw) {
    const mapped = mapRawFifaPlayer(item, seasonId, seasonMetadata);
    byId.set(String(mapped.id), mapped);
  }
  return requests;
}

async function main(): Promise<void> {
  const seasons = getAllSeasons();
  const validSeasons = new Set(Object.keys(ovrBonusMap));
  console.log(`🔄 Syncing ${seasons.length} configured seasons from en.fifaaddict.com...`);

  const nexonRes = await axios.get<NexonSeasonRow[]>(
    'https://open.api.nexon.com/static/fconline/meta/seasonid.json',
    { timeout: 15000 }
  );
  const seasonRows = Array.isArray(nexonRes.data) ? nexonRes.data : [];
  saveSeasonsSnapshotRows(seasonRows);
  const seasonMetadata = buildMetadataMaps(seasonRows);
  console.log(`✅ Saved ${seasonRows.length} season metadata rows`);

  const byId = new Map<string, Player>();
  let totalRequests = 0;

  for (let idx = 0; idx < seasons.length; idx += 1) {
    const season = seasons[idx];
    for (const group of POSITION_GROUPS) {
      totalRequests += await fetchSeasonRowsWithSplit(season.id, group, seasonMetadata, byId);
    }
    if ((idx + 1) % 10 === 0 || idx === seasons.length - 1) {
      console.log(`   Progress: ${idx + 1}/${seasons.length} seasons (${byId.size} unique cards, ${totalRequests} requests)`);
    }
  }

  const players = Array.from(byId.values())
    .filter((p) => validSeasons.has(p.season))
    .sort((a, b) => b.ovr - a.ovr || a.salary - b.salary || a.name.localeCompare(b.name, 'vi'));

  const saved = PlayerSnapshotStore.saveToFile(DEFAULT_PLAYERS_SNAPSHOT_PATH, players, {
    source: 'https://en.fifaaddict.com'
  });
  console.log(`🎉 Saved ${saved.count} unique players to ${DEFAULT_PLAYERS_SNAPSHOT_PATH}`);
}

main().catch((error: unknown) => {
  console.error('❌ Player sync failed:', error);
  process.exit(1);
});
