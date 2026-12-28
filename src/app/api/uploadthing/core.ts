import { auth } from "@clerk/nextjs/server";
import { createUploadthing, type FileRouter } from "uploadthing/next";
import { UploadThingError } from "uploadthing/server";
import { z } from "zod";
import { classifyFileType } from "~/lib/file-types";
import { Mutations, Queries } from "~/server/db/queries";
import type { Id } from "~/server/db/schema";

const f = createUploadthing();

export const ourFileRouter = {
  pilotUploader: f({
    blob: {
      maxFileSize: "64MB",
      maxFileCount: 10,
    },
  })
    .input(z.object({ folderId: z.string().min(1) }))
    .middleware(async ({ input }) => {
      const user = await auth();
      if (!user.userId) {
        throw new UploadThingError("Unauthorized");
      }

      const folder = await Queries.getFolder(input.folderId as Id<"folders">);
      if (!folder || folder.isTrashed) {
        throw new UploadThingError("Invalid folder id");
      }

      if (folder.ownerId !== user.userId) {
        throw new UploadThingError("Unauthorized");
      }

      return { userId: user.userId, parentId: input.folderId };
    })
    .onUploadComplete(async ({ metadata, file }) => {
      const mimeType = file.type || "application/octet-stream";
      const category = classifyFileType(mimeType, file.name);

      const fileId = await Mutations.createFileFromUpload({
        ownerId: metadata.userId,
        name: file.name,
        mimeType,
        category,
        parentId: metadata.parentId as Id<"folders">,
        url: file.ufsUrl,
        storageKey: file.key,
        sizeBytes: file.size,
      });

      return { uploadedBy: metadata.userId, fileId };
    }),
} satisfies FileRouter;

export type OurFileRouter = typeof ourFileRouter;
