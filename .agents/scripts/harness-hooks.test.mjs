import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { evaluateCommand, evaluateToolCall } from './safety-guard.mjs';
import {
  clearDirtyFlag,
  evaluateStop,
  getStateFilePath,
  isTrackableWorkspaceEdit,
  recordEdit,
} from './verify-gate.mjs';

const tempStateIds = [];

afterEach(() => {
  while (tempStateIds.length > 0) {
    const id = tempStateIds.pop();
    const stateFile = getStateFilePath(id);
    if (fs.existsSync(stateFile)) {
      fs.unlinkSync(stateFile);
    }
  }
});

describe('safety-guard', () => {
  it('denies reading .env files via run_command while allowing .env.example', () => {
    assert.equal(evaluateCommand('cat .env').decision, 'deny');
    assert.equal(evaluateCommand('Get-Content server/.env').decision, 'deny');
    assert.equal(evaluateCommand('type .env.local').decision, 'deny');
    assert.deepEqual(evaluateCommand('cat .env.example'), { decision: 'allow' });
  });

  it('requires confirmation on destructive delete or git reset commands', () => {
    assert.equal(evaluateCommand('rm -rf dist').decision, 'force_ask');
    assert.equal(evaluateCommand('git reset --hard HEAD').decision, 'force_ask');
    assert.deepEqual(evaluateCommand('npm.cmd --prefix server test'), { decision: 'allow' });
  });

  it('denies reading .env secret files via read_file or view_file tool calls', () => {
    assert.equal(
      evaluateToolCall({
        name: 'read_file',
        args: { Path: 'c:/Users/khanh/.gemini/antigravity/scratch/FifaPicker/server/.env' },
      }).decision,
      'deny',
    );

    assert.equal(
      evaluateToolCall({
        name: 'read_file',
        args: { Path: 'c:/Users/khanh/.gemini/antigravity/scratch/FifaPicker/.env.production' },
      }).decision,
      'deny',
    );

    assert.deepEqual(
      evaluateToolCall({
        name: 'read_file',
        args: { Path: 'c:/Users/khanh/.gemini/antigravity/scratch/FifaPicker/.env.example' },
      }),
      { decision: 'allow' },
    );

    assert.deepEqual(
      evaluateToolCall({
        name: 'read_file',
        args: { Path: 'c:/Users/khanh/.gemini/antigravity/scratch/FifaPicker/package.json' },
      }),
      { decision: 'allow' },
    );
  });
});

describe('verify-gate', () => {
  it('tracks only workspace code/config edits outside ignored dirs', () => {
    const cwd = path.resolve('c:/Users/khanh/.gemini/antigravity/scratch/FifaPicker');
    assert.equal(isTrackableWorkspaceEdit(path.join(cwd, 'server/draftEngine.js'), cwd), true);
    assert.equal(isTrackableWorkspaceEdit(path.join(cwd, 'client/src/App.jsx'), cwd), true);
    assert.equal(isTrackableWorkspaceEdit(path.join(cwd, '.agents/hooks.json'), cwd), false);
    assert.equal(isTrackableWorkspaceEdit(path.join(os.tmpdir(), 'notes.md'), cwd), false);
  });

  it('allows stop when no edits were recorded or when continuationActive is true', () => {
    const id = `test-conv-${Date.now()}-clean`;
    tempStateIds.push(id);

    assert.deepEqual(
      evaluateStop(
        {
          conversationId: id,
          terminationReason: 'NO_TOOL_CALL',
          continuationActive: false,
          cwd: process.cwd(),
        },
        () => ({ ok: false, output: 'should not run' }),
      ),
      {},
    );

    recordEdit({
      conversationId: id,
      cwd: process.cwd(),
      toolCall: { name: 'edit_file', args: { Path: path.resolve('server/draftEngine.js') } },
    });

    assert.deepEqual(
      evaluateStop(
        {
          conversationId: id,
          terminationReason: 'NO_TOOL_CALL',
          continuationActive: true,
          cwd: process.cwd(),
        },
        () => ({ ok: false, output: 'should not run on continuation' }),
      ),
      {},
    );
  });

  it('blocks stop when verification fails after an edit, and clears dirty flag when checks pass', () => {
    const id = `test-conv-${Date.now()}-dirty`;
    tempStateIds.push(id);

    recordEdit({
      conversationId: id,
      cwd: process.cwd(),
      toolCall: { name: 'write_file', args: { Path: path.resolve('client/src/App.jsx') } },
    });

    const failed = evaluateStop(
      {
        conversationId: id,
        terminationReason: 'NO_TOOL_CALL',
        continuationActive: false,
        cwd: process.cwd(),
      },
      () => ({ ok: false, output: 'server test failed' }),
    );
    assert.equal(failed.decision, 'continue');
    assert.ok(failed.reason.includes('server test failed'));

    const passed = evaluateStop(
      {
        conversationId: id,
        terminationReason: 'NO_TOOL_CALL',
        continuationActive: false,
        cwd: process.cwd(),
      },
      () => ({ ok: true, output: '' }),
    );
    assert.deepEqual(passed, {});
    assert.equal(fs.existsSync(getStateFilePath(id)), false);

    clearDirtyFlag(id);
  });
});
