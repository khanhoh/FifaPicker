import test from 'node:test';
import assert from 'node:assert/strict';
import type { DraftPhase, DraftTeam, PickRecord, Player } from '../../shared/types';
import { DraftRoom, type RoomBroadcaster } from './draftEngine';

function makePlayer(id: string, pos = 'ST', salary = 10): Player {
  return {
    id,
    name: `Player ${id}`,
    pos,
    salary,
    season: 'TEST',
    seasonName: 'Test',
    ovr: 100
  };
}

function makeRoom(): DraftRoom {
  const teams = [1, 2, 3, 4].map((id) => ({
    id,
    code: `T${id}`,
    name: `Team ${id}`,
    occupied: true,
    connected: true
  }));
  return new DraftRoom('draft-test', teams);
}

function fillPhase(team: DraftTeam, phase: DraftPhase, count: number, gkCount: number, prefix: string): void {
  const players: PickRecord[] = Array.from({ length: count }, (_, index) => ({
    ...makePlayer(`${prefix}-${index}`, index < gkCount ? 'GK' : 'ST'),
    roundLabel: phase === 'MAIN' ? '1R' : '-1R',
    roundNum: phase === 'MAIN' ? 1 : 9,
    subSlotIndex: index,
    pickedByTeamId: team.id,
    pickedByTeamName: team.name,
    phase,
    timestamp: Date.now()
  }));
  if (phase === 'MAIN') {
    team.startingXI = players;
    team.mainGkCount = gkCount;
  } else {
    team.subs = players;
    team.subGkCount = gkCount;
  }
  team.gkCount = (team.mainGkCount || 0) + (team.subGkCount || 0);
}

function makeIo(): RoomBroadcaster & { events: Array<{ event: string; payload: unknown }> } {
  const events: Array<{ event: string; payload: unknown }> = [];
  return {
    events,
    to: () => ({ emit: (event: string, payload: unknown) => events.push({ event, payload }) })
  };
}

test('main and substitute phases each allow exactly one goalkeeper', () => {
  const room = makeRoom();
  const team = room.teams[0];
  room.status = 'drafting';
  room.currentRoundIdx = 0;

  fillPhase(team, 'MAIN', 1, 1, 'main-with-gk');
  const secondMainGk = room.validatePick(makePlayer('second-main-gk', 'GK'), 1);
  assert.equal(secondMainGk.valid, false);
  if (!secondMainGk.valid) assert.match(secondMainGk.error, /đúng 1 Thủ môn/);

  fillPhase(team, 'MAIN', 10, 0, 'main-no-gk');
  const lastMainSt = room.validatePick(makePlayer('last-main-st', 'ST'), 1);
  assert.equal(lastMainSt.valid, false);
  if (!lastMainSt.valid) assert.match(lastMainSt.error, /bắt buộc.*Thủ môn/);
  assert.equal(room.validatePick(makePlayer('last-main-gk', 'GK'), 1).valid, true);

  room.currentRoundIdx = 8;
  fillPhase(team, 'SUB', 1, 1, 'sub-with-gk');
  const secondSubGk = room.validatePick(makePlayer('second-sub-gk', 'GK'), 1);
  assert.equal(secondSubGk.valid, false);
  if (!secondSubGk.valid) assert.match(secondSubGk.error, /đúng 1 Thủ môn/);

  fillPhase(team, 'SUB', 11, 0, 'sub-no-gk');
  const lastSubSt = room.validatePick(makePlayer('last-sub-st', 'ST'), 1);
  assert.equal(lastSubSt.valid, false);
  if (!lastSubSt.valid) assert.match(lastSubSt.error, /bắt buộc.*Thủ môn/);
  assert.equal(room.validatePick(makePlayer('last-sub-gk', 'GK'), 1).valid, true);
});

test('draft preparation does not start the timer until the referee confirms', () => {
  const room = makeRoom();
  const io = makeIo();

  assert.equal(room.prepareDraft(io).valid, true);
  assert.equal(room.status, 'ready');
  assert.equal(room.timerInterval, undefined);
  assert.equal(room.nextTurn(io).valid, false, 'manual next must not bypass referee confirmation');
  assert.equal(room.timerInterval, undefined);
  assert.equal(room.startDraft(io).valid, true);
  assert.equal(room.status, 'drafting');
  assert.ok(room.timerInterval);
  clearInterval(room.timerInterval);
});

test('substitute round 5 starts with Team 1 after Team 1 finishes round 4', () => {
  const room = makeRoom();
  const io = makeIo();
  room.status = 'drafting';
  room.currentRoundIdx = 11; // -4R, reverse: Team 4 -> Team 1.
  room.currentTeamTurnIdx = 3; // Team 1 is finishing the round.

  assert.equal(room.getCurrentTeam()?.id, 1);
  room.nextTurn(io);
  assert.equal(room.currentRoundIdx, 12);
  assert.equal(room.getCurrentTeam()?.id, 1);
  clearInterval(room.timerInterval);
});

test('compensation freezes the original missing count instead of shrinking after one pick', () => {
  const room = makeRoom();
  const io = makeIo();
  room.status = 'drafting';
  room.currentRoundIdx = 7;
  room.currentTeamTurnIdx = 0; // 8R is reverse, so Team 4 picks first.
  room.teams.forEach((team, index) => fillPhase(team, 'MAIN', index === 3 ? 9 : 11, 1, `main-${team.id}`));

  room.startTurnTimer(io);
  assert.equal(room.getCurrentTeam()?.id, 4);
  assert.equal(room.turnPickTarget, 2);
  assert.equal(room.timeLeft, 60);

  assert.equal(room.executePick(makePlayer('comp-main-1'), 4, io).valid, true);
  assert.equal(room.picksInCurrentTurn, 1);
  assert.equal(room.turnPickTarget, 2);
  assert.equal(room.currentRoundIdx, 7);
  assert.equal(room.getCurrentTeam()?.id, 4);

  assert.equal(room.executePick(makePlayer('comp-main-2'), 4, io).valid, true);
  assert.equal(room.currentRoundIdx, 8, 'only advance to substitutes after every main squad has 11 players');
  clearInterval(room.timerInterval);
});

test('compensation repeats until all teams have 23 players and one goalkeeper per phase', () => {
  const room = makeRoom();
  const io = makeIo();
  room.status = 'drafting';
  room.currentRoundIdx = 13;
  room.currentTeamTurnIdx = 0;
  room.teams.forEach((team) => {
    fillPhase(team, 'MAIN', 11, 1, `main-${team.id}`);
    fillPhase(team, 'SUB', team.id === 1 ? 10 : 12, 1, `sub-${team.id}`);
  });

  room.startTurnTimer(io);
  assert.equal(room.turnPickTarget, 2);
  assert.equal(room.executePick(makePlayer('comp-sub-1'), 1, io).valid, true);
  assert.equal(room.picksInCurrentTurn, 1);

  room.nextTurn(io); // Simulate missing the second pick before time expires.
  assert.equal(room.currentRoundIdx, 13, 'substitute compensation must repeat while a team is incomplete');
  assert.equal(room.getCurrentTeam()?.id, 1);
  assert.equal(room.turnPickTarget, 1, 'the next compensation turn must match the one remaining slot');

  assert.equal(room.executePick(makePlayer('comp-sub-2'), 1, io).valid, true);
  assert.equal(room.status, 'completed');
  room.teams.forEach((team) => {
    assert.equal(team.startingXI.length, 11);
    assert.equal(team.subs.length, 12);
    assert.equal(team.mainGkCount, 1);
    assert.equal(team.subGkCount, 1);
  });
});
