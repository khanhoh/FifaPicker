import test from 'node:test';
import assert from 'node:assert/strict';
import type { DraftStatus, PickRecord } from '../../shared/types';
import { MatchBanRoom, getFormationSlots, FORMATIONS, type BanDraftRoomView } from './banEngine';

function makePlayer(prefix: string, number: number, pos: string, salary = 20): PickRecord {
  return {
    id: `${prefix}-${number}`,
    name: `${prefix} Player ${number}`,
    pos,
    salary,
    ovr: 120,
    season: 'TEST',
    avatarUrl: '',
    roundLabel: '1R',
    roundNum: 1,
    subSlotIndex: number,
    pickedByTeamId: 1,
    pickedByTeamName: 'Team A',
    phase: number <= 11 ? 'MAIN' : 'SUB',
    timestamp: Date.now()
  };
}

function makeRoster(prefix: string): PickRecord[] {
  return [
    makePlayer(prefix, 1, 'GK', 15),
    makePlayer(prefix, 2, 'GK', 16),
    makePlayer(prefix, 3, 'ST'),
    makePlayer(prefix, 4, 'LW'),
    makePlayer(prefix, 5, 'RW'),
    makePlayer(prefix, 6, 'CF'),
    makePlayer(prefix, 7, 'CAM'),
    makePlayer(prefix, 8, 'CM'),
    makePlayer(prefix, 9, 'CDM'),
    makePlayer(prefix, 10, 'LM'),
    makePlayer(prefix, 11, 'RM'),
    makePlayer(prefix, 12, 'CB'),
    makePlayer(prefix, 13, 'LB'),
    makePlayer(prefix, 14, 'RB'),
    makePlayer(prefix, 15, 'LWB'),
    makePlayer(prefix, 16, 'RWB'),
    ...Array.from({ length: 7 }, (_, index) => makePlayer(prefix, 17 + index, index < 3 ? 'CM' : 'CB'))
  ];
}

function makeDraftRoom(status: DraftStatus = 'completed'): BanDraftRoomView & { rosters: PickRecord[][] } {
  const rosters = ['A', 'B', 'C', 'D'].map(makeRoster);
  return {
    roomId: 'ban-test',
    status,
    teams: rosters.map((roster, index) => ({
      id: index + 1,
      code: String.fromCharCode(65 + index),
      name: `Team ${String.fromCharCode(65 + index)}`,
      startingXI: roster.slice(0, 11),
      subs: roster.slice(11)
    })),
    rosters
  };
}

function makeRoom() {
  const draftRoom = makeDraftRoom();
  const room = new MatchBanRoom(draftRoom);
  assert.equal(room.openSelection().valid, true);
  assert.equal(room.setup({ teamAId: 1, teamBId: 2 }).valid, true);
  return { room, rosterA: draftRoom.rosters[0], rosterB: draftRoom.rosters[1] };
}

function finishBans(room: MatchBanRoom, rosterA: PickRecord[], rosterB: PickRecord[]): void {
  const teamAChoices = [rosterB[2], rosterB[6], rosterB[11], rosterB[3], rosterB[7]];
  const teamBChoices = [rosterA[2], rosterA[6], rosterA[11], rosterA[3], rosterA[7]];
  for (let index = 0; index < 5; index += 1) {
    assert.equal(room.banPlayer(teamAChoices[index], 1).valid, true);
    assert.equal(room.banPlayer(teamBChoices[index], 2).valid, true);
  }
  assert.equal(room.status, 'lineup');
}

function fillLineup(room: MatchBanRoom, teamId: number, roster: PickRecord[], bannedPlayers: Array<{ id: string | number }>): void {
  const bannedIds = new Set(bannedPlayers.map((player) => String(player.id)));
  const slots = getFormationSlots('4231');
  const gk = roster.find((player) => player.pos === 'GK' && !bannedIds.has(String(player.id)));
  const outfield = roster.filter((player) => player.pos !== 'GK' && !bannedIds.has(String(player.id))).slice(0, 10);
  const gkSlot = slots.find((slot) => slot.position === 'GK');
  assert.ok(gk && gkSlot);
  assert.equal(room.setLineupPlayer(teamId, gkSlot.id, gk.id).valid, true);
  slots.filter((slot) => slot.position !== 'GK').forEach((slot, index) => {
    assert.equal(room.setLineupPlayer(teamId, slot.id, outfield[index].id).valid, true);
  });
}

test('every supported formation contains exactly eleven players and one goalkeeper', () => {
  Object.keys(FORMATIONS).forEach((formationId) => {
    const slots = getFormationSlots(formationId);
    assert.equal(slots.length, 11, `${formationId} must contain exactly 11 slots`);
    assert.equal(slots.filter((slot) => slot.position === 'GK').length, 1, `${formationId} must contain exactly one GK`);
  });

  const formation4231 = getFormationSlots('4231');
  assert.equal(formation4231.filter((slot) => slot.position === 'CDM').length, 2, '4231 must use two CDMs');
  const formation4213 = getFormationSlots('4213');
  assert.equal(formation4213.filter((slot) => slot.position === 'CAM').length, 1, '4213 must include its CAM line');
  ['5212', '523', '532', '541'].forEach((formationId) => {
    const defenders = getFormationSlots(formationId).filter((slot) => ['LWB', 'LCB', 'CB', 'RCB', 'RWB'].includes(slot.position));
    assert.equal(defenders.length, 5, `${formationId} must keep all five defenders on the back line`);
  });
});

