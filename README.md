# Pilot

A modern cloud drive built with Next.js 16, React 19, Clerk, Convex, Tailwind CSS v4, and Cloudflare R2 (migrating from UploadThing).

For architecture conventions, security invariants, and verification commands, see [AGENTS.md](AGENTS.md). For the active overhaul plan, see [docs/specs/pilot-overhaul.md](docs/specs/pilot-overhaul.md).

## Development

1. Install dependencies: `pnpm install`
2. Copy `.env.example` to `.env` and fill in Clerk, Convex, PostHog, and storage variables.
3. Configure Clerk's `convex` JWT template and set `CLERK_JWT_ISSUER_DOMAIN` + `CONVEX_SERVER_SECRET` in your Convex deployment (`npx convex env set ...`).
4. Connect Convex and push schema/functions: `pnpm convex:dev`
5. Start the dev server: `pnpm dev`

## Verification

```bash
SKIP_ENV_VALIDATION=1 pnpm check
```

Runs Next.js & Convex typechecking, zero-warning ESLint, Prettier formatting check, and Vitest unit tests.
