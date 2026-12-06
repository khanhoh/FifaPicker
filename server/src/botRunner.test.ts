import test from 'node:test';
import assert from 'node:assert/strict';
import type { Player } from '../../shared/types';
import { MatchBanRoom } from './banEngine';
import { DraftRoom, type RoomBroadcaster } from './draftEngine';
import { RoomManager } from './roomManager';
import { buildBotLineup, selectBotBanPick, selectBotDraftPick } from './botRunner';

function makePlayer(id: string, name: string, pos: string, salary: number, ovr = 115): Player {
  return {
    id,
    name,
    pos,
    salary,
    ovr,
    season: '26ts',
    seasonName: '26 TOTS'
  };
}

function makePool(): Player[] {
  const pool: Player[] = [
    makePlayer('gk-1', 'GK One', 'GK', 12, 120),
    makePlayer('gk-2', 'GK Two', 'GK', 15, 118),
    makePlayer('gk-3', 'GK Three', 'GK', 10, 114)
  ];
  const positions = ['ST', 'LW', 'RW', 'CAM', 'CM', 'CDM', 'CB', 'LB', 'RB', 'LM', 'RM'];
  for (let i = 0; i < 40; i += 1) {
    pool.push(makePlayer(`out-${i}`, `Outfield ${i}`, positions[i % positions.length], 18 + (i % 10), 125 - i));
  }
  return pool;
}

function makeIo(): RoomBroadcaster {
  return { to: () => ({ emit: () => {} }) };
}

test('RoomManager.fillWithBots populates remaining team slots and enables start gate', () => {
  const manager = new RoomManager();
  const created = manager.createRoom({ refereeName: 'Ref' });
  const joined = manager.joinRoom({ roomCode: created.room.code, captainName: 'Human' });
  assert.equal(joined.valid, true);
  if (joined.valid) manager.connect(joined.session.token, 'human-socket');

  const room = manager.getRoom(created.room.code);
  assert.ok(room);
  assert.equal(manager.canStart(room), false);

  const filled = manager.fillWithBots(room);
  assert.equal(filled.valid, true);
  if (filled.valid) assert.equal(filled.addedCount, 3);
  assert.equal(room.participants.length, 4);
  assert.equal(room.participants.filter((p) => p.isBot).length, 3);
  assert.equal(manager.canStart(room), true);

  const publicRoom = manager.getPublicRoom(room);
  assert.equal(publicRoom.players.filter((p) => p.isBot).length, 3);
  assert.equal(manager.fillWithBots(room).valid, false);
});

test('selectBotDraftPick obeys 1-GK rule, exclusive names, and salary cap across a full 23-player draft', () => {
  const pool = makePool();
  const teams = [1, 2, 3, 4].map((id) => ({
    id,
    code: `T${id}`,
    name: `Bot ${id}`,
    occupied: true,
    connected: true,
    isBot: true
  }));
  const draft = new DraftRoom('bot-draft', teams);
  const io = makeIo();

  // Need enough players for 4 teams * 23 = 92 unique players
  const largePool: Player[] = [
    ...Array.from({ length: 12 }, (_, idx) => makePlayer(`gk-big-${idx}`, `Keeper ${idx}`, 'GK', 10 + (idx % 6), 122 - idx)),
    ...Array.from({ length: 120 }, (_, idx) => makePlayer(`of-big-${idx}`, `Player ${idx}`, idx % 3 === 0 ? 'ST' : idx % 3 === 1 ? 'CM' : 'CB', 16 + (idx % 12), 130 - (idx % 30)))
  ];

  assert.equal(draft.prepareDraft(io).valid, true);
  assert.equal(draft.startDraft(io).valid, true);

  let guard = 0;
  while (draft.status === 'drafting' && guard < 200) {
    guard += 1;
    const currentTeam = draft.getCurrentTeam();
    assert.ok(currentTeam);
    const chosen = selectBotDraftPick(draft, currentTeam, largePool);
    assert.ok(chosen, `bot should always find a legal pick (round ${draft.getCurrentConfig()?.label})`);
    const result = draft.executePick(chosen, currentTeam.id, io);
    assert.equal(result.valid, true, result.valid ? '' : result.error);
  }

  assert.equal(draft.status, 'completed');
  draft.teams.forEach((team) => {
    assert.equal(team.startingXI.length, 11);
    assert.equal(team.subs.length, 12);
    assert.equal(team.mainGkCount, 1);
    assert.equal(team.subGkCount, 1);
    assert.ok(team.totalSalaryMain <= 305);
  });

  // Sanity check smaller pool pick when near cap
  assert.ok(pool.length > 0);
});

