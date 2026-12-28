"use client";

import * as React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ChevronLeft,
  ChevronRight,
  Code2,
  Download,
  ExternalLink,
  FileAudio,
  FileCode,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileVideo,
  File as FileIcon,
  Loader2,
  Pencil,
  Share2,
  Star,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useMutation } from "convex/react";
import { toast } from "sonner";

import { api } from "../../../convex/_generated/api";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "~/components/ui/dialog";
import { ScrollArea } from "~/components/ui/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip";
import {
  formatBytes,
  formatRelativeTime,
  getFileExtension,
} from "~/lib/format";
import { cn } from "~/lib/utils";
import { getErrorMessage } from "~/lib/utils/error-handling";
import { convertToPdfAction } from "~/server/actions/file-actions";
import type { DriveFile, DriveFileId, ShareTarget } from "./types";

export interface FilePreviewDialogProps {
  file: DriveFile | null;
  siblings?: DriveFile[];
  onOpenChange: (open: boolean) => void;
  onSelectFile?: (file: DriveFile) => void;
  onEdit?: (file: DriveFile) => void;
  onShare?: (target: ShareTarget) => void;
}

const UNSAFE_INLINE_EXTENSIONS = new Set(["svg", "html", "htm", "xhtml"]);
const CONVERTIBLE_IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg"]);
const CONVERTIBLE_TEXT_EXTENSIONS = new Set([
  "txt",
  "md",
  "markdown",
  "csv",
  "json",
  "log",
  "yml",
  "yaml",
  "xml",
]);

function isSafeHttpUrl(rawUrl: string): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function isUnsafeInline(file: DriveFile): boolean {
  const ext = getFileExtension(file.name);
  const mime = file.mimeType.toLowerCase();
  return (
    UNSAFE_INLINE_EXTENSIONS.has(ext) ||
    mime === "image/svg+xml" ||
    mime === "text/html" ||
    mime === "application/xhtml+xml"
  );
}

function isPdfFile(file: DriveFile): boolean {
  const ext = getFileExtension(file.name);
  return ext === "pdf" || file.mimeType.toLowerCase() === "application/pdf";
}

function isMarkdownFile(file: DriveFile): boolean {
  const ext = getFileExtension(file.name);
  return (
    ext === "md" ||
    ext === "markdown" ||
    file.mimeType.toLowerCase() === "text/markdown"
  );
}

function canExportAsPdf(file: DriveFile): boolean {
  if (isPdfFile(file) || isUnsafeInline(file)) return false;
  if (file.content !== undefined) return true;
  if (!isSafeHttpUrl(file.url)) return false;

  const ext = getFileExtension(file.name);
  const mime = file.mimeType.toLowerCase();

  if (
    file.category === "image" &&
    (CONVERTIBLE_IMAGE_EXTENSIONS.has(ext) ||
      mime.includes("png") ||
      mime.includes("jpeg") ||
      mime.includes("jpg"))
  ) {
    return true;
  }

  return (
    CONVERTIBLE_TEXT_EXTENSIONS.has(ext) ||
    mime.startsWith("text/") ||
    mime === "application/json"
  );
}

