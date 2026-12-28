import { Queries } from "~/server/db/queries";
import PilotContents from "./pilot-contents";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { getErrorMessage } from "~/lib/utils/error-handling";

export default async function Pilot(props: {
  params: Promise<{ folderId: string }>;
}) {
  const params = await props.params;
  if (!/^\d+$/.test(params.folderId)) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <h1>Invalid folder id</h1>
      </div>
    );
  }
  const safeFolderId = Number(params.folderId);
  if (!Number.isSafeInteger(safeFolderId)) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <h1>Invalid folder id</h1>
      </div>
    );
  }

  const user = await auth();
  if (!user.userId) {
    return redirect("/");
  }

  const folder = await Queries.getFolderById(BigInt(safeFolderId));
  if (!folder[0] || folder[0].ownerId !== user.userId) {
    return redirect("/");
  }

  try {
    const filesPromise = Queries.getFiles(BigInt(safeFolderId));
    const foldersPromise = Queries.getFolders(BigInt(safeFolderId));
    const parentPromise = Queries.getAllParentsForFolder(BigInt(safeFolderId));
    const [folders, files, parents] = await Promise.all([
      foldersPromise,
      filesPromise,
      parentPromise,
    ]);
    return (
      <PilotContents
        files={files}
        folders={folders}
        parents={parents}
        folder={folder[0]}
      />
    );
  } catch (e) {
    console.log(`Error : ${getErrorMessage(e)}`);
    return redirect("/");
  }
}
