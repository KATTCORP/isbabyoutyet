import { isNotFound, isRedirect } from "@tanstack/react-router";
import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import { expect, test, vi } from "vitest";

import type { AppQueryClient } from "@/lib/query-client";
import { Route } from "@/routes/book/$slug";
import { stubQueryClientResource } from "@/test/stubQueryClient";

// @ts-expect-error — stub loader opts are the fields this route reads
const loader: (opts: {
  context: { queryClient: AppQueryClient };
  location: { searchStr: string };
  params: { slug: string };
}) => Promise<object> = Route.options.loader;

// @ts-expect-error — the head reads only what the loader returned
const head: (opts: { loaderData: object | undefined }) => { meta: ReadonlyArray<object> } =
  Route.options.head;

/** What the stub query client asks for each Convex read. */
type QueryRunner = Parameters<typeof stubQueryClientResource>[0];

const COURSE = PLACEHOLDER_COURSES[0];

test("a course's booking page loads it by its current slug", async () => {
  const queryFn = vi.fn<QueryRunner>(async () => COURSE ?? null);
  await using client = stubQueryClientResource(queryFn);

  await expect(
    loader({
      context: { queryClient: client.queryClient },
      location: { searchStr: "" },
      params: { slug: "mammatraning-var-2027" },
    }),
  ).resolves.toMatchObject({ course: expect.anything() });
  expect(queryFn.mock.calls[0]?.[1]).toStrictEqual({ ref: "mammatraning-var-2027" });
});

test("the course's id or an old slug redirects for good to its current slug, the query kept", async () => {
  for (const ref of [COURSE?.id ?? "", "mammatraning-var-2026"]) {
    const queryFn = vi.fn<QueryRunner>(async () => COURSE ?? null);
    await using client = stubQueryClientResource(queryFn);

    await expect(
      loader({
        context: { queryClient: client.queryClient },
        location: { searchStr: "?lang=en&utm=mail" },
        params: { slug: ref },
      }),
    ).rejects.toSatisfy(
      (thrown) =>
        isRedirect(thrown) &&
        thrown.status === 308 &&
        thrown.headers.get("location") === "/book/mammatraning-var-2027?lang=en&utm=mail",
    );
    expect(queryFn.mock.calls[0]?.[1]).toStrictEqual({ ref });
  }
});

test("a draft, deleted or unknown course is not found by any address, from the loader", async () => {
  for (const ref of ["utkast", "k57draftid"]) {
    await using client = stubQueryClientResource(async () => null);

    await expect(
      loader({
        context: { queryClient: client.queryClient },
        location: { searchStr: "" },
        params: { slug: ref },
      }),
    ).rejects.toSatisfy((error) => isNotFound(error));
  }
});

test("the booking page asks search engines to leave it out, and shares the course's own image", async () => {
  await using client = stubQueryClientResource(async () => COURSE ?? null);
  const loaderData = await loader({
    context: { queryClient: client.queryClient },
    location: { searchStr: "" },
    params: { slug: "mammatraning-var-2027" },
  });

  const meta = head({ loaderData }).meta;
  expect(meta).toContainEqual({ content: "noindex, nofollow", name: "robots" });
  expect(meta).toContainEqual({
    content: expect.stringMatching(
      /^https:\/\/example\.test\/og\/course\/mammatraning-var-2027\/sv-[0-9a-z]+$/,
    ),
    property: "og:image",
  });
  expect(meta).toContainEqual({
    content: "Mammaträning vår · Strong by Sofie",
    property: "og:title",
  });
  // Before it has loaded, the page's own tags still say so.
  expect(head({ loaderData: undefined }).meta).toContainEqual({
    content: "noindex, nofollow",
    name: "robots",
  });
});
