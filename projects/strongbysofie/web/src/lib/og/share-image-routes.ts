/**
 * The share image routes' answers, with the courses read through a seam (a
 * `ConvexHttpClient`'s `query` in the routes, a stub in tests) and the
 * drawing too (`renderShareImage` in the routes).
 *
 * `/og/home/<version>` and `/og/course/<ref>/<version>` draw the image when
 * `<version>` is the current checksum (`share-courses.ts`), cached for good,
 * and otherwise answer `307` to the address that is: the fixed addresses
 * (`/og`, `/og/course/<slug>`, which pass a bare language), an old page's
 * address, or a bare `/og/home/sv`, all get today's picture.
 */
import { api } from "@strongbysofie/backend/convex/_generated/api";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { stockholmDate } from "@strongbysofie/backend/src/timeZone";
import type { ReactElement } from "react";

import type { ReadPublicCourse } from "@/lib/calendar-routes";
import { courseShareElement, homeShareElement } from "@/lib/og/og-image";
import {
  courseShareCard,
  courseShareImagePath,
  homeShareCard,
  homeShareImagePath,
  shareImageLocale,
  shareImageVersion,
} from "@/lib/og/share-courses";

/** Runs `courses.listPublic`: `client.query.bind(client)` of a `ConvexHttpClient`. */
export type ReadPublicCourses = (
  query: typeof api.courses.listPublic,
  args: Record<string, never>,
) => Promise<ReadonlyArray<PublicCourse>>;

/** Draws an image's element as PNG bytes (`renderShareImage`). */
export type DrawShareImage = (element: ReactElement) => Promise<Uint8Array>;

/** What every share image route is asked. */
type ShareImageRequest = {
  readonly draw: DrawShareImage;
  /** Decides which courses are over. */
  readonly now: number;
  /**
   * The request's query (`?r=x`), or `""`. A checksum address is the same
   * image whatever the query, so one with a query redirects to it without,
   * rather than being drawn and cached again under another key.
   */
  readonly query: string;
  /** The version the address names: `sv-1x2y3z`, or a bare `sv`. */
  readonly version: string;
};

function notFound() {
  return new Response(null, { status: 404 });
}

/** Temporary, and never cached (`cdn-cache.ts`): the current version changes with the courses. */
function redirectTo(path: string) {
  return new Response(null, { headers: { Location: path }, status: 307 });
}

async function png(draw: DrawShareImage, element: ReactElement) {
  return new Response(new Uint8Array(await draw(element)), {
    headers: { "Content-Type": "image/png" },
  });
}

/** `/og/home/<version>`: the home page's image, or a redirect to its current address. */
export async function homeShareImageRoute(read: ReadPublicCourses, route: ShareImageRequest) {
  const locale = shareImageLocale(route.version);
  if (locale === null) {
    return notFound();
  }
  const courses = await read(api.courses.listPublic, {});
  const card = homeShareCard(courses, { locale, today: stockholmDate(route.now) });
  if (shareImageVersion(card) !== route.version || route.query !== "") {
    return redirectTo(homeShareImagePath(card));
  }
  return await png(route.draw, homeShareElement(card));
}

/**
 * `/og/course/<ref>/<version>`: a course's image, or a redirect to its
 * current address (its current slug and version). `<ref>` may be the
 * course's id or an old slug, as for its booking page. `404` for a draft or
 * an unknown course.
 */
export async function courseShareImageRoute(
  read: ReadPublicCourse,
  route: ShareImageRequest & { readonly ref: string },
) {
  const locale = shareImageLocale(route.version);
  if (locale === null) {
    return notFound();
  }
  const course = await read(api.courses.getPublicByRef, { ref: route.ref });
  if (course === null) {
    return notFound();
  }
  const card = courseShareCard(course, { locale, today: stockholmDate(route.now) });
  if (
    course.slug !== route.ref ||
    shareImageVersion(card) !== route.version ||
    route.query !== ""
  ) {
    return redirectTo(courseShareImagePath(course.slug, card));
  }
  return await png(route.draw, courseShareElement(card));
}
