---
trigger: glob
globs: **/server/**
---

# Server Rules (`server/`)

- **Keep domain logic testable and socket-free:** Put room, draft, ban/lineup, and bot decision logic in `src/roomManager.ts`, `src/draftEngine.ts`, `src/banEngine.ts`, and `src/botRunner.ts`—not inline inside `src/server.ts` handlers—so `src/*.test.ts` unit suites run fast without binding sockets. Keep real Socket.io loopback tests in `src/integration/*.test.ts` (`test:integration`).
- **Server owns auth & input validation:** Gate all Socket.io mutations through `requireRole` / `getSocketContext` using server-issued session tokens (`roomManager.getAuthContext`), and validate REST/Socket payloads with `src/validation.ts` Zod schemas. Never trust client-supplied `teamId` or `role`.
- **Upstream FIFAaddict & local snapshot:** Fetch upstream data from `https://en.fifaaddict.com` (`src/fifaService.ts`) and keep local snapshot fallback/filtering via `src/playerStore.ts` (`data/players.json`, `data/seasons.json`).
- **Enforce tournament invariants:** Preserve exclusive player picks across card seasons, Round 1 salary cap (`<= 305`), exactly 1 GK per phase (main and substitute), and server-authoritative timers/turn order.
- **Keep `server.js` entry shim valid:** Preserve `server.js` delegating to `./dist/server.js` so `node server.js` works after `npm --prefix server run build`.
- **Protect data & backup files:** Do not modify `Workbook1_backup.xlsx`; treat `Workbook1.xlsx` as the source workbook parsed by `src/excelParser.ts`.
- **Never leak secrets or tokens:** Never log session tokens or `.env` values.
