"use client";

import { useState, type FormEvent } from "react";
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
import type { DriveFolderId } from "./types";

function CreateFolderForm({
  parentId,
  onClose,
}: {
  parentId: DriveFolderId | null;
  onClose: () => void;
}) {
  const createFolder = useMutation(api.folders.createFolder);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const trimmedName = name.trim();
  const canSubmit =
    trimmedName.length > 0 && parentId !== null && !isSubmitting;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!parentId) {
      setError("No destination folder is selected.");
      return;
    }
    if (!trimmedName) {
      setError("Enter a folder name.");
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      await createFolder({ name: trimmedName, parentId });
      toast.success(`Created "${trimmedName}"`);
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
        <DialogTitle>New folder</DialogTitle>
        <DialogDescription>
          Create a folder inside the current directory.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-1.5">
        <Input
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (error) setError(null);
          }}
          placeholder="Untitled folder"
          aria-label="Folder name"
          aria-invalid={error !== null}
          autoFocus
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
          Create folder
        </Button>
      </DialogFooter>
    </form>
  );
}

export function CreateFolderDialog({
  open,
  onOpenChange,
  parentId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  parentId: DriveFolderId | null;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {open && (
          <CreateFolderForm
            parentId={parentId}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
