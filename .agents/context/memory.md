# Agent Memory (`.agents/context/memory.md`)

> Short log of repo-specific facts, environment quirks, and past fixes. Keep entries concise, date them, cap around ~60 lines (prune fixed/stale entries, promote permanent rules to `.agents/rules/`), and never store secrets.

## Environment & Tooling Quirks

- **[2026-12-05] Windows PowerShell execution policy:** Running `npm` / `npx` can hit `npm.ps1` execution policy blocks. Use `npm.cmd` / `npx.cmd` in PowerShell commands.
- **[2026-12-05] Windows PowerShell 5.1 chaining:** `&&` is invalid in PowerShell 5.1; use `; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE };` when chaining commands.
- **[2026-12-05] Networked `npm install`:** Installing npm packages fails inside the isolated sandbox; run `npm.cmd --prefix server install` / `npm.cmd --prefix client install` outside the sandbox (`BypassSandbox: true`), and run tests/builds inside the sandbox.
- **[2026-12-05] Fresh clone `node_modules`:** Neither `server/node_modules` nor `client/node_modules` is committed; TypeScript suites (`tsx --test`, `vitest run`) and Vite/TS builds require dependencies installed first.
- **[2026-12-05] Sandbox port binding & integration tests:** Windows sandbox blocks `127.0.0.1` TCP loopback connections (`EACCES`) and isolates listening ports from the host browser. Keep unit tests in `server/src/*.test.ts` socket-free for `npm test`, and run `npm.cmd --prefix server run test:integration` or live dev servers (`npm.cmd run dev`) with `BypassSandbox: true`.
