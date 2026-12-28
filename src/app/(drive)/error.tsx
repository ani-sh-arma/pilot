"use client";

import * as React from "react";

import { BackendDiagnosticCard } from "~/components/backend-diagnostic-card";
import { classifyBackendError } from "~/lib/utils/backend-diagnostics";

export default function DriveError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const issue = React.useMemo(() => classifyBackendError(error), [error]);

  return (
    <div className="flex min-h-[calc(100dvh-7rem)] items-center justify-center p-4">
      <BackendDiagnosticCard
        issue={issue}
        onRetry={reset}
        digest={error.digest}
      />
    </div>
  );
}
