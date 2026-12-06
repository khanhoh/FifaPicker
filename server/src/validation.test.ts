import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createRoomSchema,
  joinRoomSchema,
  parseAllowedOrigins,
  playerQuerySchema,
  socketSetupBanSchema,
  socketSwapTeamSchema
} from './validation';

test('REST validation schemas normalize and reject invalid payloads', () => {
  assert.deepEqual(createRoomSchema.parse({ refereeName: '  Minh  ' }), { refereeName: 'Minh' });
  assert.equal(joinRoomSchema.safeParse({ captainName: 'A'.repeat(40) }).success, false);
  assert.equal(joinRoomSchema.safeParse({ captainName: '' }).success, false);

  const query = playerQuerySchema.parse({ class: '26ts', minOvr: '120', maxSalary: '30' });
  assert.equal(query.cardClass, '26ts');
  assert.equal(query.minOvr, '120');
  assert.equal(query.maxSalary, '30');
  assert.equal(playerQuerySchema.safeParse({ minOvr: 'abc' }).success, false);
});

test('Socket validation schemas guard team IDs and ban pairing inputs', () => {
  assert.equal(socketSwapTeamSchema.safeParse({ targetTeamId: 2 }).success, true);
  assert.equal(socketSwapTeamSchema.safeParse({ targetTeamId: 9 }).success, false);
  assert.equal(socketSetupBanSchema.safeParse({ teamAId: 1, teamBId: 1 }).success, false);
  assert.equal(socketSetupBanSchema.safeParse({ teamAId: 1, teamBId: 2 }).success, true);
});

test('parseAllowedOrigins merges env origins and keeps localhost defaults only outside production', () => {
  const prod = parseAllowedOrigins('https://fifapicker.onrender.com, https://custom.example.com/', true);
  assert.deepEqual(prod, ['https://fifapicker.onrender.com', 'https://custom.example.com']);

  const dev = parseAllowedOrigins(undefined, false);
  assert.ok(dev.includes('http://localhost:3000'));
  assert.ok(dev.includes('http://localhost:5000'));

  const prodFallback = parseAllowedOrigins(undefined, true);
  assert.deepEqual(prodFallback, ['https://fifapicker.onrender.com']);
});
