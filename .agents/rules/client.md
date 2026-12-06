---
trigger: glob
globs: **/client/**
---

# Client Rules (`client/`)

- **Browser-safe code only:** Do not import Node-only modules (`fs`, `path`, `xlsx`, `http`) inside `client/` components or utilities.
- **Keep Socket.io & REST centralized:** Route room REST requests, session `localStorage` persistence, and Socket.io events through `src/context/DraftContext.tsx`.
- **Maintain `/smoke` & Vitest parity:** When changing shared UI components, `DraftContext.tsx` expectations, or draft/ban/lineup states, keep `src/smoke/SmokeApp.tsx`, `src/smoke/smokeFixtures.ts`, and `src/smoke/SmokeApp.test.tsx` aligned with exact `shared/types.d.ts` shapes.
- **Split large views & isolate `react-refresh` helpers:** Break large feature views into focused subcomponents (`components/picker/`, `components/lineup/`) and place non-component helpers/constants in `.ts` files (`pickerUtils.ts`, `lineupUtils.ts`) so ESLint `react-refresh/only-export-components` passes with zero warnings.
- **Theme consistency:** Reuse existing Tailwind tokens (`neon.*`, `fifa.*`, `font-digital`) in `tailwind.config.js` and utilities in `src/index.css` instead of introducing another CSS framework.
