"use client";

import * as React from "react";
import { useMutation, useQuery } from "convex/react";
import {
  Check,
  Copy,
  ExternalLink,
  Folder,
  Link2Off,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";

import { DriveEmptyState } from "~/components/drive/empty-state";
import { FileIcon } from "~/components/drive/file-icon";
import type { DriveShareLinkId } from "~/components/drive/types";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Skeleton } from "~/components/ui/skeleton";
import { formatRelativeTime } from "~/lib/format";
import { getErrorMessage } from "~/lib/utils/error-handling";
import { api } from "../../../../convex/_generated/api";

function formatExpiry(expiresAt: number | null): string {
  if (expiresAt === null) return "Never";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(expiresAt));
}

export default function SharedPage() {
  const shares = useQuery(api.shares.listMyShares);
  const revokeShareLink = useMutation(api.shares.revokeShareLink);

  const [copiedId, setCopiedId] = React.useState<DriveShareLinkId | null>(null);
  const [revokingId, setRevokingId] = React.useState<DriveShareLinkId | null>(
    null,
  );
  const copyTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyLink = async (shareId: DriveShareLinkId, token: string) => {
    const shareUrl = `${window.location.origin}/s/${token}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedId(shareId);
      toast.success("Share link copied to clipboard");
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedId((prev) => (prev === shareId ? null : prev));
      }, 2000);
    } catch {
      toast.error("Couldn't copy link. Please copy it manually.");
    }
  };

  const handleRevoke = async (
    shareId: DriveShareLinkId,
    resourceName: string,
  ) => {
    setRevokingId(shareId);
    try {
      await revokeShareLink({ shareId });
      toast.success(`Revoked share link for "${resourceName}"`);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setRevokingId((prev) => (prev === shareId ? null : prev));
    }
  };

  if (shares === undefined) {
    return (
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="divide-y divide-border">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="flex items-center justify-between gap-4 px-4 py-3.5"
            >
              <div className="flex min-w-0 items-center gap-3">
                <Skeleton className="size-8 rounded-md" />
                <div className="space-y-1.5">
                  <Skeleton className="h-3.5 w-44" />
                  <Skeleton className="h-3 w-28" />
                </div>
              </div>
              <Skeleton className="h-8 w-24 rounded-md" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (shares.length === 0) {
    return <DriveEmptyState kind="shared" />;
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Manage active share links for your files and folders. Revoking a link
        immediately removes access.
      </p>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="hidden grid-cols-[minmax(0,2fr)_6rem_7rem_8.5rem_auto] items-center gap-4 border-b border-border bg-muted/40 px-4 py-2.5 text-xs font-medium text-muted-foreground md:grid">
          <span>Item</span>
          <span>Type</span>
          <span>Permission</span>
          <span>Expires</span>
          <span className="text-right">Actions</span>
        </div>

        <ul className="divide-y divide-border">
          {shares.map((link) => {
            const sharePath = `/s/${link.token}`;
            const isCopied = copiedId === link._id;
            const isRevoking = revokingId === link._id;

            return (
              <li
                key={link._id}
                className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-muted/30 md:grid md:grid-cols-[minmax(0,2fr)_6rem_7rem_8.5rem_auto] md:items-center md:gap-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-muted/50">
                    {link.resourceType === "file" ? (
                      <FileIcon
                        category={link.resourceCategory ?? "file"}
                        name={link.resourceName}
                        className="size-4"
                      />
                    ) : (
                      <Folder className="size-4 text-primary" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {link.resourceName}
                    </p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      Shared {formatRelativeTime(link.createdAt)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 md:contents">
                  <div>
                    <Badge variant="muted" className="capitalize">
                      {link.resourceType}
                    </Badge>
                  </div>

                  <div>
                    <Badge
                      variant={
                        link.permission === "download" ? "default" : "outline"
                      }
                      className="capitalize"
                    >
                      {link.permission}
                    </Badge>
                  </div>

                  <span className="text-xs text-muted-foreground tabular-nums">
                    <span className="md:hidden">Expires: </span>
                    {formatExpiry(link.expiresAt)}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 md:justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void handleCopyLink(link._id, link.token)}
                    className="h-8 gap-1.5 px-2.5 text-xs"
                  >
                    {isCopied ? (
                      <Check className="size-3.5 text-chart-2" />
                    ) : (
                      <Copy className="size-3.5" />
                    )}
                    <span>{isCopied ? "Copied" : "Copy"}</span>
                  </Button>

                  <Button
                    asChild
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Open share link for ${link.resourceName}`}
                  >
                    <a
                      href={sharePath}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <ExternalLink className="size-3.5" />
                    </a>
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={isRevoking}
                    onClick={() =>
                      void handleRevoke(link._id, link.resourceName)
                    }
                    className="h-8 gap-1.5 px-2.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                  >
                    {isRevoking ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Link2Off className="size-3.5" />
                    )}
                    <span>Revoke</span>
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
