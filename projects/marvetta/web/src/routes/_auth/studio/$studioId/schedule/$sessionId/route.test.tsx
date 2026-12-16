// @vitest-environment jsdom
import { act, fireEvent, screen, within } from "@testing-library/react";
import { api } from "@marvetta/backend/convex/_generated/api";
import { ConvexError } from "convex/values";
import { expect, test, vi } from "vitest";

import type { OrderDetail } from "@/components/manage/schedule/cancel-dialogs";
import { m } from "@/paraglide/messages";
import { fakeConvexSessionResource, SOPHIE, sentMutations } from "@/test/fakeConvexSession";
import { renderApp } from "@/test/renderApp";
import {
  answerStudio,
  bookingId,
  CUSTOMERS,
  fakeId,
  fixedClockResource,
  sessionDetailFixture,
  SESSIONS,
  STUDIO_ID,
  studioWorld,
} from "@/test/studioFixtures";

const WOMEN = SESSIONS.womenThursday._id;
const PANEL = `/studio/${STUDIO_ID}/schedule/${WOMEN}?view=week&week=2026-12-14`;
/** Ten minutes into Thursday's women's class: attendance is open. */
const STARTED = SESSIONS.womenThursday.startsAt + 10 * 60_000;
const MAJA = bookingId(`${WOMEN}-${CUSTOMERS.maja._id}`);
const SAM = bookingId(`${WOMEN}-${CUSTOMERS.sam._id}`);

function sessionSession() {
  const session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: true });
  answerStudio(session, studioWorld());
  return session;
}

async function panel() {
  return await screen.findByRole("dialog", { name: "Women's training" });
}

test("the session panel opens over the week with its roster, payments and queue", async () => {
  using _clock = fixedClockResource();
  await using session = sessionSession();
  await using _app = await renderApp({ initialEntry: PANEL, session });

  const sheet = await panel();
  expect(within(sheet).getByText("Maja Lind")).toBeTruthy();
  expect(within(sheet).getByText("Old knee injury: no jumping knees.")).toBeTruthy();
  expect(within(sheet).getByText(m.roster_paid({ method: m.roster_method_card() }))).toBeTruthy();
  expect(within(sheet).getByText(m.roster_unpaid())).toBeTruthy();
  expect(within(sheet).getByText(m.roster_cancelled_title({ count: 1 }))).toBeTruthy();
  expect(within(sheet).getByText("Ida Nilsson")).toBeTruthy();
  // Full, so nobody can be promoted yet.
  expect(
    within(sheet).getByRole("button", { name: m.roster_promote() }).hasAttribute("disabled"),
  ).toBe(true);
  expect(within(sheet).getByText(m.roster_promote_hint())).toBeTruthy();
  // The week underneath stays.
  expect(
    screen.getByRole("heading", { hidden: true, level: 1, name: m.schedule_title() }),
  ).toBeTruthy();
});

test("attendance toggles and marking paid go to the backend", async () => {
  using _clock = fixedClockResource(STARTED);
  await using session = sessionSession();
  await using _app = await renderApp({ initialEntry: PANEL, session });
  const sheet = await panel();

  const maja = within(sheet).getByRole("group", {
    name: m.roster_attendance_label({ name: "Maja Lind" }),
  });
  fireEvent.click(within(maja).getByRole("button", { name: m.roster_attended() }));
  fireEvent.click(within(sheet).getByRole("button", { name: m.roster_mark_paid() }));

  await vi.waitFor(() => {
    expect(sentMutations(session, api.roster.setAttendance)).toEqual([
      { bookingId: MAJA, status: "attended", studioId: STUDIO_ID },
    ]);
    expect(sentMutations(session, api.roster.markOrderPaid)).toHaveLength(1);
  });
  expect(await screen.findByText(m.roster_marked_paid())).toBeTruthy();
});

test("a failed attendance change says why", async () => {
  using _clock = fixedClockResource(STARTED);
  await using session = sessionSession();
  session.onMutation(api.roster.setAttendance, () => {
    throw new ConvexError({ code: "NOT_BOOKABLE", message: "cancelled" });
  });
  await using _app = await renderApp({ initialEntry: PANEL, session });
  const sheet = await panel();

  const sam = within(sheet).getByRole("group", {
    name: m.roster_attendance_label({ name: "Sam Okafor" }),
  });
  fireEvent.click(within(sam).getByRole("button", { name: m.roster_no_show() }));

  expect(await screen.findByText(m.error_not_bookable())).toBeTruthy();
});

