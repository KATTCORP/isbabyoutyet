import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import { expect, test, vi } from "vitest";
import { z } from "zod";

import { Route as FixedHome } from "@/routes/og";
import { Route as FixedCourse } from "@/routes/og/course.$slug";
import { Route as CourseImage } from "@/routes/og/course.$slug.$version";
import { Route as HomeImage } from "@/routes/og/home.$version";
import { Route as Preview } from "@/routes/og/preview";

/** What the share image routes' handlers read. */
type HandlerOpts = { params: Record<string, string>; request: Request };
type Handler = (opts: HandlerOpts) => Promise<Response>;

// @ts-expect-error — the handlers read only the request and the params
const fixedHome: Handler = FixedHome.options.server.handlers.GET;
// @ts-expect-error — as above
const fixedCourse: Handler = FixedCourse.options.server.handlers.GET;
// @ts-expect-error — as above
const courseImage: Handler = CourseImage.options.server.handlers.GET;
// @ts-expect-error — as above
const homeImage: Handler = HomeImage.options.server.handlers.GET;
// @ts-expect-error — as above
const preview: Handler = Preview.options.server.handlers.GET;

/** The body `ConvexHttpClient` posts for a query. */
const convexQuerySchema = z.object({
  args: z.array(z.object({ ref: z.string().optional() })),
  path: z.string(),
});

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/**
 * Convex over HTTP (`ConvexHttpClient`), stubbed: `courses.listPublic`
 * answers the placeholder courses, `courses.getPublicByRef` the one its ref
 * names by slug.
 */
function stubConvex() {
  const convex = vi.fn<typeof fetch>(async (_input, init) => {
    const body = convexQuerySchema.parse(JSON.parse(String(init?.body)));
    const ref = body.args[0]?.ref;
    const value =
      body.path === "courses:listPublic"
        ? PLACEHOLDER_COURSES
        : (PLACEHOLDER_COURSES.find((course) => course.slug === ref) ?? null);
    return Response.json({ logLines: [], status: "success", value });
  });
  vi.stubGlobal("fetch", convex);
  const restore: Disposable = { [Symbol.dispose]: () => vi.unstubAllGlobals() };
  return restore;
}

function get(path: string, params: Record<string, string> = {}): HandlerOpts {
  return { params, request: new Request(`https://example.test${path}`) };
}

test("the fixed addresses redirect to the current image, which is drawn there", async () => {
  using _convex = stubConvex();

  const home = await fixedHome(get("/og"));
  expect(home.status).toBe(307);
  const homeVersion = home.headers.get("location")?.split("/").at(-1) ?? "";
  expect(homeVersion).toMatch(/^sv-[0-9a-z]+$/);
  const english = await fixedHome(get("/og?lang=en"));
  expect(english.headers.get("location")).toMatch(/^\/og\/home\/en-[0-9a-z]+$/);

  const drawn = await homeImage(get(`/og/home/${homeVersion}`, { version: homeVersion }));
  expect(drawn.status).toBe(200);
  expect(Array.from(new Uint8Array(await drawn.arrayBuffer()).subarray(0, 8))).toEqual(
    PNG_SIGNATURE,
  );

  const course = await fixedCourse(
    get("/og/course/mammatraning-var-2027", { slug: "mammatraning-var-2027" }),
  );
  expect(course.status).toBe(307);
  const courseLocation = course.headers.get("location") ?? "";
  expect(courseLocation).toMatch(/^\/og\/course\/mammatraning-var-2027\/sv-[0-9a-z]+$/);
  const courseDrawn = await courseImage(
    get(courseLocation, {
      slug: "mammatraning-var-2027",
      version: courseLocation.split("/").at(-1) ?? "",
    }),
  );
  expect(courseDrawn.status).toBe(200);
  expect(courseDrawn.headers.get("content-type")).toBe("image/png");
});

test("the preview draws made-up courses in every state, and nothing it doesn't know", async () => {
  for (const path of [
    "/og/preview",
    "/og/preview?courses=0&lang=en",
    "/og/preview?course=tjejpasset-kvall-2027",
  ]) {
    const response = await preview(get(path));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
  }
  for (const path of ["/og/preview?course=nope", "/og/preview?courses=99", "/og/preview?lang=de"]) {
    expect((await preview(get(path))).status).toBe(404);
  }
});
