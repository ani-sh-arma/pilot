"use server";

import { auth } from "@clerk/nextjs/server";
import { UTApi } from "uploadthing/server";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { env } from "~/env";
import { isAllowedStorageUrl } from "~/lib/file-types";
import { getErrorMessage } from "~/lib/utils/error-handling";
import { Mutations, Queries } from "~/server/db/queries";

const utApi = new UTApi();

export async function deleteFileAction(fileId: bigint) {
  try {
    const user = await auth();
    if (!user.userId) {
      throw new Error("Unauthorized");
    }

    // Delete the owned record first and use its authoritative storage key.
    const fileKey = await Mutations.deleteFile({
      file: { fileId },
    });

    if (fileKey) {
      await utApi.deleteFiles([fileKey]);
    }
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}

export async function convertToPdfAction(fileId: bigint) {
  const user = await auth();
  if (!user.userId) throw new Error("Unauthorized");

  // Always resolve the file URL from the database for the authenticated owner
  // instead of trusting a client-supplied URL (prevents SSRF).
  const file = await Queries.getFileById(fileId);
  if (!file?.url) {
    throw new Error("File not found");
  }

  const ext = file.name?.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "pdf") {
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
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage();
  const { width: pageWidth, height: pageHeight } = page.getSize();
  const margin = 40;

  if (file.type === "image") {
    const contentType = (
      response.headers.get("content-type") ?? ""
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
  } else if (file.type === "doc" || file.type === "text") {
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontSize = 11;
    const lineHeight = 15;
    const maxWidth = pageWidth - margin * 2;
    const text = new TextDecoder().decode(data).replace(/\r\n/g, "\n");

    let currentPage = page;
    let y = pageHeight - margin;

    for (const rawLine of text.split("\n")) {
      // Basic word wrapping so long lines don't clip off the page.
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
  } else {
    throw new Error(
      "PDF conversion is only supported for images and text files",
    );
  }

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes).toString("base64");
}
