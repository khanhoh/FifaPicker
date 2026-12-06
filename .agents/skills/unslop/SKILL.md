---
name: unslop
description: >-
  Audit and refactor frontend UI, layouts, and CSS in client/ to remove generic
  visual clutter and restore clean, intentional esports broadcast UI. Use when
  asked to unslop the UI, clean up layouts, review frontend design, or polish
  pages and components.
---

# UI Unslop

Audit `client/src/` components, smoke views, and CSS for generic clutter while preserving `FifaPicker`'s high-contrast esports broadcast aesthetic.

## What to Strip

- **Fake flair:** Remove unrequested gradients, decorative glow blobs, glassmorphism blurs, and gratuitous hover animations beyond the intentional broadcast neon indicators.
- **Badge & pill noise:** Cut redundant status badges, decorative emojis in headings/buttons, and tags that repeat nearby text.
- **Box overload:** Flatten card-inside-card nesting and drop redundant borders/shadows when spacing and alignment separate content cleanly.
- **Filler copy:** Trim repetitive helper text and keep UI copy crisp and consistent.

## Project Guardrails (`client/`)

1. **Audit first:** Read target files in `client/src/components/`, `client/src/smoke/`, `client/src/index.css`, and `client/tailwind.config.js` before proposing changes.
2. **Reuse theme tokens:** Prefer existing Tailwind colors (`neon.*`, `fifa.*`), `.font-digital`, and utility classes in `client/src/index.css` over one-off styles or adding CSS libraries.
3. **Verify `/smoke` parity:** Check affected screens via `/smoke` (`SmokeApp.jsx`) and ensure `npm.cmd --prefix client run build` succeeds after edits.
