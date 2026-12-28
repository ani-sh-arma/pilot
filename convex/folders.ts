import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import { assertServerSecret, nextId, requireUserId } from "./util";

/** Walk up the tree and return `[root, ..., currentFolder]`. */
export const getAllParentsForFolder = query({
  args: { folderId: v.number() },
  handler: async (ctx, { folderId }): Promise<Doc<"folders">[]> => {
    const ownerId = await requireUserId(ctx);
    const parents: Doc<"folders">[] = [];
    const visited = new Set<number>();
    let currentId: number | null = folderId;

    while (currentId !== null) {
      if (visited.has(currentId)) {
        throw new Error("Folder hierarchy cycle detected");
      }
      visited.add(currentId);

      const id: number = currentId;
      const folder: Doc<"folders"> | null = await ctx.db
        .query("folders")
        .withIndex("by_numeric_id", (q) => q.eq("id", id))
        .unique();

      if (folder === null || folder.ownerId !== ownerId) {
        throw new Error("Invalid folder id");
      }

      parents.unshift(folder);
      currentId = folder.parentId;
    }

    return parents;
  },
});

export const getFolders = query({
  args: { folderId: v.number() },
  handler: async (ctx, { folderId }) => {
    const ownerId = await requireUserId(ctx);
    const folders = await ctx.db
      .query("folders")
      .withIndex("by_owner_parent", (q) =>
        q.eq("ownerId", ownerId).eq("parentId", folderId),
      )
      .collect();

    return folders.sort((a, b) => a.createdAt - b.createdAt);
  },
});

/** Returns an array to mirror the previous `select()` return shape. */
export const getFolderById = query({
  args: { folderId: v.number() },
  handler: async (ctx, { folderId }) => {
    const ownerId = await requireUserId(ctx);
    const folder = await ctx.db
      .query("folders")
      .withIndex("by_numeric_id", (q) => q.eq("id", folderId))
      .unique();

    if (folder === null || folder.ownerId !== ownerId) {
      return [];
    }

    return [folder];
  },
});

export const getRootFolderForUser = query({
  args: {},
  handler: async (ctx) => {
    const ownerId = await requireUserId(ctx);
    const roots = await ctx.db
      .query("folders")
      .withIndex("by_owner_parent", (q) =>
        q.eq("ownerId", ownerId).eq("parentId", null),
      )
      .collect();

    return roots[0] ?? null;
  },
});

export const createFolder = mutation({
  args: {
    name: v.string(),
    parentId: v.union(v.number(), v.null()),
  },
  handler: async (ctx, { name, parentId }) => {
    const ownerId = await requireUserId(ctx);
    const trimmedName = name.trim();
    if (!trimmedName) {
      throw new Error("Folder name cannot be empty");
    }

    if (parentId !== null) {
      const parent = await ctx.db
        .query("folders")
        .withIndex("by_numeric_id", (q) => q.eq("id", parentId))
        .unique();

      if (parent === null || parent.ownerId !== ownerId) {
        throw new Error("Invalid parent folder");
      }
    }

    const id = await nextId(ctx, "folders");
    await ctx.db.insert("folders", {
      id,
      name: trimmedName,
      ownerId,
      parentId,
      createdAt: Date.now(),
    });
  },
});

export const renameFolder = mutation({
  args: { folderId: v.number(), name: v.string() },
  handler: async (ctx, { folderId, name }) => {
    const ownerId = await requireUserId(ctx);
    const trimmedName = name.trim();
    if (!trimmedName) {
      throw new Error("Folder name cannot be empty");
    }

    const folder = await ctx.db
      .query("folders")
      .withIndex("by_numeric_id", (q) => q.eq("id", folderId))
      .unique();

    if (folder === null || folder.ownerId !== ownerId) {
      throw new Error("Folder not found");
    }

    await ctx.db.patch(folder._id, { name: trimmedName });
  },
});

/**
 * Deletes an owned non-root folder and its entire subtree, returning all
 * deleted `fileKey`s so the caller can purge underlying storage objects.
 */
