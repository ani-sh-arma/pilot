"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type MouseEvent,
} from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "convex/react";
import {
  Download,
  Eye,
  FileDown,
  FileEdit,
  Folder,
  FolderInput,
  FolderOpen,
  MoreHorizontal,
  Pencil,
  RotateCcw,
  Share2,
  Star,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "~/components/ui/button";
import { Checkbox } from "~/components/ui/checkbox";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from "~/components/ui/context-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { cn } from "~/lib/utils";
import {
  formatBytes,
  formatRelativeTime,
  getFileExtension,
} from "~/lib/format";
import { getErrorMessage } from "~/lib/utils/error-handling";
import {
  bulkPermanentlyDeleteAction,
  convertToPdfAction,
  permanentlyDeleteFileAction,
} from "~/server/actions/file-actions";
import { permanentlyDeleteFolderAction } from "~/server/actions/folder-actions";
import { api } from "../../../convex/_generated/api";
import { BulkActionBar } from "./bulk-action-bar";
import { PermanentDeleteDialog } from "./delete-dialog";
import { DriveEmptyState } from "./empty-state";
import { FileIcon } from "./file-icon";
import { MoveDialog } from "./move-dialog";
import { RenameDialog } from "./rename-dialog";
import {
  PILOT_DRAG_MIME,
  type DragPayload,
  type DriveCategoryFilter,
  type DriveFile,
  type DriveFileId,
  type DriveFolder,
  type DriveFolderId,
  type DriveSortDirection,
  type DriveSortField,
  type DriveViewMode,
  type ShareTarget,
} from "./types";

export interface DriveBrowserProps {
  folders: DriveFolder[];
  files: DriveFile[];
  viewMode: DriveViewMode;
  sortField: DriveSortField;
  sortDirection: DriveSortDirection;
  categoryFilter: DriveCategoryFilter;
  mode?: "drive" | "recent" | "starred" | "trash";
  onOpenFile: (file: DriveFile, siblings: DriveFile[]) => void;
  onEditFile: (file: DriveFile) => void;
  onShare: (target: ShareTarget) => void;
  onUpload?: () => void;
  onCreateFolder?: () => void;
  onCreateDocument?: () => void;
}

type RenameTarget =
  | { kind: "file"; file: DriveFile }
  | { kind: "folder"; folder: DriveFolder };

interface MoveTargetState {
  fileIds: DriveFileId[];
  folderIds: DriveFolderId[];
  label: string;
}

interface DeleteTargetState {
  title: string;
  description: string;
  onConfirm: () => Promise<void>;
}

const folderKey = (id: DriveFolderId) => `folder:${id}`;
const fileKey = (id: DriveFileId) => `file:${id}`;

function compareNames(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

function canConvertToPdf(file: DriveFile): boolean {
  const ext = getFileExtension(file.name);
  if (ext === "pdf" || file.mimeType === "application/pdf") return false;
  return (
    file.content !== undefined ||
    file.category === "image" ||
    file.category === "doc" ||
    file.mimeType.startsWith("text/")
  );
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function triggerFileDownload(file: DriveFile) {
  if (file.content !== undefined && !file.url) {
    const blob = new Blob([file.content], {
      type: file.mimeType || "text/plain;charset=utf-8",
    });
    triggerBlobDownload(blob, file.name);
    return;
  }

  if (!file.url) {
    toast.error("This file does not have a downloadable URL.");
    return;
  }

  const link = document.createElement("a");
  link.href = file.url;
  link.download = file.name;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

function getPdfFilename(name: string): string {
  const dotIndex = name.lastIndexOf(".");
  const stem = dotIndex > 0 ? name.slice(0, dotIndex) : name;
  return `${stem}.pdf`;
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

function selectionLabel(fileCount: number, folderCount: number): string {
  const total = fileCount + folderCount;
  if (total === 1) {
    return folderCount === 1 ? "1 folder" : "1 file";
  }
  return `${total} items`;
}

function FilePreviewThumbnail({ file }: { file: DriveFile }) {
  const [imageError, setImageError] = useState(false);

  if (file.category === "image" && file.url && !imageError) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={file.url}
        alt={file.name}
        loading="lazy"
        draggable={false}
        onError={() => setImageError(true)}
        className="size-full object-cover transition-transform duration-150 ease-[var(--ease-out)] group-hover:scale-[1.02]"
      />
    );
  }

  if (file.content !== undefined) {
    const snippet = file.content.trim().slice(0, 280);
    return (
      <div className="relative flex size-full flex-col overflow-hidden bg-background p-3 text-left">
        {snippet ? (
          <p className="font-mono text-[10.5px] leading-relaxed whitespace-pre-wrap text-muted-foreground">
            {snippet}
          </p>
        ) : (
          <div className="flex flex-1 items-center justify-center">
            <FileIcon
              category={file.category}
              name={file.name}
              className="size-8 opacity-60"
            />
          </div>
        )}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-background to-transparent"
          aria-hidden="true"
        />
      </div>
    );
  }

  return (
    <div className="flex size-full items-center justify-center bg-muted/45">
      <div className="flex size-12 items-center justify-center rounded-xl border border-border/70 bg-card shadow-xs">
        <FileIcon
          category={file.category}
          name={file.name}
          className="size-6"
        />
      </div>
    </div>
  );
}

interface MenuComponents {
  Item: typeof DropdownMenuItem | typeof ContextMenuItem;
  Separator: typeof DropdownMenuSeparator | typeof ContextMenuSeparator;
  Shortcut: typeof DropdownMenuShortcut | typeof ContextMenuShortcut;
}

const DROPDOWN_PARTS: MenuComponents = {
  Item: DropdownMenuItem,
  Separator: DropdownMenuSeparator,
  Shortcut: DropdownMenuShortcut,
};

const CONTEXT_PARTS: MenuComponents = {
  Item: ContextMenuItem,
  Separator: ContextMenuSeparator,
  Shortcut: ContextMenuShortcut,
};

function FolderMenuItems({
  parts,
  folder,
  isTrash,
  onOpen,
  onShare,
  onToggleStar,
  onRename,
  onMove,
  onTrash,
  onRestore,
  onDeleteForever,
}: {
  parts: MenuComponents;
  folder: DriveFolder;
  isTrash: boolean;
  onOpen: () => void;
  onShare: () => void;
  onToggleStar: () => void;
  onRename: () => void;
  onMove: () => void;
  onTrash: () => void;
  onRestore: () => void;
  onDeleteForever: () => void;
}) {
  const { Item, Separator, Shortcut } = parts;
  const isRoot = folder.parentId === null;

  if (isTrash) {
    return (
      <>
        <Item onSelect={onRestore}>
          <RotateCcw className="size-4" />
          Restore
        </Item>
        <Separator />
        <Item
          variant="destructive"
          onSelect={onDeleteForever}
          disabled={isRoot}
        >
          <Trash2 className="size-4" />
          Delete forever
        </Item>
      </>
    );
  }

  return (
    <>
      <Item onSelect={onOpen}>
        <FolderOpen className="size-4" />
        Open
      </Item>
      <Item onSelect={onShare}>
        <Share2 className="size-4" />
        Share
      </Item>
      <Separator />
      <Item onSelect={onToggleStar}>
        <Star
          className={cn(
            "size-4",
            folder.isStarred && "fill-amber-400 text-amber-500",
          )}
        />
        {folder.isStarred ? "Unstar" : "Star"}
      </Item>
      <Item onSelect={onRename}>
        <Pencil className="size-4" />
        Rename
        <Shortcut>F2</Shortcut>
      </Item>
      <Item onSelect={onMove} disabled={isRoot}>
        <FolderInput className="size-4" />
        Move to…
      </Item>
      <Separator />
      <Item variant="destructive" onSelect={onTrash} disabled={isRoot}>
        <Trash2 className="size-4" />
        Move to Trash
        <Shortcut>Del</Shortcut>
      </Item>
    </>
  );
}

function FileMenuItems({
  parts,
  file,
  isTrash,
  onOpen,
  onEdit,
  onDownload,
  onDownloadPdf,
  onShare,
  onToggleStar,
  onRename,
  onMove,
  onTrash,
  onRestore,
  onDeleteForever,
}: {
  parts: MenuComponents;
  file: DriveFile;
  isTrash: boolean;
  onOpen: () => void;
  onEdit: () => void;
  onDownload: () => void;
  onDownloadPdf: () => void;
  onShare: () => void;
  onToggleStar: () => void;
  onRename: () => void;
  onMove: () => void;
  onTrash: () => void;
  onRestore: () => void;
  onDeleteForever: () => void;
}) {
  const { Item, Separator, Shortcut } = parts;

  if (isTrash) {
    return (
      <>
        <Item onSelect={onRestore}>
          <RotateCcw className="size-4" />
          Restore
        </Item>
        <Separator />
        <Item variant="destructive" onSelect={onDeleteForever}>
          <Trash2 className="size-4" />
          Delete forever
        </Item>
      </>
    );
  }

  return (
    <>
      <Item onSelect={onOpen}>
        <Eye className="size-4" />
        Preview
      </Item>
      {file.content !== undefined && (
        <Item onSelect={onEdit}>
          <FileEdit className="size-4" />
          Edit note
        </Item>
      )}
      <Item onSelect={onDownload}>
        <Download className="size-4" />
        Download
      </Item>
      {canConvertToPdf(file) && (
        <Item onSelect={onDownloadPdf}>
          <FileDown className="size-4" />
          Download as PDF
        </Item>
      )}
      <Item onSelect={onShare}>
        <Share2 className="size-4" />
        Share
      </Item>
      <Separator />
      <Item onSelect={onToggleStar}>
        <Star
          className={cn(
            "size-4",
            file.isStarred && "fill-amber-400 text-amber-500",
          )}
        />
        {file.isStarred ? "Unstar" : "Star"}
      </Item>
      <Item onSelect={onRename}>
        <Pencil className="size-4" />
        Rename
        <Shortcut>F2</Shortcut>
      </Item>
      <Item onSelect={onMove}>
        <FolderInput className="size-4" />
        Move to…
      </Item>
      <Separator />
      <Item variant="destructive" onSelect={onTrash}>
        <Trash2 className="size-4" />
        Move to Trash
        <Shortcut>Del</Shortcut>
      </Item>
    </>
  );
}

export function DriveBrowser({
  folders,
  files,
  viewMode,
  sortField,
  sortDirection,
  categoryFilter,
  mode = "drive",
  onOpenFile,
  onEditFile,
  onShare,
  onUpload,
  onCreateFolder,
  onCreateDocument,
}: DriveBrowserProps) {
  const router = useRouter();
  const isTrash = mode === "trash";

  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(
    () => new Set(),
  );
  const lastSelectedKeyRef = useRef<string | null>(null);
  const [dragOverFolderId, setDragOverFolderId] =
    useState<DriveFolderId | null>(null);
  const [isBulkBusy, setIsBulkBusy] = useState(false);

  const [renameTarget, setRenameTarget] = useState<RenameTarget | null>(null);
  const [moveTarget, setMoveTarget] = useState<MoveTargetState | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTargetState | null>(
    null,
  );

  const toggleStarFile = useMutation(api.files.toggleStarFile);
  const toggleStarFolder = useMutation(api.folders.toggleStarFolder);
  const trashFile = useMutation(api.files.trashFile);
  const trashFolder = useMutation(api.folders.trashFolder);
  const restoreFile = useMutation(api.files.restoreFile);
  const restoreFolder = useMutation(api.folders.restoreFolder);
  const bulkMove = useMutation(api.files.bulkMove);
  const bulkTrash = useMutation(api.files.bulkTrash);

  const sortedFolders = useMemo(() => {
    const dir = sortDirection === "asc" ? 1 : -1;
    return [...folders].sort((a, b) => {
      if (sortField === "updatedAt") {
        const aTime = isTrash ? (a.trashedAt ?? a.updatedAt) : a.updatedAt;
        const bTime = isTrash ? (b.trashedAt ?? b.updatedAt) : b.updatedAt;
        return (aTime - bTime) * dir;
      }
      return compareNames(a.name, b.name) * dir;
    });
  }, [folders, sortField, sortDirection, isTrash]);

  const sortedFiles = useMemo(() => {
    const dir = sortDirection === "asc" ? 1 : -1;
    const filtered =
      categoryFilter === "all"
        ? files
        : files.filter((file) => file.category === categoryFilter);

    return [...filtered].sort((a, b) => {
      if (sortField === "updatedAt") {
        const aTime = isTrash ? (a.trashedAt ?? a.updatedAt) : a.updatedAt;
        const bTime = isTrash ? (b.trashedAt ?? b.updatedAt) : b.updatedAt;
        return (aTime - bTime) * dir;
      }
      if (sortField === "sizeBytes") {
        return (a.sizeBytes - b.sizeBytes) * dir;
      }
      return compareNames(a.name, b.name) * dir;
    });
  }, [files, categoryFilter, sortField, sortDirection, isTrash]);

  const orderedKeys = useMemo(
    () => [
      ...sortedFolders.map((f) => folderKey(f._id)),
      ...sortedFiles.map((f) => fileKey(f._id)),
    ],
    [sortedFolders, sortedFiles],
  );

  const selectedFolders = useMemo(
    () => sortedFolders.filter((f) => selectedKeys.has(folderKey(f._id))),
    [sortedFolders, selectedKeys],
  );

  const selectedFiles = useMemo(
    () => sortedFiles.filter((f) => selectedKeys.has(fileKey(f._id))),
    [sortedFiles, selectedKeys],
  );

  const selectedCount = selectedFolders.length + selectedFiles.length;
  const totalCount = sortedFolders.length + sortedFiles.length;
  const allSelected = totalCount > 0 && selectedCount === totalCount;
  const someSelected = selectedCount > 0 && !allSelected;

  const clearSelection = useCallback(() => {
    setSelectedKeys(new Set());
    lastSelectedKeyRef.current = null;
  }, []);

  const toggleSelectAll = useCallback(() => {
    if (allSelected) {
      clearSelection();
      return;
    }
    setSelectedKeys(new Set(orderedKeys));
  }, [allSelected, clearSelection, orderedKeys]);

  const applySelection = useCallback(
    (key: string, shiftKey: boolean, modeOverride: "toggle" | "range") => {
      setSelectedKeys((prev) => {
        const next = new Set(prev);
        if (
          (shiftKey || modeOverride === "range") &&
          lastSelectedKeyRef.current !== null
        ) {
          const anchorIndex = orderedKeys.indexOf(lastSelectedKeyRef.current);
          const targetIndex = orderedKeys.indexOf(key);
          if (anchorIndex !== -1 && targetIndex !== -1) {
            const [start, end] =
              anchorIndex < targetIndex
                ? [anchorIndex, targetIndex]
                : [targetIndex, anchorIndex];
            for (let i = start; i <= end; i++) {
              const rangeKey = orderedKeys[i];
              if (rangeKey) next.add(rangeKey);
            }
            return next;
          }
        }

        if (next.has(key)) {
          next.delete(key);
        } else {
          next.add(key);
        }
        return next;
      });
      lastSelectedKeyRef.current = key;
    },
    [orderedKeys],
  );

  const handleToggleStarFolder = useCallback(
    async (folder: DriveFolder) => {
      try {
        const { isStarred } = await toggleStarFolder({ folderId: folder._id });
        toast.success(
          isStarred
            ? `Starred "${folder.name}"`
            : `Removed star from "${folder.name}"`,
        );
      } catch (err) {
        toast.error(getErrorMessage(err));
      }
    },
    [toggleStarFolder],
  );

  const handleToggleStarFile = useCallback(
    async (file: DriveFile) => {
      try {
        const { isStarred } = await toggleStarFile({ fileId: file._id });
        toast.success(
          isStarred
            ? `Starred "${file.name}"`
            : `Removed star from "${file.name}"`,
        );
      } catch (err) {
        toast.error(getErrorMessage(err));
      }
    },
    [toggleStarFile],
  );

  const handleTrashFolder = useCallback(
    async (folder: DriveFolder) => {
      try {
        await trashFolder({ folderId: folder._id });
        setSelectedKeys((prev) => {
          const next = new Set(prev);
          next.delete(folderKey(folder._id));
          return next;
        });
        toast.success(`Moved "${folder.name}" to Trash`);
      } catch (err) {
        toast.error(getErrorMessage(err));
      }
    },
    [trashFolder],
  );

  const handleTrashFile = useCallback(
    async (file: DriveFile) => {
      try {
        await trashFile({ fileId: file._id });
        setSelectedKeys((prev) => {
          const next = new Set(prev);
          next.delete(fileKey(file._id));
          return next;
        });
        toast.success(`Moved "${file.name}" to Trash`);
      } catch (err) {
        toast.error(getErrorMessage(err));
      }
    },
    [trashFile],
  );

  const handleRestoreFolder = useCallback(
    async (folder: DriveFolder) => {
      try {
        await restoreFolder({ folderId: folder._id });
        setSelectedKeys((prev) => {
          const next = new Set(prev);
          next.delete(folderKey(folder._id));
          return next;
        });
        toast.success(`Restored "${folder.name}"`);
      } catch (err) {
        toast.error(getErrorMessage(err));
      }
    },
    [restoreFolder],
  );

  const handleRestoreFile = useCallback(
    async (file: DriveFile) => {
      try {
        await restoreFile({ fileId: file._id });
        setSelectedKeys((prev) => {
          const next = new Set(prev);
          next.delete(fileKey(file._id));
          return next;
        });
        toast.success(`Restored "${file.name}"`);
      } catch (err) {
        toast.error(getErrorMessage(err));
      }
    },
    [restoreFile],
  );

  const handleDownloadPdf = useCallback(async (file: DriveFile) => {
    const toastId = toast.loading(`Converting "${file.name}" to PDF…`);
    try {
      const result = await convertToPdfAction(file._id);
      if (result.startsWith("http://") || result.startsWith("https://")) {
        const link = document.createElement("a");
        link.href = result;
        link.download = getPdfFilename(file.name);
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        document.body.appendChild(link);
        link.click();
        link.remove();
      } else {
        const blob = base64ToBlob(result, "application/pdf");
        triggerBlobDownload(blob, getPdfFilename(file.name));
      }
      toast.success("PDF ready", { id: toastId });
    } catch (err) {
      toast.error(getErrorMessage(err), { id: toastId });
    }
  }, []);

  const handleBulkTrash = useCallback(async () => {
    const movableFolders = selectedFolders.filter((f) => f.parentId !== null);
    const fileIds = selectedFiles.map((f) => f._id);
    const folderIds = movableFolders.map((f) => f._id);
    if (fileIds.length === 0 && folderIds.length === 0) return;

    setIsBulkBusy(true);
    try {
      await bulkTrash({ fileIds, folderIds });
      const label = selectionLabel(fileIds.length, folderIds.length);
      clearSelection();
      toast.success(`Moved ${label} to Trash`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setIsBulkBusy(false);
    }
  }, [bulkTrash, clearSelection, selectedFiles, selectedFolders]);

  const handleBulkRestore = useCallback(async () => {
    if (selectedCount === 0) return;
    setIsBulkBusy(true);
    try {
      await Promise.all([
        ...selectedFiles.map((file) => restoreFile({ fileId: file._id })),
        ...selectedFolders.map((folder) =>
          restoreFolder({ folderId: folder._id }),
        ),
      ]);
      const label = selectionLabel(
        selectedFiles.length,
        selectedFolders.length,
      );
      clearSelection();
      toast.success(`Restored ${label}`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setIsBulkBusy(false);
    }
  }, [
    clearSelection,
    restoreFile,
    restoreFolder,
    selectedCount,
    selectedFiles,
    selectedFolders,
  ]);

  const handleBulkStar = useCallback(async () => {
    if (selectedCount === 0) return;
    const allStarred =
      selectedFiles.every((f) => f.isStarred) &&
      selectedFolders.every((f) => f.isStarred);
    const targetState = !allStarred;

    setIsBulkBusy(true);
    try {
      const filesToToggle = selectedFiles.filter(
        (f) => f.isStarred !== targetState,
      );
      const foldersToToggle = selectedFolders.filter(
        (f) => f.isStarred !== targetState,
      );
      await Promise.all([
        ...filesToToggle.map((f) => toggleStarFile({ fileId: f._id })),
        ...foldersToToggle.map((f) => toggleStarFolder({ folderId: f._id })),
      ]);
      const label = selectionLabel(
        selectedFiles.length,
        selectedFolders.length,
      );
      toast.success(
        targetState ? `Starred ${label}` : `Removed star from ${label}`,
      );
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setIsBulkBusy(false);
    }
  }, [
    selectedCount,
    selectedFiles,
    selectedFolders,
    toggleStarFile,
    toggleStarFolder,
  ]);

  const openBulkMove = useCallback(() => {
    const folderIds = selectedFolders
      .filter((f) => f.parentId !== null)
      .map((f) => f._id);
    const fileIds = selectedFiles.map((f) => f._id);
    if (fileIds.length === 0 && folderIds.length === 0) return;
    setMoveTarget({
      fileIds,
      folderIds,
      label: selectionLabel(fileIds.length, folderIds.length),
    });
  }, [selectedFiles, selectedFolders]);

  const openBulkDeleteDialog = useCallback(() => {
    const folderIds = selectedFolders
      .filter((f) => f.parentId !== null)
      .map((f) => f._id);
    const fileIds = selectedFiles.map((f) => f._id);
    if (fileIds.length === 0 && folderIds.length === 0) return;
    const label = selectionLabel(fileIds.length, folderIds.length);
    setDeleteTarget({
      title: `Permanently delete ${label}?`,
      description:
        "These items and any nested contents will be permanently removed from Pilot. This action cannot be undone.",
      onConfirm: async () => {
        await bulkPermanentlyDeleteAction(fileIds, folderIds);
        clearSelection();
        toast.success(`Permanently deleted ${label}`);
      },
    });
  }, [clearSelection, selectedFiles, selectedFolders]);

  const openFolderDeleteDialog = useCallback((folder: DriveFolder) => {
    setDeleteTarget({
      title: `Permanently delete "${folder.name}"?`,
      description:
        "This folder and everything inside it will be permanently removed. This action cannot be undone.",
      onConfirm: async () => {
        await permanentlyDeleteFolderAction(folder._id);
        setSelectedKeys((prev) => {
          const next = new Set(prev);
          next.delete(folderKey(folder._id));
          return next;
        });
        toast.success(`Permanently deleted "${folder.name}"`);
      },
    });
  }, []);

  const openFileDeleteDialog = useCallback((file: DriveFile) => {
    setDeleteTarget({
      title: `Permanently delete "${file.name}"?`,
      description:
        "This file will be permanently removed from storage. This action cannot be undone.",
      onConfirm: async () => {
        await permanentlyDeleteFileAction(file._id);
        setSelectedKeys((prev) => {
          const next = new Set(prev);
          next.delete(fileKey(file._id));
          return next;
        });
        toast.success(`Permanently deleted "${file.name}"`);
      },
    });
  }, []);

  const handleFolderClick = useCallback(
    (event: MouseEvent, folder: DriveFolder) => {
      const key = folderKey(folder._id);
      if (event.shiftKey) {
        event.preventDefault();
        applySelection(key, true, "range");
        return;
      }
      if (event.metaKey || event.ctrlKey || isTrash) {
        event.preventDefault();
        applySelection(key, false, "toggle");
        return;
      }
      router.push(`/f/${folder._id}`);
    },
    [applySelection, isTrash, router],
  );

  const handleFileClick = useCallback(
    (event: MouseEvent, file: DriveFile) => {
      const key = fileKey(file._id);
      if (event.shiftKey) {
        event.preventDefault();
        applySelection(key, true, "range");
        return;
      }
      if (event.metaKey || event.ctrlKey || isTrash) {
        event.preventDefault();
        applySelection(key, false, "toggle");
        return;
      }
      onOpenFile(file, sortedFiles);
    },
    [applySelection, isTrash, onOpenFile, sortedFiles],
  );

  const handleDragStartItem = useCallback(
    (
      event: DragEvent,
      item:
        | { kind: "file"; id: DriveFileId }
        | { kind: "folder"; id: DriveFolderId },
    ) => {
      if (isTrash) return;
      const key = item.kind === "file" ? fileKey(item.id) : folderKey(item.id);
      const isItemSelected = selectedKeys.has(key);

      let payload: DragPayload;
      if (isItemSelected) {
        payload = {
          fileIds: selectedFiles.map((f) => f._id),
          folderIds: selectedFolders
            .filter((f) => f.parentId !== null)
            .map((f) => f._id),
        };
      } else {
        payload =
          item.kind === "file"
            ? { fileIds: [item.id], folderIds: [] }
            : { fileIds: [], folderIds: [item.id] };
      }

      if (payload.fileIds.length === 0 && payload.folderIds.length === 0) {
        event.preventDefault();
        return;
      }

      event.dataTransfer.setData(PILOT_DRAG_MIME, JSON.stringify(payload));
      event.dataTransfer.effectAllowed = "move";
    },
    [isTrash, selectedFiles, selectedFolders, selectedKeys],
  );

  const handleFolderDragOver = useCallback(
    (event: DragEvent, folderId: DriveFolderId) => {
      if (isTrash) return;
      if (!event.dataTransfer.types.includes(PILOT_DRAG_MIME)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      if (dragOverFolderId !== folderId) {
        setDragOverFolderId(folderId);
      }
    },
    [dragOverFolderId, isTrash],
  );

  const handleFolderDragLeave = useCallback(
    (event: DragEvent, folderId: DriveFolderId) => {
      if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
        return;
      }
      if (dragOverFolderId === folderId) {
        setDragOverFolderId(null);
      }
    },
    [dragOverFolderId],
  );

  const handleFolderDrop = useCallback(
    async (event: DragEvent, targetFolder: DriveFolder) => {
      setDragOverFolderId(null);
      if (isTrash) return;
      const raw = event.dataTransfer.getData(PILOT_DRAG_MIME);
      if (!raw) return;

      event.preventDefault();
      let payload: DragPayload;
      try {
        payload = JSON.parse(raw) as DragPayload;
      } catch {
        return;
      }

      const fileIds = Array.isArray(payload.fileIds) ? payload.fileIds : [];
      const folderIds = Array.isArray(payload.folderIds)
        ? payload.folderIds
        : [];

      if (fileIds.length === 0 && folderIds.length === 0) return;
      if (folderIds.includes(targetFolder._id)) return;

      try {
        await bulkMove({
          fileIds,
          folderIds,
          newParentId: targetFolder._id,
        });
        clearSelection();
        toast.success(
          `Moved ${selectionLabel(fileIds.length, folderIds.length)} to "${targetFolder.name}"`,
        );
      } catch (err) {
        toast.error(getErrorMessage(err));
      }
    },
    [bulkMove, clearSelection, isTrash],
  );

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const target = event.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          target.isContentEditable
        ) {
          return;
        }
      }

      if (
        renameTarget !== null ||
        moveTarget !== null ||
        deleteTarget !== null ||
        document.querySelector(
          '[role="dialog"], [role="alertdialog"], [role="menu"]',
        )
      ) {
        return;
      }

      if (event.key === "Escape") {
        if (selectedCount > 0) {
          event.preventDefault();
          clearSelection();
        }
        return;
      }

      if (isTrash) return;

      if (event.key === "F2" && selectedCount === 1) {
        event.preventDefault();
        if (selectedFolders[0]) {
          setRenameTarget({ kind: "folder", folder: selectedFolders[0] });
        } else if (selectedFiles[0]) {
          setRenameTarget({ kind: "file", file: selectedFiles[0] });
        }
        return;
      }

      if (
        (event.key === " " || event.code === "Space") &&
        selectedFiles.length === 1 &&
        selectedFolders.length === 0 &&
        selectedFiles[0]
      ) {
        event.preventDefault();
        onOpenFile(selectedFiles[0], sortedFiles);
        return;
      }

      if (
        (event.key === "Delete" || event.key === "Backspace") &&
        selectedCount > 0
      ) {
        event.preventDefault();
        void handleBulkTrash();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    clearSelection,
    deleteTarget,
    handleBulkTrash,
    isTrash,
    moveTarget,
    onOpenFile,
    renameTarget,
    selectedCount,
    selectedFiles,
    selectedFolders,
    sortedFiles,
  ]);

  const emptyKind =
    categoryFilter !== "all"
      ? "search"
      : mode === "trash"
        ? "trash"
        : mode === "recent"
          ? "recent"
          : mode === "starred"
            ? "starred"
            : "folder";

  const renderFolderMenu = (folder: DriveFolder, parts: MenuComponents) => (
    <FolderMenuItems
      parts={parts}
      folder={folder}
      isTrash={isTrash}
      onOpen={() => router.push(`/f/${folder._id}`)}
      onShare={() => onShare({ resourceType: "folder", folder })}
      onToggleStar={() => void handleToggleStarFolder(folder)}
      onRename={() => setRenameTarget({ kind: "folder", folder })}
      onMove={() =>
        setMoveTarget({
          fileIds: [],
          folderIds: [folder._id],
          label: `"${folder.name}"`,
        })
      }
      onTrash={() => void handleTrashFolder(folder)}
      onRestore={() => void handleRestoreFolder(folder)}
      onDeleteForever={() => openFolderDeleteDialog(folder)}
    />
  );

  const renderFileMenu = (file: DriveFile, parts: MenuComponents) => (
    <FileMenuItems
      parts={parts}
      file={file}
      isTrash={isTrash}
      onOpen={() => onOpenFile(file, sortedFiles)}
      onEdit={() => onEditFile(file)}
      onDownload={() => triggerFileDownload(file)}
      onDownloadPdf={() => void handleDownloadPdf(file)}
      onShare={() => onShare({ resourceType: "file", file })}
      onToggleStar={() => void handleToggleStarFile(file)}
      onRename={() => setRenameTarget({ kind: "file", file })}
      onMove={() =>
        setMoveTarget({
          fileIds: [file._id],
          folderIds: [],
          label: `"${file.name}"`,
        })
      }
      onTrash={() => void handleTrashFile(file)}
      onRestore={() => void handleRestoreFile(file)}
      onDeleteForever={() => openFileDeleteDialog(file)}
    />
  );

  return (
    <>
      {totalCount === 0 ? (
        <DriveEmptyState
          kind={emptyKind}
          onUpload={emptyKind === "folder" ? onUpload : undefined}
          onCreateFolder={emptyKind === "folder" ? onCreateFolder : undefined}
          onCreateDocument={
            emptyKind === "folder" ? onCreateDocument : undefined
          }
        />
      ) : viewMode === "list" ? (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full table-fixed border-collapse text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/35 text-left text-xs font-medium text-muted-foreground">
                  <th className="w-10 py-2.5 pr-1 pl-3">
                    <Checkbox
                      checked={
                        allSelected
                          ? true
                          : someSelected
                            ? "indeterminate"
                            : false
                      }
                      onCheckedChange={toggleSelectAll}
                      aria-label="Select all items"
                    />
                  </th>
                  <th className="py-2.5 pr-3 pl-2 font-medium">Name</th>
                  <th className="hidden w-24 px-3 py-2.5 font-medium sm:table-cell">
                    Size
                  </th>
                  <th className="hidden w-32 px-3 py-2.5 font-medium md:table-cell">
                    {isTrash ? "Deleted" : "Modified"}
                  </th>
                  <th className="w-11 py-2.5 pr-3 pl-1 text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {sortedFolders.map((folder) => {
                  const key = folderKey(folder._id);
                  const isSelected = selectedKeys.has(key);
                  const isDragOver = dragOverFolderId === folder._id;
                  const timestamp = isTrash
                    ? (folder.trashedAt ?? folder.updatedAt)
                    : folder.updatedAt;

                  return (
                    <ContextMenu key={folder._id}>
                      <ContextMenuTrigger asChild>
                        <tr
                          draggable={!isTrash && folder.parentId !== null}
                          onDragStart={(e) =>
                            handleDragStartItem(e, {
                              kind: "folder",
                              id: folder._id,
                            })
                          }
                          onDragEnd={() => setDragOverFolderId(null)}
                          onDragOver={(e) =>
                            handleFolderDragOver(e, folder._id)
                          }
                          onDragLeave={(e) =>
                            handleFolderDragLeave(e, folder._id)
                          }
                          onDrop={(e) => void handleFolderDrop(e, folder)}
                          onClick={(e) => handleFolderClick(e, folder)}
                          data-selected={isSelected || undefined}
                          className={cn(
                            "group cursor-pointer transition-[background-color,box-shadow] duration-150 select-none",
                            isSelected
                              ? "bg-primary/5 hover:bg-primary/10"
                              : "hover:bg-accent/60",
                            isDragOver &&
                              "bg-primary/5 ring-2 ring-primary ring-inset",
                          )}
                        >
                          <td
                            className="py-2.5 pr-1 pl-3"
                            onClick={(e) => {
                              e.stopPropagation();
                              applySelection(key, e.shiftKey, "toggle");
                            }}
                          >
                            <Checkbox
                              checked={isSelected}
                              onClick={(e) => e.stopPropagation()}
                              onCheckedChange={() =>
                                applySelection(key, false, "toggle")
                              }
                              aria-label={`Select folder ${folder.name}`}
                            />
                          </td>
                          <td className="min-w-0 py-2.5 pr-3 pl-2">
                            <div className="flex min-w-0 items-center gap-2.5">
                              <Folder
                                className="size-4 shrink-0 fill-primary/15 text-primary"
                                aria-hidden="true"
                              />
                              <span
                                className="truncate font-medium text-foreground"
                                title={folder.name}
                              >
                                {folder.name}
                              </span>
                              {folder.isStarred && !isTrash && (
                                <Star
                                  className="size-3.5 shrink-0 fill-amber-400 text-amber-500"
                                  aria-label="Starred"
                                />
                              )}
                            </div>
                          </td>
                          <td className="hidden px-3 py-2.5 text-xs text-muted-foreground tabular-nums sm:table-cell">
                            —
                          </td>
                          <td className="hidden px-3 py-2.5 text-xs text-muted-foreground tabular-nums md:table-cell">
                            {formatRelativeTime(timestamp)}
                          </td>
                          <td
                            className="py-2 pr-3 pl-1 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  className="size-7 text-muted-foreground opacity-75 hover:text-foreground hover:opacity-100"
                                  aria-label={`Actions for ${folder.name}`}
                                >
                                  <MoreHorizontal className="size-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent
                                align="end"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {renderFolderMenu(folder, DROPDOWN_PARTS)}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </td>
                        </tr>
                      </ContextMenuTrigger>
                      <ContextMenuContent onClick={(e) => e.stopPropagation()}>
                        {renderFolderMenu(folder, CONTEXT_PARTS)}
                      </ContextMenuContent>
                    </ContextMenu>
                  );
                })}

                {sortedFiles.map((file) => {
                  const key = fileKey(file._id);
                  const isSelected = selectedKeys.has(key);
                  const timestamp = isTrash
                    ? (file.trashedAt ?? file.updatedAt)
                    : file.updatedAt;

                  return (
                    <ContextMenu key={file._id}>
                      <ContextMenuTrigger asChild>
                        <tr
                          draggable={!isTrash}
                          onDragStart={(e) =>
                            handleDragStartItem(e, {
                              kind: "file",
                              id: file._id,
                            })
                          }
                          onDragEnd={() => setDragOverFolderId(null)}
                          onClick={(e) => handleFileClick(e, file)}
                          data-selected={isSelected || undefined}
                          className={cn(
                            "group cursor-pointer transition-[background-color] duration-150 select-none",
                            isSelected
                              ? "bg-primary/5 hover:bg-primary/10"
                              : "hover:bg-accent/60",
                          )}
                        >
                          <td
                            className="py-2.5 pr-1 pl-3"
                            onClick={(e) => {
                              e.stopPropagation();
                              applySelection(key, e.shiftKey, "toggle");
                            }}
                          >
                            <Checkbox
                              checked={isSelected}
                              onClick={(e) => e.stopPropagation()}
                              onCheckedChange={() =>
                                applySelection(key, false, "toggle")
                              }
                              aria-label={`Select file ${file.name}`}
                            />
                          </td>
                          <td className="min-w-0 py-2.5 pr-3 pl-2">
                            <div className="flex min-w-0 items-center gap-2.5">
                              <FileIcon
                                category={file.category}
                                name={file.name}
                              />
                              <span
                                className="truncate font-medium text-foreground"
                                title={file.name}
                              >
                                {file.name}
                              </span>
                              {file.isStarred && !isTrash && (
                                <Star
                                  className="size-3.5 shrink-0 fill-amber-400 text-amber-500"
                                  aria-label="Starred"
                                />
                              )}
                            </div>
                          </td>
                          <td className="hidden px-3 py-2.5 text-xs text-muted-foreground tabular-nums sm:table-cell">
                            {formatBytes(file.sizeBytes)}
                          </td>
                          <td className="hidden px-3 py-2.5 text-xs text-muted-foreground tabular-nums md:table-cell">
                            {formatRelativeTime(timestamp)}
                          </td>
                          <td
                            className="py-2 pr-3 pl-1 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  className="size-7 text-muted-foreground opacity-75 hover:text-foreground hover:opacity-100"
                                  aria-label={`Actions for ${file.name}`}
                                >
                                  <MoreHorizontal className="size-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent
                                align="end"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {renderFileMenu(file, DROPDOWN_PARTS)}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </td>
                        </tr>
                      </ContextMenuTrigger>
                      <ContextMenuContent onClick={(e) => e.stopPropagation()}>
                        {renderFileMenu(file, CONTEXT_PARTS)}
                      </ContextMenuContent>
                    </ContextMenu>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-7">
          {sortedFolders.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Folders
                </h2>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {sortedFolders.length}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {sortedFolders.map((folder) => {
                  const key = folderKey(folder._id);
                  const isSelected = selectedKeys.has(key);
                  const isDragOver = dragOverFolderId === folder._id;

                  return (
                    <ContextMenu key={folder._id}>
                      <ContextMenuTrigger asChild>
                        <div
                          role="button"
                          tabIndex={0}
                          draggable={!isTrash && folder.parentId !== null}
                          onDragStart={(e) =>
                            handleDragStartItem(e, {
                              kind: "folder",
                              id: folder._id,
                            })
                          }
                          onDragEnd={() => setDragOverFolderId(null)}
                          onDragOver={(e) =>
                            handleFolderDragOver(e, folder._id)
                          }
                          onDragLeave={(e) =>
                            handleFolderDragLeave(e, folder._id)
                          }
                          onDrop={(e) => void handleFolderDrop(e, folder)}
                          onClick={(e) => handleFolderClick(e, folder)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              if (isTrash) {
                                applySelection(key, e.shiftKey, "toggle");
                              } else {
                                router.push(`/f/${folder._id}`);
                              }
                            }
                          }}
                          data-selected={isSelected || undefined}
                          className={cn(
                            "group relative flex cursor-pointer items-center gap-2 rounded-lg border bg-card px-2.5 py-2.5 transition-[background-color,border-color,box-shadow] duration-150 outline-none select-none focus-visible:ring-2 focus-visible:ring-ring/40",
                            isSelected
                              ? "border-primary/60 bg-primary/5"
                              : "border-border hover:border-foreground/15 hover:bg-accent/50",
                            isDragOver &&
                              "border-primary bg-primary/5 ring-2 ring-primary",
                          )}
                        >
                          <div
                            className="shrink-0"
                            onClick={(e) => {
                              e.stopPropagation();
                              applySelection(key, e.shiftKey, "toggle");
                            }}
                          >
                            <Checkbox
                              checked={isSelected}
                              onClick={(e) => e.stopPropagation()}
                              onCheckedChange={() =>
                                applySelection(key, false, "toggle")
                              }
                              aria-label={`Select folder ${folder.name}`}
                              className={cn(
                                "transition-opacity duration-150",
                                isSelected
                                  ? "opacity-100"
                                  : "sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100",
                              )}
                            />
                          </div>
                          <Folder
                            className="size-4 shrink-0 fill-primary/15 text-primary"
                            aria-hidden="true"
                          />
                          <span
                            className="min-w-0 flex-1 truncate text-sm font-medium text-foreground"
                            title={folder.name}
                          >
                            {folder.name}
                          </span>
                          {folder.isStarred && !isTrash && (
                            <Star
                              className="size-3.5 shrink-0 fill-amber-400 text-amber-500"
                              aria-label="Starred"
                            />
                          )}
                          <div
                            className="shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  className="size-7 text-muted-foreground opacity-80 hover:text-foreground hover:opacity-100"
                                  aria-label={`Actions for ${folder.name}`}
                                >
                                  <MoreHorizontal className="size-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent
                                align="end"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {renderFolderMenu(folder, DROPDOWN_PARTS)}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </div>
                      </ContextMenuTrigger>
                      <ContextMenuContent onClick={(e) => e.stopPropagation()}>
                        {renderFolderMenu(folder, CONTEXT_PARTS)}
                      </ContextMenuContent>
                    </ContextMenu>
                  );
                })}
              </div>
            </section>
          )}

          {sortedFiles.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Files
                </h2>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {sortedFiles.length}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {sortedFiles.map((file) => {
                  const key = fileKey(file._id);
                  const isSelected = selectedKeys.has(key);
                  const timestamp = isTrash
                    ? (file.trashedAt ?? file.updatedAt)
                    : file.updatedAt;

                  return (
                    <ContextMenu key={file._id}>
                      <ContextMenuTrigger asChild>
                        <div
                          role="button"
                          tabIndex={0}
                          draggable={!isTrash}
                          onDragStart={(e) =>
                            handleDragStartItem(e, {
                              kind: "file",
                              id: file._id,
                            })
                          }
                          onDragEnd={() => setDragOverFolderId(null)}
                          onClick={(e) => handleFileClick(e, file)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              if (isTrash) {
                                applySelection(key, e.shiftKey, "toggle");
                              } else {
                                onOpenFile(file, sortedFiles);
                              }
                            }
                          }}
                          data-selected={isSelected || undefined}
                          className={cn(
                            "group flex cursor-pointer flex-col overflow-hidden rounded-lg border bg-card transition-[background-color,border-color,box-shadow] duration-150 outline-none select-none focus-visible:ring-2 focus-visible:ring-ring/40",
                            isSelected
                              ? "border-primary/60 bg-primary/5"
                              : "border-border hover:border-foreground/15 hover:shadow-sm",
                          )}
                        >
                          <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-border bg-muted/40">
                            <FilePreviewThumbnail file={file} />
                            <div
                              className={cn(
                                "absolute top-2 left-2 rounded-[5px] bg-card/90 p-0.5 shadow-xs backdrop-blur-xs transition-opacity duration-150",
                                isSelected
                                  ? "opacity-100"
                                  : "sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100",
                              )}
                              onClick={(e) => {
                                e.stopPropagation();
                                applySelection(key, e.shiftKey, "toggle");
                              }}
                            >
                              <Checkbox
                                checked={isSelected}
                                onClick={(e) => e.stopPropagation()}
                                onCheckedChange={() =>
                                  applySelection(key, false, "toggle")
                                }
                                aria-label={`Select file ${file.name}`}
                              />
                            </div>
                            {file.isStarred && !isTrash && (
                              <span
                                className="absolute top-2 right-2 flex size-6 items-center justify-center rounded-full bg-card/90 shadow-xs backdrop-blur-xs"
                                aria-label="Starred"
                              >
                                <Star className="size-3.5 fill-amber-400 text-amber-500" />
                              </span>
                            )}
                          </div>

                          <div className="flex items-start justify-between gap-2 p-2.5">
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex min-w-0 items-center gap-1.5">
                                <FileIcon
                                  category={file.category}
                                  name={file.name}
                                  className="size-3.5"
                                />
                                <span
                                  className="truncate text-sm font-medium text-foreground"
                                  title={file.name}
                                >
                                  {file.name}
                                </span>
                              </div>
                              <p className="truncate text-[11px] text-muted-foreground tabular-nums">
                                {formatBytes(file.sizeBytes)} ·{" "}
                                {formatRelativeTime(timestamp)}
                              </p>
                            </div>
                            <div
                              className="shrink-0"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    className="size-7 text-muted-foreground opacity-80 hover:text-foreground hover:opacity-100"
                                    aria-label={`Actions for ${file.name}`}
                                  >
                                    <MoreHorizontal className="size-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent
                                  align="end"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {renderFileMenu(file, DROPDOWN_PARTS)}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </div>
                        </div>
                      </ContextMenuTrigger>
                      <ContextMenuContent onClick={(e) => e.stopPropagation()}>
                        {renderFileMenu(file, CONTEXT_PARTS)}
                      </ContextMenuContent>
                    </ContextMenu>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      <BulkActionBar
        selectedCount={selectedCount}
        mode={mode}
        isBusy={isBulkBusy}
        onMove={!isTrash ? openBulkMove : undefined}
        onStar={!isTrash ? () => void handleBulkStar() : undefined}
        onTrash={!isTrash ? () => void handleBulkTrash() : undefined}
        onRestore={isTrash ? () => void handleBulkRestore() : undefined}
        onDeleteForever={isTrash ? openBulkDeleteDialog : undefined}
        onClear={clearSelection}
      />

      <RenameDialog
        target={renameTarget}
        onOpenChange={(open) => {
          if (!open) setRenameTarget(null);
        }}
      />

      <MoveDialog
        open={moveTarget !== null}
        onOpenChange={(open) => {
          if (!open) setMoveTarget(null);
        }}
        fileIds={moveTarget?.fileIds ?? []}
        folderIds={moveTarget?.folderIds ?? []}
        label={moveTarget?.label ?? ""}
      />

      <PermanentDeleteDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={deleteTarget?.title ?? ""}
        description={deleteTarget?.description ?? ""}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteTarget.onConfirm();
        }}
      />
    </>
  );
}
