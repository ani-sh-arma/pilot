"use client";

import { Fragment, useMemo, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { ChevronRight, Folder, Home, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import { ScrollArea } from "~/components/ui/scroll-area";
import { Skeleton } from "~/components/ui/skeleton";
import { cn } from "~/lib/utils";
import { getErrorMessage } from "~/lib/utils/error-handling";
import { api } from "../../../convex/_generated/api";
import type { DriveFileId, DriveFolderId } from "./types";

interface BreadcrumbEntry {
  id: DriveFolderId;
  name: string;
}

function MoveDialogBody({
  fileIds,
  folderIds,
  label,
  onClose,
}: {
  fileIds: DriveFileId[];
  folderIds: DriveFolderId[];
  label: string;
  onClose: () => void;
}) {
  const rootFolder = useQuery(api.folders.getRootFolder, {});
  const [breadcrumbs, setBreadcrumbs] = useState<BreadcrumbEntry[]>([]);
  const [isMoving, setIsMoving] = useState(false);

  const excludedFolderIds = useMemo(() => new Set(folderIds), [folderIds]);

  const effectiveBreadcrumbs = useMemo<BreadcrumbEntry[]>(() => {
    if (breadcrumbs.length > 0) return breadcrumbs;
    if (rootFolder) return [{ id: rootFolder._id, name: rootFolder.name }];
    return [];
  }, [breadcrumbs, rootFolder]);

  const currentEntry =
    effectiveBreadcrumbs[effectiveBreadcrumbs.length - 1] ?? null;
  const currentFolderId = currentEntry?.id ?? null;

  const childFolders = useQuery(
    api.folders.getChildFolders,
    currentFolderId ? { parentId: currentFolderId } : "skip",
  );

  const moveFile = useMutation(api.files.moveFile);
  const moveFolder = useMutation(api.folders.moveFolder);
  const bulkMove = useMutation(api.files.bulkMove);

  const isLoading =
    rootFolder === undefined ||
    (currentFolderId !== null && childFolders === undefined);

  const canMoveHere =
    currentFolderId !== null &&
    !excludedFolderIds.has(currentFolderId) &&
    !isMoving &&
    (fileIds.length > 0 || folderIds.length > 0);

  function handleEnterFolder(id: DriveFolderId, name: string) {
    if (excludedFolderIds.has(id)) return;
    setBreadcrumbs([...effectiveBreadcrumbs, { id, name }]);
  }

  function handleJumpTo(index: number) {
    setBreadcrumbs(effectiveBreadcrumbs.slice(0, index + 1));
  }

  async function handleConfirmMove() {
    if (!currentFolderId || !currentEntry || !canMoveHere) return;

    setIsMoving(true);
    try {
      if (fileIds.length === 1 && folderIds.length === 0 && fileIds[0]) {
        await moveFile({
          fileId: fileIds[0],
          newParentId: currentFolderId,
        });
      } else if (
        folderIds.length === 1 &&
        fileIds.length === 0 &&
        folderIds[0]
      ) {
        await moveFolder({
          folderId: folderIds[0],
          newParentId: currentFolderId,
        });
      } else {
        await bulkMove({
          fileIds,
          folderIds,
          newParentId: currentFolderId,
        });
      }

      toast.success(`Moved ${label} to "${currentEntry.name}"`);
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setIsMoving(false);
    }
  }

  return (
    <div className="space-y-4">
      <DialogHeader>
        <DialogTitle>Move items</DialogTitle>
        <DialogDescription className="truncate" title={label}>
          Choose a destination folder for {label}.
        </DialogDescription>
      </DialogHeader>

      <nav
        aria-label="Destination folder path"
        className="flex min-h-8 items-center gap-1 overflow-x-auto rounded-md border border-border bg-muted/50 px-2 py-1 text-xs"
      >
        {effectiveBreadcrumbs.length === 0 ? (
          <Skeleton className="h-4 w-24" />
        ) : (
          effectiveBreadcrumbs.map((entry, index) => {
            const isLast = index === effectiveBreadcrumbs.length - 1;
            return (
              <Fragment key={entry.id}>
                {index > 0 && (
                  <ChevronRight
                    className="size-3.5 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                )}
                <button
                  type="button"
                  onClick={() => handleJumpTo(index)}
                  disabled={isLast}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 transition-[background-color,color] duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                    isLast
                      ? "font-medium text-foreground"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                >
                  {index === 0 && (
                    <Home className="size-3 shrink-0" aria-hidden="true" />
                  )}
                  <span className="max-w-36 truncate">{entry.name}</span>
                </button>
              </Fragment>
            );
          })
        )}
      </nav>

      <ScrollArea className="h-60 rounded-lg border border-border bg-card">
        <div className="p-1.5">
          {isLoading ? (
            <div className="space-y-1 p-1">
              {Array.from({ length: 4 }).map((_, index) => (
                <div
                  key={index}
                  className="flex items-center gap-2.5 rounded-md px-2.5 py-2"
                >
                  <Skeleton className="size-4 rounded-sm" />
                  <Skeleton className="h-4 flex-1" />
                </div>
              ))}
            </div>
          ) : rootFolder === null ? (
            <div className="flex h-52 items-center justify-center px-4 text-center text-sm text-muted-foreground">
              No root folder found.
            </div>
          ) : !childFolders || childFolders.length === 0 ? (
            <div className="flex h-52 flex-col items-center justify-center gap-1 px-4 text-center">
              <Folder
                className="size-5 text-muted-foreground"
                aria-hidden="true"
              />
              <p className="text-sm text-muted-foreground">
                No subfolders inside &ldquo;{currentEntry?.name}&rdquo;.
              </p>
            </div>
          ) : (
            <ul className="space-y-0.5" role="list">
              {childFolders.map((folder) => {
                const isDisabled = excludedFolderIds.has(folder._id);
                return (
                  <li key={folder._id}>
                    <button
                      type="button"
                      disabled={isDisabled}
                      onClick={() => handleEnterFolder(folder._id, folder.name)}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-[background-color,color] duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                        isDisabled
                          ? "cursor-not-allowed opacity-50"
                          : "hover:bg-accent hover:text-accent-foreground",
                      )}
                    >
                      <Folder
                        className="size-4 shrink-0 fill-primary/15 text-primary"
                        aria-hidden="true"
                      />
                      <span
                        className="min-w-0 flex-1 truncate"
                        title={folder.name}
                      >
                        {folder.name}
                      </span>
                      {isDisabled ? (
                        <span className="shrink-0 text-[11px] text-muted-foreground">
                          Moving
                        </span>
                      ) : (
                        <ChevronRight
                          className="size-4 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </ScrollArea>

      <DialogFooter className="items-center sm:justify-between">
        <p className="hidden min-w-0 truncate text-xs text-muted-foreground sm:block">
          Destination:{" "}
          <span className="font-medium text-foreground">
            {currentEntry?.name ?? "—"}
          </span>
        </p>
        <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isMoving}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => void handleConfirmMove()}
            disabled={!canMoveHere}
          >
            {isMoving && <Loader2 className="size-4 animate-spin" />}
            Move here
          </Button>
        </div>
      </DialogFooter>
    </div>
  );
}

export function MoveDialog({
  open,
  onOpenChange,
  fileIds,
  folderIds,
  label,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fileIds: DriveFileId[];
  folderIds: DriveFolderId[];
  label: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {open && (
          <MoveDialogBody
            fileIds={fileIds}
            folderIds={folderIds}
            label={label}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
