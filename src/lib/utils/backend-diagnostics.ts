export type BackendErrorCode =
  | "missing_convex_url"
  | "missing_clerk_jwt_template"
  | "convex_auth_rejected"
  | "convex_function_missing"
  | "unknown";

export interface BackendDiagnostic {
  code: BackendErrorCode;
  title: string;
  summary: string;
  steps: string[];
  technicalDetail?: string;
}

export class BackendConfigError extends Error {
  readonly code: BackendErrorCode;
  readonly diagnostic: BackendDiagnostic;

  constructor(code: BackendErrorCode, technicalDetail?: string) {
    const diagnostic = getBackendDiagnostic(code, technicalDetail);
    super(diagnostic.summary);
    this.name = "BackendConfigError";
    this.code = code;
    this.diagnostic = diagnostic;
  }
}

const MAX_DETAIL_LENGTH = 240;

export function isValidConvexUrl(value: string | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Redact potential tokens, secrets, or keys before displaying an error message
 * in diagnostic UI, and cap its length.
 */
export function sanitizeErrorDetail(raw: string): string {
  const redacted = raw
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, "Bearer [redacted]")
    .replace(/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*/g, "[jwt]")
    .replace(/\b(?:sk|pk|whsec)_[A-Za-z0-9_]{8,}\b/g, "[redacted_key]")
    .replace(/\s+/g, " ")
    .trim();

  if (redacted.length <= MAX_DETAIL_LENGTH) {
    return redacted;
  }
  return `${redacted.slice(0, MAX_DETAIL_LENGTH - 1)}…`;
}

export function getBackendDiagnostic(
  code: BackendErrorCode,
  technicalDetail?: string,
): BackendDiagnostic {
  const detail = technicalDetail
    ? sanitizeErrorDetail(technicalDetail)
    : undefined;

  switch (code) {
    case "missing_convex_url":
      return {
        code,
        title: "Convex deployment URL is missing",
        summary:
          "Pilot cannot connect to its Convex backend because CONVEX_URL or NEXT_PUBLIC_CONVEX_URL is not configured (or is not a valid URL) for this environment.",
        steps: [
          "Set NEXT_PUBLIC_CONVEX_URL (and CONVEX_URL) to your Convex deployment URL (https://<project>.convex.cloud) in Vercel → Project Settings → Environment Variables, or in .env.local for local dev.",
          "Make sure the variable is enabled for the Preview environment if you are testing a pull request deployment.",
          "Trigger a redeploy after updating environment variables so NEXT_PUBLIC_* values are embedded into the build.",
        ],
        technicalDetail: detail,
      };

    case "missing_clerk_jwt_template":
      return {
        code,
        title: "Clerk 'convex' JWT template is missing",
        summary:
          "You are signed in with Clerk, but Pilot could not mint a Convex authentication token using the 'convex' JWT template.",
        steps: [
          "Open your Clerk Dashboard for the exact instance connected to this deployment.",
          "Go to Configure → JWT Templates → New template → select Convex (keep the name exactly 'convex').",
          "Copy the Issuer URL from that template and save it as CLERK_JWT_ISSUER_DOMAIN in your Convex deployment environment variables.",
        ],
        technicalDetail: detail,
      };

    case "convex_auth_rejected":
      return {
        code,
        title: "Convex rejected your sign-in token",
        summary:
          "Pilot obtained a Clerk session token, but the Convex deployment did not accept it.",
        steps: [
          "Verify CLERK_JWT_ISSUER_DOMAIN in your Convex deployment matches the exact Issuer URL from your Clerk 'convex' JWT template.",
          'Run: npx convex env set CLERK_JWT_ISSUER_DOMAIN "<issuer-url>" (add --prod for production deployments).',
          "Push auth config changes with npx convex deploy (or keep npx convex dev running locally) so convex/auth.config.ts is active.",
        ],
        technicalDetail: detail,
      };

    case "convex_function_missing":
      return {
        code,
        title: "Convex backend functions are not deployed",
        summary:
          "Pilot reached your Convex URL, but the required backend functions (such as folders:getRootFolder) were not found on that deployment.",
        steps: [
          "Deploy the Convex schema and functions for this environment with: npx convex deploy (or npx convex dev locally).",
          "For Vercel Preview builds, configure CONVEX_DEPLOY_KEY or run npx convex deploy --cmd 'pnpm build' as the build command.",
          "Retry once the deployment completes.",
        ],
        technicalDetail: detail,
      };

    case "unknown":
    default:
      return {
        code: "unknown",
        title: "Could not reach your Pilot workspace",
        summary:
          "An unexpected error occurred while connecting to your account backend. Your files are safe — please try again.",
        steps: [
          "Click Retry below to re-check your workspace connection.",
          "If this persists on a preview deployment, verify that CONVEX_URL, NEXT_PUBLIC_CONVEX_URL, Clerk JWT templates, and Convex functions are configured and deployed.",
        ],
        technicalDetail: detail,
      };
  }
}

