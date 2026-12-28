"use server";

import { auth } from "@clerk/nextjs/server";
import { getErrorMessage } from "~/lib/utils/error-handling";
import { Mutations } from "~/server/db/queries";
import type { Id } from "~/server/db/schema";
import { deleteStorageObjects } from "~/server/storage";

export async function permanentlyDeleteFolderAction(folderId: string) {
  try {
    const user = await auth();
    if (!user.userId) {
      throw new Error("Unauthorized");
    }

    const { deletedStorageKeys } = await Mutations.permanentlyDeleteFolder(
      folderId as Id<"folders">,
    );
    await deleteStorageObjects(deletedStorageKeys);
  } catch (error) {
    throw new Error(`Failed to delete folder: ${getErrorMessage(error)}`);
  }
}
