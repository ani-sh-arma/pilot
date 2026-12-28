import type { Doc, Id } from "../../../convex/_generated/dataModel";

export type DriveFile = Doc<"files">;
export type DriveFolder = Doc<"folders">;
export type DriveShareLink = Doc<"shareLinks">;

export type DriveFileId = Id<"files">;
export type DriveFolderId = Id<"folders">;
export type DriveShareLinkId = Id<"shareLinks">;

export type DriveViewMode = "list" | "grid";
export type DriveSortField = "name" | "updatedAt" | "sizeBytes";
export type DriveSortDirection = "asc" | "desc";
export type DriveCategoryFilter =
  | "all"
  | "image"
  | "doc"
  | "video"
  | "audio"
  | "file";

export type ShareTarget =
  | { resourceType: "file"; file: DriveFile }
  | { resourceType: "folder"; folder: DriveFolder };

export interface UploadItem {
  id: string;
  name: string;
  sizeBytes: number;
  progress: number;
  status: "queued" | "uploading" | "done" | "error";
  error?: string;
}

export interface DragPayload {
  fileIds: DriveFileId[];
  folderIds: DriveFolderId[];
}

export const PILOT_DRAG_MIME = "application/x-pilot-drive-items";