function extractRawErrorText(error: unknown): string {
  if (error instanceof Error) {
    const parts: string[] = [error.message];
    const record = error as unknown as Record<string, unknown>;
    if (typeof record.status === "number") {
      parts.push(`status ${record.status}`);
    }
    if (Array.isArray(record.errors)) {
      for (const item of record.errors) {
        if (item && typeof item === "object") {
          const entry = item as Record<string, unknown>;
          if (typeof entry.longMessage === "string") {
            parts.push(entry.longMessage);
          } else if (typeof entry.message === "string") {
            parts.push(entry.message);
          }
          if (typeof entry.code === "string") {
            parts.push(entry.code);
          }
        }
      }
    }
    return parts.join(" — ");
  }

  if (typeof error === "string") {
    return error;
  }

  if (error && typeof error === "object") {
    const record = error as Record<string, unknown>;
    if (typeof record.message === "string") {
      return record.message;
    }
  }

  return "";
}

export function classifyBackendError(error: unknown): BackendDiagnostic {
  if (error instanceof BackendConfigError) {
    return error.diagnostic;
  }

  const rawText = extractRawErrorText(error);
  const lower = rawText.toLowerCase();

  if (
    lower.includes("missing convex deployment url") ||
    lower.includes("invalid convex deployment url") ||
    lower.includes("could not find convex client") ||
    lower.includes("next_public_convex_url") ||
    (lower.includes("invalid url") && lower.includes("convex"))
  ) {
    return getBackendDiagnostic("missing_convex_url", rawText || undefined);
  }

  if (
    lower.includes("missing clerk convex jwt template") ||
    lower.includes("missing clerk convex jwt token") ||
    lower.includes("no jwt template exists") ||
    lower.includes("jwt template") ||
    (lower.includes("template") &&
      (lower.includes("convex") ||
        lower.includes("404") ||
        lower.includes("not found")))
  ) {
    return getBackendDiagnostic(
      "missing_clerk_jwt_template",
      rawText || undefined,
    );
  }

  if (
    lower.includes("could not find public function") ||
    lower.includes("could not find function") ||
    lower.includes("not a valid convex function")
  ) {
    return getBackendDiagnostic(
      "convex_function_missing",
      rawText || undefined,
    );
  }

  if (
    lower.includes("unauthorized") ||
    lower.includes("unauthenticated") ||
    lower.includes("failed to authenticate") ||
    lower.includes("no auth provider found") ||
    lower.includes("clerk_jwt_issuer_domain") ||
    lower.includes("could not verify token") ||
    lower.includes("invalid jwt") ||
    lower.includes("jwt expired") ||
    lower.includes("issuer")
  ) {
    return getBackendDiagnostic("convex_auth_rejected", rawText || undefined);
  }

  return getBackendDiagnostic("unknown", rawText || undefined);
}
