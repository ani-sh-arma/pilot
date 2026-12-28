# Pilot — Agent Handoff

- **Branch:** `main` (Overhaul Phases 0–4 complete!)
- **Spec:** [docs/specs/pilot-overhaul.md](specs/pilot-overhaul.md)
- **Operating Manual:** [AGENTS.md](../AGENTS.md)

## Verified Status
- `SKIP_ENV_VALIDATION=1 corepack pnpm check` passes (`tsc --noEmit`, `tsc -p convex/tsconfig.json --noEmit`, `eslint . --max-warnings=0`, `prettier --check`, `vitest run`).
- `SKIP_ENV_VALIDATION=1 corepack pnpm build` verified cleanly (Next.js 16 + Tailwind CSS v4 production bundle).

## Required Live Setup (User Action)
`.env` already has Clerk, PostHog, and `UPLOADTHING_TOKEN`. To run `pnpm dev` live, connect Convex & Clerk JWT:
1. Run `npx convex dev` (creates/links Convex deployment and writes `NEXT_PUBLIC_CONVEX_URL` to `.env.local`; set `CONVEX_URL` to the same URL in `.env`).
2. In Clerk Dashboard → **JWT Templates**, create the built-in **Convex** template (named `convex`) and copy its **Issuer URL**, then run:
   `npx convex env set CLERK_JWT_ISSUER_DOMAIN "<issuer-url>"`
3. Generate a random 32+ char secret and set it identically in `.env` (`CONVEX_SERVER_SECRET="..."`) and Convex:
   `npx convex env set CONVEX_SERVER_SECRET "<same-secret>"`

## Next Suggested Tasks
1. Smoke-test all live flows (`pnpm dev` + `npx convex dev`): onboarding, drag-and-drop upload, preview, Markdown editor, share links `/s/[token]`, drag-to-move, trash & restore.
2. Add Playwright E2E smoke tests wired into `.github/workflows/ci.yaml`.
3. Optional: add folder/file detail inspector drawer or version history for inline Markdown documents.

## Key Gotchas
- `pnpm` is invoked via `corepack pnpm` in non-login shells with Node on `PATH`.
- Never trust client-supplied `ownerId`, `fileKey`, or `fileUrl` (see `AGENTS.md` §3).
- `UploadDropzoneOverlay` ignores drags carrying `PILOT_DRAG_MIME` so internal drag-to-move never triggers the file upload overlay.
