"use client";

import * as React from "react";
import { useQuery } from "convex/react";
import { Info, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { PermanentDeleteDialog } from "~/components/drive/delete-dialog";
import { DriveBrowser } from "~/components/drive/drive-browser";
import { useDriveWorkspace } from "~/components/drive/drive-context";
import { DriveSkeleton } from "~/components/drive/drive-skeleton";
import { DriveEmptyState } from "~/components/drive/empty-state";
import { Button } from "~/components/ui/button";
import { getErrorMessage } from "~/lib/utils/error-handling";
import { emptyTrashAction } from "~/server/actions/file-actions";
import { api } from "../../../../convex/_generated/api";

export default function TrashPage() {
  const {
    viewMode,
    sortField,
    sortDirection,
    categoryFilter,
    openPreview,
    openEditDocument,
    setShareTarget,
  } = useDriveWorkspace();

  const trashed = useQuery(api.files.getTrashedItems);
  const [emptyDialogOpen, setEmptyDialogOpen] = React.useState(false);

  const totalCount =
    (trashed?.totalFolderCount ?? 0) + (trashed?.totalFileCount ?? 0);
  const isEmpty =
    trashed !== undefined &&
    trashed.folders.length === 0 &&
    trashed.files.length === 0;

  const handleEmptyTrash = async () => {
    try {
      await emptyTrashAction();
      toast.success("Trash emptied");
    } catch (error) {
      toast.error(getErrorMessage(error));
      throw error;
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5 text-sm text-muted-foreground sm:items-center">
          <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground sm:mt-0" />
          <span>Items in Trash are permanently removed after 30 days.</span>
        </div>

        <Button
          type="button"
          variant="destructive"
          size="sm"
          disabled={trashed === undefined || isEmpty}
          onClick={() => setEmptyDialogOpen(true)}
          className="shrink-0"
        >
          <Trash2 className="size-3.5" />
          Empty Trash
        </Button>
      </div>

      {trashed === undefined ? (
        <DriveSkeleton viewMode={viewMode} />
      ) : isEmpty ? (
        <DriveEmptyState kind="trash" />
      ) : (
        <DriveBrowser
          folders={trashed.folders}
          files={trashed.files}
          viewMode={viewMode}
          sortField={sortField}
          sortDirection={sortDirection}
          categoryFilter={categoryFilter}
          mode="trash"
          onOpenFile={openPreview}
          onEditFile={openEditDocument}
          onShare={setShareTarget}
        />
      )}

      <PermanentDeleteDialog
        open={emptyDialogOpen}
        onOpenChange={setEmptyDialogOpen}
        title="Empty Trash?"
        description={`This will permanently delete ${totalCount} ${
          totalCount === 1 ? "item" : "items"
        } from your drive and object storage. This action cannot be undone.`}
        onConfirm={handleEmptyTrash}
      />
    </div>
  );
}
