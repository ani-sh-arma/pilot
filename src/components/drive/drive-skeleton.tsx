"use client";

import { Skeleton } from "~/components/ui/skeleton";
import type { DriveViewMode } from "./types";

const LIST_ROWS = 7;
const GRID_FOLDERS = 4;
const GRID_FILES = 8;

export function DriveSkeleton({
  viewMode = "list",
}: {
  viewMode?: DriveViewMode;
}) {
  if (viewMode === "grid") {
    return (
      <div
        className="space-y-7"
        aria-busy="true"
        aria-label="Loading drive items"
      >
        <section className="space-y-3">
          <Skeleton className="h-3.5 w-16" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {Array.from({ length: GRID_FOLDERS }).map((_, index) => (
              <div
                key={index}
                className="flex items-center gap-2.5 rounded-lg border border-border bg-card px-3 py-2.5"
              >
                <Skeleton className="size-4 shrink-0 rounded-sm" />
                <Skeleton className="h-4 flex-1" />
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <Skeleton className="h-3.5 w-12" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {Array.from({ length: GRID_FILES }).map((_, index) => (
              <div
                key={index}
                className="overflow-hidden rounded-lg border border-border bg-card"
              >
                <Skeleton className="aspect-[16/10] w-full rounded-none" />
                <div className="space-y-2 p-3">
                  <div className="flex items-center gap-2">
                    <Skeleton className="size-4 shrink-0 rounded-sm" />
                    <Skeleton className="h-3.5 flex-1" />
                  </div>
                  <Skeleton className="h-3 w-2/3" />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div
      className="overflow-hidden rounded-lg border border-border bg-card"
      aria-busy="true"
      aria-label="Loading drive items"
    >
      <div className="grid grid-cols-[2.5rem_1fr_5.5rem_6.5rem_2.75rem] items-center gap-2 border-b border-border px-3 py-2.5">
        <Skeleton className="size-4 rounded-[4px]" />
        <Skeleton className="h-3 w-12" />
        <Skeleton className="hidden h-3 w-9 sm:block" />
        <Skeleton className="hidden h-3 w-14 md:block" />
        <span />
      </div>
      <div className="divide-y divide-border">
        {Array.from({ length: LIST_ROWS }).map((_, index) => (
          <div
            key={index}
            className="grid grid-cols-[2.5rem_1fr_5.5rem_6.5rem_2.75rem] items-center gap-2 px-3 py-3"
          >
            <Skeleton className="size-4 rounded-[4px]" />
            <div className="flex items-center gap-2.5">
              <Skeleton className="size-4 shrink-0 rounded-sm" />
              <Skeleton
                className="h-4"
                style={{ width: `${42 + ((index * 17) % 38)}%` }}
              />
            </div>
            <Skeleton className="hidden h-3.5 w-14 sm:block" />
            <Skeleton className="hidden h-3.5 w-16 md:block" />
            <Skeleton className="ml-auto size-6 rounded-md" />
          </div>
        ))}
      </div>
    </div>
  );
}
