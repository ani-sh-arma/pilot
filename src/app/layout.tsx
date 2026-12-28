import "~/styles/globals.css";

import { ClerkProvider } from "@clerk/nextjs";
import { GeistSans } from "geist/font/sans";
import { type Metadata } from "next";

import { AppProviders } from "./_providers/app-providers";

export const metadata: Metadata = {
  title: "Pilot — Cloud Drive & Notes",
  description:
    "A fast, real-time cloud drive for storing files, previewing media, writing Markdown, and sharing scoped links.",
  icons: [{ rel: "icon", url: "/favicon.ico" }],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <ClerkProvider>
      <html lang="en" suppressHydrationWarning className={GeistSans.variable}>
        <body className="min-h-dvh bg-background font-sans text-foreground antialiased">
          <AppProviders>{children}</AppProviders>
        </body>
      </html>
    </ClerkProvider>
  );
}
