import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { assertServerSecret, nextId, requireUserId } from "./util";

export const getFiles = query({
  args: { folderId: v.number() },
  handler: async (ctx, { folderId }) => {
    const ownerId = await requireUserId(ctx);
    const files = await ctx.db
      .query("files")
      .withIndex("by_owner_parent", (q) =>
        q.eq("ownerId", ownerId).eq("parentId", folderId),
      )
      .collect();

    return files.sort((a, b) => a.createdAt - b.createdAt);
  },
});

export const getFileById = query({
  args: { fileId: v.number() },
  handler: async (ctx, { fileId }) => {
    const ownerId = await requireUserId(ctx);
    const file = await ctx.db
      .query("files")
      .withIndex("by_numeric_id", (q) => q.eq("id", fileId))
      .unique();

    if (file === null || file.ownerId !== ownerId) {
      return null;
    }

    return file;
  },
});

/** Used by the Clerk `user.deleted` webhook to find storage keys to purge. */
export const getFilesByOwnerForWebhook = query({
  args: { ownerId: v.string(), serverSecret: v.string() },
  handler: async (ctx, { ownerId, serverSecret }) => {
    assertServerSecret(serverSecret);
    return await ctx.db
      .query("files")
      .withIndex("by_owner", (q) => q.eq("ownerId", ownerId))
      .collect();
  },
});

export const createFile = mutation({
  args: {
    name: v.union(v.string(), v.null()),
    type: v.union(v.string(), v.null()),
    parentId: v.number(),
    url: v.union(v.string(), v.null()),
    fileKey: v.union(v.string(), v.null()),
    size: v.union(v.string(), v.null()),
  },
  handler: async (ctx, args) => {
    const ownerId = await requireUserId(ctx);
    const parent = await ctx.db
      .query("folders")
      .withIndex("by_numeric_id", (q) => q.eq("id", args.parentId))
      .unique();

    if (parent === null || parent.ownerId !== ownerId) {
      throw new Error("Invalid parent folder");
    }

    const id = await nextId(ctx, "files");
    await ctx.db.insert("files", {
      id,
      ownerId,
      ...args,
      createdAt: Date.now(),
    });
  },
});

/**
 * Used by server-to-server upload callbacks (e.g. UploadThing `onUploadComplete`)
 * where there is no Clerk user session cookie.
 */
export const createFileFromUpload = mutation({
  args: {
    serverSecret: v.string(),
    ownerId: v.string(),
    name: v.union(v.string(), v.null()),
    type: v.union(v.string(), v.null()),
    parentId: v.number(),
    url: v.union(v.string(), v.null()),
    fileKey: v.union(v.string(), v.null()),
    size: v.union(v.string(), v.null()),
  },
  handler: async (ctx, { serverSecret, ...fileArgs }) => {
    assertServerSecret(serverSecret);

    const parent = await ctx.db
      .query("folders")
      .withIndex("by_numeric_id", (q) => q.eq("id", fileArgs.parentId))
      .unique();

    if (parent === null || parent.ownerId !== fileArgs.ownerId) {
      throw new Error("Invalid parent folder");
    }

    const id = await nextId(ctx, "files");
    await ctx.db.insert("files", {
      id,
      ...fileArgs,
      createdAt: Date.now(),
    });
  },
});

/**
 * Deletes an owned file and returns its authoritative `fileKey` so the caller
 * can purge the underlying storage blob without trusting client input.
 */
export const deleteFile = mutation({
  args: { fileId: v.number() },
  handler: async (ctx, { fileId }): Promise<{ fileKey: string | null }> => {
    const ownerId = await requireUserId(ctx);
    const file = await ctx.db
      .query("files")
      .withIndex("by_numeric_id", (q) => q.eq("id", fileId))
      .unique();

    if (file === null || file.ownerId !== ownerId) {
      throw new Error("File not found");
    }

    await ctx.db.delete(file._id);
    return { fileKey: file.fileKey };
  },
});

export const moveFileTo = mutation({
  args: {
    fileId: v.number(),
    newParentId: v.number(),
  },
  handler: async (ctx, { fileId, newParentId }) => {
    const ownerId = await requireUserId(ctx);
    const file = await ctx.db
      .query("files")
      .withIndex("by_numeric_id", (q) => q.eq("id", fileId))
      .unique();

    if (file === null || file.ownerId !== ownerId) {
      throw new Error("File not found");
    }

    const destination = await ctx.db
      .query("folders")
      .withIndex("by_numeric_id", (q) => q.eq("id", newParentId))
      .unique();

    if (destination === null || destination.ownerId !== ownerId) {
      throw new Error("Invalid destination folder");
    }

    await ctx.db.patch(file._id, { parentId: newParentId });
  },
});

/** Used by the Clerk `user.deleted` webhook. */
export const deleteFilesByOwnerForWebhook = mutation({
  args: { ownerId: v.string(), serverSecret: v.string() },
  handler: async (ctx, { ownerId, serverSecret }) => {
    assertServerSecret(serverSecret);
    const files = await ctx.db
      .query("files")
      .withIndex("by_owner", (q) => q.eq("ownerId", ownerId))
      .collect();

    for (const file of files) {
      await ctx.db.delete(file._id);
    }
  },
});
