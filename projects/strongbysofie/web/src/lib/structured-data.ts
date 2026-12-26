/**
 * The pages as search engines read them: schema.org data in a JSON-LD script
 * tag. A crawler reads each page on its own, so each page's `@graph` has
 * every node it refers to (`@id`).
 *
 * Google shows events from `Event`
 * (https://developers.google.com/search/docs/appearance/structured-data/event)
 * and course lists from `Course` and `ItemList`
 * (https://developers.google.com/search/docs/appearance/structured-data/course).
 * Only facts the site has: nothing here is guessed, and nothing goes stale
 * on its own (places left change with every booking, so they are left out).
 */
import { classDates, MALMO_MUAY_THAI } from "@strongbysofie/backend/src/courses";
import type {
  CourseSession,
  CourseVenue,
  PublicCourse,
  Weekday,
} from "@strongbysofie/backend/src/courses";
import { DEFAULT_TIME_ZONE } from "@strongbysofie/backend/src/timeZone";

import { localized, sessionsPerWeekLabel } from "@/lib/course-format";
import { isSessionFull } from "@/lib/course-spots";
import { CONTACT_EMAIL, INSTAGRAM_URL } from "@/lib/site";
import { absoluteUrl, bookPath } from "@/lib/site-url";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/**
 * Strong by Sofie's picture for search engines (schema.org's `image`): the
 * logo, the line and the group cheering. Fixed, unlike the share images.
 */
const BUSINESS_IMAGE_PATH = "/photos/og.jpg";

type NodeRef = { readonly "@id": string };

type PostalAddress = {
  readonly "@type": "PostalAddress";
  readonly addressCountry: "SE";
  readonly addressLocality: string;
  readonly streetAddress: string;
};

/** schema.org's `WebSite`: the site's name and address. */
type WebSiteNode = NodeRef & {
  readonly "@type": "WebSite";
  readonly name: string;
  readonly url: string;
};

/** schema.org's `SportsActivityLocation`: Strong by Sofie as a place to train. */
type BusinessNode = NodeRef & {
  readonly "@type": "SportsActivityLocation";
  readonly address: PostalAddress;
  /** The gym whose floor the classes use. */
  readonly containedInPlace: {
    readonly "@type": "SportsActivityLocation";
    readonly name: string;
  };
  readonly description: string;
  readonly email: string;
  readonly image: string;
  readonly name: string;
  readonly sameAs: ReadonlyArray<string>;
  readonly url: string;
};

/** The courses coming up, as addresses of their own pages. */
type ItemListNode = {
  readonly "@type": "ItemList";
  readonly itemListElement: ReadonlyArray<{
    readonly "@type": "ListItem";
    readonly position: number;
    readonly url: string;
  }>;
};

type OfferNode = {
  readonly "@type": "Offer";
  readonly availability: "https://schema.org/InStock" | "https://schema.org/SoldOut";
  readonly category: "Paid";
  /** "2 gånger i veckan", when a round has more than one price to choose from. */
  readonly name: string | undefined;
  readonly price: number;
  readonly priceCurrency: "SEK";
  readonly url: string;
};

/** One weekday of a course: when it meets, week after week. */
type ScheduleNode = {
  readonly "@type": "Schedule";
  readonly byDay: string;
  readonly endDate: string;
  readonly endTime: string;
  readonly repeatCount: number;
  readonly repeatFrequency: "P1W";
  readonly scheduleTimezone: string;
  readonly startDate: string;
  readonly startTime: string;
};

/** The class or the whole round, from its first class to its last. */
type EventNode = NodeRef & {
  readonly "@type": "Event" | readonly ["Event", "CourseInstance"];
  readonly courseMode: "Onsite" | undefined;
  readonly description: string;
  readonly endDate: string;
  readonly eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode";
  readonly eventSchedule: ReadonlyArray<ScheduleNode> | undefined;
  readonly eventStatus: "https://schema.org/EventScheduled";
  readonly image: ReadonlyArray<string>;
  readonly location: {
    readonly "@type": "Place";
    readonly address: PostalAddress;
    readonly name: string;
  };
  readonly name: string;
  readonly offers: ReadonlyArray<OfferNode>;
  readonly organizer: NodeRef;
  readonly performer: {
    readonly "@type": "Person";
    readonly name: "Sofie";
    readonly sameAs: string;
  };
  readonly startDate: string;
  readonly url: string;
};

