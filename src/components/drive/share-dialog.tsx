"use client";

import * as React from "react";
import {
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Folder,
  Link2,
  Loader2,
  Trash2,
} from "lucide-react";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";

import { api } from "../../../convex/_generated/api";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import { ScrollArea } from "~/components/ui/scroll-area";
import { Separator } from "~/components/ui/separator";
import { Skeleton } from "~/components/ui/skeleton";
import { cn } from "~/lib/utils";
import { getErrorMessage } from "~/lib/utils/error-handling";
import type { DriveShareLinkId, ShareTarget } from "./types";

export interface ShareDialogProps {
  target: ShareTarget | null;
  onOpenChange: (open: boolean) => void;
}

type PermissionOption = "view" | "download";

const EXPIRY_OPTIONS: Array<{ label: string; hours: number | null }> = [
  { label: "Never", hours: null },
  { label: "24 hours", hours: 24 },
  { label: "7 days", hours: 168 },
  { label: "30 days", hours: 720 },
];

function formatExpiry(expiresAt: number | null): string {
  if (expiresAt === null) return "Never expires";
  const remainingMs = expiresAt - Date.now();
  if (remainingMs <= 0) return "Expired";

  const remainingHours = Math.round(remainingMs / (60 * 60 * 1000));
  if (remainingHours < 24) {
    return `Expires in ${Math.max(1, remainingHours)}h`;
  }
  const remainingDays = Math.round(remainingHours / 24);
  if (remainingDays <= 31) {
    return `Expires in ${remainingDays}d`;
  }
  return `Expires ${new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(expiresAt))}`;
}

function buildShareUrl(token: string): string {
  if (typeof window === "undefined") return `/s/${token}`;
  return `${window.location.origin}/s/${token}`;
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function ShareDialog({ target, onOpenChange }: ShareDialogProps) {
  const createShareLink = useMutation(api.shares.createShareLink);
  const revokeShareLink = useMutation(api.shares.revokeShareLink);

  const [permission, setPermission] = React.useState<PermissionOption>("view");
  const [expiresInHours, setExpiresInHours] = React.useState<number | null>(
    null,
  );
  const [isCreating, setIsCreating] = React.useState(false);
  const [revokingId, setRevokingId] = React.useState<DriveShareLinkId | null>(
    null,
  );
  const [copiedId, setCopiedId] = React.useState<DriveShareLinkId | null>(null);

  const shares = useQuery(
    api.shares.listSharesForResource,
    target
      ? target.resourceType === "file"
        ? { fileId: target.file._id }
        : { folderId: target.folder._id }
      : "skip",
  );

  const resourceName =
    target?.resourceType === "file"
      ? target.file.name
      : (target?.folder.name ?? "");

  const handleCreate = async () => {
    if (!target || isCreating) return;
    setIsCreating(true);
    try {
      const share = await createShareLink({
        resourceType: target.resourceType,
        ...(target.resourceType === "file"
          ? { fileId: target.file._id }
          : { folderId: target.folder._id }),
        permission,
        expiresInHours,
      });

      const url = buildShareUrl(share.token);
      const copied = await copyToClipboard(url);
      if (copied) {
        setCopiedId(share._id);
        setTimeout(() => {
          setCopiedId((prev) => (prev === share._id ? null : prev));
        }, 1600);
        toast.success("Share link created and copied");
      } else {
        toast.success("Share link created");
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsCreating(false);
    }
  };

  const handleCopy = async (id: DriveShareLinkId, token: string) => {
    const url = buildShareUrl(token);
    const copied = await copyToClipboard(url);
    if (copied) {
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1600);
      toast.success("Link copied");
    } else {
      toast.error("Could not copy link");
    }
  };

  const handleRevoke = async (shareId: DriveShareLinkId) => {
    if (revokingId) return;
    setRevokingId(shareId);
    try {
      await revokeShareLink({ shareId });
      toast.success("Link revoked");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <Dialog open={target !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg gap-5">
        {target ? (
          <>
            <DialogHeader className="pr-6">
              <div className="flex items-center gap-2.5">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-muted-foreground">
                  {target.resourceType === "folder" ? (
                    <Folder className="size-4" />
                  ) : (
                    <FileText className="size-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <DialogTitle className="truncate">
                    Share &ldquo;{resourceName}&rdquo;
                  </DialogTitle>
                  <DialogDescription>
                    Create scoped links with optional expiration.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <div className="space-y-4 rounded-lg border border-border bg-muted/30 p-4">
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-foreground">
                  Permission
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      {
                        value: "view",
                        label: "View only",
                        icon: Eye,
                      },
                      {
                        value: "download",
                        label: "View & download",
                        icon: Download,
                      },
                    ] as const
                  ).map((option) => {
                    const Icon = option.icon;
                    const active = permission === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setPermission(option.value)}
                        className={cn(
                          "flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-[background-color,border-color,color] duration-150",
                          active
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground",
                        )}
                      >
                        <Icon className="size-3.5" />
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-foreground">
                  Expiration
                </span>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {EXPIRY_OPTIONS.map((option) => {
                    const active = expiresInHours === option.hours;
                    return (
                      <button
                        key={option.label}
                        type="button"
                        onClick={() => setExpiresInHours(option.hours)}
                        className={cn(
                          "rounded-md border px-2 py-1.5 text-xs font-medium transition-[background-color,border-color,color] duration-150",
                          active
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground",
                        )}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <Button
                type="button"
                className="w-full"
                disabled={isCreating}
                onClick={() => void handleCreate()}
              >
                {isCreating ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Link2 className="size-4" />
                )}
                Create link
              </Button>
            </div>

            <Separator />

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Active links
                </h3>
                {shares ? (
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {shares.length}
                  </span>
                ) : null}
              </div>

              {shares === undefined ? (
                <div className="space-y-2">
                  <Skeleton className="h-14 w-full" />
                  <Skeleton className="h-14 w-full" />
                </div>
              ) : shares.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border py-6 text-center text-xs text-muted-foreground">
                  No active share links yet.
                </div>
              ) : (
                <ScrollArea className="max-h-56 pr-2">
                  <div className="space-y-2">
                    {shares.map((share) => {
                      const isCopied = copiedId === share._id;
                      const isRevoking = revokingId === share._id;
                      return (
                        <div
                          key={share._id}
                          className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-3"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge
                                variant={
                                  share.permission === "download"
                                    ? "default"
                                    : "secondary"
                                }
                                className="text-[11px]"
                              >
                                {share.permission === "download"
                                  ? "View & download"
                                  : "View only"}
                              </Badge>
                              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
                                <Clock className="size-3" />
                                {formatExpiry(share.expiresAt)}
                              </span>
                            </div>
                            <p className="truncate font-mono text-[11px] text-muted-foreground">
                              /s/{share.token}
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label="Copy share link"
                              onClick={() =>
                                void handleCopy(share._id, share.token)
                              }
                            >
                              {isCopied ? (
                                <Check className="size-3.5 text-primary" />
                              ) : (
                                <Copy className="size-3.5" />
                              )}
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              asChild
                            >
                              <a
                                href={`/s/${share.token}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="Open share link"
                              >
                                <ExternalLink className="size-3.5" />
                              </a>
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              disabled={isRevoking}
                              onClick={() => void handleRevoke(share._id)}
                              aria-label="Revoke share link"
                              className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            >
                              {isRevoking ? (
                                <Loader2 className="size-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="size-3.5" />
                              )}
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </ScrollArea>
              )}
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
