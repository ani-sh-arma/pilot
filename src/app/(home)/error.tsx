"use client";

import * as React from "react";

import { BackendDiagnosticCard } from "~/components/backend-diagnostic-card";
import { classifyBackendError } from "~/lib/utils/backend-diagnostics";

export default function HomeError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const issue = React.useMemo(() => classifyBackendError(error), [error]);

  return (
    <div className="flex min-h-[calc(100dvh-7.5rem)] items-center justify-center px-4 py-12">
      <BackendDiagnosticCard
        issue={issue}
        onRetry={reset}
        digest={error.digest}
      />
    </div>
  );
}
