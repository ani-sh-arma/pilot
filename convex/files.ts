import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, mutation, query } from "./_generated/server";
import { fileCategoryValidator } from "./schema";
import {
  DEFAULT_STORAGE_QUOTA_BYTES,
  TRASH_RETENTION_MS,
  assertServerSecret,
  assertValidDestinationFolder,
  collectSubtreeFolderIds,
  deleteShareLinksForFile,
  deleteShareLinksForFolder,
  getOwnedRootFolder,
  getUserUsedBytes,
  normalizeName,
  requireUserId,
  sortByNameThenCreated,
  utf8ByteLength,
} from "./util";

export const getFile = query({
  args: { fileId: v.id("files") },
  handler: async (ctx, { fileId }): Promise<Doc<"files"> | null> => {
    const ownerId = await requireUserId(ctx);
    const file = await ctx.db.get(fileId);
    if (file === null || file.ownerId !== ownerId) {
      return null;
    }
    return file;
  },
});

export const getRecentFiles = query({
  args: {},
  handler: async (ctx): Promise<Doc<"files">[]> => {
    const ownerId = await requireUserId(ctx);
    return await ctx.db
      .query("files")
      .withIndex("by_owner_opened", (q) => q.eq("ownerId", ownerId))
      .order("desc")
      .filter((q) => q.eq(q.field("isTrashed"), false))
      .take(40);
  },
});

export const getStarredItems = query({
  args: {},
  handler: async (
    ctx,
  ): Promise<{
    folders: Doc<"folders">[];
    files: Doc<"files">[];
  }> => {
    const ownerId = await requireUserId(ctx);
    const folders = await ctx.db
      .query("folders")
      .withIndex("by_owner_starred", (q) =>
        q.eq("ownerId", ownerId).eq("isStarred", true),
      )
      .collect();

    const files = await ctx.db
      .query("files")
      .withIndex("by_owner_starred", (q) =>
        q.eq("ownerId", ownerId).eq("isStarred", true),
      )
      .collect();

    return {
      folders: sortByNameThenCreated(folders.filter((f) => !f.isTrashed)),
      files: sortByNameThenCreated(files.filter((f) => !f.isTrashed)),
    };
  },
});

export const getTrashedItems = query({
  args: {},
  handler: async (
    ctx,
  ): Promise<{
    folders: Doc<"folders">[];
    files: Doc<"files">[];
    totalFolderCount: number;
    totalFileCount: number;
  }> => {
    const ownerId = await requireUserId(ctx);
    const trashedFolders = await ctx.db
      .query("folders")
      .withIndex("by_owner_trashed", (q) =>
        q.eq("ownerId", ownerId).eq("isTrashed", true),
      )
      .collect();

    const trashedFiles = await ctx.db
      .query("files")
      .withIndex("by_owner_trashed", (q) =>
        q.eq("ownerId", ownerId).eq("isTrashed", true),
      )
      .collect();

    const trashedFolderIds = new Set<Id<"folders">>(
      trashedFolders.map((f) => f._id),
    );

    const topLevelFolders = trashedFolders
      .filter((f) => f.parentId === null || !trashedFolderIds.has(f.parentId))
      .sort((a, b) => (b.trashedAt ?? 0) - (a.trashedAt ?? 0));

    const topLevelFiles = trashedFiles
      .filter((f) => !trashedFolderIds.has(f.parentId))
      .sort((a, b) => (b.trashedAt ?? 0) - (a.trashedAt ?? 0));

    return {
      folders: topLevelFolders,
      files: topLevelFiles,
      totalFolderCount: trashedFolders.length,
      totalFileCount: trashedFiles.length,
    };
  },
});

export const getStorageUsage = query({
  args: {},
  handler: async (
    ctx,
  ): Promise<{
    usedBytes: number;
    quotaBytes: number;
    fileCount: number;
    byCategory: {
      image: number;
      video: number;
      audio: number;
      doc: number;
      file: number;
    };
  }> => {
    const ownerId = await requireUserId(ctx);
    const files = await ctx.db
      .query("files")
      .withIndex("by_owner", (q) => q.eq("ownerId", ownerId))
      .collect();

    const byCategory = {
      image: 0,
      video: 0,
      audio: 0,
      doc: 0,
      file: 0,
    };
    let usedBytes = 0;

    for (const file of files) {
      usedBytes += file.sizeBytes;
      byCategory[file.category] += file.sizeBytes;
    }

    return {
      usedBytes,
      quotaBytes: DEFAULT_STORAGE_QUOTA_BYTES,
      fileCount: files.length,
      byCategory,
    };
  },
});

