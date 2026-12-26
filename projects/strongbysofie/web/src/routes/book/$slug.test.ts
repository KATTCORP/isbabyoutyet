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
const head: (opts: { loaderData: object | undefined }) => {
  links: ReadonlyArray<object> | undefined;
  meta: ReadonlyArray<object>;
  scripts: ReadonlyArray<object> | undefined;
} = Route.options.head;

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

type HeadInput = { slug: string; today: string };

/** The route's own loader and head, on a day, for the course at an address. */
async function headOf(input: HeadInput) {
  vi.useFakeTimers({ now: new Date(`${input.today}T12:00:00Z`), toFake: ["Date"] });
  using _time = {
    [Symbol.dispose]: () => {
      vi.useRealTimers();
    },
  } satisfies Disposable;
  await using client = stubQueryClientResource(
    async () => PLACEHOLDER_COURSES.find((course) => course.slug === input.slug) ?? null,
  );
  return head({
    loaderData: await loader({
      context: { queryClient: client.queryClient },
      location: { searchStr: "?utm_source=mail" },
      params: { slug: input.slug },
    }),
  });
}

test("search engines may list a course, under its own address, with its own words and image", async () => {
  const page = await headOf({ slug: "mammatraning-var-2027", today: "2026-12-26" });

  expect(page.meta).toContainEqual({ content: "max-image-preview:large", name: "robots" });
  expect(page.meta).toContainEqual({ title: "Mammaträning vår i Malmö · Strong by Sofie" });
  expect(page.meta).toContainEqual({
    content: expect.stringMatching(
      /^https:\/\/example\.test\/og\/course\/mammatraning-var-2027\/sv-[0-9a-z]+$/,
    ),
    property: "og:image",
  });
  expect(page.links).toContainEqual({
    href: "https://example.test/book/mammatraning-var-2027",
    rel: "canonical",
  });
  expect(page.scripts).toHaveLength(1);
});

test("a course that is over stays out of search results, but keeps its structured data", async () => {
  const page = await headOf({ slug: "mammatraning-host-2026", today: "2026-12-26" });

  expect(page.meta).toContainEqual({ content: "noindex, follow", name: "robots" });
  expect(page.scripts).toHaveLength(1);
});

test("a page that found no course asks search engines to leave it out", () => {
  expect(head({ loaderData: undefined }).meta).toEqual([
    { content: "noindex, nofollow", name: "robots" },
  ]);
});
