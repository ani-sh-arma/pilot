import "server-only";
import { auth } from "@clerk/nextjs/server";
import { ConvexHttpClient } from "convex/browser";
import { env } from "~/env";

function getConvexUrl(): string {
  const convexUrl = env.CONVEX_URL ?? env.NEXT_PUBLIC_CONVEX_URL;
  if (!convexUrl) {
    throw new Error(
      "Missing Convex deployment URL. Set CONVEX_URL (or NEXT_PUBLIC_CONVEX_URL) in your .env file.",
    );
  }
  return convexUrl;
}

/**
 * Create a fresh, per-request Convex HTTP client authenticated with the
 * current user's Clerk JWT (`template: "convex"`). Never share a mutable
 * authenticated client across concurrent requests.
 */
export async function getAuthenticatedConvexClient(): Promise<ConvexHttpClient> {
  const { userId, getToken } = await auth();
  if (!userId) {
    throw new Error("Unauthorized");
  }

  const token = await getToken({ template: "convex" });
  if (!token) {
    throw new Error(
      "Missing Clerk Convex JWT token. Configure the 'convex' JWT template in Clerk.",
    );
  }

  const client = new ConvexHttpClient(getConvexUrl());
  client.setAuth(token);
  return client;
}

/**
 * Create an unauthenticated Convex HTTP client strictly for server-to-server
 * webhook/callback functions that verify `CONVEX_SERVER_SECRET`.
 */
export function getServerConvexClient(): ConvexHttpClient {
  return new ConvexHttpClient(getConvexUrl());
}

export function getConvexServerSecret(): string {
  const secret = env.CONVEX_SERVER_SECRET;
  if (!secret) {
    throw new Error(
      "Missing CONVEX_SERVER_SECRET. Set the same random secret in Next.js .env and Convex env.",
    );
  }
  return secret;
}
