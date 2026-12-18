import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import type { CourseSession, PublicCourse } from "@strongbysofie/backend/src/courses";
import { expect, test } from "vitest";

import {
  calendarQuery,
  googleCalendarResponse,
  googleCalendarSessionUrl,
  localDateTime,
} from "@/lib/calendar";

function mamma(): PublicCourse {
  const course = PLACEHOLDER_COURSES.find(
    (candidate) => candidate.slug === "mammatraning-var-2027",
  );
  if (!course) {
    throw new Error("expected the spring mammaträning placeholder");
  }
  return course;
}

const MAMMA = mamma();

test("local date-times are floating basic-format times", () => {
  expect(localDateTime("2027-01-19", "09:05")).toBe("20270119T090500");
});

test("a Google Calendar link adds one session day, weekly for the whole course, in Malmö time", () => {
  const thursday: CourseSession | undefined = MAMMA.sessions[1];
  if (!thursday) {
    throw new Error("expected a Thursday session");
  }
  const url = new URL(
    googleCalendarSessionUrl(MAMMA, {
      locale: "en",
      session: thursday,
      siteUrl: "https://example.test",
    }),
  );

  expect(url.origin + url.pathname).toBe("https://calendar.google.com/calendar/render");
  expect(Object.fromEntries(url.searchParams)).toEqual({
    action: "TEMPLATE",
    ctz: "Europe/Stockholm",
    dates: "20270121T100000/20270121T110000",
    details:
      "Six weeks of muay thai basics, strength and conditioning, with room for life with a baby exactly as it is. Babies are always welcome! 💕\n\nDads who've trained with us before are welcome too\n\nhttps://example.test/book/placeholder-mamma-spring",
    location: "Malmö Muay Thai, Barkgatan 9, Malmö",
    recur: "RRULE:FREQ=WEEKLY;COUNT=6",
    text: "Postnatal training, spring – Strong by Sofie",
  });
});

test("a single class is one plain event: no weekly repeat", () => {
  const single: PublicCourse = { ...MAMMA, sessions: MAMMA.sessions.slice(0, 1), weeks: 1 };
  const session = single.sessions[0];
  if (!session) {
    throw new Error("expected a session");
  }
  const url = new URL(
    googleCalendarSessionUrl(single, { locale: "sv", session, siteUrl: "https://example.test" }),
  );

  expect(url.searchParams.has("recur")).toBe(false);
  expect(url.searchParams.get("dates")).toBe("20270119T100000/20270119T110000");
});

const SITE = "https://strongbysofie.se";

test("/calendar/<slug>/google/<session> redirects to Google with the day as the course has it now", () => {
  // Sofie moved Tuesdays to 18:00 at another gym after the email went out.
  const edited: PublicCourse = {
    ...MAMMA,
    sessions: MAMMA.sessions.map((session) =>
      session.id === "tue" ? { ...session, endTime: "19:15", startTime: "18:00" } : session,
    ),
    status: "full",
    venue: { address: "Storgatan 1", city: "Lund", name: "Lunds Muay Thai" },
  };
  const response = googleCalendarResponse(edited, {
    locale: "sv",
    sessionId: "tue",
    siteUrl: SITE,
  });

  expect(response.status).toBe(302);
  expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  const location = new URL(response.headers.get("location") ?? "");
  expect(location.origin + location.pathname).toBe("https://calendar.google.com/calendar/render");
  expect(location.searchParams.get("dates")).toBe("20270119T180000/20270119T191500");
  expect(location.searchParams.get("ctz")).toBe("Europe/Stockholm");
  expect(location.searchParams.get("recur")).toBe("RRULE:FREQ=WEEKLY;COUNT=6");
  expect(location.searchParams.get("location")).toBe("Lunds Muay Thai, Storgatan 1, Lund");
  expect(location.searchParams.get("text")).toBe("Mammaträning vår – Strong by Sofie");
  expect(location.searchParams.get("details")).toContain(`${SITE}/`);
});

test("a closed course still redirects, in the language asked for", () => {
  const closed: PublicCourse = { ...MAMMA, status: "closed" };
  const response = googleCalendarResponse(closed, {
    locale: "en",
    sessionId: "thu",
    siteUrl: SITE,
  });

  expect(response.status).toBe(302);
  const location = new URL(response.headers.get("location") ?? "");
  expect(location.searchParams.get("dates")).toBe("20270121T100000/20270121T110000");
  expect(location.searchParams.get("text")).toBe("Postnatal training, spring – Strong by Sofie");
});

test("no public course with that slug, or no such day on it, is 404", async () => {
  for (const response of [
    googleCalendarResponse(null, { locale: "sv", sessionId: "tue", siteUrl: SITE }),
    googleCalendarResponse(MAMMA, { locale: "sv", sessionId: "sat", siteUrl: SITE }),
  ]) {
    expect(response.status).toBe(404);
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(await response.text()).toBe("Not found");
  }
});

test("a calendar route reads ?lang= (else the visitor's language) and ?sessions= (else every day)", () => {
  const url = "https://strongbysofie.se/calendar/mamma.ics";
  expect(calendarQuery(new Request(`${url}?sessions=thu,tue&lang=en`), "sv")).toEqual({
    locale: "en",
    sessionIds: ["thu", "tue"],
  });
  expect(calendarQuery(new Request(`${url}?lang=de`), "sv")).toEqual({
    locale: "sv",
    sessionIds: null,
  });
});

test("a Google link names each cancelled class first, reasons cut at 80 characters and the block capped", () => {
  const thursday = MAMMA.sessions[1];
  if (!thursday) {
    throw new Error("expected a Thursday session");
  }
  const cancelledAt = Date.parse("2027-01-10T08:00:00Z");
  const long =
    "Gymmet har vattenläcka och håller stängt hela veckan, så vi ses igen nästa torsdag 💧 Ta hand om er!";
  const one: PublicCourse = {
    ...MAMMA,
    cancelledClasses: [{ cancelledAt, date: "2027-02-04", reason: long, sessionId: "thu" }],
  };
  const details =
    new URL(
      googleCalendarSessionUrl(one, { locale: "sv", session: thursday, siteUrl: "https://x.test" }),
    ).searchParams.get("details") ?? "";
  const [first] = details.split("\n\n");
  // Cut to 80 characters with "…".
  expect(first).toBe(
    `❌ Inställt tors 4 feb. – ${Array.from(long).slice(0, 79).join("").trimEnd()}…`,
  );
  expect(Array.from(first?.split(" – ")[1] ?? "")).toHaveLength(80);

  // Many cancellations: the block stops at about 1,500 characters encoded, then "…".
  const many: PublicCourse = {
    ...MAMMA,
    cancelledClasses: Array.from({ length: 40 }, (_, index) => ({
      cancelledAt,
      date: `2027-03-${String((index % 28) + 1).padStart(2, "0")}`,
      reason: long,
      sessionId: "thu",
    })),
  };
  const capped =
    new URL(
      googleCalendarSessionUrl(many, {
        locale: "sv",
        session: thursday,
        siteUrl: "https://x.test",
      }),
    ).searchParams.get("details") ?? "";
  const blocks = capped.split("\n\n");
  const ellipsis = blocks.indexOf("…");
  expect(ellipsis).toBeGreaterThan(0);
  expect(encodeURIComponent(blocks.slice(0, ellipsis).join("\n\n")).length).toBeLessThanOrEqual(
    1500,
  );
  expect(blocks[ellipsis + 1]).toMatch(/^Sex veckor/);
});
