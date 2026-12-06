# Project Guidelines (`AGENTS.md`)

## Project & Stack

- **App:** FC Online Realtime Draft Picker (`FifaPicker`) — realtime 4-team snake draft, exclusive player pick, match ban phase, and lineup builder for FC Online Pro League.
- **Stack:** Strict TypeScript across React 18 + Vite + TailwindCSS (`client/`), Node.js Express + Socket.io + `xlsx` + FIFAaddict API (`server/`), and shared domain contracts (`shared/types.d.ts`), plus fixture-backed `/smoke` preview (`client/src/smoke/`) and Vitest smoke tests.

## Commands

- **Install deps:** `npm.cmd install`, `npm.cmd --prefix server install`, and `npm.cmd --prefix client install` (run outside sandbox if network is blocked)
- **Dev:** `npm.cmd run dev` (or `npm.cmd run server` on `:5000` and `npm.cmd run client` on `:3000`, or `start.bat` on Windows)
- **Checks (`verify`):** `npm.cmd run verify` (runs `lint`, `typecheck`, `test`, `build`)
- **Server build & tests:** `npm.cmd --prefix server run build` (`tsc` -> `server/dist/`, shimmed by `server/server.js`) and `npm.cmd --prefix server test` (`tsx --test`)
- **Client build & tests:** `npm.cmd --prefix client run build` and `npm.cmd --prefix client test` (`vitest run`)
- **Harness tests:** `node --test .agents/scripts/harness-hooks.test.mjs`
- **Smoke preview:** `http://localhost:3000/smoke` (regenerate rosters with `npm.cmd --prefix server run smoke:players`)
- **Player snapshot sync:** `npm.cmd --prefix server run sync:players` (writes `server/data/players.json` and `server/data/seasons.json`)

## Memory & Context Protocol

- **Read first:** Check `.agents/context/memory.md` before planning, debugging, or running environment commands, and read `.agents/context/architecture.md` for routes, Socket.io events, and repo map.
- **PRDs:** Feature specs live in `docs/prds/` (copy `docs/prds/_template.md` or use the `write-prd` skill) and define acceptance criteria before coding.
- **Remember memory:** When you hit a new quirk, fix a tricky bug, or get corrected on a rule/preference, **ask the user before saving it** concisely to `.agents/context/memory.md` (facts/experiences) or `.agents/rules/` (permanent rules). Never duplicate entries and never store secrets.

## Split Rules & Hooks

- [engineering.md](./.agents/rules/engineering.md) — Monolith, DRY, TDD, verification proof.
- [server.md](./.agents/rules/server.md) — Rules scoped to `server/` (room/draft/ban engines, Socket.io auth, tests).
- [client.md](./.agents/rules/client.md) — Rules scoped to `client/` (DraftContext, `/smoke` parity, Tailwind theme).
- [hooks.json](./.agents/hooks.json) — `PreToolUse` safety guard (`.env` block on shell/file reads + delete confirmation), `PostToolUse` edit tracker, and `Stop` verification gate.
- Global personal rules (`~/.gemini/config/rules/`): `safety.md` and `voice.md`.
