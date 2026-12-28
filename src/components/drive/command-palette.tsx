"use client";

import * as React from "react";
import { useQuery } from "convex/react";
import {
  Clock,
  FilePlus2,
  Folder,
  FolderPlus,
  HardDrive,
  Link2,
  Moon,
  Star,
  Sun,
  Trash2,
  Upload,
} from "lucide-react";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "~/components/ui/command";
import { formatBytes } from "~/lib/format";
import { api } from "../../../convex/_generated/api";
import { useDriveWorkspace } from "./drive-context";
import { FileIcon } from "./file-icon";

export function CommandPalette() {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const {
    commandOpen,
    setCommandOpen,
    rootFolderId,
    targetFolderId,
    triggerUpload,
    setCreateFolderOpen,
    openCreateDocument,
    openPreview,
  } = useDriveWorkspace();

  const [query, setQuery] = React.useState("");
  const [debouncedQuery, setDebouncedQuery] = React.useState("");

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 180);
    return () => window.clearTimeout(timer);
  }, [query]);

  const results = useQuery(
    api.files.searchDrive,
    commandOpen && debouncedQuery.length > 0
      ? { query: debouncedQuery }
      : "skip",
  );

  const handleOpenChange = (open: boolean) => {
    setCommandOpen(open);
    if (!open) {
      setQuery("");
      setDebouncedQuery("");
    }
  };

  const runCommand = (action: () => void) => {
    handleOpenChange(false);
    action();
  };

  const isSearching = query.trim().length > 0;
  const homeHref = rootFolderId ? `/f/${rootFolderId}` : "/pilot";

  return (
    <CommandDialog
      open={commandOpen}
      onOpenChange={handleOpenChange}
      title="Command Palette"
      description="Search files, folders, and quick actions in Pilot"
    >
      <CommandInput
        value={query}
        onValueChange={setQuery}
        placeholder="Search files, folders, or type a command…"
      />
      <CommandList>
        <CommandEmpty>
          {isSearching && results === undefined
            ? "Searching your drive…"
            : "No matching files, folders, or commands."}
        </CommandEmpty>

        {isSearching && results && results.folders.length > 0 && (
          <CommandGroup heading="Folders">
            {results.folders.map((folder) => (
              <CommandItem
                key={folder._id}
                value={`folder ${folder.name} ${debouncedQuery} ${query}`}
                onSelect={() =>
                  runCommand(() => router.push(`/f/${folder._id}`))
                }
              >
                <Folder className="size-4 text-primary" />
                <span className="truncate">{folder.name}</span>
                <CommandShortcut>Open</CommandShortcut>
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {isSearching && results && results.files.length > 0 && (
          <CommandGroup heading="Files">
            {results.files.map((file) => (
              <CommandItem
                key={file._id}
                value={`file ${file.name} ${debouncedQuery} ${query}`}
                onSelect={() =>
                  runCommand(() => openPreview(file, results.files))
                }
              >
                <FileIcon
                  category={file.category}
                  name={file.name}
                  className="size-4 shrink-0"
                />
                <span className="truncate">{file.name}</span>
                <CommandShortcut className="tabular-nums">
                  {formatBytes(file.sizeBytes)}
                </CommandShortcut>
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {isSearching &&
          results &&
          (results.folders.length > 0 || results.files.length > 0) && (
            <CommandSeparator />
          )}

        <CommandGroup heading="Quick actions">
          <CommandItem
            disabled={!targetFolderId}
            onSelect={() => runCommand(() => triggerUpload())}
          >
            <Upload className="size-4 text-muted-foreground" />
            <span>Upload files</span>
          </CommandItem>
          <CommandItem
            disabled={!targetFolderId}
            onSelect={() => runCommand(() => setCreateFolderOpen(true))}
          >
            <FolderPlus className="size-4 text-muted-foreground" />
            <span>New folder</span>
          </CommandItem>
          <CommandItem
            disabled={!targetFolderId}
            onSelect={() => runCommand(() => openCreateDocument())}
          >
            <FilePlus2 className="size-4 text-muted-foreground" />
            <span>New Markdown note</span>
          </CommandItem>
          <CommandItem
            onSelect={() =>
              runCommand(() =>
                setTheme(resolvedTheme === "dark" ? "light" : "dark"),
              )
            }
          >
            {resolvedTheme === "dark" ? (
              <Sun className="size-4 text-muted-foreground" />
            ) : (
              <Moon className="size-4 text-muted-foreground" />
            )}
            <span>Toggle theme</span>
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Navigate">
          <CommandItem onSelect={() => runCommand(() => router.push(homeHref))}>
            <HardDrive className="size-4 text-muted-foreground" />
            <span>Go to My Drive</span>
          </CommandItem>
          <CommandItem
            onSelect={() => runCommand(() => router.push("/recent"))}
          >
            <Clock className="size-4 text-muted-foreground" />
            <span>Go to Recent</span>
          </CommandItem>
          <CommandItem
            onSelect={() => runCommand(() => router.push("/starred"))}
          >
            <Star className="size-4 text-muted-foreground" />
            <span>Go to Starred</span>
          </CommandItem>
          <CommandItem
            onSelect={() => runCommand(() => router.push("/shared"))}
          >
            <Link2 className="size-4 text-muted-foreground" />
            <span>Go to Shared</span>
          </CommandItem>
          <CommandItem onSelect={() => runCommand(() => router.push("/trash"))}>
            <Trash2 className="size-4 text-muted-foreground" />
            <span>Go to Trash</span>
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
