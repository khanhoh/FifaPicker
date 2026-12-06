import test from 'node:test';
import assert from 'node:assert/strict';
import { io as createSocketClient, type Socket } from 'socket.io-client';
import type { BanState, DraftState, RoomPublicState, SessionPayload } from '../../../shared/types';
import { createAppServer } from '../server';

function connectClient(url: string, token: string): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = createSocketClient(url, {
      auth: { token },
      transports: ['websocket'],
      reconnection: false
    });
    const timer = setTimeout(() => reject(new Error('Timed out connecting socket')), 5000);
    socket.once('connect', () => {
      clearTimeout(timer);
      resolve(socket);
    });
    socket.once('connect_error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

function waitForEvent<T>(socket: Socket, event: string, predicate?: (data: T) => boolean, timeoutMs = 6000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error(`Timed out waiting for "${event}"`));
    }, timeoutMs);

    const handler = (data: T) => {
      if (!predicate || predicate(data)) {
        clearTimeout(timer);
        socket.off(event, handler);
        resolve(data);
      }
    };
    socket.on(event, handler);
  });
}

test('Socket.io end-to-end flow: create room, fill bots, draft picks, and guard errors', async () => {
  const instance = createAppServer({ listen: false, botDelayMs: 25 });
  await new Promise<void>((resolve) => instance.server.listen(0, '127.0.0.1', () => resolve()));

  const address = instance.server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  let refereeSocket: Socket | null = null;
  let captainSocket: Socket | null = null;

  try {
    const createRes = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refereeName: 'Int Referee' })
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as { success: boolean; room: RoomPublicState; session: SessionPayload };
    assert.equal(created.success, true);

    const joinRes = await fetch(`${baseUrl}/api/rooms/${created.room.code}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ captainName: 'Human Captain' })
    });
    assert.equal(joinRes.status, 201);
    const joined = (await joinRes.json()) as { success: boolean; room: RoomPublicState; session: SessionPayload };

    refereeSocket = await connectClient(baseUrl, created.session.token);
    captainSocket = await connectClient(baseUrl, joined.session.token);

    // Non-referee cannot fill bots
    const forbiddenPromise = waitForEvent<{ message: string }>(captainSocket, 'action_error');
    captainSocket.emit('fill_bots');
    const forbidden = await forbiddenPromise;
    assert.match(forbidden.message, /Trọng tài/);

    // Referee fills the remaining 3 slots with bots
    const lobbyFullPromise = waitForEvent<RoomPublicState>(
      refereeSocket,
      'room_lobby_update',
      (lobby) => lobby.canStart === true && lobby.players.filter((p) => p.isBot).length === 3
    );
    refereeSocket.emit('fill_bots');
    const fullLobby = await lobbyFullPromise;
    assert.equal(fullLobby.connectedPlayers, 4);

    // Referee prepares & confirms draft start
    const readyPromise = waitForEvent<DraftState>(refereeSocket, 'draft_state_update', (s) => s.status === 'ready');
    refereeSocket.emit('start_draft');
    await readyPromise;

    const draftingPromise = waitForEvent<DraftState>(
      captainSocket,
      'draft_state_update',
      (s) => s.status === 'drafting' && s.currentTeam?.id === joined.session.teamId
    );
    refereeSocket.emit('confirm_draft_start');

    // Whether human goes first or bots go first, wait until it's the human captain's turn
    const turnState = await draftingPromise;
    assert.equal(turnState.status, 'drafting');

    // Invalid Zod pick payload is rejected cleanly
    const rejectedPromise = waitForEvent<{ message: string }>(captainSocket, 'pick_rejected');
    captainSocket.emit('pick_player', { player: { name: '' } });
    const rejected = await rejectedPromise;
    assert.match(rejected.message, /không hợp lệ/i);

    // Valid pick from human captain advances turn and triggers bot auto-picks
    const pickedEventPromise = waitForEvent<{ pick: { name: string } }>(refereeSocket, 'player_picked_event');
    captainSocket.emit('pick_player', {
      player: {
        id: 'integration-human-1',
        name: 'Integration Striker',
        pos: 'ST',
        salary: 22,
        ovr: 124,
        season: '26ts',
        seasonName: '26 TOTS'
      }
    });
    const pickedEvent = await pickedEventPromise;
    assert.equal(pickedEvent.pick.name, 'Integration Striker');

    // Verify ban phase Zod guard rejects same teamAId and teamBId over real socket
    const banErrPromise = waitForEvent<{ message: string }>(refereeSocket, 'action_error');
    refereeSocket.emit('setup_ban_phase', { teamAId: 1, teamBId: 1 });
    const banErr = await banErrPromise;
    assert.match(banErr.message, /2 đội khác nhau/i);

    // Also verify health endpoint over real HTTP
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = (await healthRes.json()) as { success: boolean; runtime: { roomCount: number } };
    assert.equal(healthJson.success, true);
    assert.equal(healthJson.runtime.roomCount, 1);

    // Suppress unused type import warning
    const unused: BanState | null = null;
    assert.equal(unused, null);
  } finally {
    refereeSocket?.disconnect();
    captainSocket?.disconnect();
    await instance.close();
  }
});

test('Socket.io TTL sweep revokes sessions and clears idle rooms', async () => {
  const instance = createAppServer({ listen: false, cleanupIntervalMs: 25, roomIdleTtlMs: 40 });
  await new Promise<void>((resolve) => instance.server.listen(0, '127.0.0.1', () => resolve()));

  const address = instance.server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  let refereeSocket: Socket | null = null;

  try {
    const createRes = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refereeName: 'TTL Referee' })
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as { success: boolean; room: RoomPublicState; session: SessionPayload };

    refereeSocket = await connectClient(baseUrl, created.session.token);
    const revokedPromise = waitForEvent<{ message: string }>(refereeSocket, 'session_revoked');
    const disconnectedPromise = new Promise<void>((resolve) => refereeSocket!.once('disconnect', () => resolve()));

    const revoked = await revokedPromise;
    await disconnectedPromise;

    assert.match(revoked.message, /hết hạn/i);
    assert.equal(instance.roomManager.rooms.size, 0);
  } finally {
    refereeSocket?.disconnect();
    await instance.close();
  }
});