type CourseNode = NodeRef & {
  readonly "@type": "Course";
  readonly description: string;
  readonly hasCourseInstance: NodeRef;
  readonly name: string;
  readonly offers: ReadonlyArray<OfferNode>;
  readonly provider: NodeRef;
  readonly url: string;
};

type BreadcrumbListNode = {
  readonly "@type": "BreadcrumbList";
  readonly itemListElement: ReadonlyArray<{
    readonly "@type": "ListItem";
    readonly item: string;
    readonly name: string;
    readonly position: number;
  }>;
};

/** `undefined` properties are left out of the JSON. */
type StructuredData = {
  readonly "@context": "https://schema.org";
  readonly "@graph": ReadonlyArray<
    BreadcrumbListNode | BusinessNode | CourseNode | EventNode | ItemListNode | WebSiteNode
  >;
};

export type HeadScript = {
  readonly children: string;
  readonly type: string;
};

/** The data as the JSON-LD script tag search engines look for. */
function jsonLdScript(graph: StructuredData["@graph"]): HeadScript {
  const data: StructuredData = { "@context": "https://schema.org", "@graph": graph };
  return {
    // "<" is escaped so no text in the data can ever close the script tag.
    children: JSON.stringify(data).replaceAll("<", String.raw`\u003c`),
    type: "application/ld+json",
  };
}

function postalAddress(venue: CourseVenue): PostalAddress {
  return {
    "@type": "PostalAddress",
    addressCountry: "SE",
    addressLocality: venue.city,
    streetAddress: venue.address,
  };
}

/** Strong by Sofie, where it is and how to reach Sofie: on every page that names it. */
function businessNode(origin: string): BusinessNode {
  const home = absoluteUrl("/", origin);
  return {
    "@id": `${home}#business`,
    "@type": "SportsActivityLocation",
    address: postalAddress(MALMO_MUAY_THAI),
    containedInPlace: { "@type": "SportsActivityLocation", name: MALMO_MUAY_THAI.name },
    description: m.home_meta_description(),
    email: CONTACT_EMAIL,
    image: absoluteUrl(BUSINESS_IMAGE_PATH, origin),
    name: m.app_name(),
    sameAs: [INSTAGRAM_URL],
    url: home,
  };
}

/** The home page: the site, Strong by Sofie as a place to train, and the courses coming up. */
export function homeStructuredData(
  origin: string,
  /** The courses coming up, in the order they start. */
  upcomingSlugs: ReadonlyArray<string>,
): HeadScript {
  const home = absoluteUrl("/", origin);
  return jsonLdScript([
    { "@id": `${home}#website`, "@type": "WebSite", name: m.app_name(), url: home },
    businessNode(origin),
    // An empty list says nothing.
    ...(upcomingSlugs.length === 0
      ? []
      : [
          {
            "@type": "ItemList",
            itemListElement: upcomingSlugs.map((slug, index) => ({
              "@type": "ListItem" as const,
              position: index + 1,
              url: absoluteUrl(bookPath(slug), origin),
            })),
          } satisfies ItemListNode,
        ]),
  ]);
}

const SCHEMA_WEEKDAYS = {
  1: "https://schema.org/Monday",
  2: "https://schema.org/Tuesday",
  3: "https://schema.org/Wednesday",
  4: "https://schema.org/Thursday",
  5: "https://schema.org/Friday",
  6: "https://schema.org/Saturday",
  7: "https://schema.org/Sunday",
} as const satisfies Record<Weekday, string>;

const stockholmTime = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  hourCycle: "h23",
  minute: "2-digit",
  timeZone: DEFAULT_TIME_ZONE,
});

/**
 * A class's local date and time with Stockholm's UTC offset that day:
 * `2027-01-19T10:00:00+01:00`, `+02:00` in summer.
 */
