import "server-only";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import type { FileCategory } from "~/lib/file-types";
import {
  getAuthenticatedConvexClient,
  getConvexServerSecret,
  getServerConvexClient,
} from "~/server/db";
import type { DriveFile, DriveFolder } from "~/server/db/schema";

/**
 * Server-side data access facade backed by Convex native documents and IDs.
 *
 * User-facing calls authenticate per-request via Clerk JWT (`template: "convex"`).
 * Webhook and upload-callback calls run outside user sessions and authenticate
 * via `CONVEX_SERVER_SECRET`.
 */
export const Queries = {
  getRootFolder: async function (): Promise<DriveFolder | null> {
    const convex = await getAuthenticatedConvexClient();
    return await convex.query(api.folders.getRootFolder, {});
  },

  getFolder: async function (
    folderId: Id<"folders">,
  ): Promise<DriveFolder | null> {
    const convex = await getAuthenticatedConvexClient();
    return await convex.query(api.folders.getFolder, { folderId });
  },

  getFolderContents: async function (folderId: Id<"folders">): Promise<{
    folder: DriveFolder;
    parents: DriveFolder[];
    folders: DriveFolder[];
    files: DriveFile[];
  } | null> {
    const convex = await getAuthenticatedConvexClient();
    return await convex.query(api.folders.getFolderContents, { folderId });
  },

  getChildFolders: async function (
    parentId: Id<"folders">,
  ): Promise<DriveFolder[]> {
    const convex = await getAuthenticatedConvexClient();
    return await convex.query(api.folders.getChildFolders, { parentId });
  },

  getFile: async function (fileId: Id<"files">): Promise<DriveFile | null> {
    const convex = await getAuthenticatedConvexClient();
    return await convex.query(api.files.getFile, { fileId });
  },

  getRecentFiles: async function (): Promise<DriveFile[]> {
    const convex = await getAuthenticatedConvexClient();
    return await convex.query(api.files.getRecentFiles, {});
  },

  getStarredItems: async function (): Promise<{
    folders: DriveFolder[];
    files: DriveFile[];
  }> {
    const convex = await getAuthenticatedConvexClient();
    return await convex.query(api.files.getStarredItems, {});
  },

  getTrashedItems: async function (): Promise<{
    folders: DriveFolder[];
    files: DriveFile[];
    totalFolderCount: number;
    totalFileCount: number;
  }> {
    const convex = await getAuthenticatedConvexClient();
    return await convex.query(api.files.getTrashedItems, {});
  },

  getStorageUsage: async function () {
    const convex = await getAuthenticatedConvexClient();
    return await convex.query(api.files.getStorageUsage, {});
  },

  searchDrive: async function (query: string): Promise<{
    folders: DriveFolder[];
    files: DriveFile[];
  }> {
    const convex = await getAuthenticatedConvexClient();
    return await convex.query(api.files.searchDrive, { query });
  },

  resolveShareToken: async function (token: string) {
    const convex = getServerConvexClient();
    return await convex.query(api.shares.resolveShareToken, { token });
  },

  /** Webhook-only: fetches all files owned by a deleted Clerk user. */
  getFilesByOwnerForWebhook: async function (
    ownerId: string,
  ): Promise<DriveFile[]> {
    const convex = getServerConvexClient();
    return await convex.query(api.files.getFilesByOwnerForWebhook, {
      ownerId,
      serverSecret: getConvexServerSecret(),
    });
  },
};

export const Mutations = {
  ensureHomeVault: async function (): Promise<Id<"folders">> {
    const convex = await getAuthenticatedConvexClient();
    return await convex.mutation(api.folders.ensureHomeVault, {});
  },

  createFolder: async function (input: {
    name: string;
    parentId: Id<"folders">;
  }): Promise<Id<"folders">> {
    const convex = await getAuthenticatedConvexClient();
    return await convex.mutation(api.folders.createFolder, input);
  },

  renameFolder: async function (input: {
    folderId: Id<"folders">;
    name: string;
  }): Promise<void> {
    const convex = await getAuthenticatedConvexClient();
    await convex.mutation(api.folders.renameFolder, input);
  },

  moveFolder: async function (input: {
    folderId: Id<"folders">;
    newParentId: Id<"folders">;
  }): Promise<void> {
    const convex = await getAuthenticatedConvexClient();
    await convex.mutation(api.folders.moveFolder, input);
  },

  permanentlyDeleteFolder: async function (
    folderId: Id<"folders">,
  ): Promise<{ deletedStorageKeys: string[] }> {
    const convex = await getAuthenticatedConvexClient();
    return await convex.mutation(api.folders.permanentlyDeleteFolder, {
      folderId,
    });
  },

  moveFile: async function (input: {
    fileId: Id<"files">;
    newParentId: Id<"folders">;
  }): Promise<void> {
    const convex = await getAuthenticatedConvexClient();
    await convex.mutation(api.files.moveFile, input);
  },

  permanentlyDeleteFile: async function (
    fileId: Id<"files">,
  ): Promise<{ deletedStorageKeys: string[] }> {
    const convex = await getAuthenticatedConvexClient();
    return await convex.mutation(api.files.permanentlyDeleteFile, { fileId });
  },

  bulkPermanentlyDelete: async function (input: {
    fileIds: Id<"files">[];
    folderIds: Id<"folders">[];
  }): Promise<{ deletedStorageKeys: string[] }> {
    const convex = await getAuthenticatedConvexClient();
    return await convex.mutation(api.files.bulkPermanentlyDelete, input);
  },

  emptyTrash: async function (): Promise<{ deletedStorageKeys: string[] }> {
    const convex = await getAuthenticatedConvexClient();
    return await convex.mutation(api.files.emptyTrash, {});
  },

  /** Upload callback only: runs without a Clerk user session cookie. */
  createFileFromUpload: async function (input: {
    ownerId: string;
    name: string;
    mimeType: string;
    category: FileCategory;
    parentId: Id<"folders">;
    url: string;
    storageKey: string;
    sizeBytes: number;
  }): Promise<Id<"files">> {
    const convex = getServerConvexClient();
    return await convex.mutation(api.files.createFileFromUpload, {
      serverSecret: getConvexServerSecret(),
      ...input,
    });
  },

  /** Webhook-only: purges all file rows and share links for a deleted user. */
  deleteFilesByOwnerForWebhook: async function (
    ownerId: string,
  ): Promise<void> {
    const convex = getServerConvexClient();
    await convex.mutation(api.files.deleteFilesByOwnerForWebhook, {
      ownerId,
      serverSecret: getConvexServerSecret(),
    });
  },

  /** Webhook-only: purges all folder rows and share links for a deleted user. */
  deleteFoldersByOwnerForWebhook: async function (
    ownerId: string,
  ): Promise<void> {
    const convex = getServerConvexClient();
    await convex.mutation(api.folders.deleteFoldersByOwnerForWebhook, {
      ownerId,
      serverSecret: getConvexServerSecret(),
    });
  },
};