test("cancelling the whole session sends the reason and goes back to the panel", async () => {
  using _clock = fixedClockResource();
  await using session = sessionSession();
  session.onMutation(api.roster.cancelSession, () => ({
    cancelledBookings: 2,
    refundedOre: 20_000,
  }));
  await using app = await renderApp({ initialEntry: PANEL, session });
  const sheet = await panel();

  fireEvent.click(within(sheet).getByRole("link", { name: m.roster_cancel_session() }));
  const dialog = await screen.findByRole("dialog", {
    name: m.roster_cancel_session_title({ title: "Women's training" }),
  });
  fireEvent.change(within(dialog).getByLabelText(m.roster_cancel_reason_label()), {
    target: { value: "  Elin is ill  " },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: m.roster_cancel_session_confirm() }));

  await vi.waitFor(() => {
    expect(sentMutations(session, api.roster.cancelSession)).toEqual([
      { reason: "Elin is ill", sessionId: WOMEN, studioId: STUDIO_ID },
    ]);
  });
  expect(
    await screen.findByText(m.roster_session_cancelled_toast({ amount: "SEK 200", count: 2 })),
  ).toBeTruthy();
  await vi.waitFor(() => {
    expect(app.router.state.location.pathname).toBe(`/studio/${STUDIO_ID}/schedule/${WOMEN}`);
  });
});

test("cancelling a paid booking with part of a refund", async () => {
  using _clock = fixedClockResource();
  await using session = sessionSession();
  session.onMutation(api.roster.cancelBooking, () => ({ refundedOre: 5000 }));
  await using _app = await renderApp({
    initialEntry: `/studio/${STUDIO_ID}/schedule/${WOMEN}/bookings/${MAJA}/cancel?view=week`,
    session,
  });

  const dialog = await screen.findByRole("dialog", {
    name: m.roster_cancel_booking_title({ name: "Maja Lind" }),
  });
  fireEvent.click(within(dialog).getByRole("radio", { name: /Part of it/ }));
  const amount = within(dialog).getByLabelText(m.roster_refund_amount_label({ currency: "SEK" }));
  fireEvent.change(amount, { target: { value: "900" } });
  fireEvent.click(within(dialog).getByRole("button", { name: m.roster_cancel_booking_confirm() }));
  expect(await within(dialog).findByText(m.roster_refund_amount_invalid())).toBeTruthy();

  fireEvent.change(amount, { target: { value: "50" } });
  fireEvent.click(within(dialog).getByRole("button", { name: m.roster_cancel_booking_confirm() }));

  await vi.waitFor(() => {
    expect(sentMutations(session, api.roster.cancelBooking)).toEqual([
      { bookingId: MAJA, refund: { amountOre: 5000, kind: "partial" }, studioId: STUDIO_ID },
    ]);
  });
  expect(
    await screen.findByText(m.roster_booking_cancelled_refund({ amount: "SEK 50" })),
  ).toBeTruthy();
});

test("an unpaid booking is cancelled without a refund to choose", async () => {
  using _clock = fixedClockResource();
  await using session = sessionSession();
  session.onMutation(api.roster.cancelBooking, () => ({ refundedOre: 0 }));
  await using _app = await renderApp({
    initialEntry: `/studio/${STUDIO_ID}/schedule/${WOMEN}/bookings/${SAM}/cancel`,
    session,
  });

  const dialog = await screen.findByRole("dialog", {
    name: m.roster_cancel_booking_title({ name: "Sam Okafor" }),
  });
  expect(within(dialog).queryByRole("radio")).toBeNull();
  fireEvent.click(within(dialog).getByRole("button", { name: m.roster_cancel_booking_confirm() }));

  await vi.waitFor(() => {
    expect(sentMutations(session, api.roster.cancelBooking)).toEqual([
      { bookingId: SAM, refund: { kind: "none" }, studioId: STUDIO_ID },
    ]);
  });
  expect(await screen.findByText(m.roster_booking_cancelled())).toBeTruthy();
});

