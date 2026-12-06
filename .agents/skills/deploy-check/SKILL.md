---
name: deploy-check
description: >-
  Run pre-release verification for the FifaPicker Express server and Vite React
  client build. Use when the user asks to prepare a release, verify build/test
  readiness, or deploy.
---

# Deploy Check

Verify tests, production client bundle, and data/secret hygiene before releasing `FifaPicker`.

## Steps

1. **Run full local checks (PowerShell):**
   - `node --test .agents/scripts/harness-hooks.test.mjs`
   - `npm.cmd --prefix server test`
   - `npm.cmd --prefix client run build`
2. **Check production static serving:** Confirm `client/dist/` builds cleanly so `server/server.js` can serve the bundled SPA alongside `/api/*`, `/logos/*`, and Socket.io.
3. **Check data & secrets hygiene:** Confirm `.env` files are gitignored, no tokens/credentials are hardcoded, and `Workbook1_backup.xlsx` has not been altered unintentionally.
4. **Show release/deploy plan first:** Per global `safety.md`, show exact push/deploy commands and target environment to the user for approval before pushing or deploying.
