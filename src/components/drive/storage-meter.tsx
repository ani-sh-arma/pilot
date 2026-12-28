"use client";

import * as React from "react";
import { useQuery } from "convex/react";
import { HardDrive } from "lucide-react";

import { Progress } from "~/components/ui/progress";
import { Skeleton } from "~/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip";
import { formatBytes } from "~/lib/format";
import { cn } from "~/lib/utils";
import { api } from "../../../convex/_generated/api";

export function StorageMeter({
  collapsed = false,
  className,
}: {
  collapsed?: boolean;
  className?: string;
}) {
  const usage = useQuery(api.files.getStorageUsage);

  const usedBytes = usage?.usedBytes ?? 0;
  const quotaBytes = usage?.quotaBytes ?? 0;
  const fileCount = usage?.fileCount ?? 0;
  const percent =
    quotaBytes > 0 ? Math.min(100, (usedBytes / quotaBytes) * 100) : 0;

  const indicatorClassName =
    percent >= 90
      ? "bg-destructive"
      : percent >= 75
        ? "bg-chart-4"
        : "bg-primary";

  if (collapsed) {
    const label = usage
      ? `${formatBytes(usedBytes)} of ${formatBytes(quotaBytes)} · ${fileCount} ${fileCount === 1 ? "file" : "files"}`
      : "Loading storage usage…";

    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <div
            className={cn(
              "mx-auto flex size-9 items-center justify-center rounded-md border border-sidebar-border bg-card/60 text-muted-foreground",
              className,
            )}
            aria-label={label}
          >
            <HardDrive className="size-4" />
          </div>
        </TooltipTrigger>
        <TooltipContent side="right" className="tabular-nums">
          {label}
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <div
      className={cn(
        "rounded-lg border border-sidebar-border bg-card/70 p-3",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="flex items-center gap-1.5 font-medium text-sidebar-foreground">
          <HardDrive className="size-3.5 text-muted-foreground" />
          Storage
        </span>
        {usage ? (
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {fileCount} {fileCount === 1 ? "file" : "files"}
          </span>
        ) : (
          <Skeleton className="h-3 w-10" />
        )}
      </div>

      {usage ? (
        <>
          <Progress
            value={percent}
            className="mt-2.5 h-1.5 bg-muted"
            indicatorClassName={indicatorClassName}
            aria-label="Storage quota usage"
          />
          <p className="mt-2 text-[11px] text-muted-foreground tabular-nums">
            <span className="font-medium text-foreground">
              {formatBytes(usedBytes)}
            </span>{" "}
            of {formatBytes(quotaBytes)} used
          </p>
        </>
      ) : (
        <div className="mt-2.5 space-y-2">
          <Skeleton className="h-1.5 w-full rounded-full" />
          <Skeleton className="h-3 w-28" />
        </div>
      )}
    </div>
  );
}
