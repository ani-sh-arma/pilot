"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation } from "convex/react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import { Input } from "~/components/ui/input";
import { getErrorMessage } from "~/lib/utils/error-handling";
import { api } from "../../../convex/_generated/api";
import type { DriveFile, DriveFolder } from "./types";

type RenameTarget =
  | { kind: "file"; file: DriveFile }
  | { kind: "folder"; folder: DriveFolder };

function RenameForm({
  target,
  onClose,
}: {
  target: RenameTarget;
  onClose: () => void;
}) {
  const renameFile = useMutation(api.files.renameFile);
  const renameFolder = useMutation(api.folders.renameFolder);

  const initialName =
    target.kind === "file" ? target.file.name : target.folder.name;
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.focus();
    if (target.kind === "file") {
      const dotIndex = initialName.lastIndexOf(".");
      if (dotIndex > 0) {
        input.setSelectionRange(0, dotIndex);
        return;
      }
    }
    input.select();
  }, [initialName, target.kind]);

  const trimmedName = name.trim();
  const canSubmit = trimmedName.length > 0 && !isSubmitting;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!trimmedName) {
      setError(`Enter a ${target.kind} name.`);
      return;
    }
    if (trimmedName === initialName) {
      onClose();
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      if (target.kind === "file") {
        await renameFile({ fileId: target.file._id, name: trimmedName });
      } else {
        await renameFolder({ folderId: target.folder._id, name: trimmedName });
      }
      toast.success(`Renamed to "${trimmedName}"`);
      onClose();
    } catch (err) {
      const message = getErrorMessage(err);
      setError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      <DialogHeader>
        <DialogTitle>
          Rename {target.kind === "file" ? "file" : "folder"}
        </DialogTitle>
        <DialogDescription className="truncate" title={initialName}>
          Enter a new name for &ldquo;{initialName}&rdquo;.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-1.5">
        <Input
          ref={inputRef}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (error) setError(null);
          }}
          aria-label={`New ${target.kind} name`}
          aria-invalid={error !== null}
          disabled={isSubmitting}
          maxLength={255}
        />
        {error && <p className="text-xs text-destructive">{error}</p>}
      </div>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={isSubmitting}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={!canSubmit}>
          {isSubmitting && <Loader2 className="size-4 animate-spin" />}
          Save
        </Button>
      </DialogFooter>
    </form>
  );
}

export function RenameDialog({
  target,
  onOpenChange,
}: {
  target: RenameTarget | null;
  onOpenChange: (open: boolean) => void;
}) {
  const targetKey = target
    ? `${target.kind}:${target.kind === "file" ? target.file._id : target.folder._id}`
    : "closed";

  return (
    <Dialog open={target !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {target && (
          <RenameForm
            key={targetKey}
            target={target}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
