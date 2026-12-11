import { afterEach, expect, test, vi } from "vitest";
import { api, ApiError } from "./api";

afterEach(() => vi.unstubAllGlobals());

test("api() turns an error response into an ApiError with its code", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({ status: 409, code: "conflict", detail: "Already there" }, { status: 409 }),
    ),
  );

  const err = await api("/api/admin/links", { method: "POST", body: {} }).catch((e) => e);

  expect(err).toBeInstanceOf(ApiError);
  expect(err).toMatchObject({ status: 409, code: "conflict", message: "Already there" });
});
