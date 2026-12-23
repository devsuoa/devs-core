import { api, ApiError } from "./api";
import type { WrappedData, WrappedLookupResult } from "./wrappedTypes";

/**
 * Fetch a member's Wrapped by the email typed into the form. The email isn't verified (see
 * kb/wrapped.md). Never throws.
 */
export async function fetchWrapped(email: string): Promise<WrappedLookupResult> {
  try {
    const data = await api<WrappedData>("/api/wrapped", {
      method: "POST",
      body: { email: email.trim() },
    });
    return { status: "ok", data };
  } catch (err) {
    if (err instanceof ApiError && err.status === 429) return { status: "rate_limited" };
    if (err instanceof ApiError && err.code === "member_not_found") return { status: "not_found" };
    return { status: "error" };
  }
}
