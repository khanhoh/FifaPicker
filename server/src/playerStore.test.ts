import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Player } from '../../shared/types';
import { PlayerSnapshotStore } from './playerStore';

function makeSnapshotPlayer(index: number, overrides: Partial<Player> = {}): Player {
  return {
    id: `p-${index}`,
    name: `Player ${index}`,
    pos: 'ST',
    baseOvr: 110,
    bonusOvr: 0,
    ovr: 110,
    maxPlus: 5,
    salary: 20,
    season: '26ts',
    seasonId: 100,
    seasonName: '26 TOTS',
    ...overrides
  };
}

test('PlayerSnapshotStore returns more than 100 results and filters by OVR after bonus without truncation', () => {
  const players = Array.from({ length: 150 }, (_, index) =>
    makeSnapshotPlayer(index, {
      id: `card-${index}`,
      name: index === 149 ? 'Thibaut Courtois' : `Striker ${index}`,
      pos: index === 149 ? 'GK' : 'ST',
      baseOvr: index === 149 ? 115 : 100 + (index % 20),
      salary: index === 149 ? 6 : 25,
      season: 'icontm'
    })
  );

  const store = new PlayerSnapshotStore(players);
  assert.equal(store.isLoaded(), true);

  const allMatches = store.search({ cardClass: 'icontm' });
  assert.equal(allMatches.length, 150);

  const lowSalaryGk = store.search({ pos: 'gk', maxSalary: '6' });
  assert.equal(lowSalaryGk.length, 1);
  assert.equal(lowSalaryGk[0].name, 'Thibaut Courtois');
  assert.ok(lowSalaryGk[0].ovr >= 115);
});

test('PlayerSnapshotStore supports accent-insensitive name search, comma-separated positions, and OVR/salary ranges', () => {
  const players: Player[] = [
    makeSnapshotPlayer(1, { name: 'K. Mbappé', pos: 'ST', baseOvr: 126, salary: 30, season: '26ts' }),
    makeSnapshotPlayer(2, { name: 'L. Messi', pos: 'RW', baseOvr: 124, salary: 29, season: '26ts' }),
    makeSnapshotPlayer(3, { name: 'V. van Dijk', pos: 'CB', baseOvr: 120, salary: 26, season: '25dp' }),
    makeSnapshotPlayer(4, { name: 'Excluded Season', pos: 'CB', baseOvr: 120, salary: 20, season: '25ts' })
  ];
  const store = new PlayerSnapshotStore(players);

  const mbappe = store.search({ playername: 'mbappe' });
  assert.equal(mbappe.length, 1);
  assert.equal(mbappe[0].name, 'K. Mbappé');

  const forwards = store.search({ pos: 'st,rw', minSalary: 29 });
  assert.equal(forwards.length, 2);
  assert.ok(forwards[0].ovr >= forwards[1].ovr);

  const filteredSeason = store.search({ cardClass: '25dp', minOvr: 125, maxOvr: 130 });
  assert.equal(filteredSeason.length, 1);
  assert.equal(filteredSeason[0].name, 'V. van Dijk');
  assert.equal(filteredSeason[0].ovr, 128);

  assert.equal(store.search({ cardClass: '25ts' }).length, 0);
});

test('PlayerSnapshotStore saves and reloads snapshot JSON from disk', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fifa-store-'));
  const filePath = path.join(tmpDir, 'players.json');
  try {
    const sample = [makeSnapshotPlayer(1, { name: 'R. Gullit', pos: 'CAM', baseOvr: 118, season: 'icon' })];
    PlayerSnapshotStore.saveToFile(filePath, sample, { source: 'test' });
    const reloaded = PlayerSnapshotStore.loadFromFile(filePath);
    assert.equal(reloaded.isLoaded(), true);
    assert.equal(reloaded.search({ playername: 'gullit' })[0].name, 'R. Gullit');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
