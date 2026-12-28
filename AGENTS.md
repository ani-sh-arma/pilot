# Pilot — Agent Operating Manual

Pilot is an agent-maintained cloud drive application built with **Next.js 16 (App Router)**, **React 19**, **Clerk v7**, **Convex**, **Tailwind CSS v4**, and **Cloudflare R2** (migrating from UploadThing in Phase 1).

Read [docs/handoff.md](docs/handoff.md) for current branch/phase state and [docs/specs/pilot-overhaul.md](docs/specs/pilot-overhaul.md) for the active overhaul roadmap.

---

## 1. Fast Verification Loop (Required Before Every Commit)

Run the single canonical gate after edits:

```bash
SKIP_ENV_VALIDATION=1 pnpm check
```

If `pnpm` is not directly on `PATH` in a non-login shell, invoke `corepack pnpm` with Node on `PATH`:

```bash
SKIP_ENV_VALIDATION=1 corepack pnpm check
```

`pnpm check` runs, in order:
1. `pnpm typecheck` (`tsc --noEmit` for Next.js + `tsc -p convex/tsconfig.json --noEmit` for Convex)
2. `pnpm lint` (`eslint . --max-warnings=0`)
3. `pnpm format:check` (`prettier --check`)
4. `pnpm test` (`vitest run`)

Run `pnpm format:write` to auto-format before committing. Only run `pnpm build` when explicitly verifying a production bundle or CSS/PostCSS change (keep local RAM usage low).

---

## 2. Repository Map

| Path | Ownership |
|---|---|
| `convex/schema.ts`, `convex/files.ts`, `convex/folders.ts`, `convex/util.ts`, `convex/auth.config.ts` | Convex data model, auth guards, queries & mutations |
| `convex/_generated/*` | Committed Convex codegen stubs (do not edit manually unless adding a new Convex module; `npx convex dev` regenerates them) |
| `src/server/db/` | Server-side Convex HTTP client helpers & typed query/mutation facade (transitional until Phase 1 moves reads/writes to `ConvexProviderWithClerk`) |
| `src/server/actions/` | Next.js Server Actions (auth-verified mutations & PDF conversion) |
| `src/app/api/uploadthing/` | Temporary UploadThing router (to be replaced by Cloudflare R2 presigned uploads in Phase 1) |
| `src/app/api/webhooks/clerk/` | Svix-verified Clerk webhook (`user.deleted` cleanup) |
| `src/app/(home)/` | Marketing landing, onboarding (`/pilot`), and `/sign-in` |
| `src/app/f/[folderId]/` | Drive workspace view |
| `src/app/components/` | Legacy drive components (migrating to `src/components/ui/` + feature modules in Phase 2) |
| `src/styles/globals.css` | Tailwind CSS v4 entry (`@import "tailwindcss"`, `@theme inline` tokens, dark/light CSS variables) |
| `src/lib/` | Shared pure utilities & unit tests (`file-types.ts`, `utils.ts`, `utils/error-handling.ts`) |
| `src/env.js` | Zod-validated environment schema (`@t3-oss/env-nextjs`) — keep synced with `.env.example` |

---

## 3. Non-Negotiable Security Invariants

1. **Convex auth everywhere:** Every public Convex query and mutation MUST call `requireUserId(ctx)` (`convex/util.ts`) and derive `ownerId` from `identity.subject`. NEVER accept `ownerId` as an untrusted argument on public functions.
2. **Server-to-server Convex functions:** Any function called outside a user's Clerk JWT session (webhooks, upload callbacks) MUST verify `assertServerSecret(serverSecret)` or be an `internalQuery`/`internalMutation`.
3. **Never trust client storage keys or URLs:**
   - Deletions MUST read the authoritative storage key from Convex for the authenticated owner before deleting from object storage.
   - Server-side fetches (e.g. PDF export, thumbnailing) MUST resolve the URL from Convex for the authenticated owner AND pass `isAllowedStorageUrl()` to block SSRF.
4. **Folder tree invariants:** Never allow deleting or moving a root folder (`parentId === null`). Always detect cycles in ancestor walks and reject moving a folder into itself or any descendant.
5. **Webhooks:** Always verify Svix signatures against the raw `await req.text()` body, and return JSON HTTP responses (never `redirect()`).
6. **No untrusted inline rendering:** Treat `.svg` and `.html` as generic `"file"` downloads, never inline-rendered images/documents.
7. **No REST API sprawl:** `/api/v1/*` was intentionally removed. Prefer Convex queries/mutations (or Server Actions for server-only integrations).

---

## 4. Styling & UI Conventions

- **Tailwind CSS v4 (CSS-first):** There is no `tailwind.config.ts`. Define theme tokens in `src/styles/globals.css` inside `@theme inline` and `:root` / `.dark`.
- **Design tokens over hardcoded grays:** Use semantic utilities (`bg-background`, `text-foreground`, `bg-card`, `border-border`, `text-muted-foreground`, `bg-destructive`) instead of mixing `gray-*`, `slate-*`, and `neutral-*`.
- **Accessible primitives:** Add shadcn/ui Radix primitives under `src/components/ui/` (`components.json` is configured for `new-york` + Tailwind v4). Do not build new hand-rolled `<div>` modals or dropdowns.
- **Motion:** Wrap animated trees with `<MotionConfig reducedMotion="user">` and animate composite-only properties (`transform`, `opacity`).

---

## 5. Agent Workflow & Git Hygiene

- **One phase or focused feature per thread.** Update `docs/handoff.md` (<60 lines) at phase boundaries.
- **Small, atomic conventional commits** (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`) only after `SKIP_ENV_VALIDATION=1 pnpm check` passes.
- **Never commit** `.env`, `.env.local`, `.next/`, `node_modules/`, `*.tsbuildinfo`, or `*.stackdump`.
- **Environment changes:** Whenever adding an env var in `src/env.js` or `convex/`, document it in `.env.example` and verify CI still passes with `SKIP_ENV_VALIDATION=1`.
- **Tests:** Add/update Vitest tests alongside pure logic and Convex mutations (`*.test.ts`).
