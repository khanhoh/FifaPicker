---
name: write-prd
description: >-
  Draft or update a Product Requirements Document (PRD) in docs/prds/ before
  writing feature code. Use when the user asks for a PRD, feature spec, or
  requirements doc.
---

# Write PRD

Create tight, testable specs in `docs/prds/<slug>.md` that plug directly into this project's TDD and harness workflow.

## Steps

1. **Read repo context first:** Inspect `.agents/context/architecture.md` and `docs/prds/_template.md` so the spec matches existing engines (`RoomManager`, `DraftRoom`, `MatchBanRoom`), Socket.io events, and `DraftContext`.
2. **Clarify before guessing:** If scope, roles (`referee`, `team`, `spectator`), or draft/ban rules are ambiguous, ask concise questions first (or recommend `/grill-me` for interactive alignment).
3. **Draft `docs/prds/<slug>.md`:** Copy `docs/prds/_template.md` and fill every section:
   - Keep **Non-Goals** explicit so implementation stays surgical.
   - Map changes across `server/` (engines + `server.js` events) -> `client/` (`DraftContext.jsx`, components, and `/smoke` fixtures).
   - Write **Acceptance Criteria** as concrete `Given / When / Then` statements that map 1-to-1 to `node --test` cases and `/smoke` cases.
4. **Stop before coding:** Present the PRD draft and open questions for user approval. Do not modify application code until the user signs off.
5. **Hand off to TDD:** Once approved, turn Acceptance Criteria into failing `node --test` cases first (`.agents/rules/engineering.md`), implement the minimum code, and verify tests and `client` build pass.
