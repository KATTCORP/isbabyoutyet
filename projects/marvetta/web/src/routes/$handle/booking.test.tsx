// @vitest-environment jsdom
import { fireEvent, screen, within } from "@testing-library/react";
import { api } from "@marvetta/backend/convex/_generated/api";
import { ConvexError } from "convex/values";
import { expect, test, vi } from "vitest";
import { makeResource } from "@marvetta/backend/convex/test.resource";

import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";
import { fakeConvexSessionResource, SOPHIE, sentMutations } from "@/test/fakeConvexSession";
import { answerPublicStudio, COURSE_TOKEN, publicWorld, TOKEN } from "@/test/publicFixtures";
import type { PublicWorld } from "@/test/publicFixtures";
import { renderApp } from "@/test/renderApp";
import { fakeId, fixedClockResource, OFFERINGS, SESSIONS, studioDoc } from "@/test/studioFixtures";

const sv = { locale: "sv" } as const satisfies { locale: Locale };

function visitorSession(world: PublicWorld = publicWorld()) {
  const session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });
  answerPublicStudio(session, world);
  return session;
}

/** A clipboard for the copy button, until disposed (jsdom has none). */
function clipboardResource() {
  const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  return makeResource({ writeText }, () => {
    Reflect.deleteProperty(navigator, "clipboard");
  });
}

function bookUrl(offering: string, sessionKey: string | null) {
  const search = sessionKey ? `?session=${sessionKey}` : "";
  return `/kraftmuaythai/${offering}/book${search}`;
}

async function fillDetails() {
  const dialog = await screen.findByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText(m.site_book_name({}, sv)), {
    target: { value: "Klara Sjöberg" },
  });
  fireEvent.change(within(dialog).getByLabelText(m.site_book_email({}, sv)), {
    target: { value: "klara@example.com" },
  });
  return dialog;
}

test("booking a class: name and email, then the confirmation on the booking link", async () => {
  using _clock = fixedClockResource();
  const world = publicWorld();
  await using session = visitorSession(world);
  session.onMutation(api.booking.bookSession, () => world.bookings.get(TOKEN)!);
  await using app = await renderApp({
    initialEntry: bookUrl(OFFERINGS.beginners._id, SESSIONS.beginnersToday._id),
    session,
  });

  const dialog = await fillDetails();
  expect(within(dialog).getByText(/tisdag 15 december · 18:30 · 200 kr/)).toBeTruthy();
  // Tonight is inside the 24-hour window: said before booking, not after.
  expect(within(dialog).getByTestId("late-booking").textContent).toContain(
    m.site_book_late_title({}, sv),
  );
  expect(within(dialog).getByText(m.site_book_pay_note_late({}, sv))).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("checkbox"));
  const submit = within(dialog).getByRole("button", { name: /^Boka · 200/ });
  // The theme's own button, not the app's.
  expect(submit.classList.contains("site-button")).toBe(true);
  fireEvent.click(submit);

  await vi.waitFor(() => {
    expect(app.router.state.location.pathname).toBe(`/kraftmuaythai/booking/${TOKEN}`);
  });
  expect(sentMutations(session, api.booking.bookSession)).toEqual([
    {
      customer: {
        email: "klara@example.com",
        locale: "sv",
        marketingConsent: true,
        name: "Klara Sjöberg",
      },
      sessionId: SESSIONS.beginnersToday._id,
    },
  ]);
  expect(await screen.findByText(m.site_booking_new_title({}, sv))).toBeTruthy();
  // Just booked: the phone's sticky "Book" bar stays away (the header keeps its link).
  expect(screen.getAllByRole("link", { name: m.site_book_cta({}, sv) })).toHaveLength(1);
  expect(
    screen.getByRole("link", { name: m.site_booking_add_calendar({}, sv) }).getAttribute("href"),
  ).toBe(`/api/bookings/${TOKEN}/calendar`);
  expect(screen.getByRole("link", { name: /Google Kalender/ }).getAttribute("href")).toContain(
    "calendar.google.com",
  );
});

test("a session a week away can be cancelled later, so no late-booking note", async () => {
  using _clock = fixedClockResource();
  await using session = visitorSession();
  await using _app = await renderApp({
    initialEntry: bookUrl(OFFERINGS.beginners._id, SESSIONS.beginnersNextWeek._id),
    session,
  });

  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).queryByTestId("late-booking")).toBeNull();
  expect(within(dialog).getByText(m.site_book_pay_note({ hours: 24 }, sv))).toBeTruthy();
  expect(within(dialog).getByRole("button", { name: m.site_close({}, sv) })).toBeTruthy();
});