test("promoting from the queue when a spot is free", async () => {
  using _clock = fixedClockResource();
  const world = studioWorld();
  world.rows = world.rows.map((row) =>
    row.session._id === WOMEN ? { ...row, session: { ...row.session, bookedCount: 13 } } : row,
  );
  await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: true });
  answerStudio(session, world);
  session.onMutation(api.roster.promoteFromWaitlist, () => ({
    orderId: fakeId<"orders">("order-ida"),
    token: "token",
  }));
  await using _app = await renderApp({ initialEntry: PANEL, session });
  const sheet = await panel();

  fireEvent.click(within(sheet).getByRole("button", { name: m.roster_promote() }));

  await vi.waitFor(() => {
    expect(sentMutations(session, api.roster.promoteFromWaitlist)).toHaveLength(1);
  });
  expect(await screen.findByText(m.roster_promoted())).toBeTruthy();
});

test("a session that doesn't exist (any more) says so in the panel, and closes to the week", async () => {
  using _clock = fixedClockResource();
  await using session = sessionSession();
  await using app = await renderApp({
    initialEntry: `/studio/${STUDIO_ID}/schedule/${fakeId("session-gone")}?view=list`,
    session,
  });

  const gone = await screen.findByRole("dialog", { name: m.roster_gone_title() });
  fireEvent.click(within(gone).getByRole("button", { name: m.roster_gone_back() }));
  await vi.waitFor(() => {
    expect(app.router.state.location.pathname).toBe(`/studio/${STUDIO_ID}/schedule`);
  });
  expect(app.router.state.location.search).toEqual({ view: "list" });
});

test("a booking that isn't on the session's roster opens no dialog", async () => {
  using _clock = fixedClockResource();
  await using session = sessionSession();
  await using _app = await renderApp({
    initialEntry: `/studio/${STUDIO_ID}/schedule/${WOMEN}/bookings/booking-elsewhere/cancel`,
    session,
  });

  expect(await panel()).toBeTruthy();
  expect(screen.getAllByRole("dialog")).toHaveLength(1);
});

test("a failed payment mark or promotion says why", async () => {
  using _clock = fixedClockResource();
  const world = studioWorld();
  world.rows = world.rows.map((row) =>
    row.session._id === WOMEN ? { ...row, session: { ...row.session, bookedCount: 13 } } : row,
  );
  await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: true });
  answerStudio(session, world);
  session.onMutation(api.roster.markOrderPaid, () => {
    throw new ConvexError({ code: "NOT_FOUND", message: "order gone" });
  });
  session.onMutation(api.roster.promoteFromWaitlist, () => {
    throw new ConvexError({ code: "SESSION_FULL", message: "full" });
  });
  await using _app = await renderApp({ initialEntry: PANEL, session });
  const sheet = await panel();

  // Awaited: the transitions settle (and may re-render suspended data) after the click.
  await act(async () => {
    fireEvent.click(within(sheet).getByRole("button", { name: m.roster_mark_paid() }));
  });
  expect(await screen.findByText(m.error_not_found())).toBeTruthy();
  await act(async () => {
    fireEvent.click(within(sheet).getByRole("button", { name: m.roster_promote() }));
  });
  expect(await screen.findByText(m.error_session_full())).toBeTruthy();
});

test("a link with a malformed session or booking id opens no panel content", async () => {
  using _clock = fixedClockResource();
  await using session = sessionSession();
  await using _app = await renderApp({
    initialEntry: `/studio/${STUDIO_ID}/schedule/bad%20id`,
    session,
  });

  expect(await screen.findByRole("dialog", { name: m.roster_gone_title() })).toBeTruthy();
});

test("a malformed booking id opens no dialog over the panel", async () => {
  using _clock = fixedClockResource();
  await using session = sessionSession();
  await using _app = await renderApp({
    initialEntry: `/studio/${STUDIO_ID}/schedule/${WOMEN}/bookings/bad%20id/cancel`,
    session,
  });

  expect(await panel()).toBeTruthy();
  expect(screen.getAllByRole("dialog")).toHaveLength(1);
});

