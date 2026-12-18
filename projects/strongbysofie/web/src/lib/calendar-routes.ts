import { api } from "@strongbysofie/backend/convex/_generated/api";
import { calendarFilePath, googleCalendarPath } from "@strongbysofie/backend/src/calendarLinks";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { calendarQuery, googleCalendarResponse } from "@/lib/calendar";
import { courseIcsResponse } from "@/lib/ics";
import { noIndexHeaders } from "@/lib/robots";
import type { Locale } from "@/paraglide/runtime";

/**
 * The calendar routes' answers, with the course read through a seam
 * (a `ConvexHttpClient`'s `query` in the routes, a stub in tests). A route names
 * its course by id, slug or old slug; anything but the current slug is a
 * permanent redirect to the same address with it, the query kept, so the
 * address bar always shows the readable slug and links in old emails keep
 * working after a rename.
 */

/** Runs `courses.getPublicByRef`: `client.query.bind(client)` of a `ConvexHttpClient`. */
export type ReadPublicCourse = (
  query: typeof api.courses.getPublicByRef,
  args: { ref: string },
) => Promise<PublicCourse | null>;

/** Permanent: the course's current address is the one to keep. */
const MOVED_STATUS = 308;

/**
 * Cached as `cdn-cache.ts` says: on the CDN until the course changes, never
 * by browsers (a slug can be renamed back, and a redirect a browser kept
 * from it would then loop).
 */
const MOVED_HEADERS = noIndexHeaders();

/** A request that named its course by `ref`, and its address with another slug. */
type CourseAddressRequest = {
  /** The route's address for the course under `slug`, without the query. */
  readonly pathFor: (slug: string) => string;
  readonly ref: string;
  readonly request: Request;
};

/**
 * A `308` to the address with the course's current slug and the same query,
 * or `null` when the request already used it (or there is no course).
 */
function movedCourseResponse(course: PublicCourse | null, address: CourseAddressRequest) {
  if (course === null || course.slug === address.ref) {
    return null;
  }
  const location = `${address.pathFor(course.slug)}${new URL(address.request.url).search}`;
  return new Response(null, {
    headers: { ...MOVED_HEADERS, Location: location },
    status: MOVED_STATUS,
  });
}

/** What both calendar routes are asked. */
export type CalendarRouteRequest = {
  readonly ref: string;
  readonly request: Request;
  /** The site's origin, e.g. `https://strongbysofie.se`. */
  readonly siteUrl: string;
  /** The visitor's language, used without `?lang=`. */
  readonly visitorLocale: Locale;
};

/**
 * `/calendar/<ref>.ics`: the file, a redirect to the current slug, or `404`.
 * By the course's id it is the file itself: a calendar that subscribes to
 * it would otherwise be redirected on every refresh.
 */
export async function calendarFileRoute(
  read: ReadPublicCourse,
  route: CalendarRouteRequest & { readonly now: Date },
) {
  const course = await read(api.courses.getPublicByRef, { ref: route.ref });
  const moved =
    course?.id === route.ref
      ? null
      : movedCourseResponse(course, {
          pathFor: (slug) => calendarFilePath({ courseRef: slug, locale: null, sessionIds: null }),
          ref: route.ref,
          request: route.request,
        });
  if (moved) {
    return moved;
  }
  const query = calendarQuery(route.request, route.visitorLocale);
  return courseIcsResponse(course, {
    locale: query.locale,
    now: route.now,
    sessionIds: query.sessionIds,
    siteUrl: route.siteUrl,
  });
}

/** `/calendar/<ref>/google/<sessionId>`: Google Calendar, a redirect to the current slug, or `404`. */
export async function googleCalendarRoute(
  read: ReadPublicCourse,
  route: CalendarRouteRequest & { readonly sessionId: string },
) {
  const course = await read(api.courses.getPublicByRef, { ref: route.ref });
  const moved = movedCourseResponse(course, {
    pathFor: (slug) =>
      googleCalendarPath({ courseRef: slug, locale: null, sessionId: route.sessionId }),
    ref: route.ref,
    request: route.request,
  });
  if (moved) {
    return moved;
  }
  return googleCalendarResponse(course, {
    locale: calendarQuery(route.request, route.visitorLocale).locale,
    sessionId: route.sessionId,
    siteUrl: route.siteUrl,
  });
}
