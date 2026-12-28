"use server";

import { auth } from "@clerk/nextjs/server";
import { UTApi } from "uploadthing/server";
import { AppError, getErrorMessage } from "~/lib/utils/error-handling";
import { Mutations, Queries } from "~/server/db/queries";

const utApi = new UTApi();

export async function createFolderAction(folderName: string, parentId: number) {
  try {
    const user = await auth();
    if (!user.userId) throw new AppError("Unauthorized");

    const trimmedName = folderName.trim();
    if (!trimmedName) throw new AppError("Folder name cannot be empty");

    const folder = await Queries.getFolderById(BigInt(parentId));
    if (!folder[0]) throw new AppError("Invalid folder id");
    if (folder[0].ownerId !== user.userId) throw new AppError("Unauthorized");

    await Mutations.createFolder({
      folder: {
        name: trimmedName,
        parentId: BigInt(parentId),
      },
    });
  } catch (error) {
    throw new AppError(
      error instanceof Error ? error.message : "Failed to create folder",
    );
  }
}

export async function renameFolderAction(folderName: string, folderId: number) {
  try {
    const user = await auth();
    if (!user.userId) throw new AppError("Unauthorized");

    const trimmedName = folderName.trim();
    if (!trimmedName) throw new AppError("Folder name cannot be empty");

    const folder = await Queries.getFolderById(BigInt(folderId));
    if (!folder[0]) throw new AppError("Invalid folder id");
    if (folder[0].ownerId !== user.userId) throw new AppError("Unauthorized");

    await Mutations.renameFolder({
      folder: {
        name: trimmedName,
        folderId: BigInt(folderId),
      },
    });
  } catch (error) {
    throw new AppError(getErrorMessage(error));
  }
}

export async function deleteFolderAction(folderId: bigint) {
  try {
    const user = await auth();
    if (!user.userId) {
      throw new Error("Unauthorized");
    }

    const deletedFileKeys = await Mutations.deleteFolder({
      folder: { folderId },
    });

    if (deletedFileKeys.length > 0) {
      await utApi.deleteFiles(deletedFileKeys);
    }
  } catch (error) {
    throw new Error(`Failed to delete folder: ${getErrorMessage(error)}`);
  }
}

export async function getFolderByIdAction(folderId: bigint) {
  try {
    const user = await auth();
    if (!user.userId) throw new AppError("Unauthorized");

    const folder = await Queries.getFolderById(BigInt(folderId));
    if (folder[0] && folder[0].ownerId !== user.userId) {
      throw new AppError("Unauthorized");
    }

    return folder;
  } catch (error) {
    throw new AppError(
      error instanceof Error ? error.message : "Failed to fetch folder",
    );
  }
}

export async function getAllFolders(parentId: bigint) {
  try {
    const user = await auth();
    if (!user.userId) throw new AppError("Unauthorized");

    const parent = await Queries.getFolderById(parentId);
    if (!parent[0] || parent[0].ownerId !== user.userId) {
      throw new AppError("Unauthorized");
    }

    return await Queries.getFolders(parentId);
  } catch (error) {
    console.error("Error fetching folders:", error);
    return [];
  }
}