test('ban selection cannot open before all four teams complete draft', () => {
  const room = new MatchBanRoom(makeDraftRoom('drafting'));
  assert.equal(room.openSelection().valid, false);
  assert.equal(room.status, 'idle');
});

test('an active ban stage cannot be reset by opening pair selection again', () => {
  const { room } = makeRoom();
  assert.equal(room.openSelection().valid, false);
  assert.equal(room.status, 'banning');
});

test('ban turns alternate immediately and lineup stays inaccessible until both teams ban five', () => {
  const { room, rosterA, rosterB } = makeRoom();
  assert.equal(room.currentTurnKey, 'teamA');
  assert.equal(room.banPlayer(rosterA[2], 2).valid, false, 'team B cannot act on team A turn');
  assert.equal(room.setLineupFormation(1, '433').valid, false);

  assert.equal(room.banPlayer(rosterB[2], 1).valid, true);
  assert.equal(room.currentTurnKey, 'teamB');
  assert.equal(room.banPlayer(rosterA[2], 2).valid, true);
  assert.equal(room.currentTurnKey, 'teamA');
});

test('server rejects forged players, goalkeepers, duplicate irreversible bans and a third player in one line', () => {
  const { room, rosterA, rosterB } = makeRoom();
  assert.equal(room.banPlayer(makePlayer('FORGED', 1, 'ST'), 1).valid, false);
  assert.equal(room.banPlayer(rosterB[0], 1).valid, false);

  assert.equal(room.banPlayer(rosterB[2], 1).valid, true);
  assert.equal(room.banPlayer(rosterA[2], 2).valid, true);
  assert.equal(room.banPlayer(rosterB[3], 1).valid, true);
  assert.equal(room.banPlayer(rosterA[3], 2).valid, true);
  assert.equal(room.banPlayer(rosterB[4], 1).valid, false, 'third forward must be rejected');
  assert.equal(room.banPlayer(rosterB[2], 1).valid, false, 'a confirmed ban cannot be toggled off');
});

test('server rejects banned lineup players and invalid goalkeeper slots', () => {
  const { room, rosterA, rosterB } = makeRoom();
  finishBans(room, rosterA, rosterB);
  const slots = getFormationSlots('4231');
  const gkSlot = slots.find((slot) => slot.position === 'GK');
  const stSlot = slots.find((slot) => slot.position === 'ST');
  assert.ok(gkSlot && stSlot);
  assert.equal(room.setLineupPlayer(1, stSlot.id, rosterA[2].id).valid, false, 'banned player must be unavailable');
  assert.equal(room.setLineupPlayer(1, stSlot.id, rosterA[0].id).valid, false, 'GK cannot play outfield');
  assert.equal(room.setLineupPlayer(1, gkSlot.id, rosterA[4].id).valid, false, 'outfield player cannot fill GK');
});

test('moving a player keeps it unique and formation changes preserve selected players', () => {
  const { room, rosterA, rosterB } = makeRoom();
  finishBans(room, rosterA, rosterB);
  const slots = getFormationSlots('4231').filter((slot) => slot.position !== 'GK');
  assert.equal(room.setLineupPlayer(1, slots[0].id, rosterA[4].id).valid, true);
  assert.equal(room.setLineupPlayer(1, slots[1].id, rosterA[4].id).valid, true);
  assert.equal(room.getState().lineups.teamA?.playerCount, 1);
  assert.equal(room.setLineupFormation(1, '433').valid, true);
  assert.equal(room.getState().lineups.teamA?.playerCount, 1);
});

test('drag-style moves swap occupied outfield slots and protect the goalkeeper slot', () => {
  const { room, rosterA, rosterB } = makeRoom();
  finishBans(room, rosterA, rosterB);
  const slots = getFormationSlots('4231');
  const outfieldSlots = slots.filter((slot) => slot.position !== 'GK');
  const gkSlot = slots.find((slot) => slot.position === 'GK');
  assert.ok(gkSlot);

  assert.equal(room.setLineupPlayer(1, outfieldSlots[0].id, rosterA[4].id).valid, true);
  assert.equal(room.setLineupPlayer(1, outfieldSlots[1].id, rosterA[5].id).valid, true);
  assert.equal(room.moveLineupPlayer(1, outfieldSlots[0].id, outfieldSlots[1].id).valid, true);
  assert.equal(room.lineups.teamA.slots[outfieldSlots[0].id]?.id, rosterA[5].id);
  assert.equal(room.lineups.teamA.slots[outfieldSlots[1].id]?.id, rosterA[4].id);

  assert.equal(room.setLineupPlayer(1, gkSlot.id, rosterA[0].id).valid, true);
  assert.equal(room.moveLineupPlayer(1, gkSlot.id, outfieldSlots[0].id).valid, false);
});

