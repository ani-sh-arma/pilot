"use client";

import { AnimatePresence, motion } from "framer-motion";
import { FolderInput, RotateCcw, Star, Trash2, X } from "lucide-react";

import { Button } from "~/components/ui/button";
import { Separator } from "~/components/ui/separator";

export interface BulkActionBarProps {
  selectedCount: number;
  mode: "drive" | "recent" | "starred" | "trash";
  isBusy?: boolean;
  onMove?: () => void;
  onStar?: () => void;
  onTrash?: () => void;
  onRestore?: () => void;
  onDeleteForever?: () => void;
  onClear: () => void;
}

export function BulkActionBar({
  selectedCount,
  mode,
  isBusy = false,
  onMove,
  onStar,
  onTrash,
  onRestore,
  onDeleteForever,
  onClear,
}: BulkActionBarProps) {
  const isTrash = mode === "trash";

  return (
    <AnimatePresence>
      {selectedCount > 0 && (
        <motion.div
          role="toolbar"
          aria-label="Bulk selection actions"
          initial={{ opacity: 0, y: 12, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.97 }}
          transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
          className="fixed bottom-5 left-1/2 z-40 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-1 rounded-full border border-border bg-popover/95 px-2.5 py-1.5 text-popover-foreground shadow-xl backdrop-blur-md"
        >
          <span className="shrink-0 px-2 text-xs font-medium text-foreground tabular-nums">
            {selectedCount} selected
          </span>

          <Separator orientation="vertical" className="mx-0.5 h-5" />

          {isTrash ? (
            <>
              {onRestore && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 rounded-full px-2.5"
                  onClick={onRestore}
                  disabled={isBusy}
                >
                  <RotateCcw className="size-3.5" />
                  <span>Restore</span>
                </Button>
              )}
              {onDeleteForever && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 rounded-full px-2.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={onDeleteForever}
                  disabled={isBusy}
                >
                  <Trash2 className="size-3.5" />
                  <span className="hidden sm:inline">Delete forever</span>
                  <span className="sm:hidden">Delete</span>
                </Button>
              )}
            </>
          ) : (
            <>
              {onMove && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 rounded-full px-2.5"
                  onClick={onMove}
                  disabled={isBusy}
                >
                  <FolderInput className="size-3.5" />
                  <span>Move</span>
                </Button>
              )}
              {onStar && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 rounded-full px-2.5"
                  onClick={onStar}
                  disabled={isBusy}
                >
                  <Star className="size-3.5" />
                  <span className="hidden sm:inline">Star</span>
                </Button>
              )}
              {onTrash && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 rounded-full px-2.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={onTrash}
                  disabled={isBusy}
                >
                  <Trash2 className="size-3.5" />
                  <span>Trash</span>
                </Button>
              )}
            </>
          )}

          <Separator orientation="vertical" className="mx-0.5 h-5" />

          <Button
            size="sm"
            variant="ghost"
            className="h-8 gap-1.5 rounded-full px-2 text-muted-foreground hover:text-foreground"
            onClick={onClear}
            disabled={isBusy}
            aria-label="Clear selection"
          >
            <X className="size-3.5" />
            <span className="hidden font-mono text-[10px] sm:inline">Esc</span>
          </Button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