test("an empty form says what's missing, in the page's language", async () => {
  using _clock = fixedClockResource();
  await using session = visitorSession();
  await using _app = await renderApp({
    initialEntry: bookUrl(OFFERINGS.beginners._id, SESSIONS.beginnersToday._id),
    session,
  });

  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: /^Boka · 200/ }));
  expect(await within(dialog).findByText(m.site_book_validation_name({}, sv))).toBeTruthy();
  expect(within(dialog).getByText(m.site_book_validation_email({}, sv))).toBeTruthy();
  expect(sentMutations(session, api.booking.bookSession)).toEqual([]);
});

test("a full class joins the waiting list and shows the place", async () => {
  using _clock = fixedClockResource();
  await using session = visitorSession();
  session.onMutation(api.booking.joinWaitlist, () => ({
    entryId: fakeId<"waitlistEntries">("entry-new"),
    place: 4,
  }));
  await using app = await renderApp({
    initialEntry: bookUrl(OFFERINGS.women._id, SESSIONS.womenThursday._id),
    session,
  });

  const dialog = await fillDetails();
  expect(within(dialog).getByText(m.site_book_eyebrow_waitlist({}, sv))).toBeTruthy();
  fireEvent.click(
    within(dialog).getByRole("button", { name: m.site_book_submit_waitlist({}, sv) }),
  );

  expect(await screen.findByText(m.site_waitlisted_place({ place: 4 }, sv))).toBeTruthy();
  expect(app.router.state.location.search).toMatchObject({ place: 4 });
  expect(sentMutations(session, api.booking.joinWaitlist)[0]).toMatchObject({
    offeringId: OFFERINGS.women._id,
    sessionId: SESSIONS.womenThursday._id,
  });
});

test("a course is booked as a whole", async () => {
  using _clock = fixedClockResource();
  const world = publicWorld({
    sessions: Object.values(SESSIONS).map((row) =>
      row._id === SESSIONS.introWednesday._id ? { ...row, bookedCount: 4 } : row,
    ),
  });
  await using session = visitorSession(world);
  session.onMutation(api.booking.bookCourse, () => world.bookings.get(COURSE_TOKEN)!);
  await using app = await renderApp({ initialEntry: bookUrl(OFFERINGS.intro._id, null), session });

  const dialog = await fillDetails();
  expect(within(dialog).getByText(m.site_book_eyebrow_course({}, sv))).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: /^Boka · 1/ }));

  await vi.waitFor(() => {
    expect(app.router.state.location.pathname).toBe(`/kraftmuaythai/booking/${COURSE_TOKEN}`);
  });
  expect(sentMutations(session, api.booking.bookCourse)[0]).toMatchObject({
    offeringId: OFFERINGS.intro._id,
  });
});

test("a refusal is explained in place, with the way on", async () => {
  using _clock = fixedClockResource();
  await using session = visitorSession();
  session.onMutation(api.booking.bookSession, () => {
    throw new ConvexError({ code: "SESSION_FULL", message: "Full." });
  });
  await using app = await renderApp({
    initialEntry: bookUrl(OFFERINGS.beginners._id, SESSIONS.beginnersToday._id),
    session,
  });

  const dialog = await fillDetails();
  fireEvent.click(within(dialog).getByRole("button", { name: /^Boka · 200/ }));

  expect(await screen.findByText(m.site_problem_full_title({}, sv))).toBeTruthy();
  expect(app.router.state.location.search).toMatchObject({ problem: "SESSION_FULL" });
  fireEvent.click(screen.getByRole("link", { name: m.site_join_waitlist({}, sv) }));
  await vi.waitFor(() => {
    expect(app.router.state.location.search).not.toHaveProperty("problem");
  });
});

