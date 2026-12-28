import type { AuthConfig } from "convex/server";

/**
 * Clerk JWT authentication configuration for Convex.
 *
 * Set `CLERK_JWT_ISSUER_DOMAIN` in your Convex deployment environment variables
 * (from Clerk Dashboard -> JWT Templates -> Convex -> Issuer URL).
 */
export default {
  providers: [
    {
      domain: process.env.CLERK_JWT_ISSUER_DOMAIN!,
      applicationID: "convex",
    },
  ],
} satisfies AuthConfig;
