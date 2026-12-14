// @vitest-environment jsdom
import type { FunctionReturnType } from "convex/server";
import { ConvexReactClient } from "convex/react";
import { expect, test, vi } from "vitest";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { makeResource } from "@strongbysofie/backend/convex/test.resource";
import { TIME_ZONE_HINT_HEADER } from "@strongbysofie/backend/src/timeZone";

import { authErrorMessage, getBrowserAuthHeaders, signUpThenGo } from "@/lib/auth-client";
import { m } from "@/paraglide/messages";
import { stubQueryClientResource } from "@/test/stubQueryClient";

type Profile = NonNullable<FunctionReturnType<typeof api.profile.get>>;

const SOFIE = {
  email: "sofie@example.com",
  emailVerified: false,
  isAdmin: false,
  locale: "sv",
  name: "Sofie",
  timeZone: "Europe/Stockholm",
} as const satisfies Profile;

/** Answers every `fetch` with `response` and records each request, until disposed. */
function stubFetch(response: () => Response) {
  const fetchMock = vi.fn<typeof fetch>(async () => response());
  vi.stubGlobal("fetch", fetchMock);
  return makeResource({ fetchMock }, () => {
    vi.unstubAllGlobals();
  });
}

test("known Better Auth errors read as catalog messages; others get the fallback", () => {
  const fallback = "fallback";
  expect(
    authErrorMessage({ error: { code: "INVALID_EMAIL_OR_PASSWORD", status: 401 }, fallback }),
  ).toBe(m.auth_error_credentials());
  expect(
    authErrorMessage({
      error: { code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL", status: 422 },
      fallback,
    }),
  ).toBe(m.auth_error_email_taken());
  expect(authErrorMessage({ error: { status: 429 }, fallback })).toBe(m.auth_error_rate_limited());
  expect(authErrorMessage({ error: { code: "SOMETHING_ELSE", status: 500 }, fallback })).toBe(
    fallback,
  );
  expect(authErrorMessage({ error: { status: 500 }, fallback })).toBe(fallback);
});

test("auth requests carry the browser's time zone", () => {
  expect(getBrowserAuthHeaders()).toStrictEqual({
    [TIME_ZONE_HINT_HEADER]: expect.any(String),
  });
});

test("sign-up posts the account and reports a taken email", async () => {
  using stub = stubFetch(() =>
    Response.json(
      { code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL", message: "User already exists." },
      { status: 422 },
    ),
  );
  await using clients = stubQueryClientResource(async () => SOFIE);
  const navigate = vi.fn<() => void>();

  await expect(
    signUpThenGo(
      { email: "sofie@example.com", name: "Sofie", password: "password123" },
      {
        convexClient: new ConvexReactClient("https://example.invalid"),
        navigate,
        queryClient: clients.queryClient,
      },
    ),
  ).rejects.toThrow(m.auth_error_email_taken());

  expect(stub.fetchMock).toHaveBeenCalledOnce();
  const [url, init] = stub.fetchMock.mock.calls[0] ?? [];
  expect(String(url)).toBe("https://example.test/api/auth/sign-up/email");
  expect(JSON.parse(String(init?.body))).toStrictEqual({
    email: "sofie@example.com",
    name: "Sofie",
    password: "password123",
  });
  expect(navigate).not.toHaveBeenCalled();
});
