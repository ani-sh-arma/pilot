import {
  Clock,
  FileCode2,
  FileText,
  Folder,
  Image as ImageIcon,
  Link2,
  Search,
  Star,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { auth } from "@clerk/nextjs/server";

import { Button } from "~/components/ui/button";
import { getStartedAction } from "~/server/actions/actions";

const SAMPLE_ROWS = [
  {
    name: "Design System",
    kind: "folder" as const,
    meta: "14 items",
    updated: "2h ago",
    starred: true,
  },
  {
    name: "Q4 Architecture Notes.md",
    kind: "doc" as const,
    meta: "18.4 KB",
    updated: "12m ago",
    starred: true,
  },
  {
    name: "Brand Hero Export.png",
    kind: "image" as const,
    meta: "4.2 MB",
    updated: "Yesterday",
    starred: false,
  },
  {
    name: "Release Checklist.md",
    kind: "code" as const,
    meta: "6.1 KB",
    updated: "Dec 24",
    starred: false,
  },
];

export default async function HomePage() {
  const { userId } = await auth();

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
      {/* Editorial Hero */}
      <section className="max-w-3xl">
        <h1 className="text-4xl font-semibold tracking-tight text-balance text-foreground sm:text-5xl lg:text-[3.5rem] lg:leading-[1.08]">
          A quiet, fast workspace for your files and notes.
        </h1>
        <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
          Store, preview, edit Markdown, and share files with expiring links.
          Real-time sync across tabs with zero reload lag.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          {userId ? (
            <Button asChild size="lg">
              <Link href="/pilot">Open your drive</Link>
            </Button>
          ) : (
            <form action={getStartedAction}>
              <Button type="submit" size="lg">
                Start using Pilot
              </Button>
            </form>
          )}
          <Button asChild variant="outline" size="lg">
            <Link href="/sign-in">Sign in</Link>
          </Button>
        </div>
      </section>

      {/* Authentic Workspace Preview */}
      <section
        aria-label="Pilot workspace preview"
        className="mt-14 overflow-hidden rounded-xl border border-border bg-card shadow-sm"
      >
        <div className="flex items-center justify-between border-b border-border bg-sidebar/70 px-4 py-2.5">
          <div className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-border" />
            <span className="size-2.5 rounded-full bg-border" />
            <span className="size-2.5 rounded-full bg-border" />
            <span className="ml-3 text-xs font-medium text-muted-foreground">
              Home / Product
            </span>
          </div>
          <div className="hidden items-center gap-2 rounded-md border border-border bg-background px-2.5 py-1 text-xs text-muted-foreground sm:flex">
            <Search className="size-3.5" />
            <span>Search files and notes</span>
            <kbd className="ml-4 rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
              ⌘K
            </kbd>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[210px_1fr]">
          {/* Sidebar Rail */}
          <aside className="hidden border-r border-border bg-sidebar p-3 md:flex md:flex-col md:justify-between">
            <div className="space-y-0.5 text-xs">
              <div className="flex items-center gap-2 rounded-md bg-sidebar-accent px-2.5 py-1.5 font-medium text-sidebar-accent-foreground">
                <Folder className="size-3.5" />
                My Drive
              </div>
              <div className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-muted-foreground">
                <Clock className="size-3.5" />
                Recent
              </div>
              <div className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-muted-foreground">
                <Star className="size-3.5" />
                Starred
              </div>
              <div className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-muted-foreground">
                <Link2 className="size-3.5" />
                Shared
              </div>
              <div className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-muted-foreground">
                <Trash2 className="size-3.5" />
                Trash
              </div>
            </div>

            <div className="mt-10 border-t border-border pt-3">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
                <span>Storage</span>
                <span>412 MB / 2 GB</span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full w-1/5 rounded-full bg-primary" />
              </div>
            </div>
          </aside>

          {/* File Table Preview */}
          <div className="divide-y divide-border">
            <div className="grid grid-cols-[1fr_auto_auto] gap-4 px-4 py-2 text-xs font-medium text-muted-foreground">
              <span>Name</span>
              <span className="w-20 text-right">Size</span>
              <span className="hidden w-20 text-right sm:block">Modified</span>
            </div>
            {SAMPLE_ROWS.map((row) => (
              <div
                key={row.name}
                className="grid grid-cols-[1fr_auto_auto] items-center gap-4 px-4 py-3 text-sm"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {row.kind === "folder" && (
                    <Folder className="size-4 shrink-0 text-primary" />
                  )}
                  {row.kind === "doc" && (
                    <FileText className="size-4 shrink-0 text-muted-foreground" />
                  )}
                  {row.kind === "image" && (
                    <ImageIcon className="size-4 shrink-0 text-muted-foreground" />
                  )}
                  {row.kind === "code" && (
                    <FileCode2 className="size-4 shrink-0 text-muted-foreground" />
                  )}
                  <span className="truncate font-medium">{row.name}</span>
                  {row.starred && (
                    <Star className="size-3 shrink-0 fill-amber-400 text-amber-400" />
                  )}
                </div>
                <span className="w-20 text-right text-xs text-muted-foreground tabular-nums">
                  {row.meta}
                </span>
                <span className="hidden w-20 text-right text-xs text-muted-foreground tabular-nums sm:block">
                  {row.updated}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Capability Strip */}
      <section className="mt-16 grid gap-8 border-t border-border pt-12 sm:grid-cols-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            Real-time by default
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Uploads, renames, folder moves, and trash recovery sync across tabs
            instantly over Convex without page reloads.
          </p>
        </div>
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            Preview and write in place
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Inspect images, PDFs, audio, and video without leaving your folder,
            or create live-preview Markdown documents directly inside Pilot.
          </p>
        </div>
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            Scoped sharing and recovery
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Generate view or download links with optional expiration, revoke
            access in one click, and restore items safely from Trash.
          </p>
        </div>
      </section>
    </div>
  );
}