export const searchDrive = query({
  args: { query: v.string() },
  handler: async (
    ctx,
    { query: rawQuery },
  ): Promise<{
    folders: Doc<"folders">[];
    files: Doc<"files">[];
  }> => {
    const ownerId = await requireUserId(ctx);
    const trimmed = rawQuery.trim();
    if (!trimmed) {
      return { folders: [], files: [] };
    }

    const folders = await ctx.db
      .query("folders")
      .withSearchIndex("search_name", (q) =>
        q.search("name", trimmed).eq("ownerId", ownerId).eq("isTrashed", false),
      )
      .take(30);

    const files = await ctx.db
      .query("files")
      .withSearchIndex("search_name", (q) =>
        q.search("name", trimmed).eq("ownerId", ownerId).eq("isTrashed", false),
      )
      .take(30);

    return { folders, files };
  },
});

export const createTextDocument = mutation({
  args: {
    name: v.string(),
    parentId: v.id("folders"),
    content: v.optional(v.string()),
    mimeType: v.optional(v.string()),
  },
  handler: async (
    ctx,
    { name, parentId, content, mimeType },
  ): Promise<Id<"files">> => {
    const ownerId = await requireUserId(ctx);
    const trimmedName = normalizeName(name, "File");

    const parent = await ctx.db.get(parentId);
    if (parent === null || parent.ownerId !== ownerId || parent.isTrashed) {
      throw new Error("Invalid parent folder");
    }

    const docContent = content ?? "";
    const sizeBytes = utf8ByteLength(docContent);
    const usedBytes = await getUserUsedBytes(ctx, ownerId);
    if (usedBytes + sizeBytes > DEFAULT_STORAGE_QUOTA_BYTES) {
      throw new Error("Storage quota exceeded");
    }

    const inferredMimeType =
      mimeType?.trim() ||
      (trimmedName.toLowerCase().endsWith(".md")
        ? "text/markdown"
        : "text/plain");
    const now = Date.now();

    return await ctx.db.insert("files", {
      ownerId,
      name: trimmedName,
      parentId,
      storageKey: "",
      url: "",
      mimeType: inferredMimeType,
      category: "doc",
      sizeBytes,
      content: docContent,
      isStarred: false,
      isTrashed: false,
      trashedAt: null,
      lastOpenedAt: now,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const updateTextDocument = mutation({
  args: {
    fileId: v.id("files"),
    name: v.optional(v.string()),
    content: v.string(),
  },
  handler: async (ctx, { fileId, name, content }): Promise<void> => {
    const ownerId = await requireUserId(ctx);
    const file = await ctx.db.get(fileId);
    if (file === null || file.ownerId !== ownerId || file.isTrashed) {
      throw new Error("File not found");
    }
    if (file.content === undefined && file.storageKey !== "") {
      throw new Error("Only inline text documents can be edited directly");
    }

    const sizeBytes = utf8ByteLength(content);
    const usedBytes = await getUserUsedBytes(ctx, ownerId);
    if (usedBytes - file.sizeBytes + sizeBytes > DEFAULT_STORAGE_QUOTA_BYTES) {
      throw new Error("Storage quota exceeded");
    }

    const now = Date.now();
    await ctx.db.patch(file._id, {
      ...(name !== undefined ? { name: normalizeName(name, "File") } : {}),
      content,
      sizeBytes,
      updatedAt: now,
      lastOpenedAt: now,
    });
  },
});

export const renameFile = mutation({
  args: {
    fileId: v.id("files"),
    name: v.string(),
  },
  handler: async (ctx, { fileId, name }): Promise<void> => {
    const ownerId = await requireUserId(ctx);
    const trimmedName = normalizeName(name, "File");
    const file = await ctx.db.get(fileId);
    if (file === null || file.ownerId !== ownerId || file.isTrashed) {
      throw new Error("File not found");
    }

    await ctx.db.patch(file._id, {
      name: trimmedName,
      updatedAt: Date.now(),
    });
  },
});

export const moveFile = mutation({
  args: {
    fileId: v.id("files"),
    newParentId: v.id("folders"),
  },
  handler: async (ctx, { fileId, newParentId }): Promise<void> => {
    const ownerId = await requireUserId(ctx);
    const file = await ctx.db.get(fileId);
    if (file === null || file.ownerId !== ownerId || file.isTrashed) {
      throw new Error("File not found");
    }

    await assertValidDestinationFolder(ctx, ownerId, newParentId);

    await ctx.db.patch(file._id, {
      parentId: newParentId,
      updatedAt: Date.now(),
    });
  },
});

export const bulkMove = mutation({
  args: {
    fileIds: v.array(v.id("files")),
    folderIds: v.array(v.id("folders")),
    newParentId: v.id("folders"),
  },
  handler: async (ctx, { fileIds, folderIds, newParentId }): Promise<void> => {
    const ownerId = await requireUserId(ctx);
    await assertValidDestinationFolder(ctx, ownerId, newParentId);

    const uniqueFolderIds = Array.from(new Set(folderIds));
    const uniqueFileIds = Array.from(new Set(fileIds));

    for (const folderId of uniqueFolderIds) {
      const folder = await ctx.db.get(folderId);
      if (folder === null || folder.ownerId !== ownerId || folder.isTrashed) {
        throw new Error("Folder not found");
      }
      if (folder.parentId === null) {
        throw new Error("Cannot move root folder");
      }
      await assertValidDestinationFolder(ctx, ownerId, newParentId, folderId);
    }

    for (const fileId of uniqueFileIds) {
      const file = await ctx.db.get(fileId);
      if (file === null || file.ownerId !== ownerId || file.isTrashed) {
        throw new Error("File not found");
      }
    }

    const now = Date.now();
    for (const folderId of uniqueFolderIds) {
      await ctx.db.patch(folderId, {
        parentId: newParentId,
        updatedAt: now,
      });
    }

    for (const fileId of uniqueFileIds) {
      await ctx.db.patch(fileId, {
        parentId: newParentId,
        updatedAt: now,
      });
    }
  },
});

export const toggleStarFile = mutation({
  args: { fileId: v.id("files") },
  handler: async (ctx, { fileId }): Promise<{ isStarred: boolean }> => {
    const ownerId = await requireUserId(ctx);
    const file = await ctx.db.get(fileId);
    if (file === null || file.ownerId !== ownerId || file.isTrashed) {
      throw new Error("File not found");
    }

    const isStarred = !file.isStarred;
    await ctx.db.patch(file._id, { isStarred, updatedAt: Date.now() });
    return { isStarred };
  },
});

export const touchFile = mutation({
  args: { fileId: v.id("files") },
  handler: async (ctx, { fileId }): Promise<void> => {
    const ownerId = await requireUserId(ctx);
    const file = await ctx.db.get(fileId);
    if (file === null || file.ownerId !== ownerId) {
      throw new Error("File not found");
    }

    await ctx.db.patch(file._id, { lastOpenedAt: Date.now() });
  },
});

export const trashFile = mutation({
  args: { fileId: v.id("files") },
  handler: async (ctx, { fileId }): Promise<void> => {
    const ownerId = await requireUserId(ctx);
    const file = await ctx.db.get(fileId);
    if (file === null || file.ownerId !== ownerId) {
      throw new Error("File not found");
    }

    const now = Date.now();
    await ctx.db.patch(file._id, {
      isTrashed: true,
      trashedAt: now,
      updatedAt: now,
    });
  },
});

export const bulkTrash = mutation({
  args: {
    fileIds: v.array(v.id("files")),
    folderIds: v.array(v.id("folders")),
  },
  handler: async (ctx, { fileIds, folderIds }): Promise<void> => {
    const ownerId = await requireUserId(ctx);
    const now = Date.now();

    const foldersToTrash = new Set<Id<"folders">>();
    const filesToTrash = new Set<Id<"files">>();

    for (const folderId of new Set(folderIds)) {
      const target = await ctx.db.get(folderId);
      if (target === null || target.ownerId !== ownerId) {
        throw new Error("Folder not found");
      }
      if (target.parentId === null) {
        throw new Error("Cannot trash root folder");
      }
      const { folderIds: subtree } = await collectSubtreeFolderIds(
        ctx,
        ownerId,
        folderId,
      );
      for (const id of subtree) {
        foldersToTrash.add(id);
      }
    }

    for (const fileId of new Set(fileIds)) {
      const file = await ctx.db.get(fileId);
      if (file === null || file.ownerId !== ownerId) {
        throw new Error("File not found");
      }
      filesToTrash.add(fileId);
    }

    if (foldersToTrash.size > 0) {
      const ownedFiles = await ctx.db
        .query("files")
        .withIndex("by_owner", (q) => q.eq("ownerId", ownerId))
        .collect();
      for (const file of ownedFiles) {
        if (foldersToTrash.has(file.parentId)) {
          filesToTrash.add(file._id);
        }
      }
    }

    for (const fileId of filesToTrash) {
      await ctx.db.patch(fileId, {
        isTrashed: true,
        trashedAt: now,
        updatedAt: now,
      });
    }

    for (const folderId of foldersToTrash) {
      await ctx.db.patch(folderId, {
        isTrashed: true,
        trashedAt: now,
        updatedAt: now,
      });
    }
  },
});

export const restoreFile = mutation({
  args: { fileId: v.id("files") },
  handler: async (ctx, { fileId }): Promise<void> => {
    const ownerId = await requireUserId(ctx);
    const file = await ctx.db.get(fileId);
    if (file === null || file.ownerId !== ownerId) {
      throw new Error("File not found");
    }
    if (!file.isTrashed) {
      return;
    }

    let parentId = file.parentId;
    const parent = await ctx.db.get(parentId);
    if (parent === null || parent.ownerId !== ownerId || parent.isTrashed) {
      const root = await getOwnedRootFolder(ctx, ownerId);
      if (root === null) {
        throw new Error("No root folder found for restoration");
      }
      parentId = root._id;
    }

    await ctx.db.patch(file._id, {
      parentId,
      isTrashed: false,
      trashedAt: null,
      updatedAt: Date.now(),
    });
  },
});

export const permanentlyDeleteFile = mutation({
  args: { fileId: v.id("files") },
  handler: async (
    ctx,
    { fileId },
  ): Promise<{ deletedStorageKeys: string[] }> => {
    const ownerId = await requireUserId(ctx);
    const file = await ctx.db.get(fileId);
    if (file === null || file.ownerId !== ownerId) {
      throw new Error("File not found");
    }

    await deleteShareLinksForFile(ctx, file._id);
    await ctx.db.delete(file._id);

    return {
      deletedStorageKeys: file.storageKey ? [file.storageKey] : [],
    };
  },
});

export const bulkPermanentlyDelete = mutation({
  args: {
    fileIds: v.array(v.id("files")),
    folderIds: v.array(v.id("folders")),
  },
  handler: async (
    ctx,
    { fileIds, folderIds },
  ): Promise<{ deletedStorageKeys: string[] }> => {
    const ownerId = await requireUserId(ctx);

    const foldersToDelete = new Set<Id<"folders">>();
    const filesToDelete = new Map<Id<"files">, Doc<"files">>();

    for (const folderId of new Set(folderIds)) {
      const target = await ctx.db.get(folderId);
      if (target === null || target.ownerId !== ownerId) {
        throw new Error("Folder not found");
      }
      if (target.parentId === null) {
        throw new Error("Cannot delete root folder");
      }
      const { folderIds: subtree } = await collectSubtreeFolderIds(
        ctx,
        ownerId,
        folderId,
      );
      for (const id of subtree) {
        foldersToDelete.add(id);
      }
    }

    for (const fileId of new Set(fileIds)) {
      const file = await ctx.db.get(fileId);
      if (file === null || file.ownerId !== ownerId) {
        throw new Error("File not found");
      }
      filesToDelete.set(fileId, file);
    }

    if (foldersToDelete.size > 0) {
      const ownedFiles = await ctx.db
        .query("files")
        .withIndex("by_owner", (q) => q.eq("ownerId", ownerId))
        .collect();
      for (const file of ownedFiles) {
        if (foldersToDelete.has(file.parentId)) {
          filesToDelete.set(file._id, file);
        }
      }
    }

    const deletedStorageKeys: string[] = [];
    for (const [fileId, file] of filesToDelete) {
      if (file.storageKey) {
        deletedStorageKeys.push(file.storageKey);
      }
      await deleteShareLinksForFile(ctx, fileId);
      await ctx.db.delete(fileId);
    }

    for (const folderId of foldersToDelete) {
      await deleteShareLinksForFolder(ctx, folderId);
      await ctx.db.delete(folderId);
    }

    return { deletedStorageKeys };
  },
});

export const emptyTrash = mutation({
  args: {},
  handler: async (ctx): Promise<{ deletedStorageKeys: string[] }> => {
    const ownerId = await requireUserId(ctx);

    const trashedFiles = await ctx.db
      .query("files")
      .withIndex("by_owner_trashed", (q) =>
        q.eq("ownerId", ownerId).eq("isTrashed", true),
      )
      .collect();

    const trashedFolders = await ctx.db
      .query("folders")
      .withIndex("by_owner_trashed", (q) =>
        q.eq("ownerId", ownerId).eq("isTrashed", true),
      )
      .collect();

    const deletedStorageKeys: string[] = [];
    for (const file of trashedFiles) {
      if (file.storageKey) {
        deletedStorageKeys.push(file.storageKey);
      }
      await deleteShareLinksForFile(ctx, file._id);
      await ctx.db.delete(file._id);
    }

    for (const folder of trashedFolders) {
      if (folder.parentId === null) continue;
      await deleteShareLinksForFolder(ctx, folder._id);
      await ctx.db.delete(folder._id);
    }

    return { deletedStorageKeys };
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
    name: v.string(),
    mimeType: v.string(),
    category: fileCategoryValidator,
    parentId: v.id("folders"),
    url: v.string(),
    storageKey: v.string(),
    sizeBytes: v.number(),
  },
  handler: async (
    ctx,
    {
      serverSecret,
      ownerId,
      name,
      mimeType,
      category,
      parentId,
      url,
      storageKey,
      sizeBytes,
    },
  ): Promise<Id<"files">> => {
    assertServerSecret(serverSecret);

    if (sizeBytes < 0 || !Number.isFinite(sizeBytes)) {
      throw new Error("Invalid file size");
    }

    const parent = await ctx.db.get(parentId);
    if (parent === null || parent.ownerId !== ownerId || parent.isTrashed) {
      throw new Error("Invalid parent folder");
    }

    const usedBytes = await getUserUsedBytes(ctx, ownerId);
    if (usedBytes + sizeBytes > DEFAULT_STORAGE_QUOTA_BYTES) {
      throw new Error("Storage quota exceeded");
    }

    const trimmedName = normalizeName(name, "File");
    const now = Date.now();

    return await ctx.db.insert("files", {
      ownerId,
      name: trimmedName,
      parentId,
      storageKey,
      url,
      mimeType: mimeType.trim() || "application/octet-stream",
      category,
      sizeBytes,
      isStarred: false,
      isTrashed: false,
      trashedAt: null,
      lastOpenedAt: now,
      createdAt: now,
      updatedAt: now,
    });
  },
});

/** Used by the Clerk `user.deleted` webhook to find storage keys to purge. */
export const getFilesByOwnerForWebhook = query({
  args: { ownerId: v.string(), serverSecret: v.string() },
  handler: async (ctx, { ownerId, serverSecret }): Promise<Doc<"files">[]> => {
    assertServerSecret(serverSecret);
    return await ctx.db
      .query("files")
      .withIndex("by_owner", (q) => q.eq("ownerId", ownerId))
      .collect();
  },
});

/** Used by the Clerk `user.deleted` webhook. */
export const deleteFilesByOwnerForWebhook = mutation({
  args: { ownerId: v.string(), serverSecret: v.string() },
  handler: async (ctx, { ownerId, serverSecret }): Promise<void> => {
    assertServerSecret(serverSecret);
    const files = await ctx.db
      .query("files")
      .withIndex("by_owner", (q) => q.eq("ownerId", ownerId))
      .collect();

    for (const file of files) {
      await deleteShareLinksForFile(ctx, file._id);
      await ctx.db.delete(file._id);
    }
  },
});

/** Daily cron job: purge trashed files and folders older than 30 days. */
export const purgeExpiredTrash = internalMutation({
  args: {},
  handler: async (
    ctx,
  ): Promise<{
    deletedFileCount: number;
    deletedFolderCount: number;
    deletedStorageKeys: string[];
  }> => {
    const cutoff = Date.now() - TRASH_RETENTION_MS;

    const expiredFiles = await ctx.db
      .query("files")
      .filter((q) =>
        q.and(
          q.eq(q.field("isTrashed"), true),
          q.neq(q.field("trashedAt"), null),
          q.lt(q.field("trashedAt"), cutoff),
        ),
      )
      .collect();

    const expiredFolders = await ctx.db
      .query("folders")
      .filter((q) =>
        q.and(
          q.eq(q.field("isTrashed"), true),
          q.neq(q.field("trashedAt"), null),
          q.lt(q.field("trashedAt"), cutoff),
        ),
      )
      .collect();

    const deletedStorageKeys: string[] = [];
    for (const file of expiredFiles) {
      if (file.storageKey) {
        deletedStorageKeys.push(file.storageKey);
      }
      await deleteShareLinksForFile(ctx, file._id);
      await ctx.db.delete(file._id);
    }

    let deletedFolderCount = 0;
    for (const folder of expiredFolders) {
      if (folder.parentId === null) continue;
      await deleteShareLinksForFolder(ctx, folder._id);
      await ctx.db.delete(folder._id);
      deletedFolderCount++;
    }

    return {
      deletedFileCount: expiredFiles.length,
      deletedFolderCount,
      deletedStorageKeys,
    };
  },
});
