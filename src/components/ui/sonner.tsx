"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Info,
  Loader2,
  TriangleAlert,
} from "lucide-react";
import { useTheme } from "next-themes";
import { Toaster as Sonner, type ToasterProps } from "sonner";

function Toaster({ ...props }: ToasterProps) {
  const { theme = "dark" } = useTheme();

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      icons={{
        success: <CheckCircle2 className="size-4 text-emerald-500" />,
        info: <Info className="size-4 text-primary" />,
        warning: <TriangleAlert className="size-4 text-amber-500" />,
        error: <AlertCircle className="size-4 text-destructive" />,
        loading: (
          <Loader2 className="size-4 animate-spin text-muted-foreground" />
        ),
      }}
      toastOptions={{
        classNames: {
          toast:
            "group toast bg-popover text-popover-foreground border border-border shadow-lg rounded-lg font-sans text-sm",
          description: "text-muted-foreground text-xs",
          actionButton:
            "bg-primary text-primary-foreground text-xs font-medium rounded-md px-2.5 py-1",
          cancelButton:
            "bg-secondary text-secondary-foreground text-xs font-medium rounded-md px-2.5 py-1",
        },
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      {...props}
    />
  );
}

export { Toaster };
