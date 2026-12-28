import { describe, expect, it } from "vitest";

import {
  BackendConfigError,
  classifyBackendError,
  isValidConvexUrl,
  sanitizeErrorDetail,
} from "./backend-diagnostics";

describe("isValidConvexUrl", () => {
  it("accepts valid http and https URLs", () => {
    expect(isValidConvexUrl("https://happy-otter-123.convex.cloud")).toBe(true);
    expect(isValidConvexUrl("http://127.0.0.1:3210")).toBe(true);
  });

  it("rejects empty, malformed, and non-http URLs", () => {
    expect(isValidConvexUrl(undefined)).toBe(false);
    expect(isValidConvexUrl("")).toBe(false);
    expect(isValidConvexUrl("   ")).toBe(false);
    expect(isValidConvexUrl("not-a-url")).toBe(false);
    expect(isValidConvexUrl("javascript:alert(1)")).toBe(false);
  });
});

describe("sanitizeErrorDetail", () => {
  it("redacts bearer tokens, JWTs, and secret keys", () => {
    const raw =
      "Auth failed with Bearer abc123.def and eyJhbGciOiJIUzI1NiJ9.payload.sig and sk_live_1234567890";
    const sanitized = sanitizeErrorDetail(raw);

    expect(sanitized).toContain("Bearer [redacted]");
    expect(sanitized).toContain("[jwt]");
    expect(sanitized).toContain("[redacted_key]");
    expect(sanitized).not.toContain("abc123.def");
    expect(sanitized).not.toContain("eyJhbGciOiJIUzI1NiJ9");
    expect(sanitized).not.toContain("sk_live_1234567890");
  });

  it("caps overly long error messages", () => {
    const sanitized = sanitizeErrorDetail("a".repeat(400));
    expect(sanitized.length).toBeLessThanOrEqual(240);
    expect(sanitized.endsWith("…")).toBe(true);
  });
});

describe("classifyBackendError", () => {
  it("returns diagnostic directly from BackendConfigError", () => {
    const err = new BackendConfigError(
      "missing_convex_url",
      "CONVEX_URL is unset",
    );
    const result = classifyBackendError(err);

    expect(result.code).toBe("missing_convex_url");
    expect(result.technicalDetail).toBe("CONVEX_URL is unset");
  });

  it("classifies missing Convex URL and missing Convex client errors", () => {
    expect(
      classifyBackendError(
        new Error(
          "Missing Convex deployment URL. Set CONVEX_URL in your environment.",
        ),
      ).code,
    ).toBe("missing_convex_url");

    expect(
      classifyBackendError(
        new Error(
          "Could not find Convex client! Make sure you call useQuery inside ConvexProvider.",
        ),
      ).code,
    ).toBe("missing_convex_url");
  });

  it("classifies missing Clerk convex JWT template errors including 404 API shape", () => {
    expect(
      classifyBackendError(
        new Error("Missing Clerk Convex JWT token. Configure 'convex'."),
      ).code,
    ).toBe("missing_clerk_jwt_template");

    const clerk404 = Object.assign(new Error("Not Found"), {
      status: 404,
      errors: [
        {
          code: "resource_not_found",
          longMessage: "No JWT template exists with name: convex",
        },
      ],
    });
    expect(classifyBackendError(clerk404).code).toBe(
      "missing_clerk_jwt_template",
    );
  });

  it("classifies missing Convex functions", () => {
    expect(
      classifyBackendError(
        new Error(
          "[CONVEX Q(folders:getRootFolder)] Could not find public function for 'folders:getRootFolder'. Did you forget to run npx convex dev or deploy?",
        ),
      ).code,
    ).toBe("convex_function_missing");
  });

  it("classifies Convex auth rejections", () => {
    expect(classifyBackendError(new Error("Unauthorized")).code).toBe(
      "convex_auth_rejected",
    );
    expect(
      classifyBackendError(
        new Error("No auth provider found matching the given token issuer"),
      ).code,
    ).toBe("convex_auth_rejected");
  });

  it("falls back to unknown with sanitized detail", () => {
    const result = classifyBackendError(
      new Error("Socket hang up with Bearer secret_token_value"),
    );

    expect(result.code).toBe("unknown");
    expect(result.technicalDetail).toContain("Bearer [redacted]");
    expect(result.technicalDetail).not.toContain("secret_token_value");
  });
});
