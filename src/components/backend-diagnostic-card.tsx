"use client";

import * as React from "react";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import {
  getBackendDiagnostic,
  type BackendDiagnostic,
} from "~/lib/utils/backend-diagnostics";

export function BackendDiagnosticCard({
  issue,
  onRetry,
  digest,
  showHomeLink = true,
}: {
  issue: BackendDiagnostic;
  onRetry?: () => void;
  digest?: string;
  showHomeLink?: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  const handleRetry = () => {
    if (onRetry) {
      onRetry();
      return;
    }
    startTransition(() => {
      router.refresh();
    });
  };

  return (
    <div className="flex w-full max-w-lg flex-col rounded-xl border border-border bg-card p-6 text-left shadow-sm sm:p-8">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
          <AlertTriangle className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-semibold tracking-tight text-foreground">
              {issue.title}
            </h1>
            <Badge variant="muted" className="font-mono text-[10px]">
              {issue.code}
            </Badge>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            {issue.summary}
          </p>
        </div>
      </div>

      {issue.steps.length > 0 ? (
        <div className="mt-5 rounded-lg border border-border bg-muted/40 p-4">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            How to fix
          </p>
          <ol className="mt-2.5 list-decimal space-y-2 pl-4 text-sm leading-relaxed text-foreground">
            {issue.steps.map((step, index) => (
              <li key={index}>{step}</li>
            ))}
          </ol>
        </div>
      ) : null}

      {issue.technicalDetail || digest ? (
        <div className="mt-4 rounded-md border border-border/80 bg-background px-3 py-2 font-mono text-[11px] break-words text-muted-foreground">
          {issue.technicalDetail ? <p>{issue.technicalDetail}</p> : null}
          {digest ? <p className="mt-1 opacity-80">Digest: {digest}</p> : null}
        </div>
      ) : null}

      <div className="mt-6 flex flex-wrap items-center gap-2.5">
        <Button type="button" onClick={handleRetry} disabled={isPending}>
          <RotateCcw className={isPending ? "size-4 animate-spin" : "size-4"} />
          {isPending ? "Retrying…" : "Retry"}
        </Button>
        {showHomeLink ? (
          <Button asChild variant="outline">
            <Link href="/">
              <Home className="size-4" />
              Back to home
            </Link>
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function ConvexSetupNotice({
  showHomeLink = true,
}: {
  showHomeLink?: boolean;
}) {
  const issue = React.useMemo(
    () =>
      getBackendDiagnostic(
        "missing_convex_url",
        "NEXT_PUBLIC_CONVEX_URL is unset or invalid in this build.",
      ),
    [],
  );

  return (
    <div className="flex min-h-[calc(100dvh-4rem)] w-full items-center justify-center p-4">
      <BackendDiagnosticCard issue={issue} showHomeLink={showHomeLink} />
    </div>
  );
}
