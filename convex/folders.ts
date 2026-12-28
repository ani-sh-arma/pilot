import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import {
  assertServerSecret,
  assertValidDestinationFolder,
  collectSubtreeFolderIds,
  deleteShareLinksForFile,
  deleteShareLinksForFolder,
  getOwnedRootFolder,
  normalizeName,
  requireUserId,
  sortByNameThenCreated,
} from "./util";

export const getRootFolder = query({
  args: {},
  handler: async (ctx): Promise<Doc<"folders"> | null> => {
    const ownerId = await requireUserId(ctx);
    return await getOwnedRootFolder(ctx, ownerId);
  },
});

/** Idempotently creates the default Home/Documents/Pictures vault for a user. */
export const ensureHomeVault = mutation({
  args: {},
  handler: async (ctx): Promise<Id<"folders">> => {
    const ownerId = await requireUserId(ctx);
    const existingRoot = await getOwnedRootFolder(ctx, ownerId);
    if (existingRoot !== null) {
      return existingRoot._id;
    }

    const now = Date.now();
    const rootId = await ctx.db.insert("folders", {
      ownerId,
      name: "Home",
      parentId: null,
      isStarred: false,
      isTrashed: false,
      trashedAt: null,
      createdAt: now,
      updatedAt: now,
    });

    await ctx.db.insert("folders", {
      ownerId,
      name: "Documents",
      parentId: rootId,
      isStarred: false,
      isTrashed: false,
      trashedAt: null,
      createdAt: now,
      updatedAt: now,
    });

    await ctx.db.insert("folders", {
      ownerId,
      name: "Pictures",
      parentId: rootId,
      isStarred: false,
      isTrashed: false,
      trashedAt: null,
      createdAt: now,
      updatedAt: now,
    });

    return rootId;
  },
});

export const getFolder = query({
  args: { folderId: v.id("folders") },
  handler: async (ctx, { folderId }): Promise<Doc<"folders"> | null> => {
    const ownerId = await requireUserId(ctx);
    const folder = await ctx.db.get(folderId);
    if (folder === null || folder.ownerId !== ownerId) {
      return null;
    }
    return folder;
  },
});

export const getFolderContents = query({
  args: { folderId: v.id("folders") },
  handler: async (
    ctx,
    { folderId },
  ): Promise<{
    folder: Doc<"folders">;
    parents: Doc<"folders">[];
    folders: Doc<"folders">[];
    files: Doc<"files">[];
  } | null> => {
    const ownerId = await requireUserId(ctx);
    const folder = await ctx.db.get(folderId);
    if (folder === null || folder.ownerId !== ownerId || folder.isTrashed) {
      return null;
    }

    const parents: Doc<"folders">[] = [];
    const visited = new Set<Id<"folders">>();
    let cursor: Id<"folders"> | null = folder._id;

    while (cursor !== null) {
      if (visited.has(cursor)) {
        throw new Error("Folder hierarchy cycle detected");
      }
      visited.add(cursor);

      const ancestor: Doc<"folders"> | null = await ctx.db.get(cursor);
      if (
        ancestor === null ||
        ancestor.ownerId !== ownerId ||
        ancestor.isTrashed
      ) {
        return null;
      }

      parents.unshift(ancestor);
      cursor = ancestor.parentId;
    }

    const childFolders = await ctx.db
      .query("folders")
      .withIndex("by_owner_parent", (q) =>
        q.eq("ownerId", ownerId).eq("parentId", folderId),
      )
      .collect();

    const childFiles = await ctx.db
      .query("files")
      .withIndex("by_owner_parent", (q) =>
        q.eq("ownerId", ownerId).eq("parentId", folderId),
      )
      .collect();

    return {
      folder,
      parents,
      folders: sortByNameThenCreated(childFolders.filter((f) => !f.isTrashed)),
      files: sortByNameThenCreated(childFiles.filter((f) => !f.isTrashed)),
    };
  },
});

