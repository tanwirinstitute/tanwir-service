<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Admin app structure

Before changing anything in `admin/`, read `admin/ARCHITECTURE.md`. Every feature is split into a UI layer (`<Feature>Client.tsx`, `_components/`) and a function layer (`_lib/use<Feature>.ts` hooks, `_lib/<feature>.ts` pure functions). Feature-specific code stays in the feature folder; anything used by two or more features moves to `src/components` / `src/lib` (or `packages/shared` when another app needs it). Avoid `useEffect` and needless `useState`: derive with `useMemo`, keep filters in the URL.

# No comments

Never write comments in code or config (no line, block, JSDoc, JSX or CSS comments). Express intent through naming, small functions and types.