function FileTypeIcon({
  file,
  className,
}: {
  file: DriveFile;
  className?: string;
}) {
  const ext = getFileExtension(file.name);
  if (file.category === "image" && !isUnsafeInline(file)) {
    return <FileImage className={className} />;
  }
  if (file.category === "video") return <FileVideo className={className} />;
  if (file.category === "audio") return <FileAudio className={className} />;
  if (["csv", "xls", "xlsx", "ods"].includes(ext)) {
    return <FileSpreadsheet className={className} />;
  }
  if (["json", "ts", "tsx", "js", "jsx", "css", "yml", "yaml"].includes(ext)) {
    return <FileCode className={className} />;
  }
  if (file.category === "doc" || file.content !== undefined) {
    return <FileText className={className} />;
  }
  return <FileIcon className={className} />;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

function toPdfFilename(name: string): string {
  const lastDot = name.lastIndexOf(".");
  const base = lastDot > 0 ? name.slice(0, lastDot) : name;
  return `${base}.pdf`;
}

function PreviewBody({
  file,
  onDownload,
}: {
  file: DriveFile;
  onDownload: () => void;
}) {
  const [zoomed, setZoomed] = React.useState(false);
  const [docMode, setDocMode] = React.useState<"rendered" | "raw">(
    isMarkdownFile(file) ? "rendered" : "raw",
  );

  const unsafe = isUnsafeInline(file);
  const safeUrl = !unsafe && isSafeHttpUrl(file.url) ? file.url : "";
  const isPdf = isPdfFile(file);

  if (file.content !== undefined) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center rounded-lg border border-border/60 bg-muted p-0.5">
            <button
              type="button"
              onClick={() => setDocMode("rendered")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-[background-color,color,box-shadow] duration-150",
                docMode === "rendered"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <FileText className="size-3.5" />
              Rendered
            </button>
            <button
              type="button"
              onClick={() => setDocMode("raw")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-[background-color,color,box-shadow] duration-150",
                docMode === "raw"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Code2 className="size-3.5" />
              Raw source
            </button>
          </div>
          <span className="text-xs text-muted-foreground tabular-nums">
            {file.content.length.toLocaleString()} chars
          </span>
        </div>

        <ScrollArea className="h-[64dvh] rounded-lg border border-border bg-card">
          {docMode === "rendered" ? (
            <div className="prose-pilot mx-auto max-w-3xl p-6 sm:p-8">
              {file.content.trim() ? (
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    a: ({ href, children }) => (
                      <a href={href} target="_blank" rel="noopener noreferrer">
                        {children}
                      </a>
                    ),
                  }}
                >
                  {file.content}
                </ReactMarkdown>
              ) : (
                <p className="text-sm text-muted-foreground italic">
                  This document is empty.
                </p>
              )}
            </div>
          ) : (
            <pre className="p-6 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap text-foreground">
              {file.content || "(empty document)"}
            </pre>
          )}
        </ScrollArea>
      </div>
    );
  }

  if (file.category === "image" && safeUrl) {
    return (
      <div className="relative flex min-h-0 flex-1 flex-col items-center gap-3">
        <div className="flex w-full items-center justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setZoomed((z) => !z)}
            className="gap-1.5 tabular-nums"
          >
            {zoomed ? (
              <>
                <ZoomOut className="size-3.5" />
                150%
              </>
            ) : (
              <>
                <ZoomIn className="size-3.5" />
                100%
              </>
            )}
          </Button>
        </div>
        <div className="flex max-h-[70dvh] w-full flex-1 items-center justify-center overflow-auto rounded-lg border border-border bg-muted/40 p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={safeUrl}
            alt={file.name}
            onClick={() => setZoomed((z) => !z)}
            className={cn(
              "rounded-md object-contain transition-[width,max-height] duration-200 ease-[var(--ease-out)]",
              zoomed
                ? "w-[150%] max-w-none cursor-zoom-out"
                : "max-h-[65dvh] w-auto max-w-full cursor-zoom-in",
            )}
          />
        </div>
      </div>
    );
  }

  if (isPdf && safeUrl) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">
            Embedded PDF preview
          </span>
          <Button variant="outline" size="sm" asChild>
            <a href={safeUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="size-3.5" />
              Open in new tab
            </a>
          </Button>
        </div>
        <iframe
          title={file.name}
          src={safeUrl}
          className="h-[70dvh] w-full rounded-lg border border-border bg-white"
        />
      </div>
    );
  }

  if (file.category === "video" && safeUrl) {
    return (
      <div className="flex flex-1 items-center justify-center overflow-hidden rounded-lg border border-border bg-black">
        <video
          controls
          playsInline
          src={safeUrl}
          className="max-h-[70dvh] w-full"
        />
      </div>
    );
  }

  if (file.category === "audio" && safeUrl) {
    return (
      <div className="flex flex-1 items-center justify-center py-8">
        <div className="flex w-full max-w-lg flex-col items-center gap-5 rounded-xl border border-border bg-card p-8 text-center shadow-xs">
          <div className="flex size-16 items-center justify-center rounded-2xl border border-border bg-muted text-primary">
            <FileAudio className="size-7" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-medium break-all text-foreground">
              {file.name}
            </p>
            <p className="text-xs text-muted-foreground tabular-nums">
              {formatBytes(file.sizeBytes)} · {file.mimeType}
            </p>
          </div>
          <audio controls src={safeUrl} className="w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 items-center justify-center py-8">
      <div className="flex w-full max-w-md flex-col items-center gap-5 rounded-xl border border-border bg-card p-8 text-center shadow-xs">
        <div className="flex size-14 items-center justify-center rounded-xl border border-border bg-muted text-muted-foreground">
          <FileTypeIcon file={file} className="size-6" />
        </div>
        <div className="space-y-1.5">
          <p className="text-sm font-semibold break-all text-foreground">
            {file.name}
          </p>
          <p className="text-xs text-muted-foreground">
            {unsafe
              ? "Active HTML and SVG files are disabled for inline preview."
              : "No inline preview available for this file type."}
          </p>
        </div>
        <dl className="grid w-full grid-cols-2 gap-3 rounded-lg border border-border bg-muted/40 p-3 text-left text-xs">
          <div>
            <dt className="text-muted-foreground">Size</dt>
            <dd className="mt-0.5 font-medium text-foreground tabular-nums">
              {formatBytes(file.sizeBytes)}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Modified</dt>
            <dd className="mt-0.5 font-medium text-foreground tabular-nums">
              {formatRelativeTime(file.updatedAt)}
            </dd>
          </div>
          <div className="col-span-2">
            <dt className="text-muted-foreground">MIME type</dt>
            <dd className="mt-0.5 truncate font-mono text-[11px] text-foreground">
              {file.mimeType}
            </dd>
          </div>
        </dl>
        <Button type="button" onClick={onDownload} className="w-full">
          <Download className="size-4" />
          Download file
        </Button>
      </div>
    </div>
  );
}

