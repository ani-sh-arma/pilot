import { SignIn } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

export default async function SignInPage() {
  const { userId } = await auth();
  if (userId) {
    return redirect("/pilot");
  }

  return (
    <div className="flex min-h-[calc(100dvh-7.5rem)] items-center justify-center px-4 py-12">
      <div className="flex flex-col items-center gap-6">
        <div className="text-center">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Sign in to Pilot
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Access your personal drive, notes, and shared links.
          </p>
        </div>
        <SignIn routing="hash" forceRedirectUrl="/pilot" />
      </div>
    </div>
  );
}
