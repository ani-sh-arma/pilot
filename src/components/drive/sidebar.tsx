"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Clock,
  Cloud,
  FilePlus2,
  FolderPlus,
  HardDrive,
  Link2,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Star,
  Trash2,
  Upload,
} from "lucide-react";

import { Button } from "~/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "~/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip";
import { cn } from "~/lib/utils";
import { useDriveWorkspace } from "./drive-context";
import { StorageMeter } from "./storage-meter";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  isActive: (pathname: string) => boolean;
}

function SidebarBody({
  collapsed,
  onNavigate,
  onToggleCollapse,
  showCollapseToggle,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
  onToggleCollapse?: () => void;
  showCollapseToggle?: boolean;
}) {
  const pathname = usePathname();
  const {
    rootFolderId,
    targetFolderId,
    triggerUpload,
    setCreateFolderOpen,
    openCreateDocument,
  } = useDriveWorkspace();

  const homeHref = rootFolderId ? `/f/${rootFolderId}` : "/pilot";

  const navItems: NavItem[] = [
    {
      label: "My Drive",
      href: homeHref,
      icon: HardDrive,
      isActive: (p) => p.startsWith("/f/"),
    },
    {
      label: "Recent",
      href: "/recent",
      icon: Clock,
      isActive: (p) => p === "/recent",
    },
    {
      label: "Starred",
      href: "/starred",
      icon: Star,
      isActive: (p) => p === "/starred",
    },
    {
      label: "Shared",
      href: "/shared",
      icon: Link2,
      isActive: (p) => p === "/shared",
    },
    {
      label: "Trash",
      href: "/trash",
      icon: Trash2,
      isActive: (p) => p === "/trash",
    },
  ];

  const handleAction = (fn: () => void) => {
    onNavigate?.();
    fn();
  };

  return (
    <div className="flex h-full flex-col">
      <div
        className={cn(
          "flex h-14 shrink-0 items-center border-b border-sidebar-border px-3",
          collapsed ? "justify-center" : "justify-between",
        )}
      >
        <Link
          href={homeHref}
          onClick={onNavigate}
          className={cn(
            "flex items-center gap-2 text-sm font-semibold tracking-tight text-sidebar-foreground transition-opacity hover:opacity-90",
            collapsed && "justify-center",
          )}
        >
          <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground shadow-xs">
            <Cloud className="size-4" />
          </span>
          {!collapsed && <span>Pilot</span>}
        </Link>

        {showCollapseToggle && !collapsed && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={onToggleCollapse}
                aria-label="Collapse sidebar"
                className="text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground"
              >
                <PanelLeftClose className="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Collapse sidebar</TooltipContent>
          </Tooltip>
        )}
      </div>

      <div className={cn("p-3", collapsed && "flex flex-col items-center")}>
        <DropdownMenu>
          <Tooltip open={collapsed ? undefined : false}>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  disabled={!targetFolderId}
                  size={collapsed ? "icon" : "default"}
                  className={cn(
                    "shadow-xs",
                    collapsed ? "size-10" : "w-full justify-start gap-2",
                  )}
                  aria-label="New"
                >
                  <Plus className="size-4" />
                  {!collapsed && <span>New</span>}
                </Button>
              </DropdownMenuTrigger>
            </TooltipTrigger>
            <TooltipContent side="right">New</TooltipContent>
          </Tooltip>

          <DropdownMenuContent
            align="start"
            side={collapsed ? "right" : "bottom"}
            className="w-52"
          >
            <DropdownMenuItem
              onSelect={() => handleAction(() => triggerUpload())}
            >
              <Upload className="size-4 text-muted-foreground" />
              <span>Upload files</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => handleAction(() => setCreateFolderOpen(true))}
            >
              <FolderPlus className="size-4 text-muted-foreground" />
              <span>New folder</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => handleAction(() => openCreateDocument())}
            >
              <FilePlus2 className="size-4 text-muted-foreground" />
              <span>New Markdown note</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {showCollapseToggle && collapsed && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={onToggleCollapse}
                aria-label="Expand sidebar"
                className="mt-2 text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground"
              >
                <PanelLeftOpen className="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Expand sidebar</TooltipContent>
          </Tooltip>
        )}
      </div>

      <nav
        aria-label="Drive navigation"
        className={cn(
          "flex flex-1 flex-col gap-0.5 overflow-y-auto px-2.5",
          collapsed && "items-center px-2",
        )}
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = item.isActive(pathname);
          const linkEl = (
            <Link
              key={item.label}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-md text-sm transition-[background-color,color] duration-150 ease-[var(--ease-out)] outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring/50",
                collapsed ? "size-9 justify-center" : "h-9 px-2.5",
                active
                  ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                  : "text-muted-foreground hover:bg-sidebar-accent/70 hover:text-sidebar-foreground",
              )}
            >
              <Icon
                className={cn(
                  "size-4 shrink-0",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );

          if (!collapsed) return linkEl;

          return (
            <Tooltip key={item.label}>
              <TooltipTrigger asChild>{linkEl}</TooltipTrigger>
              <TooltipContent side="right">{item.label}</TooltipContent>
            </Tooltip>
          );
        })}
      </nav>

      <div className={cn("mt-auto p-3", collapsed && "px-2")}>
        <StorageMeter collapsed={collapsed} />
      </div>
    </div>
  );
}

export function Sidebar() {
  const {
    sidebarCollapsed,
    setSidebarCollapsed,
    mobileSidebarOpen,
    setMobileSidebarOpen,
  } = useDriveWorkspace();

  return (
    <>
      <aside
        aria-label="Workspace sidebar"
        className={cn(
          "hidden h-full shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-200 ease-[var(--ease-out)] lg:flex",
          sidebarCollapsed ? "w-16" : "w-60",
        )}
      >
        <SidebarBody
          collapsed={sidebarCollapsed}
          showCollapseToggle
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        />
      </aside>

      <Sheet open={mobileSidebarOpen} onOpenChange={setMobileSidebarOpen}>
        <SheetContent
          side="left"
          showCloseButton={false}
          className="w-64 gap-0 border-sidebar-border bg-sidebar p-0"
        >
          <SheetTitle className="sr-only">Drive navigation</SheetTitle>
          <SheetDescription className="sr-only">
            Navigate folders, create files, and check storage usage.
          </SheetDescription>
          <SidebarBody
            collapsed={false}
            onNavigate={() => setMobileSidebarOpen(false)}
          />
        </SheetContent>
      </Sheet>
    </>
  );
}
