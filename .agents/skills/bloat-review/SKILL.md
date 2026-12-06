---
name: bloat-review
description: >-
  Review a git diff, PR, or recent edits for over-engineering, duplicate logic,
  unneeded dependencies, and missing tests. Use when the user asks to review
  code, review a diff, or check for bloat.
---

# Bloat Review

Inspect the current changes (`git diff` or changed files) and report only concrete issues.

## Checklist

1. **Reuse & dependencies:** Flag new helpers or packages that duplicate existing repo utilities (`server/roomManager.js`, `server/draftEngine.js`, `server/banEngine.js`, `client/src/context/DraftContext.jsx`), Node/Web stdlib, or already-installed deps.
2. **Speculative code:** Flag single-use abstractions, unused options/props, dead code, or unrequested features.
3. **Surgical scope:** Flag drive-by edits or deleted comments outside the requested task.
4. **Tests & checks:** Verify changed behavior has matching `node --test` coverage (`server/*.test.js`), keeps `/smoke` fixtures aligned when UI state changes, and passes `npm.cmd --prefix client run build` plus `node --test .agents/scripts/harness-hooks.test.mjs`.

## Output Format

- Short bullets grouped by file with line numbers.
- Plain English: state what to cut or simplify, or say cleanly if the diff looks tight.
