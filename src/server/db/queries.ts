import "server-only";
import { api } from "../../../convex/_generated/api";
import type { Doc } from "../../../convex/_generated/dataModel";
import {
  getAuthenticatedConvexClient,
  getConvexServerSecret,
  getServerConvexClient,
} from "~/server/db";
import type { DB_File, DB_Folder } from "~/server/db/schema";

/**
 * Data access layer backed by Convex.
 *
 * User-facing calls authenticate per-request via Clerk JWT (`template: "convex"`)
 * so Convex derives `ownerId` from `ctx.auth.getUserIdentity()`.
 * Webhook/upload-callback calls run outside user sessions and authenticate via
 * `CONVEX_SERVER_SECRET`.
 */
function toFile(file: Doc<"files">): DB_File {
  return {
    id: BigInt(file.id),
    ownerId: file.ownerId,
    name: file.name,
    type: file.type,
    parentId: BigInt(file.parentId),
    url: file.url,
    fileKey: file.fileKey,
    size: file.size,
    createdAt: new Date(file.createdAt),
  };
}

function toFolder(folder: Doc<"folders">): DB_Folder {
  return {
    id: BigInt(folder.id),
    ownerId: folder.ownerId,
    name: folder.name,
    parentId: folder.parentId === null ? null : BigInt(folder.parentId),
    createdAt: new Date(folder.createdAt),
  };
}

export const Queries = {
  getAllParentsForFolder: async function (
    folderId: bigint,
  ): Promise<DB_Folder[]> {
    const convex = await getAuthenticatedConvexClient();
    const parents = await convex.query(api.folders.getAllParentsForFolder, {
      folderId: Number(folderId),
    });
    return parents.map(toFolder);
  },

  getFiles: async function (folderId: bigint): Promise<DB_File[]> {
    const convex = await getAuthenticatedConvexClient();
    const files = await convex.query(api.files.getFiles, {
      folderId: Number(folderId),
    });
    return files.map(toFile);
  },

  getFileById: async function (fileId: bigint): Promise<DB_File | null> {
    const convex = await getAuthenticatedConvexClient();
    const file = await convex.query(api.files.getFileById, {
      fileId: Number(fileId),
    });
    return file === null ? null : toFile(file);
  },

  getFolders: async function (folderId: bigint): Promise<DB_Folder[]> {
    const convex = await getAuthenticatedConvexClient();
    const folders = await convex.query(api.folders.getFolders, {
      folderId: Number(folderId),
    });
    return folders.map(toFolder);
  },

  getFolderById: async function (folderId: bigint): Promise<DB_Folder[]> {
    const convex = await getAuthenticatedConvexClient();
    const folders = await convex.query(api.folders.getFolderById, {
      folderId: Number(folderId),
    });
    return folders.map(toFolder);
  },

  getRootFolderForUser: async function (): Promise<DB_Folder | undefined> {
    const convex = await getAuthenticatedConvexClient();
    const folder = await convex.query(api.folders.getRootFolderForUser, {});
    return folder === null ? undefined : toFolder(folder);
  },

  /** Webhook-only: fetches all files owned by a deleted Clerk user. */
  getFilesByOwnerForWebhook: async function (
    ownerId: string,
  ): Promise<DB_File[]> {
    const convex = getServerConvexClient();
    const files = await convex.query(api.files.getFilesByOwnerForWebhook, {
      ownerId,
      serverSecret: getConvexServerSecret(),
    });
    return files.map(toFile);
  },
};

export const Mutations = {
  createFile: async function (input: {
    file: {
      name: string;
      type: string;
      parentId: bigint;
      url: string;
      fileKey: string;
      size: string;
    };
  }): Promise<void> {
    const convex = await getAuthenticatedConvexClient();
    await convex.mutation(api.files.createFile, {
      name: input.file.name,
      type: input.file.type,
      parentId: Number(input.file.parentId),
      url: input.file.url,
      fileKey: input.file.fileKey,
      size: input.file.size,
    });
  },

  /** Upload callback only: runs without a Clerk user session cookie. */
  createFileFromUpload: async function (input: {
    file: {
      name: string;
      type: string;
      ownerId: string;
      parentId: bigint;
      url: string;
      fileKey: string;
      size: string;
    };
  }): Promise<void> {
    const convex = getServerConvexClient();
    await convex.mutation(api.files.createFileFromUpload, {
      serverSecret: getConvexServerSecret(),
      name: input.file.name,
      type: input.file.type,
      ownerId: input.file.ownerId,
      parentId: Number(input.file.parentId),
      url: input.file.url,
      fileKey: input.file.fileKey,
      size: input.file.size,
    });
  },

  /** Deletes the owned file and returns its authoritative storage key. */
  deleteFile: async function (input: {
    file: {
      fileId: bigint;
    };
  }): Promise<string | null> {
    const convex = await getAuthenticatedConvexClient();
    const result = await convex.mutation(api.files.deleteFile, {
      fileId: Number(input.file.fileId),
    });
    return result.fileKey;
  },

  createFolder: async function (input: {
    folder: {
      name: string;
      parentId: bigint | null;
    };
  }): Promise<void> {
    const convex = await getAuthenticatedConvexClient();
    await convex.mutation(api.folders.createFolder, {
      name: input.folder.name,
      parentId:
        input.folder.parentId === null ? null : Number(input.folder.parentId),
    });
  },

  renameFolder: async function (input: {
    folder: {
      name: string;
      folderId: bigint;
    };
  }): Promise<void> {
    const convex = await getAuthenticatedConvexClient();
    await convex.mutation(api.folders.renameFolder, {
      name: input.folder.name,
      folderId: Number(input.folder.folderId),
    });
  },

  /** Deletes the owned folder subtree and returns all deleted storage keys. */
  deleteFolder: async function (input: {
    folder: {
      folderId: bigint;
    };
  }): Promise<string[]> {
    const convex = await getAuthenticatedConvexClient();
    const result = await convex.mutation(api.folders.deleteFolder, {
      folderId: Number(input.folder.folderId),
    });
    return result.deletedFileKeys;
  },

  onBoardUser: async function (): Promise<bigint> {
    const convex = await getAuthenticatedConvexClient();
    const rootId = await convex.mutation(api.folders.onBoardUser, {});
    return BigInt(rootId);
  },

  moveFolderTo: async function (input: {
    folder: {
      folderId: bigint;
      newParentId: bigint;
    };
  }): Promise<void> {
    const convex = await getAuthenticatedConvexClient();
    await convex.mutation(api.folders.moveFolderTo, {
      folderId: Number(input.folder.folderId),
      newParentId: Number(input.folder.newParentId),
    });
  },

  moveFileTo: async function (input: {
    file: {
      fileId: bigint;
      newParentId: bigint;
    };
  }): Promise<void> {
    const convex = await getAuthenticatedConvexClient();
    await convex.mutation(api.files.moveFileTo, {
      fileId: Number(input.file.fileId),
      newParentId: Number(input.file.newParentId),
    });
  },

  /** Webhook-only: purges all file rows for a deleted Clerk user. */
  deleteFilesByOwnerForWebhook: async function (
    ownerId: string,
  ): Promise<void> {
    const convex = getServerConvexClient();
    await convex.mutation(api.files.deleteFilesByOwnerForWebhook, {
      ownerId,
      serverSecret: getConvexServerSecret(),
    });
  },

  /** Webhook-only: purges all folder rows for a deleted Clerk user. */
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
