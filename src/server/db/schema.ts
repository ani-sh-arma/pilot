import type { Doc, Id } from "../../../convex/_generated/dataModel";

export type DriveFile = Doc<"files">;
export type DriveFolder = Doc<"folders">;
export type ShareLink = Doc<"shareLinks">;

export type DriveFileId = Id<"files">;
export type DriveFolderId = Id<"folders">;
export type ShareLinkId = Id<"shareLinks">;

export type { Doc, Id };