export const getChildFolders = query({
  args: { parentId: v.id("folders") },
  handler: async (ctx, { parentId }): Promise<Doc<"folders">[]> => {
    const ownerId = await requireUserId(ctx);
    const parent = await ctx.db.get(parentId);
    if (parent === null || parent.ownerId !== ownerId || parent.isTrashed) {
      return [];
    }

    const children = await ctx.db
      .query("folders")
      .withIndex("by_owner_parent", (q) =>
        q.eq("ownerId", ownerId).eq("parentId", parentId),
      )
      .collect();

    return sortByNameThenCreated(children.filter((f) => !f.isTrashed));
  },
});

export const createFolder = mutation({
  args: {
    name: v.string(),
    parentId: v.id("folders"),
  },
  handler: async (ctx, { name, parentId }): Promise<Id<"folders">> => {
    const ownerId = await requireUserId(ctx);
    const trimmedName = normalizeName(name, "Folder");

    const parent = await ctx.db.get(parentId);
    if (parent === null || parent.ownerId !== ownerId || parent.isTrashed) {
      throw new Error("Invalid parent folder");
    }

    const now = Date.now();
    return await ctx.db.insert("folders", {
      ownerId,
      name: trimmedName,
      parentId,
      isStarred: false,
      isTrashed: false,
      trashedAt: null,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const renameFolder = mutation({
  args: {
    folderId: v.id("folders"),
    name: v.string(),
  },
  handler: async (ctx, { folderId, name }): Promise<void> => {
    const ownerId = await requireUserId(ctx);
    const trimmedName = normalizeName(name, "Folder");

    const folder = await ctx.db.get(folderId);
    if (folder === null || folder.ownerId !== ownerId || folder.isTrashed) {
      throw new Error("Folder not found");
    }

    await ctx.db.patch(folder._id, {
      name: trimmedName,
      updatedAt: Date.now(),
    });
  },
});

export const moveFolder = mutation({
  args: {
    folderId: v.id("folders"),
    newParentId: v.id("folders"),
  },
  handler: async (ctx, { folderId, newParentId }): Promise<void> => {
    const ownerId = await requireUserId(ctx);

    if (folderId === newParentId) {
      throw new Error("Cannot move a folder into itself");
    }

    const folder = await ctx.db.get(folderId);
    if (folder === null || folder.ownerId !== ownerId || folder.isTrashed) {
      throw new Error("Folder not found");
    }

    if (folder.parentId === null) {
      throw new Error("Cannot move root folder");
    }

    await assertValidDestinationFolder(ctx, ownerId, newParentId, folderId);

    await ctx.db.patch(folder._id, {
      parentId: newParentId,
      updatedAt: Date.now(),
    });
  },
});

export const toggleStarFolder = mutation({
  args: { folderId: v.id("folders") },
  handler: async (ctx, { folderId }): Promise<{ isStarred: boolean }> => {
    const ownerId = await requireUserId(ctx);
    const folder = await ctx.db.get(folderId);
    if (folder === null || folder.ownerId !== ownerId || folder.isTrashed) {
      throw new Error("Folder not found");
    }

    const isStarred = !folder.isStarred;
    await ctx.db.patch(folder._id, { isStarred, updatedAt: Date.now() });
    return { isStarred };
  },
});

export const trashFolder = mutation({
  args: { folderId: v.id("folders") },
  handler: async (ctx, { folderId }): Promise<void> => {
    const ownerId = await requireUserId(ctx);
    const target = await ctx.db.get(folderId);
    if (target === null || target.ownerId !== ownerId) {
      throw new Error("Folder not found");
    }
    if (target.parentId === null) {
      throw new Error("Cannot trash root folder");
    }

    const now = Date.now();
    const { folderIds, ownedFolders } = await collectSubtreeFolderIds(
      ctx,
      ownerId,
      folderId,
    );

    const ownedFiles = await ctx.db
      .query("files")
      .withIndex("by_owner", (q) => q.eq("ownerId", ownerId))
      .collect();

    for (const file of ownedFiles) {
      if (folderIds.has(file.parentId)) {
        await ctx.db.patch(file._id, {
          isTrashed: true,
          trashedAt: now,
          updatedAt: now,
        });
      }
    }

    for (const folder of ownedFolders) {
      if (folderIds.has(folder._id)) {
        await ctx.db.patch(folder._id, {
          isTrashed: true,
          trashedAt: now,
          updatedAt: now,
        });
      }
    }
  },
});

export const restoreFolder = mutation({
  args: { folderId: v.id("folders") },
  handler: async (ctx, { folderId }): Promise<void> => {
    const ownerId = await requireUserId(ctx);
    const target = await ctx.db.get(folderId);
    if (target === null || target.ownerId !== ownerId) {
      throw new Error("Folder not found");
    }
    if (!target.isTrashed) {
      return;
    }

    const now = Date.now();
    let newParentId = target.parentId;
    if (newParentId !== null) {
      const parent = await ctx.db.get(newParentId);
      if (parent === null || parent.ownerId !== ownerId || parent.isTrashed) {
        const root = await getOwnedRootFolder(ctx, ownerId);
        if (root !== null) {
          newParentId = root._id;
        }
      }
    }

    const { folderIds, ownedFolders } = await collectSubtreeFolderIds(
      ctx,
      ownerId,
      folderId,
    );

    const ownedFiles = await ctx.db
      .query("files")
      .withIndex("by_owner", (q) => q.eq("ownerId", ownerId))
      .collect();

    for (const file of ownedFiles) {
      if (folderIds.has(file.parentId)) {
        await ctx.db.patch(file._id, {
          isTrashed: false,
          trashedAt: null,
          updatedAt: now,
        });
      }
    }

    for (const folder of ownedFolders) {
      if (folderIds.has(folder._id)) {
        await ctx.db.patch(folder._id, {
          ...(folder._id === target._id ? { parentId: newParentId } : {}),
          isTrashed: false,
          trashedAt: null,
          updatedAt: now,
        });
      }
    }
  },
});

export const permanentlyDeleteFolder = mutation({
  args: { folderId: v.id("folders") },
  handler: async (
    ctx,
    { folderId },
  ): Promise<{ deletedStorageKeys: string[] }> => {
    const ownerId = await requireUserId(ctx);
    const target = await ctx.db.get(folderId);
    if (target === null || target.ownerId !== ownerId) {
      throw new Error("Folder not found");
    }
    if (target.parentId === null) {
      throw new Error("Cannot delete root folder");
    }

    const { folderIds, ownedFolders } = await collectSubtreeFolderIds(
      ctx,
      ownerId,
      folderId,
    );

    const ownedFiles = await ctx.db
      .query("files")
      .withIndex("by_owner", (q) => q.eq("ownerId", ownerId))
      .collect();

    const deletedStorageKeys: string[] = [];
    for (const file of ownedFiles) {
      if (folderIds.has(file.parentId)) {
        if (file.storageKey) {
          deletedStorageKeys.push(file.storageKey);
        }
        await deleteShareLinksForFile(ctx, file._id);
        await ctx.db.delete(file._id);
      }
    }

    for (const folder of ownedFolders) {
      if (folderIds.has(folder._id)) {
        await deleteShareLinksForFolder(ctx, folder._id);
        await ctx.db.delete(folder._id);
      }
    }

    return { deletedStorageKeys };
  },
});

/** Used by the Clerk `user.deleted` webhook. */
export const deleteFoldersByOwnerForWebhook = mutation({
  args: { ownerId: v.string(), serverSecret: v.string() },
  handler: async (ctx, { ownerId, serverSecret }): Promise<void> => {
    assertServerSecret(serverSecret);
    const folders = await ctx.db
      .query("folders")
      .withIndex("by_owner", (q) => q.eq("ownerId", ownerId))
      .collect();

    for (const folder of folders) {
      await deleteShareLinksForFolder(ctx, folder._id);
      await ctx.db.delete(folder._id);
    }
  },
});
