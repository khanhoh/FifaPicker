import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ENV_READ_PATTERN =
  /(?:^|[\s;|&(])(?:cat|type|get-content|gc|more|less|head|tail)\s+['"]?(?:[^\s'"]*[/\\])?\.env(?:\.(?!example\b)[a-z0-9._-]+)?['"]?(?=$|[\s;|&)])/i;

const ENV_FILE_PATH_PATTERN = /(?:^|[/\\])\.env(?:\.(?!example\b)[a-z0-9._-]+)?$/i;

const DELETE_PATTERN =
  /(?:^|[\s;|&(])(?:rm|del|erase|rmdir|rd|remove-item)\b|git\s+(?:reset\s+--hard|clean\s+-[a-z]*f)/i;

/**
 * Evaluates a run_command CommandLine string against local safety guardrails.
 */
export function evaluateCommand(commandLine) {
  if (typeof commandLine !== 'string' || commandLine.trim().length === 0) {
    return { decision: 'allow' };
  }

  if (ENV_READ_PATTERN.test(commandLine)) {
    return {
      decision: 'deny',
      reason: 'Blocked by safety hook: do not print or read .env secret files directly.',
    };
  }

  if (DELETE_PATTERN.test(commandLine)) {
    return {
      decision: 'force_ask',
      reason: 'Safety hook: confirm a backup copy exists before deleting anything.',
    };
  }

  return { decision: 'allow' };
}

/**
 * Evaluates any guarded PreToolUse toolCall (run_command, read_file, view_file).
 */
export function evaluateToolCall(toolCall) {
  const name = toolCall?.name ?? '';
  const args = toolCall?.args ?? {};

  if (name === 'run_command') {
    return evaluateCommand(args.CommandLine ?? '');
  }

  if (name === 'read_file' || name === 'view_file') {
    const targetPath = args.Path ?? args.path ?? args.AbsolutePath ?? '';
    if (typeof targetPath === 'string' && ENV_FILE_PATH_PATTERN.test(targetPath.trim())) {
      return {
        decision: 'deny',
        reason: 'Blocked by safety hook: do not read .env secret files directly.',
      };
    }
  }

  return { decision: 'allow' };
}

function main() {
  try {
    const raw = fs.readFileSync(0, 'utf8');
    const input = raw.trim() ? JSON.parse(raw) : {};
    process.stdout.write(`${JSON.stringify(evaluateToolCall(input?.toolCall))}\n`);
  } catch {
    process.stdout.write(
      `${JSON.stringify({ decision: 'ask', reason: 'Safety hook could not parse tool input.' })}\n`,
    );
  }
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  main();
}
