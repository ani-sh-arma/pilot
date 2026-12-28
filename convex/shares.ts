import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import { sharePermissionValidator, shareResourceTypeValidator } from "./schema";
import { generateShareToken, requireUserId } from "./util";

type SharedFilePayload = {
  _id: Doc<"files">["_id"];
  name: string;
  mimeType: string;
  category: Doc<"files">["category"];
  sizeBytes: number;
  url: string;
  content?: string;
  updatedAt: number;
};

type SharedFolderPayload = {
  _id: Doc<"folders">["_id"];
  name: string;
  updatedAt: number;
};

function toSharedFile(file: Doc<"files">): SharedFilePayload {
  return {
    _id: file._id,
    name: file.name,
    mimeType: file.mimeType,
    category: file.category,
    sizeBytes: file.sizeBytes,
    url: file.url,
    ...(file.content !== undefined ? { content: file.content } : {}),
    updatedAt: file.updatedAt,
  };
}

export const createShareLink = mutation({
  args: {
    resourceType: shareResourceTypeValidator,
    fileId: v.optional(v.id("files")),
    folderId: v.optional(v.id("folders")),
    permission: sharePermissionValidator,
    expiresInHours: v.optional(v.union(v.number(), v.null())),
  },
  handler: async (
    ctx,
    { resourceType, fileId, folderId, permission, expiresInHours },
  ): Promise<Doc<"shareLinks">> => {
    const ownerId = await requireUserId(ctx);

    if (resourceType === "file") {
      if (!fileId || folderId) {
        throw new Error("File share link requires only fileId");
      }
      const file = await ctx.db.get(fileId);
      if (file === null || file.ownerId !== ownerId || file.isTrashed) {
        throw new Error("File not found");
      }
    } else {
      if (!folderId || fileId) {
        throw new Error("Folder share link requires only folderId");
      }
      const folder = await ctx.db.get(folderId);
      if (folder === null || folder.ownerId !== ownerId || folder.isTrashed) {
        throw new Error("Folder not found");
      }
    }

    const now = Date.now();
    let expiresAt: number | null = null;
    if (expiresInHours !== undefined && expiresInHours !== null) {
      if (!Number.isFinite(expiresInHours) || expiresInHours <= 0) {
        throw new Error("Expiration hours must be a positive number");
      }
      expiresAt = now + expiresInHours * 60 * 60 * 1000;
    }

    const shareId = await ctx.db.insert("shareLinks", {
      token: generateShareToken(),
      ownerId,
      resourceType,
      ...(resourceType === "file" ? { fileId } : { folderId }),
      permission,
      expiresAt,
      revokedAt: null,
      createdAt: now,
    });

    const created = await ctx.db.get(shareId);
    if (created === null) {
      throw new Error("Failed to create share link");
    }
    return created;
  },
});

export const listMyShares = query({
  args: {},
  handler: async (
    ctx,
  ): Promise<
    Array<
      Doc<"shareLinks"> & {
        resourceName: string;
        resourceCategory?: Doc<"files">["category"];
        resourceSizeBytes?: number;
      }
    >
  > => {
    const ownerId = await requireUserId(ctx);
    const now = Date.now();
    const links = await ctx.db
      .query("shareLinks")
      .withIndex("by_owner", (q) => q.eq("ownerId", ownerId))
      .collect();

    const active: Array<
      Doc<"shareLinks"> & {
        resourceName: string;
        resourceCategory?: Doc<"files">["category"];
        resourceSizeBytes?: number;
      }
    > = [];

    for (const link of links) {
      if (link.revokedAt !== null) continue;
      if (link.expiresAt !== null && link.expiresAt <= now) continue;

      if (link.resourceType === "file" && link.fileId) {
        const file = await ctx.db.get(link.fileId);
        if (file === null || file.ownerId !== ownerId || file.isTrashed) {
          continue;
        }
        active.push({
          ...link,
          resourceName: file.name,
          resourceCategory: file.category,
          resourceSizeBytes: file.sizeBytes,
        });
      } else if (link.resourceType === "folder" && link.folderId) {
        const folder = await ctx.db.get(link.folderId);
        if (folder === null || folder.ownerId !== ownerId || folder.isTrashed) {
          continue;
        }
        active.push({
          ...link,
          resourceName: folder.name,
        });
      }
    }

    return active.sort((a, b) => b.createdAt - a.createdAt);
  },
});