function stockholmDateTime(date: string, time: string) {
  const winter = `${date}T${time}:00+01:00`;
  // Read as winter time, a class in summer comes out an hour late.
  return stockholmTime.format(new Date(winter)) === time ? winter : `${date}T${time}:00+02:00`;
}

/** What a course's structured data is made from. */
type CourseDataInput = {
  /** As it stands today (`closedOnceEnded`). */
  readonly course: PublicCourse;
  /** The path of the course's share image. */
  readonly imagePath: string;
  readonly locale: Locale;
  readonly origin: string;
};

/**
 * A course's page: the class or round as an event you can book, where it is
 * and what it costs. More than one class is also a `Course`, with the round
 * as the instance of it you book.
 */
export function courseStructuredData(input: CourseDataInput): HeadScript {
  const { course, origin } = input;
  const url = absoluteUrl(bookPath(course.slug), origin);
  const business = businessNode(origin);
  const name = localized(course.title, input.locale);
  const description = localized(course.summary, input.locale).replaceAll(/\s+/g, " ").trim();
  const isSeries = course.weeks > 1 || course.sessions.length > 1;

  const datesOf = (session: CourseSession) =>
    classDates({ startDate: course.startDate, weekday: session.weekday, weeks: course.weeks });
  const starts = course.sessions.flatMap((session) =>
    datesOf(session).map((date) => stockholmDateTime(date, session.startTime)),
  );
  const ends = course.sessions.flatMap((session) =>
    datesOf(session).map((date) => stockholmDateTime(date, session.endTime)),
  );

  // Twice a week needs a place on two days.
  const daysWithPlaces =
    course.status === "open"
      ? course.sessions.filter((session) => !isSessionFull(session)).length
      : 0;
  const offers = course.prices.map((price): OfferNode => ({
    "@type": "Offer",
    availability:
      price.sessionsPerWeek <= daysWithPlaces
        ? "https://schema.org/InStock"
        : "https://schema.org/SoldOut",
    category: "Paid",
    name:
      course.weeks > 1 && course.prices.length > 1
        ? sessionsPerWeekLabel(price.sessionsPerWeek)
        : undefined,
    price: price.amountSek,
    priceCurrency: "SEK",
    url,
  }));

  const event: EventNode = {
    "@id": `${url}#event`,
    "@type": isSeries ? ["Event", "CourseInstance"] : "Event",
    courseMode: isSeries ? "Onsite" : undefined,
    description,
    eventSchedule: isSeries
      ? course.sessions.map((session): ScheduleNode => {
          const dates = datesOf(session);
          return {
            "@type": "Schedule",
            byDay: SCHEMA_WEEKDAYS[session.weekday],
            endDate: dates.at(-1) ?? course.startDate,
            endTime: `${session.endTime}:00`,
            repeatCount: course.weeks,
            repeatFrequency: "P1W",
            scheduleTimezone: DEFAULT_TIME_ZONE,
            startDate: dates[0] ?? course.startDate,
            startTime: `${session.startTime}:00`,
          };
        })
      : undefined,
    // The dates are ISO, so their text sorts as time does.
    endDate: ends.toSorted().at(-1) ?? course.startDate,
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    eventStatus: "https://schema.org/EventScheduled",
    image: [absoluteUrl(input.imagePath, origin)],
    location: {
      "@type": "Place",
      address: postalAddress(course.venue),
      name: course.venue.name,
    },
    name,
    offers,
    organizer: { "@id": business["@id"] },
    performer: { "@type": "Person", name: "Sofie", sameAs: INSTAGRAM_URL },
    startDate: starts.toSorted()[0] ?? course.startDate,
    url,
  };

  return jsonLdScript([
    event,
    ...(isSeries
      ? [
          {
            "@id": `${url}#course`,
            "@type": "Course",
            description,
            hasCourseInstance: { "@id": event["@id"] },
            name,
            offers,
            provider: { "@id": business["@id"] },
            url,
          } satisfies CourseNode,
        ]
      : []),
    business,
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", item: business.url, name: m.app_name(), position: 1 },
        { "@type": "ListItem", item: url, name, position: 2 },
      ],
    },
  ]);
}
