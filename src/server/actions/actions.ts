"use server";

import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import {
  classifyBackendError,
  type BackendDiagnostic,
} from "~/lib/utils/backend-diagnostics";
import { Mutations } from "../db/queries";

export interface CreateHomeVaultState {
  diagnostic: BackendDiagnostic | null;
}

export async function getStartedAction() {
  const user = await auth();

  if (!user.userId) {
    return redirect("/sign-in");
  }

  return redirect("/pilot");
}

export async function createHomeVaultAction(): Promise<CreateHomeVaultState> {
  const user = await auth();
  if (!user.userId) {
    return redirect("/sign-in");
  }

  let rootFolderId: string;
  try {
    rootFolderId = await Mutations.ensureHomeVault();
  } catch (error) {
    console.error("[pilot] Failed to create Home Vault:", error);
    return { diagnostic: classifyBackendError(error) };
  }

  // Always call redirect() strictly outside try/catch so NEXT_REDIRECT is never swallowed.
  return redirect(`/f/${rootFolderId}`);
}
