import type { MutationCtx, QueryCtx } from "./_generated/server";

export type CounterName = "files" | "folders";

/**
 * Require a verified Clerk JWT identity on user-facing Convex functions.
 * Never accept `ownerId` from untrusted client arguments.
 */
export async function requireUserId(
  ctx: QueryCtx | MutationCtx,
): Promise<string> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity?.subject) {
    throw new Error("Unauthorized");
  }
  return identity.subject;
}

/**
 * Constant-time string comparison safe for Convex's V8 isolate runtime.
 */
function timingSafeStringEqual(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i++) {
    const charA = i < a.length ? a.charCodeAt(i) : 0;
    const charB = i < b.length ? b.charCodeAt(i) : 0;
    diff |= charA ^ charB;
  }
  return diff === 0;
}

/**
 * Guard server-to-server Convex functions (e.g. Clerk webhooks, UploadThing
 * callbacks) that run outside a user's Clerk JWT session.
 */
export function assertServerSecret(providedSecret: string): void {
  const expected = process.env.CONVEX_SERVER_SECRET;
  if (!expected || expected.length < 16) {
    throw new Error("Server authentication secret is not configured");
  }
  if (!timingSafeStringEqual(providedSecret, expected)) {
    throw new Error("Unauthorized");
  }
}

/**
 * Returns the next auto-incrementing integer id for a table, mimicking the
 * `AUTO_INCREMENT` primary keys the app used to get from the SQL database.
 *
 * Convex mutations are serializable, so two concurrent inserts can never be
 * handed the same id.
 */
export async function nextId(ctx: MutationCtx, name: CounterName) {
  const counter = await ctx.db
    .query("counters")
    .withIndex("by_name", (q) => q.eq("name", name))
    .unique();

  if (counter === null) {
    await ctx.db.insert("counters", { name, value: 1 });
    return 1;
  }

  const value = counter.value + 1;
  await ctx.db.patch(counter._id, { value });
  return value;
}
