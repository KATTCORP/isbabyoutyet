import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { expect, test, vi } from "vitest";

import { calendarFileRoute, googleCalendarRoute } from "@/lib/calendar-routes";
import type { ReadPublicCourse } from "@/lib/calendar-routes";

const SITE = "https://strongbysofie.se";

function placeholder(slug: string): PublicCourse {
  const course = PLACEHOLDER_COURSES.find((candidate) => candidate.slug === slug);
  if (!course) {
    throw new Error(`no placeholder ${slug}`);
  }
  return course;
}

const MAMMA = placeholder("mammatraning-var-2027");

/** The backend's lookup: the course by its id, current slug or an old one; drafts are `null`. */
function readByRef(course: PublicCourse | null) {
  return vi.fn<ReadPublicCourse>(async (_query, args) =>
    course !== null && [course.id, course.slug, "mammatraning-2027"].includes(args.ref)
      ? course
      : null,
  );
}

function fileRoute(opts: { read: ReadPublicCourse; ref: string; search: string }) {
  return calendarFileRoute(opts.read, {
    now: new Date("2026-12-15T09:30:00Z"),
    ref: opts.ref,
    request: new Request(`${SITE}/calendar/${opts.ref}.ics${opts.search}`),
    siteUrl: SITE,
    visitorLocale: "sv",
  });
}

function googleRoute(opts: { read: ReadPublicCourse; ref: string; search: string }) {
  return googleCalendarRoute(opts.read, {
    ref: opts.ref,
    request: new Request(`${SITE}/calendar/${opts.ref}/google/thu${opts.search}`),
    sessionId: "thu",
    siteUrl: SITE,
    visitorLocale: "sv",
  });
}

test("the calendar file answers at the current slug", async () => {
  const read = readByRef(MAMMA);

  const response = await fileRoute({ read, ref: MAMMA.slug, search: "?sessions=thu&lang=en" });

  expect(read.mock.calls[0]?.[1]).toStrictEqual({ ref: MAMMA.slug });
  expect(response.status).toBe(200);
  expect(await response.text()).toContain("UID:placeholder-mamma-spring-thu@strongbysofie");
});

test("the calendar file by an old slug redirects for good to the current slug, the query kept", async () => {
  const response = await fileRoute({
    read: readByRef(MAMMA),
    ref: "mammatraning-2027",
    search: "?sessions=thu&lang=en",
  });

  expect(response.status).toBe(308);
  expect(response.headers.get("location")).toBe(
    "/calendar/mammatraning-var-2027.ics?sessions=thu&lang=en",
  );
  expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
});

test("the calendar file by id is the file itself: a subscription to it isn't redirected on every refresh", async () => {
  const response = await fileRoute({
    read: readByRef(MAMMA),
    ref: MAMMA.id,
    search: "?sessions=thu&lang=en",
  });

  expect(response.status).toBe(200);
  const ics = await response.text();
  expect(ics).toContain("UID:placeholder-mamma-spring-thu@strongbysofie");
  // `?sessions=thu` drops Tuesday; `?lang=en` is English.
  expect(ics).not.toContain("placeholder-mamma-spring-tue@strongbysofie");
  expect(ics).toContain(String.raw`SUMMARY:Postnatal training\, spring – Strong by Sofie`);
});

test("a Google Calendar link answers at the current slug, and redirects from the id or an old slug", async () => {
  const current = await googleRoute({ read: readByRef(MAMMA), ref: MAMMA.slug, search: "" });
  expect(current.status).toBe(302);
  expect(current.headers.get("location")).toMatch(/^https:\/\/calendar\.google\.com\//);

  for (const ref of [MAMMA.id, "mammatraning-2027"]) {
    const moved = await googleRoute({ read: readByRef(MAMMA), ref, search: "?lang=sv" });
    expect(moved.status).toBe(308);
    expect(moved.headers.get("location")).toBe(
      "/calendar/mammatraning-var-2027/google/thu?lang=sv",
    );
  }
});

test("a draft, deleted or unknown course is 404 by any address", async () => {
  for (const ref of [MAMMA.id, MAMMA.slug, "mammatraning-2027"]) {
    const read = readByRef(null);
    expect((await fileRoute({ read, ref, search: "" })).status).toBe(404);
    expect((await googleRoute({ read, ref, search: "" })).status).toBe(404);
  }
});
