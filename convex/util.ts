import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";

export const DEFAULT_STORAGE_QUOTA_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB
export const TRASH_RETENTION_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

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
 * Generate a cryptographically random 32-byte URL-safe share token.
 */
export function generateShareToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let hex = "";
  for (const byte of bytes) {
    hex += byte.toString(16).padStart(2, "0");
  }
  return hex;
}

export function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).byteLength;
}

export function normalizeName(name: string, kind: "File" | "Folder"): string {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new Error(`${kind} name cannot be empty`);
  }
  return trimmed;
}

export async function getOwnedRootFolder(
  ctx: QueryCtx | MutationCtx,
  ownerId: string,
): Promise<Doc<"folders"> | null> {
  const roots = await ctx.db
    .query("folders")
    .withIndex("by_owner_parent", (q) =>
      q.eq("ownerId", ownerId).eq("parentId", null),
    )
    .collect();

  return roots.find((r) => !r.isTrashed) ?? roots[0] ?? null;
}

export async function collectSubtreeFolderIds(
  ctx: QueryCtx | MutationCtx,
  ownerId: string,
  rootFolderId: Id<"folders">,
): Promise<{
  folderIds: Set<Id<"folders">>;
  ownedFolders: Doc<"folders">[];
}> {
  const ownedFolders = await ctx.db
    .query("folders")
    .withIndex("by_owner", (q) => q.eq("ownerId", ownerId))
    .collect();

  const childrenByParent = new Map<Id<"folders">, Id<"folders">[]>();
  for (const folder of ownedFolders) {
    if (folder.parentId === null) continue;
    const siblings = childrenByParent.get(folder.parentId) ?? [];
    siblings.push(folder._id);
    childrenByParent.set(folder.parentId, siblings);
  }

  const folderIds = new Set<Id<"folders">>();
  const pending: Id<"folders">[] = [rootFolderId];
  while (pending.length > 0) {
    const current = pending.pop();
    if (current === undefined || folderIds.has(current)) continue;
    folderIds.add(current);
    for (const childId of childrenByParent.get(current) ?? []) {
      pending.push(childId);
    }
  }

  return { folderIds, ownedFolders };
}

/**
 * Walk ancestors from `destinationId` up to the root to verify ownership,
 * ensure the destination (and its ancestor chain) is not trashed, and detect
 * cycles. If `movingFolderId` is provided, also rejects moving into itself or
 * any descendant.
 */
export async function assertValidDestinationFolder(
  ctx: QueryCtx | MutationCtx,
  ownerId: string,
  destinationId: Id<"folders">,
  movingFolderId?: Id<"folders">,
): Promise<Doc<"folders">> {
  if (movingFolderId !== undefined && destinationId === movingFolderId) {
    throw new Error("Cannot move a folder into itself");
  }

  let destination: Doc<"folders"> | null = null;
  const visited = new Set<Id<"folders">>();
  let cursor: Id<"folders"> | null = destinationId;

  while (cursor !== null) {
    if (movingFolderId !== undefined && cursor === movingFolderId) {
      throw new Error("Cannot move a folder into its own descendant");
    }
    if (visited.has(cursor)) {
      throw new Error("Folder hierarchy cycle detected");
    }
    visited.add(cursor);

    const ancestor: Doc<"folders"> | null = await ctx.db.get(cursor);
    if (ancestor === null || ancestor.ownerId !== ownerId) {
      throw new Error("Invalid destination folder");
    }
    if (ancestor.isTrashed) {
      throw new Error("Cannot move into a trashed folder");
    }

    if (destination === null) {
      destination = ancestor;
    }

    cursor = ancestor.parentId;
  }

  if (destination === null) {
    throw new Error("Invalid destination folder");
  }

  return destination;
}

export async function deleteShareLinksForFile(
  ctx: MutationCtx,
  fileId: Id<"files">,
): Promise<void> {
  const links = await ctx.db
    .query("shareLinks")
    .withIndex("by_file", (q) => q.eq("fileId", fileId))
    .collect();
  for (const link of links) {
    await ctx.db.delete(link._id);
  }
}

export async function deleteShareLinksForFolder(
  ctx: MutationCtx,
  folderId: Id<"folders">,
): Promise<void> {
  const links = await ctx.db
    .query("shareLinks")
    .withIndex("by_folder", (q) => q.eq("folderId", folderId))
    .collect();
  for (const link of links) {
    await ctx.db.delete(link._id);
  }
}

export async function getUserUsedBytes(
  ctx: QueryCtx | MutationCtx,
  ownerId: string,
): Promise<number> {
  const files = await ctx.db
    .query("files")
    .withIndex("by_owner", (q) => q.eq("ownerId", ownerId))
    .collect();
  let total = 0;
  for (const file of files) {
    total += file.sizeBytes;
  }
  return total;
}

export function sortByNameThenCreated<
  T extends { name: string; createdAt: number },
>(items: T[]): T[] {
  return items.sort(
    (a, b) => a.name.localeCompare(b.name) || a.createdAt - b.createdAt,
  );
}
