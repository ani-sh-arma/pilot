"use client";

import * as React from "react";
import { UserButton } from "@clerk/nextjs";
import { useMutation } from "convex/react";
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  LayoutGrid,
  List,
  Menu,
  MoreHorizontal,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { toast } from "sonner";

import { ThemeToggle } from "~/components/theme-toggle";
import { Button } from "~/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip";
import { cn } from "~/lib/utils";
import { getErrorMessage } from "~/lib/utils/error-handling";
import { api } from "../../../convex/_generated/api";
import { useDriveWorkspace } from "./drive-context";
import {
  PILOT_DRAG_MIME,
  type DragPayload,
  type DriveCategoryFilter,
  type DriveFolder,
  type DriveFolderId,
  type DriveSortField,
} from "./types";

const ROUTE_TITLES: Record<string, string> = {
  "/recent": "Recent",
  "/starred": "Starred",
  "/shared": "Shared",
  "/trash": "Trash",
};

const SORT_LABELS: Record<DriveSortField, string> = {
  name: "Name",
  updatedAt: "Last modified",
  sizeBytes: "Size",
};

const CATEGORY_LABELS: Record<DriveCategoryFilter, string> = {
  all: "All items",
  image: "Images",
  doc: "Documents",
  video: "Video",
  audio: "Audio",
  file: "Other files",
};

function parseDragPayload(dataTransfer: DataTransfer): DragPayload | null {
  try {
    const raw = dataTransfer.getData(PILOT_DRAG_MIME);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DragPayload>;
    const fileIds = Array.isArray(parsed.fileIds) ? parsed.fileIds : [];
    const folderIds = Array.isArray(parsed.folderIds) ? parsed.folderIds : [];
    if (fileIds.length === 0 && folderIds.length === 0) return null;
    return { fileIds, folderIds };
  } catch {
    return null;
  }
}