test('salary cap is enforced for every lineup edit', () => {
  const { room, rosterA, rosterB } = makeRoom();
  finishBans(room, rosterA, rosterB);
  const expensive = rosterA[22];
  expensive.salary = 306;
  const outfieldSlot = getFormationSlots('4231').find((slot) => slot.position !== 'GK');
  assert.ok(outfieldSlot);
  const result = room.setLineupPlayer(1, outfieldSlot.id, expensive.id);
  assert.equal(result.valid, false);
  if (!result.valid) assert.match(result.error, /305/);
});

test('a participating captain sees only their lineup until locking, then becomes a read-only observer', () => {
  const { room, rosterA, rosterB } = makeRoom();
  finishBans(room, rosterA, rosterB);
  fillLineup(room, 1, rosterA, room.currentBans.teamB);

  const editingState = room.getStateForViewer('team', 1);
  assert.ok(editingState.lineups.teamA);
  assert.equal(editingState.lineups.teamB, undefined);

  assert.equal(room.lockLineup(1).valid, true);
  const lockedState = room.getStateForViewer('team', 1);
  assert.ok(lockedState.lineups.teamA && lockedState.lineups.teamB);
  const openSlot = getFormationSlots('4231').find((slot) => slot.position !== 'GK');
  assert.ok(openSlot);
  assert.equal(room.setLineupPlayer(1, openSlot.id, rosterA[4].id).valid, false);
  assert.equal(room.setLineupPlayer(2, openSlot.id, rosterB[4].id).valid, true, 'opponent can keep arranging');

  const captainOutsideMatch = room.getStateForViewer('team', 3);
  assert.ok(captainOutsideMatch.lineups.teamA && captainOutsideMatch.lineups.teamB);

  const refereeState = room.getStateForViewer('referee', null);
  const spectatorState = room.getStateForViewer('spectator', null);
  assert.ok(refereeState.lineups.teamA && refereeState.lineups.teamB);
  assert.ok(spectatorState.lineups.teamA && spectatorState.lineups.teamB);
});

test('lineup end request freezes only the requesting team until referee resolves it', () => {
  const { room, rosterA, rosterB } = makeRoom();
  finishBans(room, rosterA, rosterB);
  const outfieldSlots = getFormationSlots('4231').filter((slot) => slot.position !== 'GK');
  assert.equal(room.setLineupPlayer(1, outfieldSlots[0].id, rosterA[4].id).valid, true);

  const request = room.requestLineupEnd(1);
  assert.equal(request.valid, true);
  assert.equal(room.status, 'lineup');
  assert.equal(room.lineups.teamA.ended, true);
  assert.equal(room.getStateForViewer('team', 1).lineups.teamB !== undefined, true);
  assert.equal(room.setLineupPlayer(1, outfieldSlots[1].id, rosterA[5].id).valid, false);
  assert.equal(room.setLineupPlayer(2, outfieldSlots[0].id, rosterB[4].id).valid, true);

  assert.equal(room.resolveLineupEndRequest(1, 'resume').valid, true);
  assert.equal(room.getState().lineups.teamA?.playerCount, 1, 'resume keeps the current lineup');
  assert.equal(room.setLineupPlayer(1, outfieldSlots[1].id, rosterA[5].id).valid, true);
  assert.equal(room.requestLineupEnd(1).valid, true);
  assert.equal(room.resolveLineupEndRequest(1, 'reset').valid, true);
  assert.equal(room.lineups.teamA.ended, false);
  assert.equal(room.getState().lineupEndRequests.teamA, null);
  assert.equal(room.getState().lineups.teamA?.playerCount, 0);
  assert.equal(room.getState().lineups.teamB?.playerCount, 1, 'opponent lineup is preserved');
});

test('referee can end an incomplete lineup and return to pair selection', () => {
  const { room, rosterA, rosterB } = makeRoom();
  finishBans(room, rosterA, rosterB);

  fillLineup(room, 1, rosterA, room.currentBans.teamB);
  assert.equal(room.lockLineup(1).valid, true);
  assert.equal(room.restartBanSelection().valid, true);
  assert.equal(room.gameHistory[1].lineupForcedEnd, true);
  assert.equal(room.gameHistory[1].lineups?.teamA?.locked, true);
  assert.equal(room.gameHistory[1].lineups?.teamB?.locked, false);
  assert.equal(room.currentGame, 2);
  assert.equal(room.status, 'selecting');
});

test('a completed lineup is archived as a normal end before the next pairing', () => {
  const { room, rosterA, rosterB } = makeRoom();
  finishBans(room, rosterA, rosterB);
  fillLineup(room, 1, rosterA, room.currentBans.teamB);
  fillLineup(room, 2, rosterB, room.currentBans.teamA);
  assert.equal(room.lockLineup(1).valid, true);
  assert.equal(room.lockLineup(2).valid, true);
  assert.equal(room.status, 'lineup_complete');

  assert.equal(room.restartBanSelection().valid, true);
  assert.equal(room.gameHistory[1].lineupForcedEnd, false);
  assert.equal(room.status, 'selecting');
});
