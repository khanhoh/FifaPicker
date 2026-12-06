# Architecture Context (`.agents/context/architecture.md`)

## Repo Layout

- Root: `package.json` (`lint`, `typecheck`, `test`, `test:e2e`, `build`, `verify`, `dev` scripts), `eslint.config.mjs`, `playwright.config.ts`, `e2e/` browser tests, `.github/workflows/ci.yml`, `.github/workflows/sync-players.yml`, `render.yaml`, `.env.example`, `start.bat`, `Workbook1.xlsx`, `Workbook1_backup.xlsx`.
- `shared/types.d.ts` — Shared TypeScript domain contracts (`Player`, `DraftState`, `BanState`, `RoomPublicState`, `SessionPayload`, `SeasonOption`, etc.) consumed by both `server/` and `client/`.
- `server/` (`fifa-picker-server`) — Strict TypeScript Express + Socket.io backend (`src/*.ts`, compiled to `dist/`, with `server.js` entry shim so `node server.js` keeps working on Render), Zod input validation (`validation.ts`), rate limiting, CORS allowlist (`ALLOWED_ORIGIN`), local-first player snapshot (`playerStore.ts` + `data/players.json` + `data/seasons.json`), and serves `/logos` + `client/dist`.
- `client/` (`fifa-picker-client`) — Strict TypeScript Vite + React 18 + TailwindCSS SPA (`src/*.ts(x)`), Vitest + Testing Library smoke tests, and offline `/smoke` preview mode.

## Server Modules, Routes & Socket Events (`server/`)

- **Core engines:**
  - `src/roomManager.ts` (`RoomManager`) — 6-char room codes, fixed 4 teams (`AMT`, `NK`, `FFB`, `TAG`), session tokens for `referee`, `team` (captain), and `spectator`, `fillWithBots`, swap/randomize/remove, disconnect/resume, cleanup.
  - `src/draftEngine.ts` (`DraftRoom`, `createEmptyTeam`) — Snake draft state machine: Round 1 (`1R`-`8R`, 11 main players, salary `<= 305`, 1 GK) and Round 2 (`-1R`-`-6R`, 12 subs, 1 GK), exclusive player picks across seasons, compensation rounds, timers.
  - `src/banEngine.ts` (`MatchBanRoom`) — Post-draft pair selection, alternating 5-ban phase, formation/lineup builder, salary cap enforcement, lineup end request & lock state.
  - `src/botRunner.ts` (`BotRunner`, `selectBotDraftPick`, `selectBotBanPick`, `buildBotLineup`) — Automated captain turns for bot-filled slots during draft, ban, and lineup phases.
  - `src/excelParser.ts` (`getAllSeasons`), `src/fifaService.ts` (`searchPlayers`, `getHandshakeToken`), `src/playerStore.ts` (`PlayerSnapshotStore`), `src/seasonMetadata.ts`.
  - `src/persistence/roomStore.ts` (`RoomStore`) — Built-in `node:sqlite` (`DatabaseSync` WAL) room/session persistence across server restarts (`DB_PATH`).
  - `src/integration/socket.test.ts` — Real HTTP + `socket.io-client` end-to-end tests (`npm --prefix server run test:integration`).
- **REST API (`src/http/routes.ts` mounted by `src/server.ts`):**
  - `GET /api/health`
  - `POST /api/rooms`, `GET /api/rooms/:roomCode`, `POST /api/rooms/:roomCode/join`, `POST /api/rooms/:roomCode/watch`, `POST /api/rooms/:roomCode/resume`
  - `GET /api/seasons`, `GET /api/players`
- **Socket.io events (`src/socket/registerHandlers.ts` mounted by `src/server.ts`):**
  - Auth via `socket.handshake.auth.token`; server emits `session_update`, `room_lobby_update`, `draft_state_update`, `ban_state_update`, `pick_rejected`, `action_error`, `session_revoked`, `session_replaced`, `room_exit_ready`; `sweepExpiredRooms` evicts rooms idle past 2h.
  - Referee actions: `start_draft`, `confirm_draft_start`, `pause_draft`, `resume_draft`, `reset_draft`, `manual_next_turn`, `randomize_teams`, `fill_bots`, `destroy_room`, `remove_player`, `setup_ban_phase`, `open_ban_stage`, `restart_ban_selection`, `resolve_lineup_end`.
  - Captain actions: `pick_player`, `swap_team`, `toggle_ban_player`, `request_lineup_end`, `set_lineup_formation`, `set_lineup_player`, `move_lineup_player`, `clear_lineup`, `lock_lineup`.
  - Any authenticated socket: `leave_room`.

## Client Structure (`client/src/`)

- `App.jsx` — Routes `/smoke` to `smoke/SmokeApp.jsx`; otherwise wraps `MainApp` in `DraftProvider` (`RoomGateway` -> `RoomLobby` -> `Header` + `BroadcastBoard` / `PlayerSearchPicker` / `MatchBanView` + modals).
- `context/DraftContext.jsx` — Manages REST room calls, `localStorage` (`fifa_draft_room_session`, `fifa_draft_room_resume`), Socket.io connection, and exposes `DraftPreviewProvider` for `/smoke`.
- `data/` — `formations.js`, `teamOptions.js`.
- `smoke/` — `SmokeApp.jsx`, `smokeFixtures.js`, `smokeRosters.generated.json` (zero-socket UI preview with `?view=...&role=...&team=...&error=...` and test cases `D01`-`L08`).
- `components/` — `BroadcastBoard`, `PlayerSearchPicker` (+ `picker/` subcomponents), `PlayerCard`, `MatchBanView`, `SquadBuilder` (+ `lineup/` subcomponents), `Header`, `RoomGateway`, `RoomLobby`, `RulesModal`, `DraftReadyModal`, `DraftCompleteModal`, `PickErrorModal`, `EnhancementBadge`, `IconFilterDropdown`.
