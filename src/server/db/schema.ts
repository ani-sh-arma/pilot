/**
 * Document shapes returned by the data layer.
 *
 * These mirror the columns the app used to read from the SQL database. Ids are
 * exposed as `bigint` and timestamps as `Date` so that the rest of the app does
 * not have to care which datastore is behind it.
 */
export type DB_File = {
  id: bigint;
  ownerId: string;
  name: string | null;
  type: string | null;
  parentId: bigint;
  url: string | null;
  fileKey: string | null;
  size: string | null;
  createdAt: Date;
};

export type DB_Folder = {
  id: bigint;
  ownerId: string;
  name: string;
  parentId: bigint | null;
  createdAt: Date;
};

/**
 * Compatibility aliases kept so existing `typeof file_table.$inferSelect`
 * references continue to work now that the Drizzle schema has been removed.
 * Prefer `DB_File` / `DB_Folder` in new code.
 */
export const file_table = {} as { $inferSelect: DB_File };
export const folder_table = {} as { $inferSelect: DB_Folder };
