"use client";

import * as React from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ArrowLeft,
  Clock,
  Cloud,
  Code2,
  Download,
  ExternalLink,
  Eye,
  FileAudio,
  FileCode,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileVideo,
  File as FileIcon,
  Folder,
  Link2Off,
  ShieldAlert,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useQuery } from "convex/react";

import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { isConvexConfigured } from "~/app/_providers/convex-provider";
import { ConvexSetupNotice } from "~/components/backend-diagnostic-card";
import { DriveErrorBoundary } from "~/components/drive/drive-error-boundary";
import { ThemeToggle } from "~/components/theme-toggle";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { ScrollArea } from "~/components/ui/scroll-area";
import { Skeleton } from "~/components/ui/skeleton";
import {
  formatBytes,
  formatRelativeTime,
  getFileExtension,
} from "~/lib/format";
import { cn } from "~/lib/utils";

interface SharedFile {
  _id: Id<"files">;
  name: string;
  mimeType: string;
  category: "file" | "doc" | "image" | "video" | "audio";
  sizeBytes: number;
  url: string;
  content?: string;
  updatedAt: number;
}

const UNSAFE_INLINE_EXTENSIONS = new Set(["svg", "html", "htm", "xhtml"]);

function isSafeHttpUrl(rawUrl: string): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function isUnsafeInline(file: SharedFile): boolean {
  const ext = getFileExtension(file.name);
  const mime = file.mimeType.toLowerCase();
  return (
    UNSAFE_INLINE_EXTENSIONS.has(ext) ||
    mime === "image/svg+xml" ||
    mime === "text/html" ||
    mime === "application/xhtml+xml"
  );
}

function isPdfFile(file: SharedFile): boolean {
  const ext = getFileExtension(file.name);
  return ext === "pdf" || file.mimeType.toLowerCase() === "application/pdf";
}

function isMarkdownFile(file: SharedFile): boolean {
  const ext = getFileExtension(file.name);
  return (
    ext === "md" ||
    ext === "markdown" ||
    file.mimeType.toLowerCase() === "text/markdown"
  );
}

