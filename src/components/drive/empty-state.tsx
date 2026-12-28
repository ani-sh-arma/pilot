"use client";

import {
  Clock,
  FilePlus2,
  FolderOpen,
  FolderPlus,
  SearchX,
  Share2,
  Star,
  Trash2,
  Upload,
} from "lucide-react";

import { Button } from "~/components/ui/button";

const EMPTY_STATE_COPY = {
  folder: {
    icon: FolderOpen,
    title: "This folder is empty",
    description:
      "Upload files, create a folder to organize your work, or start a new Markdown note.",
  },
  recent: {
    icon: Clock,
    title: "No recent files yet",
    description:
      "Files you open or edit will appear here for quick access across your drive.",
  },
  starred: {
    icon: Star,
    title: "No starred items",
    description: "Star important files and folders to keep them close at hand.",
  },
  shared: {
    icon: Share2,
    title: "No shared links yet",
    description:
      "Share any file or folder to generate a link you can manage or revoke here.",
  },
  trash: {
    icon: Trash2,
    title: "Trash is empty",
    description:
      "Items moved to Trash stay here for 30 days before they are permanently deleted.",
  },
  search: {
    icon: SearchX,
    title: "No matching items",
    description:
      "Try a different search term or clear your category filter to see more files.",
  },
} as const;

export function DriveEmptyState({
  kind,
  onUpload,
  onCreateFolder,
  onCreateDocument,
}: {
  kind: "folder" | "recent" | "starred" | "shared" | "trash" | "search";
  onUpload?: () => void;
  onCreateFolder?: () => void;
  onCreateDocument?: () => void;
}) {
  const { icon: Icon, title, description } = EMPTY_STATE_COPY[kind];
  const hasActions =
    kind === "folder" && (onUpload || onCreateFolder || onCreateDocument);

  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/50 px-6 py-16 text-center">
      <div className="mb-4 flex size-12 items-center justify-center rounded-xl border border-border bg-muted text-muted-foreground">
        <Icon className="size-5" aria-hidden="true" />
      </div>
      <h2 className="text-sm font-semibold tracking-tight text-foreground">
        {title}
      </h2>
      <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
        {description}
      </p>

      {hasActions && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {onUpload && (
            <Button size="sm" onClick={onUpload}>
              <Upload className="size-4" />
              Upload files
            </Button>
          )}
          {onCreateFolder && (
            <Button size="sm" variant="outline" onClick={onCreateFolder}>
              <FolderPlus className="size-4" />
              New folder
            </Button>
          )}
          {onCreateDocument && (
            <Button size="sm" variant="outline" onClick={onCreateDocument}>
              <FilePlus2 className="size-4" />
              New Markdown note
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