export function FilePreviewDialog({
  file,
  siblings = [],
  onOpenChange,
  onSelectFile,
  onEdit,
  onShare,
}: FilePreviewDialogProps) {
  const touchFile = useMutation(api.files.touchFile);
  const toggleStarFile = useMutation(api.files.toggleStarFile);

  const lastTouchedIdRef = React.useRef<DriveFileId | null>(null);
  const [isExportingPdf, setIsExportingPdf] = React.useState(false);
  const [isTogglingStar, setIsTogglingStar] = React.useState(false);
  const [starOverride, setStarOverride] = React.useState<{
    fileId: DriveFileId;
    isStarred: boolean;
  } | null>(null);

  React.useEffect(() => {
    if (!file) {
      lastTouchedIdRef.current = null;
      return;
    }
    if (lastTouchedIdRef.current === file._id) return;
    lastTouchedIdRef.current = file._id;
    void touchFile({ fileId: file._id }).catch(() => {
      // Non-critical telemetry/recency update
    });
  }, [file, touchFile]);

  const currentIndex = React.useMemo(() => {
    if (!file || siblings.length === 0) return -1;
    return siblings.findIndex((item) => item._id === file._id);
  }, [file, siblings]);

  const canNavigate = Boolean(onSelectFile) && siblings.length > 1;

  const handleStep = React.useCallback(
    (delta: -1 | 1) => {
      if (!canNavigate || !onSelectFile || siblings.length === 0) return;
      const baseIndex = currentIndex >= 0 ? currentIndex : 0;
      const nextIndex = (baseIndex + delta + siblings.length) % siblings.length;
      const nextFile = siblings[nextIndex];
      if (nextFile) {
        onSelectFile(nextFile);
      }
    },
    [canNavigate, currentIndex, onSelectFile, siblings],
  );

  React.useEffect(() => {
    if (!file || !canNavigate) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        handleStep(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        handleStep(1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [file, canNavigate, handleStep]);

  const handleDownload = React.useCallback(async () => {
    if (!file) return;
    if (file.content !== undefined) {
      const blob = new Blob([file.content], {
        type: `${file.mimeType || "text/plain"};charset=utf-8`,
      });
      triggerBlobDownload(blob, file.name);
      return;
    }

    if (!isSafeHttpUrl(file.url)) {
      toast.error("File URL is unavailable");
      return;
    }

    try {
      const response = await fetch(file.url);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const blob = await response.blob();
      triggerBlobDownload(blob, file.name);
    } catch {
      const link = document.createElement("a");
      link.href = file.url;
      link.download = file.name;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      link.remove();
    }
  }, [file]);

  const handleToggleStar = React.useCallback(async () => {
    if (!file || isTogglingStar) return;
    const current =
      starOverride && starOverride.fileId === file._id
        ? starOverride.isStarred
        : file.isStarred;
    setStarOverride({ fileId: file._id, isStarred: !current });
    setIsTogglingStar(true);
    try {
      const result = await toggleStarFile({ fileId: file._id });
      setStarOverride({ fileId: file._id, isStarred: result.isStarred });
    } catch (error) {
      setStarOverride({ fileId: file._id, isStarred: current });
      toast.error(getErrorMessage(error));
    } finally {
      setIsTogglingStar(false);
    }
  }, [file, isTogglingStar, starOverride, toggleStarFile]);

  const handleExportPdf = React.useCallback(async () => {
    if (!file || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      const result = await convertToPdfAction(file._id);
      if (isSafeHttpUrl(result)) {
        const link = document.createElement("a");
        link.href = result;
        link.download = toPdfFilename(file.name);
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        document.body.appendChild(link);
        link.click();
        link.remove();
      } else {
        const blob = base64ToBlob(result, "application/pdf");
        triggerBlobDownload(blob, toPdfFilename(file.name));
      }
      toast.success("PDF exported");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsExportingPdf(false);
    }
  }, [file, isExportingPdf]);

  const isStarred =
    file && starOverride && starOverride.fileId === file._id
      ? starOverride.isStarred
      : Boolean(file?.isStarred);

  const showPdfExport = file ? canExportAsPdf(file) : false;

  return (
    <Dialog open={file !== null} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-5xl flex-col gap-0 overflow-hidden p-0"
      >
        {file ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card px-4 py-3 sm:px-5">
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <div className="min-w-0 flex-1">
                  <DialogTitle className="truncate text-sm font-semibold sm:text-base">
                    {file.name}
                  </DialogTitle>
                  <DialogDescription className="sr-only">
                    Preview of {file.name}
                  </DialogDescription>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <Badge variant="muted" className="text-[11px] tabular-nums">
                      {formatBytes(file.sizeBytes)}
                    </Badge>
                    <Badge variant="muted" className="text-[11px] tabular-nums">
                      {formatRelativeTime(file.updatedAt)}
                    </Badge>
                    {canNavigate && currentIndex >= 0 ? (
                      <span className="ml-1 text-[11px] text-muted-foreground tabular-nums">
                        {currentIndex + 1} / {siblings.length}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={isTogglingStar}
                      onClick={() => void handleToggleStar()}
                      aria-label={isStarred ? "Remove star" : "Star file"}
                    >
                      <Star
                        className={cn(
                          "size-4 transition-colors",
                          isStarred
                            ? "fill-amber-500 text-amber-500"
                            : "text-muted-foreground",
                        )}
                      />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    {isStarred ? "Unstar" : "Star"}
                  </TooltipContent>
                </Tooltip>

                {file.content !== undefined && onEdit ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => onEdit(file)}
                      >
                        <Pencil className="size-3.5" />
                        <span className="hidden sm:inline">Edit</span>
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Edit document</TooltipContent>
                  </Tooltip>
                ) : null}

                {onShare ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => onShare({ resourceType: "file", file })}
                        aria-label="Share file"
                      >
                        <Share2 className="size-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Share</TooltipContent>
                  </Tooltip>
                ) : null}

                {showPdfExport ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isExportingPdf}
                        onClick={() => void handleExportPdf()}
                      >
                        {isExportingPdf ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <FileText className="size-3.5" />
                        )}
                        <span className="hidden md:inline">Export PDF</span>
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Download as PDF</TooltipContent>
                  </Tooltip>
                ) : null}

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="default"
                      size="sm"
                      onClick={() => void handleDownload()}
                    >
                      <Download className="size-3.5" />
                      <span className="hidden sm:inline">Download</span>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Download file</TooltipContent>
                </Tooltip>

                <DialogClose asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Close preview"
                    className="ml-1 text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-4" />
                  </Button>
                </DialogClose>
              </div>
            </div>

            <div className="flex min-h-0 flex-1 flex-col overflow-auto bg-background p-4 sm:p-5">
              <PreviewBody
                key={file._id}
                file={file}
                onDownload={() => void handleDownload()}
              />
            </div>

            {canNavigate ? (
              <div className="flex items-center justify-between border-t border-border bg-card px-4 py-2.5 sm:px-5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => handleStep(-1)}
                >
                  <ChevronLeft className="size-4" />
                  Previous
                </Button>
                <span className="hidden text-xs text-muted-foreground sm:inline">
                  Use left and right arrow keys to browse
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => handleStep(1)}
                >
                  Next
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            ) : null}
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
