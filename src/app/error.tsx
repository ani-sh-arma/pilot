"use client";

import * as React from "react";

import { BackendDiagnosticCard } from "~/components/backend-diagnostic-card";
import { classifyBackendError } from "~/lib/utils/backend-diagnostics";

export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const issue = React.useMemo(() => classifyBackendError(error), [error]);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background p-4 text-foreground">
      <BackendDiagnosticCard
        issue={issue}
        onRetry={reset}
        digest={error.digest}
      />
    </div>
  );
}
