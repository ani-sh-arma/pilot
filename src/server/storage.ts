import "server-only";
import { UTApi } from "uploadthing/server";

const utApi = new UTApi();
const DELETE_BATCH_SIZE = 100;

/**
 * Delete object storage blobs by their authoritative storage keys.
 * Empty keys (e.g. native inline text/markdown documents) are ignored.
 */
export async function deleteStorageObjects(keys: string[]): Promise<void> {
  const validKeys = Array.from(
    new Set(keys.map((key) => key.trim()).filter(Boolean)),
  );
  if (validKeys.length === 0) {
    return;
  }

  for (let i = 0; i < validKeys.length; i += DELETE_BATCH_SIZE) {
    const batch = validKeys.slice(i, i + DELETE_BATCH_SIZE);
    await utApi.deleteFiles(batch);
  }
}
