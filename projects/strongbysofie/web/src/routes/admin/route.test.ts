// @vitest-environment jsdom
import type { FunctionReturnType } from "convex/server";
import { isRedirect } from "@tanstack/react-router";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { expect, test, vi } from "vitest";

import type { AppQueryClient } from "@/lib/query-client";
import { Route } from "@/routes/admin/route";
import { stubQueryClientResource } from "@/test/stubQueryClient";

type Profile = FunctionReturnType<typeof api.profile.get>;

/** A query client whose `profile.get` answers `profile`. */
function guardWith(profile: Profile) {
  const queryFn = vi.fn<() => Promise<Profile>>(async () => profile);
  return Object.assign(stubQueryClientResource(queryFn), { queryFn });
}

/** What the loader hands the layout: the `profile.get` handle. */
type GuardHandles = { me: object };

// @ts-expect-error — stub loader opts are the fields this route reads
const loader: (opts: {
  context: { queryClient: AppQueryClient };
  location: { href: string };
}) => Promise<GuardHandles> = Route.options.loader;

async function redirectOf(run: () => Promise<GuardHandles>) {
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

const SIGNED_IN = {
  email: "deltagare@example.com",
  emailVerified: false,
  isAdmin: false,
  locale: "sv",
  name: "Deltagare",
  timeZone: "Europe/Stockholm",
} as const satisfies Profile;

test("a signed-in account passes the guard, admin or not (the layout tells non-admins)", async () => {
  await using guard = guardWith(SIGNED_IN);

  await expect(
    loader({ context: { queryClient: guard.queryClient }, location: { href: "/admin" } }),
  ).resolves.toMatchObject({ me: expect.anything() });
  expect(guard.queryFn).toHaveBeenCalledOnce();
});

test("signed out, the admin pages send the visitor to login with a return path", async () => {
  await using guard = guardWith(null);

  const redirect = await redirectOf(() =>
    loader({
      context: { queryClient: guard.queryClient },
      location: { href: "/admin/courses/new" },
    }),
  );

  expect(redirect).toMatchObject({
    replace: true,
    search: { redirect: "/admin/courses/new" },
    to: "/auth/login",
  });
});

test("the way back leaves the language to the login page, where it may be changed", async () => {
  await using guard = guardWith(null);

  const redirect = await redirectOf(() =>
    loader({
      context: { queryClient: guard.queryClient },
      location: { href: "/admin/courses?lang=en&view=past" },
    }),
  );

  expect(redirect.search).toEqual({ redirect: "/admin/courses?view=past" });
});

test("turned away, the browser forgets what was typed into forms", async () => {
  await using guard = guardWith(null);
  sessionStorage.setItem("form-draft:course:new", "{}");

  await redirectOf(() =>
    loader({ context: { queryClient: guard.queryClient }, location: { href: "/admin" } }),
  );

  expect(sessionStorage.getItem("form-draft:course:new")).toBeNull();
});
