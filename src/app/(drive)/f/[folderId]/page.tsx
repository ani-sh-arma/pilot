import type { DriveFolderId } from "~/components/drive/types";
import { FolderView } from "./folder-view";

export default async function FolderPage({
  params,
}: {
  params: Promise<{ folderId: string }>;
}) {
  const { folderId } = await params;

  return <FolderView folderId={folderId as DriveFolderId} />;
}
