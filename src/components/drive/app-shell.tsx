"use client";

import * as React from "react";
import { usePathname } from "next/navigation";

import { isConvexConfigured } from "~/app/_providers/convex-provider";
import { ConvexSetupNotice } from "~/components/backend-diagnostic-card";
import { CommandPalette } from "./command-palette";
import { CreateFolderDialog } from "./create-folder-dialog";
import { DriveWorkspaceProvider, useDriveWorkspace } from "./drive-context";
import { DriveErrorBoundary } from "./drive-error-boundary";
import { FilePreviewDialog } from "./file-preview-dialog";
import { Header } from "./header";
import { MarkdownEditorDialog } from "./markdown-editor-dialog";
import { ShareDialog } from "./share-dialog";
import { Sidebar } from "./sidebar";
import { UploadDropzoneOverlay } from "./upload-dropzone-overlay";
import { UploadTray } from "./upload-tray";

function DriveShellContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    targetFolderId,
    createFolderOpen,
    setCreateFolderOpen,
    editorState,
    setEditorOpen,
    openEditDocument,
    previewState,
    selectPreviewFile,
    closePreview,
    shareTarget,
    setShareTarget,
  } = useDriveWorkspace();

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background text-foreground">
      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Header />
        <main className="flex-1 overflow-y-auto px-3 py-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-5">
          <DriveErrorBoundary resetKey={pathname}>
            {children}
          </DriveErrorBoundary>
        </main>
      </div>

      <UploadDropzoneOverlay />
      <UploadTray />
      <CommandPalette />

      <FilePreviewDialog
        file={previewState.file}
        siblings={previewState.siblings}
        onOpenChange={(open) => {
          if (!open) closePreview();
        }}
        onSelectFile={selectPreviewFile}
        onEdit={(file) => {
          closePreview();
          openEditDocument(file);
        }}
        onShare={setShareTarget}
      />

      <MarkdownEditorDialog
        open={editorState.open}
        onOpenChange={setEditorOpen}
        mode={editorState.mode}
        parentId={editorState.parentId}
        file={editorState.file}
      />

      <ShareDialog
        target={shareTarget}
        onOpenChange={(open) => {
          if (!open) setShareTarget(null);
        }}
      />

      <CreateFolderDialog
        open={createFolderOpen}
        onOpenChange={setCreateFolderOpen}
        parentId={targetFolderId}
      />
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  if (!isConvexConfigured) {
    return (
      <div className="min-h-dvh bg-background text-foreground">
        <ConvexSetupNotice />
      </div>
    );
  }

  return (
    <DriveErrorBoundary>
      <DriveWorkspaceProvider>
        <DriveShellContent>{children}</DriveShellContent>
      </DriveWorkspaceProvider>
    </DriveErrorBoundary>
  );
}
