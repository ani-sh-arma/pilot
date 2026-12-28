import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

import { AppShell } from "~/components/drive/app-shell";

export default async function DriveLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await auth();
  if (!user.userId) {
    redirect("/sign-in");
  }

  return <AppShell>{children}</AppShell>;
}
