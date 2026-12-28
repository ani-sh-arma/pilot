# Pilot Overhaul Specification

> Living architecture and product overhaul spec for autonomous agent execution.
> Last updated: 2026-12-28

## Confirmed Decisions

1. **Storage:** Stay on **UploadThing** (hardened with strict ownership checks, authoritative key deletion, folder-delete blob cleanup, and per-user storage quota tracking in Convex). Storage operations live behind a clean server abstraction so swapping to R2 later is isolated.
2. **REST API:** `/api/v1/*` removed (not needed; Convex + Server Actions cover all app flows).
3. **Styling:** Upgraded to **Tailwind CSS v4** (CSS-first `@theme inline` in `src/styles/globals.css`, `tw-animate-css`, shadcn/ui `new-york` config).
4. **Repo Hygiene:** Agent-first workflow anchored by `AGENTS.md`, `SKIP_ENV_VALIDATION=1 pnpm check` (typecheck + convex typecheck + zero-warning ESLint + Prettier + Vitest), hardened GitHub Actions CI, and `docs/handoff.md`.

---

## Phase Status

- [x] **Phase 0 — Security Hotfixes, Tailwind v4 & Agent Repo Hygiene**
  - Removed `/api/v1/*`, `.eslintrc.cjs`, `bash.exe.stackdump`, unused `loading-ui.tsx`, and `src/lib/mock-data.ts`.
  - Added `convex/auth.config.ts` + `requireUserId(ctx)` + `assertServerSecret()` across all Convex functions; added `by_owner_parent` indexes, cycle detection, root-folder move/delete guards, and returned deleted `fileKey`s on folder delete.
  - Fixed UploadThing delete IDOR, SSRF in `convertToPdfAction`, blank image-to-PDF export (`page.drawImage`), Clerk webhook raw-body Svix verification & `NextResponse` return, `/sign-in` redirects, `if (!folder[0])`, PostHog `isLoaded` guard, and UI bugs (`Breadcrumb`, Rename modal, `ConfirmationModal`, `ShareButton`, unified upload toasts).
  - Upgraded to Tailwind CSS v4 (`tailwindcss@4`, `@tailwindcss/postcss@4`, `tw-animate-css`).
  - Added `AGENTS.md`, Vitest + initial unit tests, strict ESLint flat config, `.prettierignore`, security headers in `next.config.js`, and upgraded CI.

- [ ] **Phase 1 — Native Convex Architecture & UploadThing Hardening**
  - Drop `counters` sequential IDs, `bigint` wrappers, and `src/server/db/schema.ts` shims; migrate routes/APIs to native opaque `Id<"folders">` / `Id<"files">`.
  - Expand `convex/schema.ts`:
    - `folders`: `ownerId`, `name`, `parentId`, `ancestorIds`, `isStarred`, `isTrashed`, `trashedAt`, `createdAt`, `updatedAt`, `searchIndex("search_name")`.
    - `files`: `ownerId`, `name`, `parentId`, `storageKey`, `url`, `mimeType`, `category`, `sizeBytes`, `isStarred`, `isTrashed`, `trashedAt`, `lastOpenedAt`, `createdAt`, `updatedAt`, `searchIndex("search_name")`.
    - New tables: `shareLinks` (random token, `resourceType`, `resourceId`, `ownerId`, `permission: "view" | "download"`, `expiresAt`, `revokedAt`, `createdAt`), `users` (quotaBytes, usedBytes, prefs), `documents` (native markdown/text files with editable content + version timestamp).
  - Add `ConvexProviderWithClerk` + reactive `useQuery`/`useMutation` hooks (real-time cross-tab sync, instant optimistic updates, eliminate `router.refresh()` loops).
  - Hardened UploadThing integration: server-verified quota checks, per-file/folder authoritative key cleanup, soft-delete Trash with restore + permanent delete + scheduled Convex cron purge.
  - Add unit/integration tests for Convex auth, ownership, cycle detection, soft-delete/restore, and share token validation.

- [ ] **Phase 2 — Design System & Modern Workspace Shell**
  - Install `next-themes`, `sonner`, and shadcn/ui Radix primitives in `src/components/ui/` (`Button`, `Dialog`, `AlertDialog`, `DropdownMenu`, `ContextMenu`, `Tooltip`, `Command`, `Sheet`, `Input`, `Badge`, `Skeleton`).
  - Build `(drive)/layout.tsx`: collapsible left sidebar (`+ New`, My Drive, Recent, Starred, Shared, Trash, live Storage Meter), sticky header (interactive breadcrumb drop targets, `Cmd+K` search trigger, List/Grid toggle, sort/filter bar, Clerk `UserButton`), mobile `100dvh` drawer & bottom action sheets.
  - Add layout-matched `loading.tsx` skeletons, styled `error.tsx` & `not-found.tsx`, and refined empty states.
  - Redesign `(home)/page.tsx` and `/sign-in` with crisp high-contrast typography and subtle monochrome elevation (retire 2023 neon gradient halos).

- [ ] **Phase 3 — Core Cloud Drive Features**
  - Separate **Folders** and **Files** sections with **List & Grid** views, extension-specific icons, image thumbnails, clean `truncate` + tooltips, and file rename (`F2` inline + menu).
  - Full-window drag-and-drop upload overlay + floating Upload Progress Tray (concurrent queue, per-file progress, cancel/retry).
  - In-app File Previewer (images with zoom, PDF via `pdf.js`, audio/video, syntax-highlighted text/code, keyboard `←`/`→`).
  - Built-in Text & Markdown Creator/Editor (completing the README TODO) with live preview and `Cmd+S` save.
  - Real Share Dialog + `/s/[token]` public viewer (permissions, expiry, optional password, revoke).
  - Global Search & `Cmd+K` Command Palette backed by Convex `searchIndex`.

- [ ] **Phase 4 — Power-User Polish, Motion & E2E Tests**
  - Multi-select + floating bulk action bar (Move, Star, Trash, Download).
  - Drag-to-move items onto folders and breadcrumb segments; right-click `ContextMenu`; keyboard shortcuts (`Cmd+K`, `N`, `F2`, `Delete`, `Space`, `Esc`).
  - `<MotionConfig reducedMotion="user">` choreography (spring/ease-out dialogs, shared-layout active indicators, smooth list exit transitions).
  - Minimal Playwright E2E smoke suite (sign-in → folder → upload → preview → share → trash/restore) wired into CI.
