import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const env = createEnv({
  /**
   * Specify your server-side environment variables schema here. This way you can ensure the app
   * isn't built with invalid env vars.
   */
  server: {
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),

    // Convex deployment URL, e.g. "https://your-project-123.convex.cloud".
    // Optional so builds/CI can run without it; the data layer throws a clear
    // error if it is missing at runtime.
    CONVEX_URL: z.string().url().optional(),

    // Shared secret authenticating server-to-server calls (Clerk webhooks,
    // UploadThing callbacks) to Convex. Must match CONVEX_SERVER_SECRET in
    // the Convex deployment environment (min 16 chars).
    CONVEX_SERVER_SECRET: z.string().min(16).optional(),

    CLERK_WEBHOOK_SECRET: z.string(),

    // Optional custom public hostname for Cloudflare R2 (used for SSRF host
    // allowlisting once R2 storage is connected).
    R2_PUBLIC_HOST: z.string().optional(),
  },

  /**
   * Specify your client-side environment variables schema here. This way you can ensure the app
   * isn't built with invalid env vars. To expose them to the client, prefix them with
   * `NEXT_PUBLIC_`.
   */
  client: {
    // Fallback used when CONVEX_URL is not set (e.g. when using `npx convex dev`
    // which writes NEXT_PUBLIC_CONVEX_URL to .env.local).
    NEXT_PUBLIC_CONVEX_URL: z.string().url().optional(),
    NEXT_PUBLIC_POSTHOG_KEY: z.string(),
    NEXT_PUBLIC_POSTHOG_HOST: z.string(),
  },

  /**
   * You can't destruct `process.env` as a regular object in the Next.js edge runtimes (e.g.
   * middlewares) or client-side so we need to destruct manually.
   */
  runtimeEnv: {
    NODE_ENV: process.env.NODE_ENV,
    CONVEX_URL: process.env.CONVEX_URL,
    CONVEX_SERVER_SECRET: process.env.CONVEX_SERVER_SECRET,
    NEXT_PUBLIC_CONVEX_URL: process.env.NEXT_PUBLIC_CONVEX_URL,
    NEXT_PUBLIC_POSTHOG_KEY: process.env.NEXT_PUBLIC_POSTHOG_KEY,
    NEXT_PUBLIC_POSTHOG_HOST: process.env.NEXT_PUBLIC_POSTHOG_HOST,
    CLERK_WEBHOOK_SECRET: process.env.CLERK_WEBHOOK_SECRET,
    R2_PUBLIC_HOST: process.env.R2_PUBLIC_HOST,
  },
  /**
   * Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation. This is especially
   * useful for Docker builds.
   */
  skipValidation: !!process.env.SKIP_ENV_VALIDATION,
  /**
   * Makes it so that empty strings are treated as undefined. `SOME_VAR: z.string()` and
   * `SOME_VAR=''` will throw an error.
   */
  emptyStringAsUndefined: true,
});
