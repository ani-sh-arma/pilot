"use client";

import * as React from "react";
import { useQuery } from "convex/react";

import { DriveBrowser } from "~/components/drive/drive-browser";
import { useDriveWorkspace } from "~/components/drive/drive-context";
import { DriveSkeleton } from "~/components/drive/drive-skeleton";
import { DriveEmptyState } from "~/components/drive/empty-state";
import { api } from "../../../../convex/_generated/api";

export default function StarredPage() {
  const {
    viewMode,
    sortField,
    sortDirection,
    categoryFilter,
    openPreview,
    openEditDocument,
    setShareTarget,
  } = useDriveWorkspace();

  const starred = useQuery(api.files.getStarredItems);

  if (starred === undefined) {
    return <DriveSkeleton viewMode={viewMode} />;
  }

  if (starred.folders.length === 0 && starred.files.length === 0) {
    return <DriveEmptyState kind="starred" />;
  }

  return (
    <DriveBrowser
      folders={starred.folders}
      files={starred.files}
      viewMode={viewMode}
      sortField={sortField}
      sortDirection={sortDirection}
      categoryFilter={categoryFilter}
      mode="starred"
      onOpenFile={openPreview}
      onEditFile={openEditDocument}
      onShare={setShareTarget}
    />
  );
}