test("before a session starts the roster shows bookings, not attendance", async () => {
  using _clock = fixedClockResource();
  await using session = sessionSession();
  await using _app = await renderApp({ initialEntry: PANEL, session });

  const sheet = await panel();
  expect(
    within(sheet).queryByRole("group", { name: m.roster_attendance_label({ name: "Maja Lind" }) }),
  ).toBeNull();
  expect(within(sheet).getAllByText(/^Booked /).length).toBeGreaterThan(0);
});

test("a course client's remaining sessions are cancelled from the roster with a refund", async () => {
  using _clock = fixedClockResource();
  await using session = sessionSession();
  const intro = sessionDetailFixture(SESSIONS.introWednesday);
  const maja = intro.roster[0]!;
  session.answer(api.roster.orderToCancel, (args): OrderDetail => {
    expect(args.orderId).toBe(maja.order._id);
    return {
      customer: { _id: maja.customer._id, name: maja.customer.name },
      offering: { _id: intro.offering._id, kind: "course" as const, title: intro.offering.title },
      order: {
        _id: maja.order._id,
        currency: "SEK",
        paidAt: maja.order.paidAt,
        paymentMethod: maja.order.paymentMethod,
        refundedOre: 0,
        status: "paid" as const,
        totalOre: 120_000,
      },
      remaining: [
        {
          bookingId: maja.booking._id,
          localDate: SESSIONS.introWednesday.localDate,
          priceOre: 20_000,
          sessionId: SESSIONS.introWednesday._id,
          startsAt: SESSIONS.introWednesday.startsAt,
          timeZone: "Europe/Stockholm",
        },
      ],
      seatCount: 6,
    };
  });
  session.onMutation(api.roster.cancelOrder, () => ({ cancelledBookings: 1, refundedOre: 20_000 }));
  const path = `/studio/${STUDIO_ID}/schedule/${SESSIONS.introWednesday._id}`;
  await using app = await renderApp({ initialEntry: `${path}?view=week`, session });

  const sheet = await screen.findByRole("dialog", { name: "Intro course, 6 weeks" });
  fireEvent.click(
    within(sheet).getByRole("button", { name: m.roster_more({ name: "Maja Lind" }) }),
  );
  fireEvent.click(await screen.findByRole("menuitem", { name: m.roster_cancel_order() }));
  const dialog = await screen.findByRole("dialog", {
    name: m.order_cancel_title({ name: "Maja Lind" }),
  });
  fireEvent.click(within(dialog).getByRole("button", { name: m.order_cancel_confirm() }));

  await vi.waitFor(() => {
    expect(sentMutations(session, api.roster.cancelOrder)).toEqual([
      {
        orderId: maja.order._id,
        refund: { amountOre: 20_000, kind: "partial" },
        studioId: STUDIO_ID,
      },
    ]);
  });
  expect(
    await screen.findByText(m.order_cancelled_refund({ amount: "SEK 200", count: 1 })),
  ).toBeTruthy();
  await vi.waitFor(() => {
    expect(app.router.state.location.pathname).toBe(path);
  });
});

test("an order link that leads nowhere leaves the session panel as it is", async () => {
  using _clock = fixedClockResource();
  await using session = sessionSession();
  session.answer(api.roster.orderToCancel, () => {
    throw new ConvexError({ code: "NOT_FOUND", message: "No such orders row." });
  });
  await using _app = await renderApp({
    initialEntry: `/studio/${STUDIO_ID}/schedule/${WOMEN}/orders/${fakeId("gone-order")}/cancel?view=week`,
    session,
  });
  expect(await panel()).toBeTruthy();
  expect(screen.queryByRole("dialog", { name: /Maja Lind/ })).toBeNull();
});

test("a malformed order id never reaches the backend", async () => {
  using _clock = fixedClockResource();
  await using session = sessionSession();
  await using _app = await renderApp({
    initialEntry: `/studio/${STUDIO_ID}/schedule/${WOMEN}/orders/not-an-order/cancel?view=week`,
    session,
  });

  expect(await panel()).toBeTruthy();
  expect(session.backend.subscriptions().some((row) => row.name === "roster:orderToCancel")).toBe(
    false,
  );
});
