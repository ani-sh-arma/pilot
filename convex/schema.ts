import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

/**
 * Convex schema for Pilot.
 *
 * Currently preserves numeric `id` fields via `counters` to keep `/f/[folderId]`
 * URLs backward-compatible during Phase 0; Phase 1 will migrate to native
 * Convex `Id<"folders">` / `Id<"files">` and expand metadata (trash, stars,
 * search indexes, share links, R2 keys).
 */
export default defineSchema({
  counters: defineTable({
    name: v.string(),
    value: v.number(),
  }).index("by_name", ["name"]),

  files: defineTable({
    id: v.number(),
    ownerId: v.string(),
    name: v.union(v.string(), v.null()),
    type: v.union(v.string(), v.null()),
    parentId: v.number(),
    url: v.union(v.string(), v.null()),
    fileKey: v.union(v.string(), v.null()),
    size: v.union(v.string(), v.null()),
    createdAt: v.number(),
  })
    .index("by_numeric_id", ["id"])
    .index("by_parent", ["parentId"])
    .index("by_owner", ["ownerId"])
    .index("by_owner_parent", ["ownerId", "parentId"]),

  folders: defineTable({
    id: v.number(),
    ownerId: v.string(),
    name: v.string(),
    parentId: v.union(v.number(), v.null()),
    createdAt: v.number(),
  })
    .index("by_numeric_id", ["id"])
    .index("by_parent", ["parentId"])
    .index("by_owner", ["ownerId"])
    .index("by_owner_parent", ["ownerId", "parentId"]),
});
