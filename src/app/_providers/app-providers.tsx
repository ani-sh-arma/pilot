"use client";

import * as React from "react";
import { MotionConfig } from "framer-motion";

import { ConvexClientProvider } from "~/app/_providers/convex-provider";
import { PostHogProvider } from "~/app/_providers/posthog-provider";
import { ThemeProvider } from "~/components/theme-provider";
import { Toaster } from "~/components/ui/sonner";
import { TooltipProvider } from "~/components/ui/tooltip";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <ConvexClientProvider>
        <PostHogProvider>
          <MotionConfig reducedMotion="user">
            <TooltipProvider delayDuration={300} skipDelayDuration={400}>
              {children}
              <Toaster />
            </TooltipProvider>
          </MotionConfig>
        </PostHogProvider>
      </ConvexClientProvider>
    </ThemeProvider>
  );
}
