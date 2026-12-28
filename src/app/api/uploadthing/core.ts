import { auth } from "@clerk/nextjs/server";
import { createUploadthing, type FileRouter } from "uploadthing/next";
import { UploadThingError } from "uploadthing/server";
import { z } from "zod";
import { classifyFileType } from "~/lib/file-types";
import { Mutations, Queries } from "~/server/db/queries";

const f = createUploadthing();

export const ourFileRouter = {
  pilotUploader: f({
    blob: {
      maxFileSize: "64MB",
      maxFileCount: 10,
    },
  })
    .input(z.object({ folderId: z.number().int().nonnegative() }))
    .middleware(async ({ input }) => {
      const user = await auth();
      if (!user.userId) {
        throw new UploadThingError("Unauthorized");
      }

      const folder = await Queries.getFolderById(BigInt(input.folderId));
      if (!folder[0]) {
        throw new UploadThingError("Invalid folder id");
      }

      if (folder[0].ownerId !== user.userId) {
        throw new UploadThingError("Unauthorized");
      }

      return { userId: user.userId, parentId: input.folderId };
    })
    .onUploadComplete(async ({ metadata, file }) => {
      const type = classifyFileType(file.type, file.name);

      await Mutations.createFileFromUpload({
        file: {
          name: file.name,
          type,
          ownerId: metadata.userId,
          parentId: BigInt(metadata.parentId),
          url: file.ufsUrl,
          fileKey: file.key,
          size: file.size.toString(),
        },
      });

      return { uploadedBy: metadata.userId };
    }),
} satisfies FileRouter;

export type OurFileRouter = typeof ourFileRouter;
