"use client";

import * as React from "react";
import { FolderPlus, Loader2 } from "lucide-react";

import { BackendDiagnosticCard } from "~/components/backend-diagnostic-card";
import { Button } from "~/components/ui/button";
import {
  createHomeVaultAction,
  type CreateHomeVaultState,
} from "~/server/actions/actions";

const initialState: CreateHomeVaultState = { diagnostic: null };

export function CreateVaultForm() {
  const [state, formAction, isPending] = React.useActionState(
    createHomeVaultAction,
    initialState,
  );

  return (
    <div className="mt-6 w-full space-y-4">
      <form action={formAction} className="w-full">
        <Button type="submit" size="lg" className="w-full" disabled={isPending}>
          {isPending ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Creating Home Vault…
            </>
          ) : (
            <>
              <FolderPlus className="size-4" />
              Create Home Vault
            </>
          )}
        </Button>
      </form>

      {state.diagnostic ? (
        <div className="text-left">
          <BackendDiagnosticCard issue={state.diagnostic} />
        </div>
      ) : null}
    </div>
  );
}