test("a demo studio says bookings are wiped at night, and when an email has booked enough", async () => {
  using _clock = fixedClockResource();
  await using session = visitorSession(publicWorld({ studio: studioDoc({ isDemo: true }) }));
  session.onMutation(api.booking.bookSession, () => {
    throw new ConvexError({ code: "DEMO_LIMIT_REACHED", message: "Limit." });
  });
  await using _app = await renderApp({
    initialEntry: bookUrl(OFFERINGS.beginners._id, SESSIONS.beginnersToday._id),
    session,
  });

  const dialog = await fillDetails();
  expect(within(dialog).getByText(m.site_book_demo_notice({}, sv))).toBeTruthy();
  expect(within(dialog).getByText(m.site_book_email_hint_demo({}, sv))).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: /^Boka · 200/ }));
  expect(await screen.findByText(m.site_problem_demo_limit_title({}, sv))).toBeTruthy();
});

test("a demo studio's waiting-list place says it's wiped at night too", async () => {
  using _clock = fixedClockResource();
  await using session = visitorSession(publicWorld({ studio: studioDoc({ isDemo: true }) }));
  session.onMutation(api.booking.joinWaitlist, () => ({
    entryId: fakeId<"waitlistEntries">("entry-demo"),
    place: 1,
  }));
  await using _app = await renderApp({
    initialEntry: bookUrl(OFFERINGS.women._id, SESSIONS.womenThursday._id),
    session,
  });

  const dialog = await fillDetails();
  fireEvent.click(
    within(dialog).getByRole("button", { name: m.site_book_submit_waitlist({}, sv) }),
  );

  expect(await screen.findByText(m.site_waitlisted_place({ place: 1 }, sv))).toBeTruthy();
  expect(screen.getAllByText(m.site_book_demo_notice({}, sv)).length).toBeGreaterThan(0);
});

test("paused booking, and a session that isn't the offering's, ask nothing", async () => {
  using _clock = fixedClockResource();
  await using session = visitorSession(
    publicWorld({ studio: studioDoc({ bookingState: "paused" }) }),
  );
  await using app = await renderApp({
    initialEntry: bookUrl(OFFERINGS.beginners._id, SESSIONS.beginnersToday._id),
    session,
  });

  const dialog = await screen.findByRole("dialog");
  expect(
    within(dialog).getByText(m.site_book_paused_body({ studio: "Kraft Muay Thai" }, sv)),
  ).toBeTruthy();
  expect(within(dialog).queryByLabelText(m.site_book_email({}, sv))).toBeNull();

  await app.router.navigate({
    params: { handle: "kraftmuaythai", offeringId: OFFERINGS.beginners._id },
    search: { session: SESSIONS.womenThursday._id },
    to: "/$handle/$offeringId/book",
  });
  expect(await screen.findByText(m.site_problem_gone_title({}, sv))).toBeTruthy();
});

test("the booking link shows the rule plainly and cancels inside the window", async () => {
  using _clock = fixedClockResource();
  const world = publicWorld();
  await using session = visitorSession(world);
  session.onMutation(api.booking.cancel, () => world.bookings.get(TOKEN)!);
  await using app = await renderApp({ initialEntry: `/kraftmuaythai/booking/${TOKEN}`, session });

  expect(screen.getByText(m.site_booking_title({}, sv))).toBeTruthy();
  expect(
    screen.getByText(m.site_booking_cancel_rule({ hours: 24, studio: "Kraft Muay Thai" }, sv)),
  ).toBeTruthy();
  expect(screen.getByText(/Du kan avboka fram till onsdag 16 december/)).toBeTruthy();
  expect(screen.getByText(/200 kr, betalas på plats/)).toBeTruthy();
  await vi.waitFor(() => {
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe(
      "noindex, nofollow",
    );
  });

  using clipboard = clipboardResource();
  fireEvent.click(screen.getByRole("button", { name: m.site_booking_copy({}, sv) }));
  expect(await screen.findByText(m.site_booking_copied({}, sv))).toBeTruthy();
  expect(clipboard.writeText).toHaveBeenCalledWith(
    `https://example.test/kraftmuaythai/booking/${TOKEN}`,
  );

  fireEvent.click(screen.getByRole("link", { name: m.site_booking_cancel_button({}, sv) }));
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByText(m.site_cancel_unpaid({}, sv))).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: m.site_cancel_confirm({}, sv) }));

  await vi.waitFor(() => {
    expect(sentMutations(session, api.booking.cancel)).toEqual([{ token: TOKEN }]);
  });
  expect(await screen.findByText(m.site_cancel_done({}, sv))).toBeTruthy();
  await vi.waitFor(() => {
    expect(app.router.state.location.pathname).toBe(`/kraftmuaythai/booking/${TOKEN}`);
  });
});