export function Header() {
  const pathname = usePathname();
  const bulkMove = useMutation(api.files.bulkMove);
  const {
    breadcrumbs,
    viewMode,
    setViewMode,
    sortField,
    setSortField,
    sortDirection,
    setSortDirection,
    categoryFilter,
    setCategoryFilter,
    setCommandOpen,
    setMobileSidebarOpen,
  } = useDriveWorkspace();

  const [dropTargetId, setDropTargetId] = React.useState<DriveFolderId | null>(
    null,
  );

  const isFolderView = pathname.startsWith("/f/");
  const isSharedView = pathname === "/shared";
  const pageTitle = ROUTE_TITLES[pathname] ?? "My Drive";

  const hasActiveFilter =
    categoryFilter !== "all" || sortField !== "name" || sortDirection !== "asc";

  const handleDragOver = (
    event: React.DragEvent<HTMLElement>,
    folderId: DriveFolderId,
  ) => {
    if (!event.dataTransfer.types.includes(PILOT_DRAG_MIME)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (dropTargetId !== folderId) {
      setDropTargetId(folderId);
    }
  };

  const handleDragLeave = (event: React.DragEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setDropTargetId(null);
    }
  };

  const handleDrop = async (
    event: React.DragEvent<HTMLElement>,
    targetFolder: DriveFolder,
  ) => {
    if (!event.dataTransfer.types.includes(PILOT_DRAG_MIME)) return;
    event.preventDefault();
    event.stopPropagation();
    setDropTargetId(null);

    const payload = parseDragPayload(event.dataTransfer);
    if (!payload) return;

    const folderIds = payload.folderIds.filter((id) => id !== targetFolder._id);
    if (payload.fileIds.length === 0 && folderIds.length === 0) return;

    try {
      await bulkMove({
        fileIds: payload.fileIds,
        folderIds,
        newParentId: targetFolder._id,
      });
      const count = payload.fileIds.length + folderIds.length;
      toast.success(
        count === 1
          ? `Moved item to "${targetFolder.name}"`
          : `Moved ${count} items to "${targetFolder.name}"`,
      );
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const ancestorBreadcrumbs =
    breadcrumbs.length > 1 ? breadcrumbs.slice(0, -1) : [];
  const currentBreadcrumb =
    breadcrumbs.length > 0 ? breadcrumbs[breadcrumbs.length - 1] : null;
  const collapsedAncestors =
    ancestorBreadcrumbs.length > 2 ? ancestorBreadcrumbs.slice(0, -1) : [];
  const visibleAncestors =
    ancestorBreadcrumbs.length > 2
      ? ancestorBreadcrumbs.slice(-1)
      : ancestorBreadcrumbs;

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border bg-background/85 px-3 backdrop-blur-md sm:px-5">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="text-muted-foreground hover:text-foreground lg:hidden"
          onClick={() => setMobileSidebarOpen(true)}
          aria-label="Open navigation menu"
        >
          <Menu className="size-4" />
        </Button>

        {isFolderView && currentBreadcrumb ? (
          <nav
            aria-label="Folder breadcrumb"
            className="flex min-w-0 items-center gap-1 text-sm"
          >
            {collapsedAncestors.length > 0 && (
              <>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="size-7 text-muted-foreground hover:text-foreground"
                      aria-label="Show parent folders"
                    >
                      <MoreHorizontal className="size-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-48">
                    {collapsedAncestors.map((folder) => (
                      <DropdownMenuItem key={folder._id} asChild>
                        <Link href={`/f/${folder._id}`}>{folder.name}</Link>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
                <ChevronRight
                  aria-hidden="true"
                  className="size-3.5 shrink-0 text-muted-foreground/60"
                />
              </>
            )}

            {visibleAncestors.map((folder) => {
              const isDropTarget = dropTargetId === folder._id;
              return (
                <React.Fragment key={folder._id}>
                  <Link
                    href={`/f/${folder._id}`}
                    onDragOver={(e) => handleDragOver(e, folder._id)}
                    onDragLeave={handleDragLeave}
                    onDrop={(e) => void handleDrop(e, folder)}
                    className={cn(
                      "max-w-[9rem] truncate rounded-md px-2 py-1 text-muted-foreground transition-[background-color,color,box-shadow] duration-150 ease-[var(--ease-out)] hover:bg-accent hover:text-foreground sm:max-w-[12rem]",
                      isDropTarget &&
                        "bg-primary/10 text-primary ring-2 ring-primary",
                    )}
                  >
                    {folder.name}
                  </Link>
                  <ChevronRight
                    aria-hidden="true"
                    className="size-3.5 shrink-0 text-muted-foreground/60"
                  />
                </React.Fragment>
              );
            })}

            <h1 className="truncate px-1 font-semibold tracking-tight text-foreground">
              {currentBreadcrumb.name}
            </h1>
          </nav>
        ) : (
          <h1 className="truncate text-sm font-semibold tracking-tight text-foreground sm:text-base">
            {pageTitle}
          </h1>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setCommandOpen(true)}
          aria-label="Search files and commands"
          className="h-8 gap-2 border-border bg-card/80 px-2.5 text-muted-foreground hover:text-foreground md:w-52 md:justify-between"
        >
          <span className="flex items-center gap-1.5">
            <Search className="size-3.5" />
            <span className="hidden text-xs font-normal md:inline">
              Search drive…
            </span>
          </span>
          <kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] leading-none text-muted-foreground md:inline-block">
            ⌘K
          </kbd>
        </Button>

        {!isSharedView && (
          <>
            <div
              role="group"
              aria-label="View mode"
              className="hidden items-center rounded-md border border-border bg-card p-0.5 sm:flex"
            >
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => setViewMode("list")}
                    aria-pressed={viewMode === "list"}
                    aria-label="List view"
                    className={cn(
                      "inline-flex size-7 items-center justify-center rounded-sm transition-[background-color,color] duration-150 ease-[var(--ease-out)]",
                      viewMode === "list"
                        ? "bg-accent text-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <List className="size-3.5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>List view</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => setViewMode("grid")}
                    aria-pressed={viewMode === "grid"}
                    aria-label="Grid view"
                    className={cn(
                      "inline-flex size-7 items-center justify-center rounded-sm transition-[background-color,color] duration-150 ease-[var(--ease-out)]",
                      viewMode === "grid"
                        ? "bg-accent text-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <LayoutGrid className="size-3.5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>Grid view</TooltipContent>
              </Tooltip>
            </div>

            <DropdownMenu>
              <Tooltip>
                <TooltipTrigger asChild>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      aria-label="Sort and filter"
                      className={cn(
                        "relative bg-card/80 text-muted-foreground hover:text-foreground",
                        hasActiveFilter && "border-primary/40 text-foreground",
                      )}
                    >
                      <SlidersHorizontal className="size-3.5" />
                      {hasActiveFilter && (
                        <span
                          aria-hidden="true"
                          className="absolute top-1 right-1 size-1.5 rounded-full bg-primary"
                        />
                      )}
                    </Button>
                  </DropdownMenuTrigger>
                </TooltipTrigger>
                <TooltipContent>Sort & filter</TooltipContent>
              </Tooltip>

              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuLabel>Sort by</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={sortField}
                  onValueChange={(value) =>
                    setSortField(value as DriveSortField)
                  }
                >
                  {(Object.keys(SORT_LABELS) as DriveSortField[]).map(
                    (field) => (
                      <DropdownMenuRadioItem key={field} value={field}>
                        {SORT_LABELS[field]}
                      </DropdownMenuRadioItem>
                    ),
                  )}
                </DropdownMenuRadioGroup>

                <DropdownMenuSeparator />

                <DropdownMenuItem
                  onSelect={() =>
                    setSortDirection(sortDirection === "asc" ? "desc" : "asc")
                  }
                >
                  {sortDirection === "asc" ? (
                    <ArrowUp className="size-3.5 text-muted-foreground" />
                  ) : (
                    <ArrowDown className="size-3.5 text-muted-foreground" />
                  )}
                  <span>
                    {sortDirection === "asc" ? "Ascending" : "Descending"}
                  </span>
                </DropdownMenuItem>

                <DropdownMenuSeparator />

                <DropdownMenuLabel>Filter type</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={categoryFilter}
                  onValueChange={(value) =>
                    setCategoryFilter(value as DriveCategoryFilter)
                  }
                >
                  {(Object.keys(CATEGORY_LABELS) as DriveCategoryFilter[]).map(
                    (category) => (
                      <DropdownMenuRadioItem key={category} value={category}>
                        {CATEGORY_LABELS[category]}
                      </DropdownMenuRadioItem>
                    ),
                  )}
                </DropdownMenuRadioGroup>

                <DropdownMenuSeparator className="sm:hidden" />
                <DropdownMenuItem
                  className="sm:hidden"
                  onSelect={() =>
                    setViewMode(viewMode === "list" ? "grid" : "list")
                  }
                >
                  {viewMode === "list" ? (
                    <LayoutGrid className="size-3.5 text-muted-foreground" />
                  ) : (
                    <List className="size-3.5 text-muted-foreground" />
                  )}
                  <span>
                    Switch to {viewMode === "list" ? "grid" : "list"} view
                  </span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        )}

        <ThemeToggle />

        <div className="flex shrink-0 items-center pl-0.5">
          <UserButton
            appearance={{
              elements: {
                avatarBox: "size-7",
              },
            }}
          />
        </div>
      </div>
    </header>
  );
}
