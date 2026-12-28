"use client";

import * as React from "react";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";

import { useUploadThing } from "~/lib/uploadthing";
import { getErrorMessage } from "~/lib/utils/error-handling";
import { api } from "../../../convex/_generated/api";
import type {
  DriveCategoryFilter,
  DriveFile,
  DriveFolder,
  DriveFolderId,
  DriveSortDirection,
  DriveSortField,
  DriveViewMode,
  ShareTarget,
  UploadItem,
} from "./types";

const VIEW_MODE_STORAGE_KEY = "pilot.drive.viewMode";
const SIDEBAR_COLLAPSED_STORAGE_KEY = "pilot.drive.sidebarCollapsed";
const VIEW_MODE_EVENT = "pilot:view-mode-change";
const SIDEBAR_COLLAPSED_EVENT = "pilot:sidebar-collapsed-change";

function subscribeToStorageKey(key: string, eventName: string) {
  return (callback: () => void) => {
    if (typeof window === "undefined") return () => {};
    const handleStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === key) {
        callback();
      }
    };
    window.addEventListener("storage", handleStorage);
    window.addEventListener(eventName, callback);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(eventName, callback);
    };
  };
}

const subscribeViewMode = subscribeToStorageKey(
  VIEW_MODE_STORAGE_KEY,
  VIEW_MODE_EVENT,
);

function getViewModeSnapshot(): DriveViewMode {
  if (typeof window === "undefined") return "list";
  try {
    const raw = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
    return raw === "grid" ? "grid" : "list";
  } catch {
    return "list";
  }
}

function getViewModeServerSnapshot(): DriveViewMode {
  return "list";
}

const subscribeSidebarCollapsed = subscribeToStorageKey(
  SIDEBAR_COLLAPSED_STORAGE_KEY,
  SIDEBAR_COLLAPSED_EVENT,
);

function getSidebarCollapsedSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return (
      window.localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === "true"
    );
  } catch {
    return false;
  }
}

function getSidebarCollapsedServerSnapshot(): boolean {
  return false;
}

export interface EditorState {
  open: boolean;
  mode: "create" | "edit";
  parentId?: DriveFolderId | null;
  file?: DriveFile | null;
}

export interface PreviewState {
  file: DriveFile | null;
  siblings: DriveFile[];
}

interface UploadBatch {
  files: File[];
  itemIds: string[];
  folderId: DriveFolderId;
}

interface DriveWorkspaceContextValue {
  rootFolderId: DriveFolderId | null;
  currentFolderId: DriveFolderId | null;
  targetFolderId: DriveFolderId | null;
  breadcrumbs: DriveFolder[];
  setActiveFolder: (
    folderId: DriveFolderId | null,
    breadcrumbs: DriveFolder[],
  ) => void;
  clearActiveFolder: () => void;

  viewMode: DriveViewMode;
  setViewMode: (mode: DriveViewMode) => void;
  sortField: DriveSortField;
  setSortField: (field: DriveSortField) => void;
  sortDirection: DriveSortDirection;
  setSortDirection: (direction: DriveSortDirection) => void;
  categoryFilter: DriveCategoryFilter;
  setCategoryFilter: (filter: DriveCategoryFilter) => void;

  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;
  mobileSidebarOpen: boolean;
  setMobileSidebarOpen: (open: boolean) => void;

  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
  createFolderOpen: boolean;
  setCreateFolderOpen: (open: boolean) => void;
  editorState: EditorState;
  openCreateDocument: (parentId?: DriveFolderId | null) => void;
  openEditDocument: (file: DriveFile) => void;
  setEditorOpen: (open: boolean) => void;
  previewState: PreviewState;
  openPreview: (file: DriveFile, siblings?: DriveFile[]) => void;
  selectPreviewFile: (file: DriveFile) => void;
  closePreview: () => void;
  shareTarget: ShareTarget | null;
  setShareTarget: (target: ShareTarget | null) => void;