function FileTypeIcon({
  file,
  className,
}: {
  file: SharedFile;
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

function formatExpiryLabel(expiresAt: number | null): string {
  if (expiresAt === null) return "Never expires";
  const remainingMs = expiresAt - Date.now();
  if (remainingMs <= 0) return "Expired";
  const remainingHours = Math.round(remainingMs / (60 * 60 * 1000));
  if (remainingHours < 24) return `Expires in ${Math.max(1, remainingHours)}h`;
  const remainingDays = Math.round(remainingHours / 24);
  if (remainingDays <= 31) return `Expires in ${remainingDays}d`;
  return `Expires ${new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(expiresAt))}`;
}

async function downloadSharedFile(file: SharedFile) {
  if (file.content !== undefined) {
    const blob = new Blob([file.content], {
      type: `${file.mimeType || "text/plain"};charset=utf-8`,
    });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = file.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    return;
  }

  if (!isSafeHttpUrl(file.url)) return;

  try {
    const response = await fetch(file.url);
    if (!response.ok) throw new Error("Download failed");
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = file.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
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
}

function SharedFilePreview({
  file,
  canDownload,
  onBack,
}: {
  file: SharedFile;
  canDownload: boolean;
  onBack?: () => void;
}) {
  const [zoomed, setZoomed] = React.useState(false);
  const [docMode, setDocMode] = React.useState<"rendered" | "raw">(
    isMarkdownFile(file) ? "rendered" : "raw",
  );

  const unsafe = isUnsafeInline(file);
  const safeUrl = !unsafe && isSafeHttpUrl(file.url) ? file.url : "";
  const isPdf = isPdfFile(file);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-xs">
        <div className="flex min-w-0 items-center gap-3">
          {onBack ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={onBack}
              aria-label="Back to folder"
            >
              <ArrowLeft className="size-4" />
            </Button>
          ) : null}
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-muted-foreground">
            <FileTypeIcon file={file} className="size-5" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold text-foreground sm:text-lg">
              {file.name}
            </h1>
            <p className="text-xs text-muted-foreground tabular-nums">
              {formatBytes(file.sizeBytes)} · Updated{" "}
              {formatRelativeTime(file.updatedAt)}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {file.category === "image" && safeUrl ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setZoomed((z) => !z)}
              className="tabular-nums"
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
          ) : null}
          {isPdf && safeUrl ? (
            <Button variant="outline" size="sm" asChild>
              <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="size-3.5" />
                Open
              </a>
            </Button>
          ) : null}
          {canDownload ? (
            <Button
              type="button"
              size="sm"
              onClick={() => void downloadSharedFile(file)}
            >
              <Download className="size-3.5" />
              Download
            </Button>
          ) : null}
        </div>
      </div>

      {file.content !== undefined ? (
        <div className="space-y-3">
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
          <ScrollArea className="max-h-[72dvh] rounded-xl border border-border bg-card shadow-xs">
            {docMode === "rendered" ? (
              <div className="prose-pilot mx-auto max-w-3xl p-6 sm:p-10">
                {file.content.trim() ? (
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                      a: ({ href, children }) => (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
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
      ) : file.category === "image" && safeUrl ? (
        <div className="flex max-h-[75dvh] items-center justify-center overflow-auto rounded-xl border border-border bg-muted/40 p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={safeUrl}
            alt={file.name}
            onClick={() => setZoomed((z) => !z)}
            className={cn(
              "rounded-md object-contain transition-[width,max-height] duration-200 ease-[var(--ease-out)]",
              zoomed
                ? "w-[150%] max-w-none cursor-zoom-out"
                : "max-h-[70dvh] w-auto max-w-full cursor-zoom-in",
            )}
          />
        </div>
      ) : isPdf && safeUrl ? (
        <iframe
          title={file.name}
          src={safeUrl}
          className="h-[76dvh] w-full rounded-xl border border-border bg-white shadow-xs"
        />
      ) : file.category === "video" && safeUrl ? (
        <div className="overflow-hidden rounded-xl border border-border bg-black shadow-xs">
          <video
            controls
            playsInline
            src={safeUrl}
            className="max-h-[75dvh] w-full"
          />
        </div>
      ) : file.category === "audio" && safeUrl ? (
        <div className="flex justify-center py-8">
          <div className="flex w-full max-w-lg flex-col items-center gap-5 rounded-xl border border-border bg-card p-8 text-center shadow-xs">
            <div className="flex size-16 items-center justify-center rounded-2xl border border-border bg-muted text-primary">
              <FileAudio className="size-7" />
            </div>
            <p className="text-sm font-medium break-all text-foreground">
              {file.name}
            </p>
            <audio controls src={safeUrl} className="w-full" />
          </div>
        </div>
      ) : (
        <div className="flex justify-center py-10">
          <div className="flex w-full max-w-md flex-col items-center gap-4 rounded-xl border border-border bg-card p-8 text-center shadow-xs">
            <div className="flex size-14 items-center justify-center rounded-xl border border-border bg-muted text-muted-foreground">
              <FileTypeIcon file={file} className="size-6" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold break-all text-foreground">
                {file.name}
              </p>
              <p className="text-xs text-muted-foreground">
                {unsafe
                  ? "HTML and SVG files cannot be previewed inline."
                  : "Inline preview is not available for this file type."}
              </p>
            </div>
            <p className="font-mono text-[11px] text-muted-foreground">
              {file.mimeType} · {formatBytes(file.sizeBytes)}
            </p>
            {canDownload ? (
              <Button
                type="button"
                onClick={() => void downloadSharedFile(file)}
                className="w-full"
              >
                <Download className="size-4" />
                Download file
              </Button>
            ) : (
              <Badge variant="muted">View only link</Badge>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function StatusCard({
  icon: Icon,
  title,
  description,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
}) {
  return (
    <div className="flex justify-center py-16">
      <div className="flex w-full max-w-md flex-col items-center gap-4 rounded-xl border border-border bg-card p-8 text-center shadow-xs">
        <div className="flex size-12 items-center justify-center rounded-full border border-border bg-muted text-muted-foreground">
          <Icon className="size-5" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-lg font-semibold text-foreground">{title}</h1>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link href="/">Go to Pilot</Link>
        </Button>
      </div>
    </div>
  );
}

export function ShareViewer({ token }: { token: string }) {
  if (!isConvexConfigured) {
    return (
      <div className="flex min-h-dvh flex-col bg-background">
        <header className="sticky top-0 z-30 border-b border-border bg-card/85 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
            <Link
              href="/"
              className="flex items-center gap-2 text-sm font-semibold tracking-tight text-foreground transition-opacity hover:opacity-80"
            >
              <div className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <Cloud className="size-4" />
              </div>
              <span>Pilot</span>
            </Link>
            <ThemeToggle />
          </div>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          <ConvexSetupNotice />
        </main>
      </div>
    );
  }

  return (
    <DriveErrorBoundary resetKey={token}>
      <ShareViewerContent token={token} />
    </DriveErrorBoundary>
  );
}

function ShareViewerContent({ token }: { token: string }) {
  const result = useQuery(api.shares.resolveShareToken, { token });
  const [selectedFileId, setSelectedFileId] =
    React.useState<Id<"files"> | null>(null);

  const canDownload =
    result?.status === "ok" && result.permission === "download";
  const selectedFile =
    result?.status === "ok" &&
    result.resourceType === "folder" &&
    selectedFileId
      ? (result.folderFiles?.find((f) => f._id === selectedFileId) ?? null)
      : null;

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-card/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm font-semibold tracking-tight text-foreground transition-opacity hover:opacity-80"
          >
            <div className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Cloud className="size-4" />
            </div>
            <span>Pilot</span>
          </Link>

          <div className="flex items-center gap-2">
            {result?.status === "ok" ? (
              <>
                <Badge
                  variant={canDownload ? "default" : "secondary"}
                  className="gap-1 text-[11px]"
                >
                  {canDownload ? (
                    <>
                      <Download className="size-3" />
                      <span className="hidden sm:inline">View & download</span>
                      <span className="sm:hidden">Download</span>
                    </>
                  ) : (
                    <>
                      <Eye className="size-3" />
                      View only
                    </>
                  )}
                </Badge>
                <span className="hidden items-center gap-1 text-xs text-muted-foreground tabular-nums sm:inline-flex">
                  <Clock className="size-3.5" />
                  {formatExpiryLabel(result.expiresAt)}
                </span>
              </>
            ) : null}
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {result === undefined ? (
          <div className="space-y-4">
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-[55dvh] w-full rounded-xl" />
          </div>
        ) : result.status !== "ok" ? (
          result.status === "revoked" ? (
            <StatusCard
              icon={ShieldAlert}
              title="This link was revoked"
              description="The owner has turned off access to this shared link."
            />
          ) : result.status === "expired" ? (
            <StatusCard
              icon={Clock}
              title="This link has expired"
              description="Ask the owner to create a new share link to regain access."
            />
          ) : (
            <StatusCard
              icon={Link2Off}
              title="Share link not found"
              description="This link may have been mistyped or the shared item was removed."
            />
          )
        ) : result.resourceType === "file" && result.file ? (
          <SharedFilePreview
            key={result.file._id}
            file={result.file}
            canDownload={canDownload}
          />
        ) : result.resourceType === "folder" && result.folder ? (
          selectedFile ? (
            <SharedFilePreview
              key={selectedFile._id}
              file={selectedFile}
              canDownload={canDownload}
              onBack={() => setSelectedFileId(null)}
            />
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-5 shadow-xs">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-border bg-muted text-primary">
                    <Folder className="size-5" />
                  </div>
                  <div className="min-w-0">
                    <h1 className="truncate text-lg font-semibold text-foreground">
                      {result.folder.name}
                    </h1>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {(result.folderSubfolders?.length ?? 0) +
                        (result.folderFiles?.length ?? 0)}{" "}
                      items · Updated{" "}
                      {formatRelativeTime(result.folder.updatedAt)}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground tabular-nums sm:hidden">
                  <Clock className="size-3.5" />
                  {formatExpiryLabel(result.expiresAt)}
                </span>
              </div>

              {(result.folderSubfolders?.length ?? 0) === 0 &&
              (result.folderFiles?.length ?? 0) === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-card py-14 text-center text-sm text-muted-foreground">
                  This shared folder is empty.
                </div>
              ) : (
                <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
                  <div className="divide-y divide-border">
                    {result.folderSubfolders?.map((subfolder) => (
                      <div
                        key={subfolder._id}
                        className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <Folder className="size-4 shrink-0 text-primary" />
                          <span className="truncate font-medium text-foreground">
                            {subfolder.name}
                          </span>
                        </div>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          Folder
                        </span>
                      </div>
                    ))}

                    {result.folderFiles?.map((file) => (
                      <div
                        key={file._id}
                        className="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-muted/50"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedFileId(file._id)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          <FileTypeIcon
                            file={file}
                            className="size-4 shrink-0 text-muted-foreground"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-foreground">
                              {file.name}
                            </p>
                            <p className="text-xs text-muted-foreground tabular-nums">
                              {formatBytes(file.sizeBytes)} ·{" "}
                              {formatRelativeTime(file.updatedAt)}
                            </p>
                          </div>
                        </button>

                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedFileId(file._id)}
                          >
                            Preview
                          </Button>
                          {canDownload ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="icon-sm"
                              onClick={() => void downloadSharedFile(file)}
                              aria-label={`Download ${file.name}`}
                            >
                              <Download className="size-3.5" />
                            </Button>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )
        ) : (
          <StatusCard
            icon={Link2Off}
            title="Share link unavailable"
            description="We could not load this shared item."
          />
        )}
      </main>
    </div>
  );
}
