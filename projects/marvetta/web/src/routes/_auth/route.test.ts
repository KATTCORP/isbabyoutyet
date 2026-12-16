import type { FunctionReturnType } from "convex/server";
import { isRedirect } from "@tanstack/react-router";
import { api } from "@marvetta/backend/convex/_generated/api";
import { expect, test, vi } from "vitest";

import type { AppQueryClient } from "@/lib/query-client";
import { Route } from "@/routes/_auth/route";
import { stubQueryClientResource } from "@/test/stubQueryClient";

type Profile = FunctionReturnType<typeof api.profile.get>;

/** A query client whose `profile.get` answers `profile`. */
function guardWith(profile: Profile) {
  const queryFn = vi.fn<() => Promise<Profile>>(async () => profile);
  return Object.assign(stubQueryClientResource(queryFn), { queryFn });
}

// @ts-expect-error — stub loader opts are the fields this route reads
const loader: (opts: {
  context: { queryClient: AppQueryClient };
  location: { href: string };
}) => Promise<void> = Route.options.loader;

async function redirectOf(run: () => Promise<void>) {
  try {
    await run();
  } catch (error) {
    if (isRedirect(error)) {
      return error.options;
    }
    throw error;
  }
  return expect.unreachable("expected a redirect");
}

test("a signed-in coach passes the guard", async () => {
  await using guard = guardWith({
    email: "sophie@example.com",
    emailVerified: false,
    locale: "sv",
    name: "Sophie",
    timeZone: "Europe/Stockholm",
  });

  await expect(
    loader({ context: { queryClient: guard.queryClient }, location: { href: "/studio" } }),
  ).resolves.toBeUndefined();
  expect(guard.queryFn).toHaveBeenCalledOnce();
});

test("signed out, the studio sends the visitor to login with a return path", async () => {
  await using guard = guardWith(null);

  const redirect = await redirectOf(() =>
    loader({ context: { queryClient: guard.queryClient }, location: { href: "/studio" } }),
  );

  expect(redirect).toMatchObject({
    replace: true,
    search: { redirect: "/studio" },
    to: "/auth/login",
  });
});

test("signed-in pages are never cached or indexed", () => {
  const headers = Route.options.headers;
  if (!headers) {
    throw new Error("expected the guard to set headers");
  }

  // @ts-expect-error — the guard's headers read nothing from their options
  expect(headers({})).toEqual({
    "Cache-Control": "private, no-store, no-cache, max-age=0, must-revalidate",
    "X-Robots-Tag": "noindex, nofollow",
  });
});
