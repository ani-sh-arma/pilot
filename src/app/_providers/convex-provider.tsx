"use client";

import { useAuth } from "@clerk/nextjs";
import { ConvexReactClient } from "convex/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { useMemo } from "react";
import { env } from "~/env";
import { isValidConvexUrl } from "~/lib/utils/backend-diagnostics";

const configuredConvexUrl = env.NEXT_PUBLIC_CONVEX_URL;

export const isConvexConfigured = isValidConvexUrl(configuredConvexUrl);

let cachedClient: ConvexReactClient | null = null;
let cachedUrl: string | undefined;

function getConvexClient(url: string): ConvexReactClient {
  if (!cachedClient || cachedUrl !== url) {
    cachedClient = new ConvexReactClient(url);
    cachedUrl = url;
  }
  return cachedClient;
}

export function ConvexClientProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const client = useMemo(
    () =>
      isValidConvexUrl(configuredConvexUrl)
        ? getConvexClient(configuredConvexUrl)
        : null,
    [],
  );

  if (!client) {
    return <>{children}</>;
  }

  return (
    <ConvexProviderWithClerk client={client} useAuth={useAuth}>
      {children}
    </ConvexProviderWithClerk>
  );
}
