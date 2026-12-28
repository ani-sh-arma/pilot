"use server";

import { auth } from "@clerk/nextjs/server";
import { getErrorMessage } from "~/lib/utils/error-handling";
import { Mutations } from "~/server/db/queries";
import type { Id } from "~/server/db/schema";

export async function moveFileToFolder(fileId: string, newParentId: string) {
  try {
    const user = await auth();
    if (!user.userId) {
      throw new Error("Unauthorized");
    }

    await Mutations.moveFile({
      fileId: fileId as Id<"files">,
      newParentId: newParentId as Id<"folders">,
    });
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}

export async function moveFolderToFolder(
  folderId: string,
  newParentId: string,
) {
  try {
    const user = await auth();
    if (!user.userId) {
      throw new Error("Unauthorized");
    }

    await Mutations.moveFolder({
      folderId: folderId as Id<"folders">,
      newParentId: newParentId as Id<"folders">,
    });
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}