  uploads: UploadItem[];
  triggerUpload: (
    files?: File[],
    targetFolderId?: DriveFolderId | null,
  ) => void;
  dismissUpload: (id: string) => void;
  dismissCompletedUploads: () => void;
  clearAllUploads: () => void;
}

const DriveWorkspaceContext =
  React.createContext<DriveWorkspaceContextValue | null>(null);

export function DriveWorkspaceProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const rootFolder = useQuery(api.folders.getRootFolder);
  const rootFolderId = rootFolder?._id ?? null;
  const touchFile = useMutation(api.files.touchFile);

  const [currentFolderId, setCurrentFolderId] =
    React.useState<DriveFolderId | null>(null);
  const [breadcrumbs, setBreadcrumbs] = React.useState<DriveFolder[]>([]);

  const viewMode = React.useSyncExternalStore(
    subscribeViewMode,
    getViewModeSnapshot,
    getViewModeServerSnapshot,
  );
  const setViewMode = React.useCallback((mode: DriveViewMode) => {
    try {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, mode);
    } catch {
      // Ignore storage quota/privacy mode failures.
    }
    window.dispatchEvent(new Event(VIEW_MODE_EVENT));
  }, []);

  const sidebarCollapsed = React.useSyncExternalStore(
    subscribeSidebarCollapsed,
    getSidebarCollapsedSnapshot,
    getSidebarCollapsedServerSnapshot,
  );
  const setSidebarCollapsed = React.useCallback((collapsed: boolean) => {
    try {
      window.localStorage.setItem(
        SIDEBAR_COLLAPSED_STORAGE_KEY,
        collapsed ? "true" : "false",
      );
    } catch {
      // Ignore storage quota/privacy mode failures.
    }
    window.dispatchEvent(new Event(SIDEBAR_COLLAPSED_EVENT));
  }, []);

  const [sortField, setSortField] = React.useState<DriveSortField>("name");
  const [sortDirection, setSortDirection] =
    React.useState<DriveSortDirection>("asc");
  const [categoryFilter, setCategoryFilter] =
    React.useState<DriveCategoryFilter>("all");

  const [mobileSidebarOpen, setMobileSidebarOpen] = React.useState(false);
  const [commandOpen, setCommandOpen] = React.useState(false);
  const [createFolderOpen, setCreateFolderOpen] = React.useState(false);
  const [editorState, setEditorState] = React.useState<EditorState>({
    open: false,
    mode: "create",
    parentId: null,
    file: null,
  });
  const [previewState, setPreviewState] = React.useState<PreviewState>({
    file: null,
    siblings: [],
  });
  const [shareTarget, setShareTarget] = React.useState<ShareTarget | null>(
    null,
  );

  const [uploads, setUploads] = React.useState<UploadItem[]>([]);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const pendingPickerFolderRef = React.useRef<DriveFolderId | null>(null);
  const uploadQueueRef = React.useRef<UploadBatch[]>([]);
  const activeBatchIdsRef = React.useRef<string[]>([]);
  const isUploadingRef = React.useRef(false);
  const startNextBatchRef = React.useRef<() => void>(() => {});

  const targetFolderId = currentFolderId ?? rootFolderId;

  const setActiveFolder = React.useCallback(
    (folderId: DriveFolderId | null, nextBreadcrumbs: DriveFolder[]) => {
      setCurrentFolderId(folderId);
      setBreadcrumbs(nextBreadcrumbs);
    },
    [],
  );

  const clearActiveFolder = React.useCallback(() => {
    setCurrentFolderId(null);
    setBreadcrumbs([]);
  }, []);

  const { startUpload } = useUploadThing("pilotUploader", {
    onUploadProgress: (progress) => {
      const activeIds = new Set(activeBatchIdsRef.current);
      if (activeIds.size === 0) return;
      setUploads((prev) =>
        prev.map((item) =>
          activeIds.has(item.id)
            ? {
                ...item,
                status: "uploading",
                progress: Math.max(0, Math.min(100, Math.round(progress))),
              }
            : item,
        ),
      );
    },
    onClientUploadComplete: (res) => {
      const activeIds = new Set(activeBatchIdsRef.current);
      setUploads((prev) =>
        prev.map((item) =>
          activeIds.has(item.id)
            ? { ...item, status: "done", progress: 100 }
            : item,
        ),
      );
      const count = res?.length ?? activeIds.size;
      toast.success(
        count === 1 ? "Uploaded 1 file" : `Uploaded ${count} files`,
      );
      activeBatchIdsRef.current = [];
      isUploadingRef.current = false;
      startNextBatchRef.current();
    },
    onUploadError: (error) => {
      const activeIds = new Set(activeBatchIdsRef.current);
      const message = getErrorMessage(error);
      setUploads((prev) =>
        prev.map((item) =>
          activeIds.has(item.id)
            ? { ...item, status: "error", error: message }
            : item,
        ),
      );
      toast.error(`Upload failed: ${message}`);
      activeBatchIdsRef.current = [];
      isUploadingRef.current = false;
      startNextBatchRef.current();
    },
  });

  const startNextBatch = React.useCallback(() => {
    if (isUploadingRef.current) return;
    const nextBatch = uploadQueueRef.current.shift();
    if (!nextBatch) return;

    isUploadingRef.current = true;
    activeBatchIdsRef.current = nextBatch.itemIds;
    const activeIds = new Set(nextBatch.itemIds);

    setUploads((prev) =>
      prev.map((item) =>
        activeIds.has(item.id)
          ? { ...item, status: "uploading", progress: 1 }
          : item,
      ),
    );

    void startUpload(nextBatch.files, { folderId: nextBatch.folderId }).catch(
      (error: unknown) => {
        const message = getErrorMessage(error);
        setUploads((prev) =>
          prev.map((item) =>
            activeIds.has(item.id)
              ? { ...item, status: "error", error: message }
              : item,
          ),
        );
        toast.error(`Upload failed: ${message}`);
        activeBatchIdsRef.current = [];
        isUploadingRef.current = false;
        startNextBatchRef.current();
      },
    );
  }, [startUpload]);

  React.useEffect(() => {
    startNextBatchRef.current = startNextBatch;
  }, [startNextBatch]);

  const enqueueFiles = React.useCallback(
    (files: File[], explicitFolderId?: DriveFolderId | null) => {
      if (files.length === 0) return;

      const destination = explicitFolderId ?? currentFolderId ?? rootFolderId;
      if (!destination) {
        toast.error("Open or create a folder before uploading files.");
        return;
      }

      const newItems: UploadItem[] = files.map((file) => ({
        id:
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        name: file.name,
        sizeBytes: file.size,
        progress: 0,
        status: "queued",
      }));

      setUploads((prev) => [...prev, ...newItems]);
      uploadQueueRef.current.push({
        files,
        itemIds: newItems.map((item) => item.id),
        folderId: destination,
      });

      startNextBatch();
    },
    [currentFolderId, rootFolderId, startNextBatch],
  );

  const triggerUpload = React.useCallback(
    (files?: File[], explicitFolderId?: DriveFolderId | null) => {
      if (files && files.length > 0) {
        enqueueFiles(files, explicitFolderId);
        return;
      }

      const destination = explicitFolderId ?? currentFolderId ?? rootFolderId;
      if (!destination) {
        toast.error("Open or create a folder before uploading files.");
        return;
      }

      pendingPickerFolderRef.current = destination;
      fileInputRef.current?.click();
    },
    [currentFolderId, enqueueFiles, rootFolderId],
  );

  const handleFileInputChange = React.useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const selected = Array.from(event.target.files ?? []);
      event.target.value = "";
      if (selected.length === 0) return;
      enqueueFiles(selected, pendingPickerFolderRef.current);
      pendingPickerFolderRef.current = null;
    },
    [enqueueFiles],
  );

  const dismissUpload = React.useCallback((id: string) => {
    setUploads((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const dismissCompletedUploads = React.useCallback(() => {
    setUploads((prev) =>
      prev.filter(
        (item) => item.status === "queued" || item.status === "uploading",
      ),
    );
  }, []);

  const clearAllUploads = React.useCallback(() => {
    setUploads((prev) =>
      prev.filter(
        (item) => item.status === "queued" || item.status === "uploading",
      ),
    );
  }, []);

  const openCreateDocument = React.useCallback(
    (parentId?: DriveFolderId | null) => {
      const destination = parentId ?? currentFolderId ?? rootFolderId;
      setEditorState({
        open: true,
        mode: "create",
        parentId: destination,
        file: null,
      });
    },
    [currentFolderId, rootFolderId],
  );

  const openEditDocument = React.useCallback((file: DriveFile) => {
    setEditorState({
      open: true,
      mode: "edit",
      parentId: file.parentId,
      file,
    });
  }, []);

  const setEditorOpen = React.useCallback((open: boolean) => {
    setEditorState((prev) => ({ ...prev, open }));
  }, []);

  const openPreview = React.useCallback(
    (file: DriveFile, siblings: DriveFile[] = []) => {
      setPreviewState({ file, siblings });
      if (!file.isTrashed) {
        void touchFile({ fileId: file._id }).catch(() => {
          // Non-blocking recency update.
        });
      }
    },
    [touchFile],
  );

  const selectPreviewFile = React.useCallback(
    (file: DriveFile) => {
      setPreviewState((prev) => ({ ...prev, file }));
      if (!file.isTrashed) {
        void touchFile({ fileId: file._id }).catch(() => {
          // Non-blocking recency update.
        });
      }
    },
    [touchFile],
  );

  const closePreview = React.useCallback(() => {
    setPreviewState((prev) => ({ ...prev, file: null }));
  }, []);

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        !event.shiftKey &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const value = React.useMemo<DriveWorkspaceContextValue>(
    () => ({
      rootFolderId,
      currentFolderId,
      targetFolderId,
      breadcrumbs,
      setActiveFolder,
      clearActiveFolder,
      viewMode,
      setViewMode,
      sortField,
      setSortField,
      sortDirection,
      setSortDirection,
      categoryFilter,
      setCategoryFilter,
      sidebarCollapsed,
      setSidebarCollapsed,
      mobileSidebarOpen,
      setMobileSidebarOpen,
      commandOpen,
      setCommandOpen,
      createFolderOpen,
      setCreateFolderOpen,
      editorState,
      openCreateDocument,
      openEditDocument,
      setEditorOpen,
      previewState,
      openPreview,
      selectPreviewFile,
      closePreview,
      shareTarget,
      setShareTarget,
      uploads,
      triggerUpload,
      dismissUpload,
      dismissCompletedUploads,
      clearAllUploads,
    }),
    [
      rootFolderId,
      currentFolderId,
      targetFolderId,
      breadcrumbs,
      setActiveFolder,
      clearActiveFolder,
      viewMode,
      setViewMode,
      sortField,
      setSortField,
      sortDirection,
      setSortDirection,
      categoryFilter,
      setCategoryFilter,
      sidebarCollapsed,
      setSidebarCollapsed,
      mobileSidebarOpen,
      commandOpen,
      createFolderOpen,
      editorState,
      openCreateDocument,
      openEditDocument,
      setEditorOpen,
      previewState,
      openPreview,
      selectPreviewFile,
      closePreview,
      shareTarget,
      uploads,
      triggerUpload,
      dismissUpload,
      dismissCompletedUploads,
      clearAllUploads,
    ],
  );

  return (
    <DriveWorkspaceContext.Provider value={value}>
      {children}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
        onChange={handleFileInputChange}
      />
    </DriveWorkspaceContext.Provider>
  );
}

export function useDriveWorkspace(): DriveWorkspaceContextValue {
  const ctx = React.useContext(DriveWorkspaceContext);
  if (!ctx) {
    throw new Error(
      "useDriveWorkspace must be used within a DriveWorkspaceProvider",
    );
  }
  return ctx;
}
