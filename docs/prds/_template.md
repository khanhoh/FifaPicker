# PRD: <Feature Name>

- **Status:** Draft | Approved | Implemented
- **Owner:** <Name>
- **Updated:** YYYY-MM-DD

## 1. Goal & Problem

- **Problem:** What referee, captain, or spectator pain point exists today?
- **Goal:** What measurable or observable outcome does this change deliver?

## 2. Non-Goals (Out of Scope)

- Explicitly list what we are **not** building in this iteration.

## 3. User Flows

- **Referee:** Step-by-step path and expected state/UI.
- **Captain:** Step-by-step path and turn/permission constraints.
- **Spectator:** Read-only behavior (if applicable).

## 4. App Contract

- **`server/`:** `RoomManager` / `DraftRoom` / `MatchBanRoom` state changes, REST endpoints, and Socket.io events (`requireRole` / payload validation).
- **`client/`:** `DraftContext.jsx` handlers, UI components, and `/smoke` (`SmokeApp.jsx` / `smokeFixtures.js`) coverage.

## 5. Acceptance Criteria (TDD Cases)

- [ ] **Happy path:** Given ..., when ..., then ...
- [ ] **Validation / Role guard:** Given ..., when ..., then reject with `action_error` / `pick_rejected` / `400` / `401`.
- [ ] **Edge case:** Given ..., when ..., then ...

## 6. Open Questions

- Any unresolved product, UX, or tournament-rule decisions to confirm before coding.
