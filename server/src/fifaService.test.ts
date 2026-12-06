import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSalaryRange, buildPlayerSearchParams, FIFAADDICT_BASE_URL } from './fifaService';

test('salary range follows FIFAaddict fp query format', () => {
  assert.equal(buildSalaryRange('', '6'), '0-6');
  assert.equal(buildSalaryRange('5', '6'), '5-6');
  assert.equal(buildSalaryRange('6', ''), '6');
  assert.equal(buildSalaryRange('7', '6'), '');
});

test('goalkeeper max salary is applied upstream before the 100-result cap', () => {
  const params = buildPlayerSearchParams({ pos: 'gk', maxSalary: '6' });
  assert.equal(params.get('pos'), 'gk');
  assert.equal(params.get('fp'), '0-6');
  assert.ok(params.get('class')?.includes('live'));
});

test('uses en.fifaaddict.com as the upstream API host', () => {
  assert.equal(FIFAADDICT_BASE_URL, 'https://en.fifaaddict.com');
});
