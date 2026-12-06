---
trigger: always_on
---

# Engineering & Workflow Rules

## Architecture & Code Standards

- **Monolith & DRY:** Keep the project structured cleanly across `server/` and `client/`. Extract shared helpers instead of duplicating logic.
- **Reuse before writing:** Check existing repo helpers (`shared/types.d.ts`, `roomManager.ts`, `draftEngine.ts`, `banEngine.ts`, `botRunner.ts`, `DraftContext.tsx`) -> Node/Web stdlib or native HTML -> already-installed packages before writing new code or adding dependencies.
- **Simplicity & surgical diffs:** Write the minimum code that solves the problem—no speculative abstractions or unrequested features. Touch only what the task needs, leave unrelated code/comments untouched, and clean up only your own mess.
- **Idiomatic stack:** Follow strict TypeScript Node/Express/Socket.io + Zod patterns in `server/` (`src/*.ts`, entry shim `server.js`) and strict TypeScript React 18/Vite/TailwindCSS patterns in `client/` (`src/*.ts(x)`).
- **Do it properly:** If a fix feels hacky, redo it the right way. Never leave loose threads.
- **Keep it tidy:** Keep `Workbook1_backup.xlsx` untouched and workspace files organized.

## Workflow

1. **State assumptions:** Don't guess silently on ambiguous requirements—state assumptions, ask first, and push back if a simpler path exists.
2. **Plan first:** For anything bigger than a quick fix, show a short plan before writing code.
3. **Test-first (TDD):** Write failing `tsx --test` (or Vitest) cases before implementing features or fixes, then implement against those tests.
4. **Check lint, typecheck, build & tests:** Run `npm.cmd run verify` (covers ESLint, server + client `tsc --noEmit`, unit tests, client Vitest, harness tests, and builds) plus `npm.cmd --prefix server run test:integration` (`BypassSandbox: true` on Windows) and fix all issues.
5. **Prove it works:** Never say something is done without showing observed proof (exact commands run, test results, build output, and any skipped checks with why).