test("cancelling too late is explained in the dialog", async () => {
  using _clock = fixedClockResource();
  await using session = visitorSession();
  session.onMutation(api.booking.cancel, () => {
    throw new ConvexError({ code: "CANCELLATION_WINDOW_PASSED", message: "Late." });
  });
  await using app = await renderApp({
    initialEntry: `/kraftmuaythai/booking/${TOKEN}/cancel`,
    session,
  });

  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: m.site_cancel_confirm({}, sv) }));
  expect(await screen.findByText(m.site_problem_window_title({}, sv))).toBeTruthy();
  expect(app.router.state.location.search).toMatchObject({ problem: "CANCELLATION_WINDOW_PASSED" });
});

test("a cancelled booking says so, with what was refunded", async () => {
  using _clock = fixedClockResource();
  const world = publicWorld();
  const view = world.bookings.get(TOKEN)!;
  world.bookings.set(TOKEN, {
    ...view,
    order: {
      ...view.order,
      paidAt: 1,
      paymentMethod: "card",
      refundedOre: 20_000,
      status: "refunded",
    },
    sessions: view.sessions.map((row) => ({ ...row, bookingStatus: "cancelled" as const })),
  });
  await using session = visitorSession(world);
  await using _app = await renderApp({ initialEntry: `/kraftmuaythai/booking/${TOKEN}`, session });

  expect(screen.getByText(m.site_booking_cancelled_title({}, sv))).toBeTruthy();
  expect(screen.getByText(/200 kr, betalt med kort/)).toBeTruthy();
  expect(screen.getByText(/200 kr återbetalt/)).toBeTruthy();
  expect(screen.queryByRole("link", { name: m.site_booking_cancel_button({}, sv) })).toBeNull();
  expect(screen.queryByRole("link", { name: m.site_booking_add_calendar({}, sv) })).toBeNull();
});

test("a booking keeps the currency it was paid in after the studio changes its own", async () => {
  using _clock = fixedClockResource();
  const world = publicWorld();
  const view = world.bookings.get(TOKEN)!;
  world.bookings.set(TOKEN, {
    ...view,
    order: { ...view.order, currency: "EUR", paidAt: 1, paymentMethod: "card", totalOre: 1800 },
  });
  await using session = visitorSession(world);
  await using _app = await renderApp({ initialEntry: `/kraftmuaythai/booking/${TOKEN}`, session });

  expect(screen.getByText(/18\s€, betalt med kort/)).toBeTruthy();
});

test("an unknown booking link is a 404 inside the studio's site", async () => {
  using _clock = fixedClockResource();
  await using session = visitorSession();
  await using _app = await renderApp({ initialEntry: "/kraftmuaythai/booking/nope", session });

  expect(
    screen.getByRole("heading", { name: m.site_booking_not_found_title({}, sv) }),
  ).toBeTruthy();
});

test("cancelling a paid course says what comes back and that every session goes", async () => {
  using _clock = fixedClockResource();
  const world = publicWorld();
  const view = world.bookings.get(COURSE_TOKEN)!;
  const first = view.sessions[0]!;
  world.bookings.set(COURSE_TOKEN, {
    ...view,
    offering: { ...view.offering, kind: "course" },
    order: { ...view.order, paidAt: 1, paymentMethod: "card", status: "paid", totalOre: 120_000 },
    sessions: [
      first,
      { ...first, bookingId: fakeId<"bookings">("second"), localDate: "2026-12-23" },
    ],
  });
  await using session = visitorSession(world);
  await using _app = await renderApp({
    initialEntry: `/kraftmuaythai/booking/${COURSE_TOKEN}/cancel`,
    session,
  });

  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByText(m.site_cancel_course({ count: 2 }, sv))).toBeTruthy();
  expect(within(dialog).getByText(/Du får tillbaka 1\s200 kr/)).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: m.site_cancel_keep({}, sv) }));
  await vi.waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

test("a session id that isn't one, and a course with every date cancelled, can't be booked", async () => {
  using _clock = fixedClockResource();
  const world = publicWorld({
    sessions: Object.values(SESSIONS).map((row) =>
      row.offeringId === OFFERINGS.intro._id ? { ...row, status: "cancelled" as const } : row,
    ),
  });
  await using session = visitorSession(world);
  await using app = await renderApp({
    initialEntry: bookUrl(OFFERINGS.beginners._id, "session-nope"),
    session,
  });

  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByText(m.site_problem_gone_title({}, sv))).toBeTruthy();

  await app.router.navigate({
    params: { handle: "kraftmuaythai", offeringId: OFFERINGS.intro._id },
    to: "/$handle/$offeringId/book",
  });
  await vi.waitFor(() => {
    expect(screen.getByRole("dialog").textContent).toContain(m.site_problem_gone_title({}, sv));
  });
  expect(screen.queryByLabelText(m.site_book_name({}, sv))).toBeNull();
});