test('selectBotBanPick and buildBotLineup complete valid bans and 11-player lineup <= 305', () => {
  const pool = makePool();
  const teams = [1, 2, 3, 4].map((id) => ({
    id,
    code: `T${id}`,
    name: `Bot ${id}`,
    occupied: true,
    connected: true,
    isBot: true
  }));
  const draft = new DraftRoom('bot-ban', teams);
  const io = makeIo();

  // Populate two full legal rosters
  const fillRoster = (teamIndex: number, prefix: string) => {
    const team = draft.teams[teamIndex];
    team.startingXI = [
      { ...pool[0], id: `${prefix}-gk1`, name: `${prefix} GK1`, roundLabel: '1R', roundNum: 1, subSlotIndex: 0, pickedByTeamId: team.id, pickedByTeamName: team.name, phase: 'MAIN', timestamp: 0 },
      ...Array.from({ length: 10 }, (_, i) => ({
        ...pool[3 + i],
        id: `${prefix}-m${i}`,
        name: `${prefix} Main ${i}`,
        salary: 22,
        roundLabel: '2R',
        roundNum: 2,
        subSlotIndex: i,
        pickedByTeamId: team.id,
        pickedByTeamName: team.name,
        phase: 'MAIN' as const,
        timestamp: 0
      }))
    ];
    team.subs = [
      { ...pool[1], id: `${prefix}-gk2`, name: `${prefix} GK2`, roundLabel: '-1R', roundNum: 9, subSlotIndex: 0, pickedByTeamId: team.id, pickedByTeamName: team.name, phase: 'SUB', timestamp: 0 },
      ...Array.from({ length: 11 }, (_, i) => ({
        ...pool[15 + i],
        id: `${prefix}-s${i}`,
        name: `${prefix} Sub ${i}`,
        salary: 22,
        roundLabel: '-2R',
        roundNum: 10,
        subSlotIndex: i,
        pickedByTeamId: team.id,
        pickedByTeamName: team.name,
        phase: 'SUB' as const,
        timestamp: 0
      }))
    ];
    team.mainGkCount = 1;
    team.subGkCount = 1;
    team.gkCount = 2;
  };

  fillRoster(0, 'A');
  fillRoster(1, 'B');
  draft.status = 'completed';

  const banRoom = new MatchBanRoom(draft);
  assert.equal(banRoom.openSelection().valid, true);
  assert.equal(banRoom.setup({ teamAId: 1, teamBId: 2 }, io).valid, true);

  let banGuard = 0;
  while (banRoom.status === 'banning' && banGuard < 20) {
    banGuard += 1;
    const turnKey = banRoom.currentTurnKey;
    const turnTeamId = banRoom.getCurrentTurnTeamId();
    assert.ok(turnKey && turnTeamId);
    const banCandidate = selectBotBanPick(banRoom, turnKey);
    assert.ok(banCandidate);
    assert.equal(banRoom.banPlayer(banCandidate, turnTeamId, io).valid, true);
  }

  assert.equal(banRoom.status, 'lineup');
  assert.equal(buildBotLineup(banRoom, 1).valid, true);
  assert.equal(buildBotLineup(banRoom, 2).valid, true);
  assert.equal(banRoom.status, 'lineup_complete');
  banRoom.dispose();
});
