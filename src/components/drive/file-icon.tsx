"use client";

import {
  File,
  FileArchive,
  FileAudio,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileVideo,
  Presentation,
} from "lucide-react";

import { getFileExtension } from "~/lib/format";
import { cn } from "~/lib/utils";
import type { DriveFile } from "./types";

const CODE_EXTENSIONS = new Set([
  "ts",
  "tsx",
  "js",
  "jsx",
  "mjs",
  "cjs",
  "json",
  "py",
  "rs",
  "go",
  "css",
  "yml",
  "yaml",
  "xml",
  "toml",
  "sh",
  "sql",
]);

const SPREADSHEET_EXTENSIONS = new Set(["csv", "xls", "xlsx", "ods", "tsv"]);
const ARCHIVE_EXTENSIONS = new Set([
  "zip",
  "tar",
  "gz",
  "tgz",
  "rar",
  "7z",
  "bz2",
  "xz",
]);
const PRESENTATION_EXTENSIONS = new Set(["ppt", "pptx", "odp"]);

export function FileIcon({
  category,
  name,
  className,
}: {
  category: DriveFile["category"];
  name: string;
  className?: string;
}) {
  const ext = getFileExtension(name);
  const baseClass = cn("size-4 shrink-0", className);

  if (ext === "pdf") {
    return (
      <FileText
        className={cn(baseClass, "text-rose-600 dark:text-rose-400")}
        aria-hidden="true"
      />
    );
  }

  if (ext === "md" || ext === "markdown") {
    return (
      <FileText className={cn(baseClass, "text-primary")} aria-hidden="true" />
    );
  }

  if (SPREADSHEET_EXTENSIONS.has(ext)) {
    return (
      <FileSpreadsheet
        className={cn(baseClass, "text-emerald-600 dark:text-emerald-400")}
        aria-hidden="true"
      />
    );
  }

  if (CODE_EXTENSIONS.has(ext)) {
    return (
      <FileCode2
        className={cn(baseClass, "text-amber-600 dark:text-amber-400")}
        aria-hidden="true"
      />
    );
  }

  if (ARCHIVE_EXTENSIONS.has(ext)) {
    return (
      <FileArchive
        className={cn(baseClass, "text-orange-600 dark:text-orange-400")}
        aria-hidden="true"
      />
    );
  }

  if (PRESENTATION_EXTENSIONS.has(ext)) {
    return (
      <Presentation
        className={cn(baseClass, "text-orange-600 dark:text-orange-400")}
        aria-hidden="true"
      />
    );
  }

  switch (category) {
    case "image":
      return (
        <FileImage
          className={cn(baseClass, "text-sky-600 dark:text-sky-400")}
          aria-hidden="true"
        />
      );
    case "video":
      return (
        <FileVideo
          className={cn(baseClass, "text-violet-600 dark:text-violet-400")}
          aria-hidden="true"
        />
      );
    case "audio":
      return (
        <FileAudio
          className={cn(baseClass, "text-teal-600 dark:text-teal-400")}
          aria-hidden="true"
        />
      );
    case "doc":
      return (
        <FileText
          className={cn(baseClass, "text-primary")}
          aria-hidden="true"
        />
      );
    default:
      return (
        <File
          className={cn(baseClass, "text-muted-foreground")}
          aria-hidden="true"
        />
      );
  }
}