test("a full course queues as a whole", async () => {
  using _clock = fixedClockResource();
  await using session = visitorSession();
  session.onMutation(api.booking.joinWaitlist, () => ({
    entryId: fakeId<"waitlistEntries">("entry-course"),
    place: 1,
  }));
  await using _app = await renderApp({ initialEntry: bookUrl(OFFERINGS.intro._id, null), session });

  const dialog = await fillDetails();
  fireEvent.click(
    within(dialog).getByRole("button", { name: m.site_book_submit_waitlist({}, sv) }),
  );

  expect(await screen.findByText(m.site_waitlisted_place({ place: 1 }, sv))).toBeTruthy();
  expect(sentMutations(session, api.booking.joinWaitlist)[0]).toMatchObject({
    offeringId: OFFERINGS.intro._id,
    sessionId: null,
  });
});

test("a spot that opened while queueing offers booking instead", async () => {
  using _clock = fixedClockResource();
  await using session = visitorSession();
  await using app = await renderApp({
    initialEntry: `${bookUrl(OFFERINGS.women._id, SESSIONS.womenThursday._id)}&problem=SPOTS_LEFT`,
    session,
  });

  expect(await screen.findByText(m.site_problem_spots_title({}, sv))).toBeTruthy();
  fireEvent.click(screen.getByRole("link", { name: m.site_book({}, sv) }));
  await vi.waitFor(() => {
    expect(app.router.state.location.search).not.toHaveProperty("problem");
  });
});

test("an unexpected failure keeps the form and says so", async () => {
  using _clock = fixedClockResource();
  await using session = visitorSession();
  session.onMutation(api.booking.bookSession, () => {
    throw new Error("network");
  });
  await using app = await renderApp({
    initialEntry: bookUrl(OFFERINGS.beginners._id, SESSIONS.beginnersToday._id),
    session,
  });

  const dialog = await fillDetails();
  fireEvent.click(within(dialog).getByRole("button", { name: /^Boka · 200/ }));

  expect(await screen.findByText(m.form_submit_failed({}, sv))).toBeTruthy();
  expect(app.router.state.location.search).not.toHaveProperty("problem");
  expect(within(dialog).getByLabelText(m.site_book_name({}, sv))).toBeTruthy();
});

test("an unexpected failure while cancelling says so and keeps the dialog", async () => {
  using _clock = fixedClockResource();
  await using session = visitorSession();
  session.onMutation(api.booking.cancel, () => {
    throw new Error("network");
  });
  await using _app = await renderApp({
    initialEntry: `/kraftmuaythai/booking/${TOKEN}/cancel`,
    session,
  });

  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: m.site_cancel_confirm({}, sv) }));
  expect(await screen.findByText(m.form_submit_failed({}, sv))).toBeTruthy();
  expect(within(dialog).getByText(m.site_cancel_title({}, sv))).toBeTruthy();
});

test("a booking link at an old address, or under another studio, moves to the right one", async () => {
  using _clock = fixedClockResource();
  const world = publicWorld();
  const view = world.bookings.get(TOKEN)!;
  world.bookings.set("tok-elsewhere", {
    ...view,
    studio: { ...view.studio, _id: fakeId<"studios">("other-studio"), slug: "other-studio" },
    token: "tok-elsewhere",
  });
  await using session = visitorSession(world);
  await using app = await renderApp({ initialEntry: `/elin-muaythai/booking/${TOKEN}`, session });

  expect(app.router.state.location.pathname).toBe(`/kraftmuaythai/booking/${TOKEN}`);
  expect(screen.getByText(m.site_booking_title({}, sv))).toBeTruthy();

  await app.router.navigate({
    params: { handle: "kraftmuaythai", token: "tok-elsewhere" },
    to: "/$handle/booking/$token",
  });
  await vi.waitFor(() => {
    expect(app.router.state.location.pathname).toBe("/other-studio/booking/tok-elsewhere");
  });
});
