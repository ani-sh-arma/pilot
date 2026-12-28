"use client";

import * as React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Columns2, Eye, Loader2, PenLine, Save, X } from "lucide-react";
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
import { Input } from "~/components/ui/input";
import { ScrollArea } from "~/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { Textarea } from "~/components/ui/textarea";
import { formatBytes } from "~/lib/format";
import { cn } from "~/lib/utils";
import { getErrorMessage } from "~/lib/utils/error-handling";
import type { DriveFile, DriveFolderId } from "./types";

export interface MarkdownEditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  parentId?: DriveFolderId | null;
  file?: DriveFile | null;
}

type EditorLayout = "write" | "split" | "preview";

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function utf8Bytes(text: string): number {
  return new TextEncoder().encode(text).length;
}

function MarkdownEditorSession({
  mode,
  parentId,
  file,
  onOpenChange,
}: Omit<MarkdownEditorDialogProps, "open">) {
  const createTextDocument = useMutation(api.files.createTextDocument);
  const updateTextDocument = useMutation(api.files.updateTextDocument);

  const initialName = mode === "edit" && file ? file.name : "Untitled.md";
  const initialContent =
    mode === "edit" && file?.content !== undefined ? file.content : "";

  const [name, setName] = React.useState(initialName);
  const [content, setContent] = React.useState(initialContent);
  const [savedName, setSavedName] = React.useState(initialName);
  const [savedContent, setSavedContent] = React.useState(initialContent);
  const [layout, setLayout] = React.useState<EditorLayout>("split");
  const [isSaving, setIsSaving] = React.useState(false);

  const isDirty = name !== savedName || content !== savedContent;
  const canCreate = mode !== "create" || Boolean(parentId);
  const canEdit = mode !== "edit" || Boolean(file);

  const stats = React.useMemo(
    () => ({
      words: countWords(content),
      chars: content.length,
      bytes: utf8Bytes(content),
    }),
    [content],
  );

  const handleSave = React.useCallback(async () => {
    if (isSaving) return;
    const trimmedName = name.trim() || "Untitled.md";

    if (mode === "create") {
      if (!parentId) {
        toast.error("Select a destination folder first");
        return;
      }
      setIsSaving(true);
      try {
        await createTextDocument({
          name: trimmedName,
          parentId,
          content,
          mimeType: trimmedName.toLowerCase().endsWith(".md")
            ? "text/markdown"
            : "text/plain",
        });
        setName(trimmedName);
        setSavedName(trimmedName);
        setSavedContent(content);
        toast.success("Document saved");
        onOpenChange(false);
      } catch (error) {
        toast.error(getErrorMessage(error));
      } finally {
        setIsSaving(false);
      }
      return;
    }

    if (!file) {
      toast.error("Document not found");
      return;
    }

    setIsSaving(true);
    try {
      await updateTextDocument({
        fileId: file._id,
        name: trimmedName,
        content,
      });
      setName(trimmedName);
      setSavedName(trimmedName);
      setSavedContent(content);
      toast.success("Document saved");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  }, [
    content,
    createTextDocument,
    file,
    isSaving,
    mode,
    name,
    onOpenChange,
    parentId,
    updateTextDocument,
  ]);

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void handleSave();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleSave]);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card px-4 py-3 sm:px-5">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <DialogTitle className="sr-only">
            {mode === "create" ? "Create document" : `Edit ${savedName}`}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Write and preview Markdown or plain text documents.
          </DialogDescription>
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Untitled.md"
            aria-label="Document filename"
            className="h-8 max-w-xs bg-background font-mono text-xs font-medium sm:text-sm"
          />
          {isDirty ? (
            <Badge
              variant="outline"
              className="gap-1.5 border-amber-500/40 bg-amber-500/10 text-[11px] text-amber-600 dark:text-amber-400"
            >
              <span className="size-1.5 rounded-full bg-current" />
              Unsaved
            </Badge>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Tabs
            value={layout}
            onValueChange={(value) => setLayout(value as EditorLayout)}
            className="gap-0"
          >
            <TabsList className="h-8 p-0.5">
              <TabsTrigger value="write" className="px-2 text-[11px]">
                <PenLine className="size-3.5" />
                <span className="hidden sm:inline">Write</span>
              </TabsTrigger>
              <TabsTrigger value="split" className="px-2 text-[11px]">
                <Columns2 className="size-3.5" />
                <span className="hidden sm:inline">Split</span>
              </TabsTrigger>
              <TabsTrigger value="preview" className="px-2 text-[11px]">
                <Eye className="size-3.5" />
                <span className="hidden sm:inline">Preview</span>
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <Button
            type="button"
            size="sm"
            disabled={isSaving || !canCreate || !canEdit}
            onClick={() => void handleSave()}
          >
            {isSaving ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Save className="size-3.5" />
            )}
            <span>{mode === "create" ? "Create" : "Save"}</span>
          </Button>

          <DialogClose asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Close editor"
              className="text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" />
            </Button>
          </DialogClose>
        </div>
      </div>

      <div
        className={cn(
          "grid min-h-0 flex-1 bg-background",
          layout === "split"
            ? "grid-cols-1 divide-y divide-border md:grid-cols-2 md:divide-x md:divide-y-0"
            : "grid-cols-1",
        )}
      >
        {layout !== "preview" ? (
          <div className="flex min-h-[260px] flex-col md:min-h-0">
            <div className="flex items-center justify-between border-b border-border/60 bg-muted/30 px-4 py-1.5 text-[11px] font-medium text-muted-foreground">
              <span>Markdown / Text</span>
              <span>Cmd/Ctrl+S to save</span>
            </div>
            <Textarea
              value={content}
              onChange={(event) => setContent(event.target.value)}
              placeholder="# Start writing..."
              spellCheck={false}
              aria-label="Document content"
              className="field-sizing-fixed h-full min-h-[260px] flex-1 resize-none rounded-none border-0 bg-background p-4 font-mono text-sm leading-relaxed shadow-none focus-visible:ring-0 sm:p-5"
            />
          </div>
        ) : null}

        {layout !== "write" ? (
          <div className="flex min-h-[260px] flex-col md:min-h-0">
            <div className="border-b border-border/60 bg-muted/30 px-4 py-1.5 text-[11px] font-medium text-muted-foreground">
              Live preview
            </div>
            <ScrollArea className="h-full min-h-[260px] flex-1 bg-card">
              <div className="prose-pilot mx-auto max-w-3xl p-5 sm:p-6">
                {content.trim() ? (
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
                    {content}
                  </ReactMarkdown>
                ) : (
                  <p className="text-sm text-muted-foreground italic">
                    Nothing to preview yet. Start typing Markdown on the left.
                  </p>
                )}
              </div>
            </ScrollArea>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-card px-4 py-2 text-[11px] text-muted-foreground sm:px-5">
        <div className="flex items-center gap-3 tabular-nums">
          <span>{stats.words.toLocaleString()} words</span>
          <span>{stats.chars.toLocaleString()} chars</span>
          <span>{formatBytes(stats.bytes)}</span>
        </div>
        <span>
          {!canCreate
            ? "Open a folder to create a document"
            : isDirty
              ? "Unsaved changes"
              : "All changes saved"}
        </span>
      </div>
    </>
  );
}

export function MarkdownEditorDialog({
  open,
  onOpenChange,
  mode,
  parentId,
  file,
}: MarkdownEditorDialogProps) {
  const sessionKey = `${mode}:${file?._id ?? "new"}:${parentId ?? "none"}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex h-[88dvh] max-h-[900px] w-[calc(100%-1.5rem)] max-w-6xl flex-col gap-0 overflow-hidden p-0"
      >
        {open ? (
          <MarkdownEditorSession
            key={sessionKey}
            mode={mode}
            parentId={parentId}
            file={file}
            onOpenChange={onOpenChange}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
