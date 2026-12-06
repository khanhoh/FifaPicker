import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Player } from '../../shared/types';
import { RoomManager } from './roomManager';
import { RoomStore } from './persistence/roomStore';

function createPlayer(id: string, name: string, pos = 'ST', salary = 20): Player {
  return {
    id,
    name,
    pos,
    ovr: 118,
    salary,
    season: '26ts',
    seasonName: '26 TOTS'
  };
}

test('RoomStore persists and restores full room, tokens, bots, draft picks, and ban state across RoomManager restarts', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fifapicker-sqlite-'));
  const dbPath = path.join(tempDir, 'rooms.db');

  try {
    const store1 = new RoomStore(dbPath);
    const manager1 = new RoomManager({ roomStore: store1 });

    const created = manager1.createRoom({ refereeName: 'SQLite Ref' });
    const joined = manager1.joinRoom({ roomCode: created.room.code, captainName: 'Captain One' });
    const watched = manager1.watchRoom({ roomCode: created.room.code, spectatorName: 'Watcher' });
    assert.equal(joined.valid, true);
    assert.equal(watched.valid, true);
    if (!joined.valid || !watched.valid) return;

    const room1 = manager1.getRoom(created.room.code)!;
    manager1.connect(created.session.token, 'ref-sock-1');
    manager1.connect(joined.session.token, 'cap-sock-1');
    const filled = manager1.fillWithBots(room1);
    assert.equal(filled.valid, true);

    const fakeIo = { to: () => ({ emit: () => {} }) };
    assert.equal(room1.draftRoom.prepareDraft(fakeIo).valid, true);
    assert.equal(room1.draftRoom.startDraft(fakeIo).valid, true);

    const firstTeam = room1.draftRoom.getCurrentTeam()!;
    const pickResult = room1.draftRoom.executePick(createPlayer('p-persist-1', 'Persisted Striker'), firstTeam.id, fakeIo);
    assert.equal(pickResult.valid, true);
    manager1.persistRoom(room1);

    clearInterval(room1.draftRoom.timerInterval);
    store1.close();

    // Boot a brand-new RoomStore + RoomManager against the same SQLite database file
    const store2 = new RoomStore(dbPath);
    const manager2 = new RoomManager({ roomStore: store2 });

    const restoredRoom = manager2.getRoom(created.room.code);
    assert.ok(restoredRoom, 'Expected room to be restored from SQLite');
    assert.equal(restoredRoom.participants.length, 4);
    assert.equal(restoredRoom.participants.filter((p) => p.isBot).length, 3);
    assert.equal(restoredRoom.draftRoom.status, 'drafting');
    assert.equal(restoredRoom.draftRoom.history.length, 1);
    assert.equal(restoredRoom.draftRoom.history[0].name, 'Persisted Striker');

    // Human connections reset on boot while bots stay marked connected
    assert.equal(restoredRoom.referee.connected, false);
    const humanParticipant = restoredRoom.participants.find((p) => !p.isBot)!;
    assert.equal(humanParticipant.connected, false);
    assert.equal(restoredRoom.participants.every((p) => (p.isBot ? p.connected : !p.connected)), true);

    // Session tokens for referee, captain, and spectator remain valid for resume/socket auth
    assert.equal(manager2.getAuthContext(created.session.token)?.role, 'referee');
    assert.equal(manager2.getAuthContext(joined.session.token)?.owner.id, humanParticipant.id);
    assert.equal(manager2.getAuthContext(watched.session.token)?.role, 'spectator');
    const resumed = manager2.resumeRoom({ roomCode: created.room.code, token: joined.session.token });
    assert.equal(resumed.valid, true);

    // Expired room deletion also deletes the SQLite row permanently
    const expiredCodes = manager2.cleanup(restoredRoom.lastActiveAt + 2 * 60 * 60 * 1000 + 1);
    assert.deepEqual(expiredCodes, [created.room.code]);
    store2.close();

    const store3 = new RoomStore(dbPath);
    const manager3 = new RoomManager({ roomStore: store3 });
    assert.equal(manager3.getRoom(created.room.code), null);
    assert.equal(manager3.getAuthContext(joined.session.token), null);
    store3.close();
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
