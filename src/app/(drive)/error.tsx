"use client";

import * as React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import Link from "next/link";

import { Button } from "~/components/ui/button";

export default function DriveError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-[calc(100dvh-7rem)] items-center justify-center p-4">
      <div className="flex w-full max-w-md flex-col items-center rounded-xl border border-border bg-card p-8 text-center shadow-sm">
        <span className="flex size-11 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
          <AlertTriangle className="size-5" />
        </span>
        <h2 className="mt-5 text-lg font-semibold tracking-tight text-foreground">
          Something went wrong
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {error.message ||
            "We couldn't load this view. Please try again or return to your drive."}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <Button type="button" onClick={reset}>
            <RotateCcw className="size-4" />
            Try again
          </Button>
          <Button asChild variant="outline">
            <Link href="/pilot">Go to My Drive</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
