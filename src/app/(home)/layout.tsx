import { Cloud } from "lucide-react";
import Link from "next/link";
import { auth } from "@clerk/nextjs/server";

import { ThemeToggle } from "~/components/theme-toggle";
import { Button } from "~/components/ui/button";

export default async function HomeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { userId } = await auth();

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm font-semibold tracking-tight"
          >
            <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Cloud className="size-4" />
            </span>
            <span>Pilot</span>
          </Link>

          <nav className="flex items-center gap-2">
            <ThemeToggle />
            {userId ? (
              <Button asChild size="sm">
                <Link href="/pilot">Open Drive</Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/sign-in">Sign in</Link>
                </Button>
                <Button asChild size="sm">
                  <Link href="/pilot">Get started</Link>
                </Button>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:px-6">
          <span>Pilot — Personal cloud drive and document workspace</span>
          <span>Built with Next.js, Convex, Clerk, and UploadThing</span>
        </div>
      </footer>
    </div>
  );
}
