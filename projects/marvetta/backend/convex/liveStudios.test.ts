import { expect, test } from "vitest";
import { api } from "./_generated/api";
import {
  bookingCustomer,
  coachWithStudio,
  frozenClock,
  offeringInput,
  setupBackend,
} from "./test.setup";

/** Monday 15 March 2027, 09:00 UTC (10:00 in Stockholm). */
const MONDAY = "2027-03-15T09:00:00.000Z";

test("a studio's addresses are live only once its coach makes it live", async () => {
  const t = setupBackend();
  const elin = await coachWithStudio(t, { name: "Kraft", subject: "elin" });
  const studioId = elin.studioId;
  const live = async (slug: string) => await t.query(api.liveStudios.bySlug, { slug });

  expect(await live(elin.placeholderId)).toBe(false);
  await elin.coach.mutation(api.studios.setLive, { live: true, studioId });
  expect(await live(elin.placeholderId)).toBe(true);

  // Claiming a name: the placeholder id now redirects, and both count.
  await elin.coach.mutation(api.studios.claimHandle, { handle: "kraft", studioId });
  await elin.coach.mutation(api.studios.claimHandle, { handle: "kraft-gym", studioId });
  expect(await live("kraft-gym")).toBe(true);
  expect(await live("KRAFT")).toBe(true);
  expect(await live(elin.placeholderId)).toBe(true);

  await elin.coach.mutation(api.studios.setLive, { live: false, studioId });
  expect(await live("kraft-gym")).toBe(false);
  expect(await live("kraft")).toBe(false);
  expect(await live("nobody-here")).toBe(false);
});

test("a booking link is live with its studio", async () => {
  using _clock = frozenClock(MONDAY);
  const t = setupBackend();
  const elin = await coachWithStudio(t, { name: "Kraft", subject: "elin" });
  const studioId = elin.studioId;
  const classId = await elin.coach.mutation(api.offerings.create, {
    kind: "class",
    offering: offeringInput({ weekly: { startLocal: "18:30", weekday: 2 } }),
    studioId,
  });
  await elin.coach.mutation(api.offerings.publish, { offeringId: classId, studioId });
  const offering = await elin.coach.query(api.offerings.get, {
    now: Date.now(),
    offeringId: classId,
    studioId,
  });
  const booked = await t.mutation(api.booking.bookSession, {
    customer: bookingCustomer({}),
    sessionId: offering.sessions[0]!._id,
  });
  const live = async (token: string) => await t.query(api.liveStudios.byBookingToken, { token });

  expect(await live(booked.token)).toBe(false);
  await elin.coach.mutation(api.studios.setLive, { live: true, studioId });
  expect(await live(booked.token)).toBe(true);
  expect(await live("not-a-token")).toBe(false);
  expect(await live("")).toBe(false);
});
