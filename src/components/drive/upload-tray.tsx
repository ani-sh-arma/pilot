"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Loader2,
  X,
} from "lucide-react";

import { Button } from "~/components/ui/button";
import { Progress } from "~/components/ui/progress";
import { formatBytes } from "~/lib/format";
import { cn } from "~/lib/utils";
import { useDriveWorkspace } from "./drive-context";

export function UploadTray() {
  const { uploads, dismissUpload, clearAllUploads } = useDriveWorkspace();
  const [minimized, setMinimized] = React.useState(false);

  if (uploads.length === 0) return null;

  const activeCount = uploads.filter(
    (item) => item.status === "queued" || item.status === "uploading",
  ).length;
  const errorCount = uploads.filter((item) => item.status === "error").length;
  const doneCount = uploads.filter((item) => item.status === "done").length;

  const headerTitle =
    activeCount > 0
      ? `Uploading ${activeCount} ${activeCount === 1 ? "file" : "files"}…`
      : errorCount > 0 && doneCount === 0
        ? `${errorCount} ${errorCount === 1 ? "upload" : "uploads"} failed`
        : errorCount > 0
          ? `${doneCount} uploaded, ${errorCount} failed`
          : `${doneCount} ${doneCount === 1 ? "upload" : "uploads"} complete`;

  return (
    <section
      aria-label="Upload progress"
      className="fixed right-4 bottom-4 z-40 w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-border bg-card shadow-xl"
    >
      <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/40 px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          {activeCount > 0 ? (
            <Loader2 className="size-3.5 shrink-0 animate-spin text-primary" />
          ) : errorCount > 0 ? (
            <AlertCircle className="size-3.5 shrink-0 text-destructive" />
          ) : (
            <CheckCircle2 className="size-3.5 shrink-0 text-chart-2" />
          )}
          <span className="truncate text-xs font-medium text-foreground tabular-nums">
            {headerTitle}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          {activeCount === 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={clearAllUploads}
              className="h-6 px-2 text-[11px] text-muted-foreground hover:text-foreground"
            >
              Clear
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => setMinimized((prev) => !prev)}
            aria-label={minimized ? "Expand uploads" : "Minimize uploads"}
            className="size-6 text-muted-foreground hover:text-foreground"
          >
            {minimized ? (
              <ChevronUp className="size-3.5" />
            ) : (
              <ChevronDown className="size-3.5" />
            )}
          </Button>
        </div>
      </div>

      {!minimized && (
        <ul className="max-h-64 divide-y divide-border overflow-y-auto">
          {uploads.map((item) => {
            const isFinished =
              item.status === "done" || item.status === "error";

            return (
              <li key={item.id} className="px-3.5 py-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-2">
                    <span className="mt-0.5 shrink-0">
                      {item.status === "uploading" && (
                        <Loader2 className="size-3.5 animate-spin text-primary" />
                      )}
                      {item.status === "queued" && (
                        <Clock className="size-3.5 text-muted-foreground" />
                      )}
                      {item.status === "done" && (
                        <CheckCircle2 className="size-3.5 text-chart-2" />
                      )}
                      {item.status === "error" && (
                        <AlertCircle className="size-3.5 text-destructive" />
                      )}
                    </span>

                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-foreground">
                        {item.name}
                      </p>
                      <p
                        className={cn(
                          "mt-0.5 text-[11px] tabular-nums",
                          item.status === "error"
                            ? "text-destructive"
                            : "text-muted-foreground",
                        )}
                      >
                        {item.status === "error"
                          ? (item.error ?? "Upload failed")
                          : `${formatBytes(item.sizeBytes)} · ${
                              item.status === "queued"
                                ? "Queued"
                                : `${item.progress}%`
                            }`}
                      </p>
                    </div>
                  </div>

                  {isFinished && (
                    <button
                      type="button"
                      onClick={() => dismissUpload(item.id)}
                      aria-label={`Dismiss ${item.name}`}
                      className="rounded p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                    >
                      <X className="size-3" />
                    </button>
                  )}
                </div>

                {(item.status === "queued" || item.status === "uploading") && (
                  <Progress
                    value={item.progress}
                    className="mt-2 h-1"
                    aria-label={`Upload progress for ${item.name}`}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
