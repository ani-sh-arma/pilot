"use server";

import { auth } from "@clerk/nextjs/server";
import { getErrorMessage } from "~/lib/utils/error-handling";
import { Mutations } from "../db/queries";

export async function moveFileToFolder(fileId: bigint, newParentId: bigint) {
  try {
    const user = await auth();
    if (!user.userId) {
      throw new Error("Unauthorized");
    }

    await Mutations.moveFileTo({
      file: {
        fileId,
        newParentId,
      },
    });
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}

export async function moveFolderToFolder(
  folderId: bigint,
  newParentId: bigint,
) {
  try {
    const user = await auth();
    if (!user.userId) {
      throw new Error("Unauthorized");
    }

    await Mutations.moveFolderTo({
      folder: {
        folderId,
        newParentId,
      },
    });
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}
