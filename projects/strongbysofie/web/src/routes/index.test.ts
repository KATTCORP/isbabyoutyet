import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { expect, test } from "vitest";

import type { AppQueryClient } from "@/lib/query-client";
import { Route } from "@/routes/index";
import { stubQueryClientResource } from "@/test/stubQueryClient";

// @ts-expect-error — stub loader opts are the fields this route reads
const loader: (opts: { context: { queryClient: AppQueryClient } }) => Promise<object> =
  Route.options.loader;

/** What the route's head gives the router. */
type HomeRouteHead = {
  links: ReadonlyArray<object>;
  meta: ReadonlyArray<object>;
  scripts: ReadonlyArray<{ children: string }>;
};

// @ts-expect-error — the head reads only what the loader returned
const head: (opts: { loaderData: object }) => HomeRouteHead = Route.options.head;

async function headWith(courses: ReadonlyArray<PublicCourse>) {
  await using client = stubQueryClientResource(async () => courses);
  return head({ loaderData: await loader({ context: { queryClient: client.queryClient } }) });
}

test("search engines may list the home page, under its bare address, with the courses' image", async () => {
  const page = await headWith(PLACEHOLDER_COURSES);

  expect(page.links).toContainEqual({ href: "https://example.test/", rel: "canonical" });
  expect(page.meta).toContainEqual({ content: "max-image-preview:large", name: "robots" });
  expect(page.meta).toContainEqual({
    title: "Mammaträning och thaiboxning för tjejer i Malmö · Strong by Sofie",
  });
  expect(page.meta).toContainEqual({
    content: expect.stringMatching(/^https:\/\/example\.test\/og\/home\/sv-[0-9a-z]+$/),
    property: "og:image",
  });
  expect(page.scripts).toHaveLength(1);
});

test("its description promises no booking, which there may be none of", async () => {
  const page = await headWith([]);

  expect(page.meta).toContainEqual({
    content:
      "Mammaträning med bebis och thaiboxning för tjejer på Malmö Muay Thai. Styrka, kondition och teknik tillsammans med Sofie. Kom som du är!",
    name: "description",
  });
});
