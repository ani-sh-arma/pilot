"use client";

import * as React from "react";
import { useQuery } from "convex/react";
import { FolderSearch } from "lucide-react";
import Link from "next/link";

import { DriveBrowser } from "~/components/drive/drive-browser";
import { useDriveWorkspace } from "~/components/drive/drive-context";
import { DriveSkeleton } from "~/components/drive/drive-skeleton";
import { DriveEmptyState } from "~/components/drive/empty-state";
import type { DriveFolderId } from "~/components/drive/types";
import { Button } from "~/components/ui/button";
import { api } from "../../../../../convex/_generated/api";

export function FolderView({ folderId }: { folderId: DriveFolderId }) {
  const {
    viewMode,
    sortField,
    sortDirection,
    categoryFilter,
    setActiveFolder,
    clearActiveFolder,
    openPreview,
    openEditDocument,
    setShareTarget,
    triggerUpload,
    setCreateFolderOpen,
    openCreateDocument,
  } = useDriveWorkspace();

  const data = useQuery(api.folders.getFolderContents, { folderId });

  React.useEffect(() => {
    if (data) {
      setActiveFolder(folderId, data.parents);
    } else if (data === null) {
      clearActiveFolder();
    }
  }, [clearActiveFolder, data, folderId, setActiveFolder]);

  React.useEffect(() => {
    return () => {
      clearActiveFolder();
    };
  }, [clearActiveFolder]);

  if (data === undefined) {
    return <DriveSkeleton viewMode={viewMode} />;
  }

  if (data === null) {
    return (
      <div className="flex min-h-[calc(100dvh-10rem)] items-center justify-center p-4">
        <div className="flex w-full max-w-md flex-col items-center rounded-xl border border-border bg-card p-8 text-center shadow-sm">
          <span className="flex size-11 items-center justify-center rounded-lg bg-muted text-muted-foreground">
            <FolderSearch className="size-5" />
          </span>
          <h2 className="mt-5 text-lg font-semibold tracking-tight text-foreground">
            Folder unavailable
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            This folder doesn&apos;t exist, was moved to Trash, or you
            don&apos;t have access to it.
          </p>
          <Button asChild className="mt-6">
            <Link href="/pilot">Return to My Drive</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (data.folders.length === 0 && data.files.length === 0) {
    return (
      <DriveEmptyState
        kind="folder"
        onUpload={() => triggerUpload(undefined, folderId)}
        onCreateFolder={() => setCreateFolderOpen(true)}
        onCreateDocument={() => openCreateDocument(folderId)}
      />
    );
  }

  return (
    <DriveBrowser
      folders={data.folders}
      files={data.files}
      viewMode={viewMode}
      sortField={sortField}
      sortDirection={sortDirection}
      categoryFilter={categoryFilter}
      mode="drive"
      onOpenFile={openPreview}
      onEditFile={openEditDocument}
      onShare={setShareTarget}
      onUpload={() => triggerUpload(undefined, folderId)}
      onCreateFolder={() => setCreateFolderOpen(true)}
      onCreateDocument={() => openCreateDocument(folderId)}
    />
  );
}
