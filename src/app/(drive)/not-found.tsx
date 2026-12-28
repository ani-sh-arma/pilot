import { FolderSearch } from "lucide-react";
import Link from "next/link";

import { Button } from "~/components/ui/button";

export default function DriveNotFound() {
  return (
    <div className="flex min-h-[calc(100dvh-7rem)] items-center justify-center p-4">
      <div className="flex w-full max-w-md flex-col items-center rounded-xl border border-border bg-card p-8 text-center shadow-sm">
        <span className="flex size-11 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          <FolderSearch className="size-5" />
        </span>
        <h2 className="mt-5 text-lg font-semibold tracking-tight text-foreground">
          Folder not found
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          This folder may have been moved to Trash, deleted, or you may not have
          permission to view it.
        </p>
        <Button asChild className="mt-6">
          <Link href="/pilot">Back to My Drive</Link>
        </Button>
      </div>
    </div>
  );
}
