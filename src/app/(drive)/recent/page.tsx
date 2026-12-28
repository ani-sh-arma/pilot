"use client";

import * as React from "react";
import { useQuery } from "convex/react";

import { DriveBrowser } from "~/components/drive/drive-browser";
import { useDriveWorkspace } from "~/components/drive/drive-context";
import { DriveSkeleton } from "~/components/drive/drive-skeleton";
import { DriveEmptyState } from "~/components/drive/empty-state";
import { api } from "../../../../convex/_generated/api";

export default function RecentPage() {
  const {
    viewMode,
    sortField,
    sortDirection,
    categoryFilter,
    openPreview,
    openEditDocument,
    setShareTarget,
    triggerUpload,
  } = useDriveWorkspace();

  const files = useQuery(api.files.getRecentFiles);

  if (files === undefined) {
    return <DriveSkeleton viewMode={viewMode} />;
  }

  if (files.length === 0) {
    return <DriveEmptyState kind="recent" onUpload={() => triggerUpload()} />;
  }

  return (
    <DriveBrowser
      folders={[]}
      files={files}
      viewMode={viewMode}
      sortField={sortField}
      sortDirection={sortDirection}
      categoryFilter={categoryFilter}
      mode="recent"
      onOpenFile={openPreview}
      onEditFile={openEditDocument}
      onShare={setShareTarget}
      onUpload={() => triggerUpload()}
    />
  );
}
