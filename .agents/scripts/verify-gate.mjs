import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const TRACKED_EXTENSIONS = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.json',
  '.jsonc',
  '.css',
  '.html',
  '.yml',
  '.yaml',
]);

const IGNORED_SEGMENTS = new Set(['.agents', 'node_modules', 'dist', 'build']);

export function getStateFilePath(conversationId = 'default') {
  const safeId = String(conversationId).replace(/[^a-zA-Z0-9_-]/g, '_');
  return path.join(os.tmpdir(), `fifapicker-harness-dirty-${safeId}.json`);
}

export function isTrackableWorkspaceEdit(targetPath, cwd) {
  if (typeof targetPath !== 'string' || !targetPath.trim() || typeof cwd !== 'string' || !cwd) {
    return false;
  }

  const resolvedTarget = path.resolve(cwd, targetPath);
  const resolvedCwd = path.resolve(cwd);
  const relative = path.relative(resolvedCwd, resolvedTarget);

  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    return false;
  }

  const segments = relative.split(path.sep);
  if (segments.some((seg) => IGNORED_SEGMENTS.has(seg))) {
    return false;
  }

  return TRACKED_EXTENSIONS.has(path.extname(resolvedTarget).toLowerCase());
}

export function recordEdit(payload) {
  const conversationId = payload?.conversationId;
  const cwd = payload?.cwd ?? payload?.workspacePaths?.[0] ?? '';
  const args = payload?.toolCall?.args ?? {};
  const targetPath = args.Path ?? args.path ?? args.TargetFile ?? '';

  if (!payload?.error && isTrackableWorkspaceEdit(targetPath, cwd)) {
    fs.writeFileSync(
      getStateFilePath(conversationId),
      JSON.stringify({ dirty: true, updatedAt: Date.now() }),
      'utf8',
    );
  }

  return {};
}

export function clearDirtyFlag(conversationId) {
  const stateFile = getStateFilePath(conversationId);
  if (fs.existsSync(stateFile)) {
    fs.unlinkSync(stateFile);
  }
}

function formatFailure(label, result) {
  const combined = `${result.stdout ?? ''}\n${result.stderr ?? ''}`.trim();
  const snippet = combined.length > 800 ? `${combined.slice(0, 800)}...` : combined;
  return `\`${label}\` failed:\n${snippet || `exit code ${result.status}`}`;
}

function defaultRunChecks(cwd) {
  const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const rootNodeModules = fs.existsSync(path.join(cwd, 'node_modules'));
  const serverNodeModules = fs.existsSync(path.join(cwd, 'server', 'node_modules'));
  const clientNodeModules = fs.existsSync(path.join(cwd, 'client', 'node_modules'));

  const harnessRes = spawnSync(
    process.execPath,
    ['--test', '.agents/scripts/harness-hooks.test.mjs'],
    { cwd, encoding: 'utf8' },
  );
  if (harnessRes.status !== 0) {
    return { ok: false, output: formatFailure('node --test .agents/scripts/harness-hooks.test.mjs', harnessRes) };
  }

  if (rootNodeModules) {
    const lintRes = spawnSync(npmCmd, ['run', 'lint'], {
      cwd,
      encoding: 'utf8',
      shell: process.platform === 'win32',
    });
    if (lintRes.status !== 0) {
      return { ok: false, output: formatFailure('npm run lint', lintRes) };
    }
  }

  if (serverNodeModules) {
    for (const args of [
      ['--prefix', 'server', 'run', 'typecheck'],
      ['--prefix', 'server', 'test'],
    ]) {
      const res = spawnSync(npmCmd, args, {
        cwd,
        encoding: 'utf8',
        shell: process.platform === 'win32',
      });
      if (res.status !== 0) {
        return { ok: false, output: formatFailure(`npm ${args.join(' ')}`, res) };
      }
    }
  }

  if (clientNodeModules) {
    for (const args of [
      ['--prefix', 'client', 'run', 'typecheck'],
      ['--prefix', 'client', 'test'],
    ]) {
      const res = spawnSync(npmCmd, args, {
        cwd,
        encoding: 'utf8',
        shell: process.platform === 'win32',
      });
      if (res.status !== 0) {
        return { ok: false, output: formatFailure(`npm ${args.join(' ')}`, res) };
      }
    }
  }

  return { ok: true, output: '' };
}

export function evaluateStop(payload, runChecks = defaultRunChecks) {
  if (payload?.terminationReason !== 'NO_TOOL_CALL' || payload?.continuationActive) {
    return {};
  }

  const conversationId = payload?.conversationId;
  const stateFile = getStateFilePath(conversationId);
  if (!fs.existsSync(stateFile)) {
    return {};
  }

  const cwd = payload?.cwd ?? payload?.workspacePaths?.[0] ?? process.cwd();
  const checkResult = runChecks(cwd);
  if (!checkResult.ok) {
    return {
      decision: 'continue',
      reason: `Harness verification gate failed after workspace edits. Fix these errors before finishing:\n${checkResult.output}`,
    };
  }

  clearDirtyFlag(conversationId);
  return {};
}

function main() {
  const modeArg = process.argv.find((arg) => arg.startsWith('--mode='));
  const mode = modeArg ? modeArg.slice('--mode='.length) : 'stop';

  try {
    const raw = fs.readFileSync(0, 'utf8');
    const payload = raw.trim() ? JSON.parse(raw) : {};
    const out = mode === 'post-edit' ? recordEdit(payload) : evaluateStop(payload);
    process.stdout.write(`${JSON.stringify(out)}\n`);
  } catch {
    process.stdout.write('{}\n');
  }
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  main();
}
