"use server";

import { auth } from "@clerk/nextjs/server";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { env } from "~/env";
import { isAllowedStorageUrl } from "~/lib/file-types";
import { getErrorMessage } from "~/lib/utils/error-handling";
import { Mutations, Queries } from "~/server/db/queries";
import type { Id } from "~/server/db/schema";
import { deleteStorageObjects } from "~/server/storage";

export async function permanentlyDeleteFileAction(fileId: string) {
  try {
    const user = await auth();
    if (!user.userId) {
      throw new Error("Unauthorized");
    }

    const { deletedStorageKeys } = await Mutations.permanentlyDeleteFile(
      fileId as Id<"files">,
    );
    await deleteStorageObjects(deletedStorageKeys);
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}

export async function bulkPermanentlyDeleteAction(
  fileIds: string[],
  folderIds: string[],
) {
  try {
    const user = await auth();
    if (!user.userId) {
      throw new Error("Unauthorized");
    }

    const { deletedStorageKeys } = await Mutations.bulkPermanentlyDelete({
      fileIds: fileIds as Id<"files">[],
      folderIds: folderIds as Id<"folders">[],
    });
    await deleteStorageObjects(deletedStorageKeys);
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}

export async function emptyTrashAction() {
  try {
    const user = await auth();
    if (!user.userId) {
      throw new Error("Unauthorized");
    }

    const { deletedStorageKeys } = await Mutations.emptyTrash();
    await deleteStorageObjects(deletedStorageKeys);
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}

async function renderTextPdf(text: string): Promise<string> {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontSize = 11;
  const lineHeight = 15;
  const margin = 40;

  let currentPage = pdfDoc.addPage();
  const { width: pageWidth, height: pageHeight } = currentPage.getSize();
  const maxWidth = pageWidth - margin * 2;
  let y = pageHeight - margin;

  const normalized = text.replace(/\r\n/g, "\n");
  for (const rawLine of normalized.split("\n")) {
    const words = rawLine.split(" ");
    let line = "";

    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      const candidateWidth = font.widthOfTextAtSize(candidate, fontSize);
      if (candidateWidth > maxWidth && line) {
        if (y < margin) {
          currentPage = pdfDoc.addPage();
          y = currentPage.getHeight() - margin;
        }
        currentPage.drawText(line, { x: margin, y, size: fontSize, font });
        y -= lineHeight;
        line = word;
      } else {
        line = candidate;
      }
    }

    if (y < margin) {
      currentPage = pdfDoc.addPage();
      y = currentPage.getHeight() - margin;
    }
    currentPage.drawText(line, { x: margin, y, size: fontSize, font });
    y -= lineHeight;
  }

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes).toString("base64");
}

export async function convertToPdfAction(fileId: string) {
  const user = await auth();
  if (!user.userId) {
    throw new Error("Unauthorized");
  }

  // Always resolve the file record from Convex for the authenticated owner
  // instead of trusting a client-supplied URL (prevents SSRF).
  const file = await Queries.getFile(fileId as Id<"files">);
  if (!file) {
    throw new Error("File not found");
  }

  // Native inline markdown/text documents do not have an external storage URL.
  if (file.content !== undefined) {
    return await renderTextPdf(file.content);
  }

  if (!file.url) {
    throw new Error("File not found");
  }

  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "pdf" || file.mimeType === "application/pdf") {
    return file.url;
  }

  if (!isAllowedStorageUrl(file.url, env.R2_PUBLIC_HOST)) {
    throw new Error("Unsupported file storage host");
  }

  const response = await fetch(file.url, { redirect: "error" });
  if (!response.ok) {
    throw new Error(`Failed to fetch file (${response.status})`);
  }

  const data = await response.arrayBuffer();

  if (file.category === "image") {
    const pdfDoc = await PDFDocument.create();
    const page = pdfDoc.addPage();
    const { width: pageWidth, height: pageHeight } = page.getSize();
    const margin = 40;

    const contentType = (
      response.headers.get("content-type") ?? file.mimeType
    ).toLowerCase();
    let image;

    if (contentType.includes("png")) {
      image = await pdfDoc.embedPng(data);
    } else if (contentType.includes("jpeg") || contentType.includes("jpg")) {
      image = await pdfDoc.embedJpg(data);
    } else {
      try {
        image = await pdfDoc.embedPng(data);
      } catch {
        image = await pdfDoc.embedJpg(data);
      }
    }

    const maxWidth = pageWidth - margin * 2;
    const maxHeight = pageHeight - margin * 2;
    const scale = Math.min(maxWidth / image.width, maxHeight / image.height, 1);
    const drawWidth = image.width * scale;
    const drawHeight = image.height * scale;

    page.drawImage(image, {
      x: (pageWidth - drawWidth) / 2,
      y: (pageHeight - drawHeight) / 2,
      width: drawWidth,
      height: drawHeight,
    });

    const pdfBytes = await pdfDoc.save();
    return Buffer.from(pdfBytes).toString("base64");
  }

  if (file.category === "doc" || file.mimeType.startsWith("text/")) {
    const text = new TextDecoder().decode(data);
    return await renderTextPdf(text);
  }

  throw new Error("PDF conversion is only supported for images and text files");
}
