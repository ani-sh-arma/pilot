"use client";

import * as React from "react";

import { BackendDiagnosticCard } from "~/components/backend-diagnostic-card";
import { classifyBackendError } from "~/lib/utils/backend-diagnostics";

interface DriveErrorBoundaryProps {
  children: React.ReactNode;
  resetKey?: string;
}

interface DriveErrorBoundaryState {
  error: Error | null;
  prevResetKey?: string;
}

export class DriveErrorBoundary extends React.Component<
  DriveErrorBoundaryProps,
  DriveErrorBoundaryState
> {
  constructor(props: DriveErrorBoundaryProps) {
    super(props);
    this.state = { error: null, prevResetKey: props.resetKey };
  }

  static getDerivedStateFromError(
    error: Error,
  ): Partial<DriveErrorBoundaryState> {
    return { error };
  }

  static getDerivedStateFromProps(
    props: DriveErrorBoundaryProps,
    state: DriveErrorBoundaryState,
  ): Partial<DriveErrorBoundaryState> | null {
    if (props.resetKey !== state.prevResetKey) {
      return { error: null, prevResetKey: props.resetKey };
    }
    return null;
  }

  override componentDidCatch(error: Error) {
    console.error("[drive-error-boundary]", error);
  }

  private handleReset = () => {
    this.setState({ error: null });
  };

  override render() {
    if (this.state.error) {
      const issue = classifyBackendError(this.state.error);
      return (
        <div className="flex min-h-[calc(100dvh-8rem)] w-full items-center justify-center p-4">
          <BackendDiagnosticCard issue={issue} onRetry={this.handleReset} />
        </div>
      );
    }

    return this.props.children;
  }
}
