import { auth } from "@clerk/nextjs/server";
import { Cloud, FolderPlus } from "lucide-react";
import { redirect } from "next/navigation";

import { Button } from "~/components/ui/button";
import { createHomeVault } from "~/server/actions/actions";
import { Queries } from "~/server/db/queries";

export default async function OnboardingPage() {
  const user = await auth();
  if (!user.userId) {
    return redirect("/sign-in");
  }

  const root = await Queries.getRootFolder();

  if (!root) {
    return (
      <div className="flex min-h-[calc(100dvh-7.5rem)] flex-col items-center justify-center px-4 py-12">
        <div className="flex w-full max-w-md flex-col items-center rounded-xl border border-border bg-card p-8 text-center shadow-sm">
          <span className="flex size-11 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Cloud className="size-5" />
          </span>
          <h1 className="mt-5 text-xl font-semibold tracking-tight text-foreground">
            Create your Home Vault
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Set up your personal root folder along with Documents and Pictures
            so you can start uploading files and writing notes.
          </p>
          <form action={createHomeVault} className="mt-6 w-full">
            <Button type="submit" size="lg" className="w-full">
              <FolderPlus className="size-4" />
              Create Home Vault
            </Button>
          </form>
        </div>
      </div>
    );
  }

  return redirect(`/f/${root._id}`);
}
