# Pilot Overhaul Specification

> Living architecture and product overhaul spec for autonomous agent execution.
> Last updated: 2026-12-28

## Confirmed Decisions

1. **Storage:** Stay on **UploadThing** (hardened with strict ownership checks, authoritative key deletion, folder/trash blob cleanup, and per-user 2 GB storage quota tracking in Convex). Storage operations live behind `src/server/storage.ts` so swapping to R2/S3 later is isolated.
2. **REST API:** `/api/v1/*` removed (Convex + Server Actions cover all app flows).
3. **Styling:** Upgraded to **Tailwind CSS v4** (CSS-first `@theme inline` in `src/styles/globals.css`, `tw-animate-css`, Radix `src/components/ui/*` primitives, `next-themes`, `sonner`).
4. **Repo Hygiene:** Agent-first workflow anchored by `AGENTS.md`, `SKIP_ENV_VALIDATION=1 pnpm check` (Next.js + Convex typecheck, zero-warning ESLint, Prettier, Vitest + `convex-test`), hardened GitHub Actions CI, and `docs/handoff.md`.

---

## Phase Status

- [x] **Phase 0 — Security Hotfixes, Tailwind v4 & Agent Repo Hygiene**
- [x] **Phase 1 — Native Convex Architecture, Sharing, Trash, Inline Docs & Tests**
  - Replaced legacy `counters`/numeric IDs with native `Id<"folders">`, `Id<"files">`, and `shareLinks` (with `by_owner*` + `search_name` indexes).
  - Implemented full auth-enforced Convex queries/mutations: folder contents & breadcrumbs, recent, starred, trash/restore/empty, 30-day scheduled purge cron, 2 GB storage usage meter, global search, inline `.md`/`.txt` documents, and scoped share links (`/s/[token]`).
  - Added `ConvexProviderWithClerk`, `src/server/storage.ts`, and `convex/drive.test.ts` (`convex-test` integration suite).
- [x] **Phase 2 — Design System & Modern Workspace Shell**
  - Built Tailwind v4 light/dark design tokens, `.prose-pilot` Markdown typography, and 18 Radix/cmdk/Sonner primitives in `src/components/ui/`.
  - Built persistent `(drive)/layout.tsx` App Shell: collapsible sidebar + mobile sheet, live Storage Meter, sticky header with breadcrumb drop targets, instant `Cmd+K` Command Palette, full-window Upload Dropzone overlay + Upload Progress Tray, and redesigned `(home)` marketing & `/sign-in` pages.
- [x] **Phase 3 — Core Cloud Drive Features**
  - Built List & Grid views, sorting & category filtering, image thumbnails, extension-aware icons, inline/menu rename, folder tree Move dialog, Trash & Restore, and `/recent`, `/starred`, `/shared`, `/trash` routes.
  - Built in-app File Previewer (images with zoom, PDF iframe, audio/video, Markdown/raw toggle, `←`/`→` keyboard nav, PDF export).
  - Built Text & Markdown Creator/Editor (`Write` / `Split` / `Preview`, live counts, `Cmd+S` save).
  - Built Share Dialog & public `/s/[token]` Share Viewer (view vs download permissions, expiration, one-click revocation).
- [x] **Phase 4 — Power-User Polish & Verification**
  - Multi-select + floating `BulkActionBar`, HTML5 drag-to-move onto folders & ancestor breadcrumbs, right-click `ContextMenu`, keyboard shortcuts (`Cmd+K`, `F2`, `Space`, `Delete`/`Backspace`, `Esc`), `<MotionConfig reducedMotion="user">`, and full Vitest + `convex-test` + `next build` verification.

## Optional Follow-Ups (Post-Overhaul)
- [ ] Add Playwright E2E smoke tests once live Clerk test credentials & Convex deployment are connected.
- [ ] Migrate storage adapter in `src/server/storage.ts` to Cloudflare R2 if billing is enabled later.
