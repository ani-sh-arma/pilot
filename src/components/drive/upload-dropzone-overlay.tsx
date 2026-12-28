"use client";

import * as React from "react";
import { UploadCloud } from "lucide-react";

import { useDriveWorkspace } from "./drive-context";
import { PILOT_DRAG_MIME } from "./types";

function isExternalFileDrag(event: DragEvent): boolean {
  const types = Array.from(event.dataTransfer?.types ?? []);
  return types.includes("Files") && !types.includes(PILOT_DRAG_MIME);
}

export function UploadDropzoneOverlay() {
  const { breadcrumbs, triggerUpload } = useDriveWorkspace();
  const [isDragging, setIsDragging] = React.useState(false);
  const depthRef = React.useRef(0);

  const destinationName =
    breadcrumbs.length > 0
      ? (breadcrumbs[breadcrumbs.length - 1]?.name ?? "My Drive")
      : "My Drive";

  React.useEffect(() => {
    const reset = () => {
      depthRef.current = 0;
      setIsDragging(false);
    };

    const handleDragEnter = (event: DragEvent) => {
      if (!isExternalFileDrag(event)) return;
      event.preventDefault();
      depthRef.current += 1;
      setIsDragging(true);
    };

    const handleDragOver = (event: DragEvent) => {
      if (!isExternalFileDrag(event)) return;
      event.preventDefault();
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = "copy";
      }
      setIsDragging(true);
    };

    const handleDragLeave = (event: DragEvent) => {
      if (!isExternalFileDrag(event)) return;
      depthRef.current = Math.max(0, depthRef.current - 1);
      if (depthRef.current === 0) {
        setIsDragging(false);
      }
    };

    const handleDrop = (event: DragEvent) => {
      if (!isExternalFileDrag(event)) return;
      event.preventDefault();
      const files = Array.from(event.dataTransfer?.files ?? []);
      reset();
      if (files.length > 0) {
        triggerUpload(files);
      }
    };

    window.addEventListener("dragenter", handleDragEnter);
    window.addEventListener("dragover", handleDragOver);
    window.addEventListener("dragleave", handleDragLeave);
    window.addEventListener("drop", handleDrop);
    window.addEventListener("dragend", reset);
    window.addEventListener("blur", reset);

    return () => {
      window.removeEventListener("dragenter", handleDragEnter);
      window.removeEventListener("dragover", handleDragOver);
      window.removeEventListener("dragleave", handleDragLeave);
      window.removeEventListener("drop", handleDrop);
      window.removeEventListener("dragend", reset);
      window.removeEventListener("blur", reset);
    };
  }, [triggerUpload]);

  if (!isDragging) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-background/75 p-6 backdrop-blur-sm"
    >
      <div className="flex w-full max-w-lg flex-col items-center justify-center rounded-2xl border-2 border-dashed border-primary bg-card/95 px-8 py-14 text-center shadow-2xl">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <UploadCloud className="size-7" />
        </span>
        <p className="mt-5 text-lg font-semibold tracking-tight text-foreground">
          Drop files to upload
        </p>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Files will be added to{" "}
          <span className="font-medium text-foreground">{destinationName}</span>
        </p>
      </div>
    </div>
  );
}
