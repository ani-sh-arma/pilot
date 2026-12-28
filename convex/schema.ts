import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const fileCategoryValidator = v.union(
  v.literal("file"),
  v.literal("doc"),
  v.literal("image"),
  v.literal("video"),
  v.literal("audio"),
);

export const shareResourceTypeValidator = v.union(
  v.literal("file"),
  v.literal("folder"),
);

export const sharePermissionValidator = v.union(
  v.literal("view"),
  v.literal("download"),
);

export default defineSchema({
  folders: defineTable({
    ownerId: v.string(),
    name: v.string(),
    parentId: v.union(v.id("folders"), v.null()),
    isStarred: v.boolean(),
    isTrashed: v.boolean(),
    trashedAt: v.union(v.number(), v.null()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_owner", ["ownerId"])
    .index("by_owner_parent", ["ownerId", "parentId"])
    .index("by_owner_trashed", ["ownerId", "isTrashed"])
    .index("by_owner_starred", ["ownerId", "isStarred"])
    .searchIndex("search_name", {
      searchField: "name",
      filterFields: ["ownerId", "isTrashed"],
    }),

  files: defineTable({
    ownerId: v.string(),
    name: v.string(),
    parentId: v.id("folders"),
    storageKey: v.string(),
    url: v.string(),
    mimeType: v.string(),
    category: fileCategoryValidator,
    sizeBytes: v.number(),
    content: v.optional(v.string()),
    isStarred: v.boolean(),
    isTrashed: v.boolean(),
    trashedAt: v.union(v.number(), v.null()),
    lastOpenedAt: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_owner", ["ownerId"])
    .index("by_owner_parent", ["ownerId", "parentId"])
    .index("by_owner_trashed", ["ownerId", "isTrashed"])
    .index("by_owner_starred", ["ownerId", "isStarred"])
    .index("by_owner_opened", ["ownerId", "lastOpenedAt"])
    .searchIndex("search_name", {
      searchField: "name",
      filterFields: ["ownerId", "isTrashed"],
    }),

  shareLinks: defineTable({
    token: v.string(),
    ownerId: v.string(),
    resourceType: shareResourceTypeValidator,
    fileId: v.optional(v.id("files")),
    folderId: v.optional(v.id("folders")),
    permission: sharePermissionValidator,
    expiresAt: v.union(v.number(), v.null()),
    revokedAt: v.union(v.number(), v.null()),
    createdAt: v.number(),
  })
    .index("by_token", ["token"])
    .index("by_owner", ["ownerId"])
    .index("by_file", ["fileId"])
    .index("by_folder", ["folderId"]),
});
