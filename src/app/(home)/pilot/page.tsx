import { auth } from "@clerk/nextjs/server";
import { Cloud } from "lucide-react";
import { redirect } from "next/navigation";

import { BackendDiagnosticCard } from "~/components/backend-diagnostic-card";
import {
  classifyBackendError,
  type BackendDiagnostic,
} from "~/lib/utils/backend-diagnostics";
import { Queries } from "~/server/db/queries";
import { CreateVaultForm } from "./create-vault-form";

export default async function OnboardingPage() {
  const user = await auth();
  if (!user.userId) {
    return redirect("/sign-in");
  }

  let root: Awaited<ReturnType<typeof Queries.getRootFolder>> = null;
  let diagnostic: BackendDiagnostic | null = null;

  try {
    root = await Queries.getRootFolder();
  } catch (error) {
    console.error("[pilot] Failed to load root folder:", error);
    diagnostic = classifyBackendError(error);
  }

  if (diagnostic) {
    return (
      <div className="flex min-h-[calc(100dvh-7.5rem)] flex-col items-center justify-center px-4 py-12">
        <BackendDiagnosticCard issue={diagnostic} />
      </div>
    );
  }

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
          <CreateVaultForm />
        </div>
      </div>
    );
  }

  // Always call redirect() strictly outside try/catch so NEXT_REDIRECT is never swallowed.
  return redirect(`/f/${root._id}`);
}