export const listSharesForResource = query({
  args: {
    fileId: v.optional(v.id("files")),
    folderId: v.optional(v.id("folders")),
  },
  handler: async (ctx, { fileId, folderId }): Promise<Doc<"shareLinks">[]> => {
    const ownerId = await requireUserId(ctx);
    if ((fileId && folderId) || (!fileId && !folderId)) {
      throw new Error("Provide exactly one of fileId or folderId");
    }

    const now = Date.now();
    if (fileId) {
      const file = await ctx.db.get(fileId);
      if (file === null || file.ownerId !== ownerId) {
        throw new Error("File not found");
      }
      const links = await ctx.db
        .query("shareLinks")
        .withIndex("by_file", (q) => q.eq("fileId", fileId))
        .collect();
      return links
        .filter(
          (l) =>
            l.ownerId === ownerId &&
            l.revokedAt === null &&
            (l.expiresAt === null || l.expiresAt > now),
        )
        .sort((a, b) => b.createdAt - a.createdAt);
    }

    const targetFolderId = folderId!;
    const folder = await ctx.db.get(targetFolderId);
    if (folder === null || folder.ownerId !== ownerId) {
      throw new Error("Folder not found");
    }
    const links = await ctx.db
      .query("shareLinks")
      .withIndex("by_folder", (q) => q.eq("folderId", targetFolderId))
      .collect();
    return links
      .filter(
        (l) =>
          l.ownerId === ownerId &&
          l.revokedAt === null &&
          (l.expiresAt === null || l.expiresAt > now),
      )
      .sort((a, b) => b.createdAt - a.createdAt);
  },
});

export const revokeShareLink = mutation({
  args: { shareId: v.id("shareLinks") },
  handler: async (ctx, { shareId }): Promise<void> => {
    const ownerId = await requireUserId(ctx);
    const share = await ctx.db.get(shareId);
    if (share === null || share.ownerId !== ownerId) {
      throw new Error("Share link not found");
    }

    await ctx.db.patch(share._id, { revokedAt: Date.now() });
  },
});

/**
 * Public query resolving a share token without authentication.
 * Never exposes `ownerId` or `storageKey`.
 */
export const resolveShareToken = query({
  args: { token: v.string() },
  handler: async (
    ctx,
    { token },
  ): Promise<
    | { status: "not_found" | "expired" | "revoked" }
    | {
        status: "ok";
        permission: Doc<"shareLinks">["permission"];
        expiresAt: number | null;
        resourceType: Doc<"shareLinks">["resourceType"];
        file?: SharedFilePayload;
        folder?: SharedFolderPayload;
        folderFiles?: SharedFilePayload[];
        folderSubfolders?: Array<{ _id: Doc<"folders">["_id"]; name: string }>;
      }
  > => {
    const share = await ctx.db
      .query("shareLinks")
      .withIndex("by_token", (q) => q.eq("token", token))
      .unique();

    if (share === null) {
      return { status: "not_found" };
    }
    if (share.revokedAt !== null) {
      return { status: "revoked" };
    }
    if (share.expiresAt !== null && share.expiresAt <= Date.now()) {
      return { status: "expired" };
    }

    if (share.resourceType === "file") {
      if (!share.fileId) {
        return { status: "not_found" };
      }
      const file = await ctx.db.get(share.fileId);
      if (file === null || file.isTrashed) {
        return { status: "not_found" };
      }
      return {
        status: "ok",
        permission: share.permission,
        expiresAt: share.expiresAt,
        resourceType: "file",
        file: toSharedFile(file),
      };
    }

    if (!share.folderId) {
      return { status: "not_found" };
    }
    const folder = await ctx.db.get(share.folderId);
    if (folder === null || folder.isTrashed) {
      return { status: "not_found" };
    }

    const childFiles = await ctx.db
      .query("files")
      .withIndex("by_owner_parent", (q) =>
        q.eq("ownerId", folder.ownerId).eq("parentId", folder._id),
      )
      .collect();

    const childFolders = await ctx.db
      .query("folders")
      .withIndex("by_owner_parent", (q) =>
        q.eq("ownerId", folder.ownerId).eq("parentId", folder._id),
      )
      .collect();

    return {
      status: "ok",
      permission: share.permission,
      expiresAt: share.expiresAt,
      resourceType: "folder",
      folder: {
        _id: folder._id,
        name: folder.name,
        updatedAt: folder.updatedAt,
      },
      folderFiles: childFiles
        .filter((f) => !f.isTrashed)
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(toSharedFile),
      folderSubfolders: childFolders
        .filter((f) => !f.isTrashed)
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((f) => ({ _id: f._id, name: f.name })),
    };
  },
});