export const deleteFolder = mutation({
  args: { folderId: v.number() },
  handler: async (
    ctx,
    { folderId },
  ): Promise<{ deletedFileKeys: string[] }> => {
    const ownerId = await requireUserId(ctx);
    const target = await ctx.db
      .query("folders")
      .withIndex("by_numeric_id", (q) => q.eq("id", folderId))
      .unique();

    if (target === null || target.ownerId !== ownerId) {
      throw new Error("Folder not found");
    }

    if (target.parentId === null) {
      throw new Error("Cannot delete root folder");
    }

    const ownedFolders = await ctx.db
      .query("folders")
      .withIndex("by_owner", (q) => q.eq("ownerId", ownerId))
      .collect();

    const childrenByParent = new Map<number, number[]>();
    for (const folder of ownedFolders) {
      if (folder.parentId === null) continue;
      const siblings = childrenByParent.get(folder.parentId) ?? [];
      siblings.push(folder.id);
      childrenByParent.set(folder.parentId, siblings);
    }

    const toDelete = new Set<number>();
    const pending: number[] = [folderId];
    while (pending.length > 0) {
      const current = pending.pop();
      if (current === undefined || toDelete.has(current)) continue;
      toDelete.add(current);
      for (const child of childrenByParent.get(current) ?? []) {
        pending.push(child);
      }
    }

    const ownedFiles = await ctx.db
      .query("files")
      .withIndex("by_owner", (q) => q.eq("ownerId", ownerId))
      .collect();

    const deletedFileKeys: string[] = [];
    for (const file of ownedFiles) {
      if (toDelete.has(file.parentId)) {
        if (file.fileKey) {
          deletedFileKeys.push(file.fileKey);
        }
        await ctx.db.delete(file._id);
      }
    }

    for (const folder of ownedFolders) {
      if (toDelete.has(folder.id)) {
        await ctx.db.delete(folder._id);
      }
    }

    return { deletedFileKeys };
  },
});

export const moveFolderTo = mutation({
  args: {
    folderId: v.number(),
    newParentId: v.number(),
  },
  handler: async (ctx, { folderId, newParentId }) => {
    const ownerId = await requireUserId(ctx);

    if (folderId === newParentId) {
      throw new Error("Cannot move a folder into itself");
    }

    const folder = await ctx.db
      .query("folders")
      .withIndex("by_numeric_id", (q) => q.eq("id", folderId))
      .unique();

    if (folder === null || folder.ownerId !== ownerId) {
      throw new Error("Folder not found");
    }

    if (folder.parentId === null) {
      throw new Error("Cannot move root folder");
    }

    // Walk up from `newParentId` to verify ownership and prevent cycles.
    const visited = new Set<number>();
    let cursor: number | null = newParentId;
    while (cursor !== null) {
      if (cursor === folderId) {
        throw new Error("Cannot move a folder into its own descendant");
      }
      if (visited.has(cursor)) {
        throw new Error("Folder hierarchy cycle detected");
      }
      visited.add(cursor);

      const id: number = cursor;
      const ancestor: Doc<"folders"> | null = await ctx.db
        .query("folders")
        .withIndex("by_numeric_id", (q) => q.eq("id", id))
        .unique();

      if (ancestor === null || ancestor.ownerId !== ownerId) {
        throw new Error("Invalid destination folder");
      }

      cursor = ancestor.parentId;
    }

    await ctx.db.patch(folder._id, { parentId: newParentId });
  },
});

/** Creates the default Home/Documents/Pictures tree for a new user. */
export const onBoardUser = mutation({
  args: {},
  handler: async (ctx) => {
    const ownerId = await requireUserId(ctx);
    const existingRoots = await ctx.db
      .query("folders")
      .withIndex("by_owner_parent", (q) =>
        q.eq("ownerId", ownerId).eq("parentId", null),
      )
      .collect();

    if (existingRoots[0]) return existingRoots[0].id;

    const rootId = await nextId(ctx, "folders");
    await ctx.db.insert("folders", {
      id: rootId,
      name: "Home",
      ownerId,
      parentId: null,
      createdAt: Date.now(),
    });

    await ctx.db.insert("folders", {
      id: await nextId(ctx, "folders"),
      name: "Documents",
      ownerId,
      parentId: rootId,
      createdAt: Date.now(),
    });

    await ctx.db.insert("folders", {
      id: await nextId(ctx, "folders"),
      name: "Pictures",
      ownerId,
      parentId: rootId,
      createdAt: Date.now(),
    });

    return rootId;
  },
});

/** Used by the Clerk `user.deleted` webhook. */
export const deleteFoldersByOwnerForWebhook = mutation({
  args: { ownerId: v.string(), serverSecret: v.string() },
  handler: async (ctx, { ownerId, serverSecret }) => {
    assertServerSecret(serverSecret);
    const folders = await ctx.db
      .query("folders")
      .withIndex("by_owner", (q) => q.eq("ownerId", ownerId))
      .collect();

    for (const folder of folders) {
      await ctx.db.delete(folder._id);
    }
  },
});
