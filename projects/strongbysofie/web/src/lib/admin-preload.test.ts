// @vitest-environment jsdom
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { createMemoryHistory } from "@tanstack/react-router";
import type { FunctionReturnType } from "convex/server";
import { getFunctionName } from "convex/server";
import { expect, test } from "vitest";

import { getRouter } from "@/router";
import { stubQueryClientResource } from "@/test/stubQueryClient";

const SOFIE = {
  email: "sofie@example.com",
  emailVerified: true,
  isAdmin: true,
  locale: "sv",
  name: "Sofie",
  timeZone: "Europe/Stockholm",
} as const satisfies FunctionReturnType<typeof api.profile.get>;

/** The queries that answer what participants wrote about their health. */
const HEALTH_QUERIES = [api.bookings.byReference, api.bookings.listForCourse].map((query) =>
  getFunctionName(query),
);

/** The app's own router and routes, with a list of the queries they ask for. */
function recordingRouter() {
  const asked: Array<string> = [];
  const stub = stubQueryClientResource(async (query) => {
    const name = getFunctionName(query);
    asked.push(name);
    return name === getFunctionName(api.profile.get) ? SOFIE : null;
  });
  const router = getRouter();
  router.update({
    context: { ...router.options.context, queryClient: stub.queryClient },
    history: createMemoryHistory({ initialEntries: ["/admin"] }),
  });
  return Object.assign(stub, { asked, router });
}

test("preloading any admin page, as a link in view does, fetches nobody's health notes", async () => {
  await using env = recordingRouter();
  const pages = Object.keys(env.router.routesByPath).filter((path) => path.startsWith("/admin"));
  expect(pages).toContain("/admin/courses/$courseId");
  expect(pages).toContain("/admin/bookings/$reference");

  for (const path of pages) {
    await env.router.preloadRoute({ to: path.replaceAll(/\$\w+/g, "NA2222") });
  }

  // The lists were preloaded, so preloading did run.
  expect(env.asked).toContain(getFunctionName(api.bookings.listAll));
  expect(env.asked.filter((name) => HEALTH_QUERIES.includes(name))).toEqual([]);

  // Opening the pages is what fetches them.
  await env.router.navigate({ params: { reference: "NA2222" }, to: "/admin/bookings/$reference" });
  await env.router.navigate({ params: { courseId: "NA2222" }, to: "/admin/courses/$courseId" });
  expect(env.asked.filter((name) => HEALTH_QUERIES.includes(name))).toEqual(HEALTH_QUERIES);
});
