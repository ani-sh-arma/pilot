# Pilot — Agent Handoff

- **Branch:** `main` (Phase 0 complete; ready for Phase 1)
- **Spec:** [docs/specs/pilot-overhaul.md](specs/pilot-overhaul.md)
- **Operating Manual:** [AGENTS.md](../AGENTS.md)

## Verified Status
- `SKIP_ENV_VALIDATION=1 corepack pnpm check` passes (`typecheck`, `typecheck:convex`, `lint --max-warnings=0`, `format:check`, `vitest`).
- All Phase 0 security hotfixes, `/api/v1/*` removal, Tailwind CSS v4 upgrade, and agent repo hygiene are complete.

## Pending Manual User Setup (for Live Deploy / Phase 1 R2)
1. **Clerk + Convex Auth:** Create Clerk JWT template named `convex`; set `CLERK_JWT_ISSUER_DOMAIN` and `CONVEX_SERVER_SECRET` in Convex env (`npx convex env set ...`), and set matching `CONVEX_SERVER_SECRET` in `.env`.
2. **Cloudflare R2:** Enable R2 in Cloudflare dashboard (card required, free tier: 10 GB storage, 1M Class A, 10M Class B, $0 egress), create private bucket, add CORS policy for app origins, generate Object Read & Write API token, and add `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME` to `.env`.

## Next 3 Tasks (Phase 1)
1. Migrate `convex/schema.ts` & functions from numeric `counters` IDs to native `Id<"folders">` / `Id<"files">` and add `isStarred`, `isTrashed`, `searchIndex`, `shareLinks`, `users`, and `documents`.
2. Wire `ConvexProviderWithClerk` + `preloadQuery`/`usePreloadedQuery` + `useMutation` to replace `router.refresh()` loops.
3. Implement Cloudflare R2 presigned PUT/GET upload & download pipeline + 30-day Trash purge cron, then remove UploadThing.

## Key Gotchas
- `pnpm` is invoked via `corepack pnpm` in non-login shells where `~/.nvm/.../bin` is added to `PATH`.
- `convex/_generated/*` is committed for offline typechecking; run `npx convex dev` once connected to regenerate.
- Never trust client-supplied `ownerId`, `fileKey`, or `fileUrl` (see `AGENTS.md` §3).
