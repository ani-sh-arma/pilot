"use client";

import { useAuth } from "@clerk/nextjs";
import { ConvexReactClient } from "convex/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { useMemo } from "react";
import { env } from "~/env";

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
  const convexUrl = env.NEXT_PUBLIC_CONVEX_URL;
  const client = useMemo(
    () => (convexUrl ? getConvexClient(convexUrl) : null),
    [convexUrl],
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
