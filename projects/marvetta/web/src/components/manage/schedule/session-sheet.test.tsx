// @vitest-environment jsdom
import { fireEvent, screen, within } from "@testing-library/react";
import type { Doc } from "@marvetta/backend/convex/_generated/dataModel";
import { expect, test, vi } from "vitest";

import { useFormGuard } from "@/components/Form";
import { SessionSheetView } from "@/components/manage/schedule/session-sheet";
import type { SessionDetail, SessionSheetProps } from "@/components/manage/schedule/session-sheet";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";
import {
  CUSTOMERS,
  customerId,
  fakeId,
  FIXTURE_NOW,
  OFFERINGS,
  rosterEntry,
  sessionDetailFixture,
  SESSIONS,
  STUDIO_ID,
} from "@/test/studioFixtures";

type Props = Omit<SessionSheetProps, "overlay">;

function OpenSheet(props: Props) {
  const guard = useFormGuard({ onOpenChange: () => {}, open: true });
  return (
    <SessionSheetView
      {...props}
      overlay={{
        close: guard.close,
        guard,
        rootProps: { ...guard.rootProps, onOpenChangeComplete: () => {} },
      }}
    />
  );
}

function sheetProps(detail: SessionDetail): Props {
  return {
    accent: "rose",
    children: null,
    detail,
    location: null,
    now: FIXTURE_NOW,
    onMarkPaid: vi.fn(async () => {}),
    onPromote: vi.fn(async () => {}),
    onSetAttendance: vi.fn(),
    search: { view: "week", week: undefined },
    studioId: STUDIO_ID,
  };
}

test("a cancelled session shows why, and nothing can be changed", async () => {
  const detail: SessionDetail = { ...sessionDetailFixture(SESSIONS.cancelledFriday), waitlist: [] };
  using _view = await renderWithRouter(<OpenSheet {...sheetProps(detail)} />);

  const sheet = await screen.findByRole("dialog");
  expect(
    within(sheet).getByText(m.roster_cancelled_reason({ reason: "Coach is ill" })),
  ).toBeTruthy();
  expect(
    within(sheet).queryByRole("group", {
      name: m.roster_attendance_label({ name: "Maja Lind" }),
    }),
  ).toBeNull();
  expect(within(sheet).queryByRole("link", { name: m.roster_cancel_session() })).toBeNull();
  expect(within(sheet).queryByText(m.roster_mark_paid())).toBeNull();
});

test("a cancelled session without a reason says everyone was refunded", async () => {
  const session: Doc<"sessions"> = { ...SESSIONS.cancelledFriday, cancelReason: null };
  using _view = await renderWithRouter(
    <OpenSheet {...sheetProps(sessionDetailFixture(session))} />,
  );

  expect(await screen.findByText(m.roster_cancelled_no_reason())).toBeTruthy();
});

test("an empty course night: its own place, nobody booked, the course's queue", async () => {
  const session: Doc<"sessions"> = {
    ...SESSIONS.introWednesday,
    bookedCount: 0,
    location: {
      city: "Stockholm",
      directions: { en: "", sv: "" },
      postcode: "118 20",
      street: "Ringvägen 1",
      venueName: "Eriksdalshallen",
    },
  };
  const detail: SessionDetail = { offering: OFFERINGS.intro, roster: [], session, waitlist: [] };
  using _view = await renderWithRouter(<OpenSheet {...sheetProps(detail)} />);

  const sheet = await screen.findByRole("dialog");
  expect(within(sheet).getByText("Eriksdalshallen, Ringvägen 1, Stockholm")).toBeTruthy();
  expect(within(sheet).getByText(m.roster_empty())).toBeTruthy();
  expect(within(sheet).getByText(m.roster_course_queue_note())).toBeTruthy();
  expect(within(sheet).getByText(m.roster_waitlist_empty())).toBeTruthy();
});

test("payment states, and attendance toggling back to booked", async () => {
  const session = SESSIONS.beginnersToday;
  const detail: SessionDetail = {
    offering: OFFERINGS.beginners,
    roster: [
      rosterEntry({
        booking: { status: "noShow" },
        customer: CUSTOMERS.maja,
        order: { paymentMethod: "swish" },
        session,
      }),
      rosterEntry({
        booking: { status: "attended" },
        customer: CUSTOMERS.sam,
        order: { refundedOre: 5000, status: "partiallyRefunded" },
        session,
      }),
      rosterEntry({
        booking: { cancelledBy: "coach", status: "cancelled" },
        customer: CUSTOMERS.johan,
        order: { refundedOre: 20_000, status: "refunded" },
        session,
      }),
      rosterEntry({
        booking: { cancelledBy: "client", status: "cancelled" },
        customer: { ...CUSTOMERS.johan, _id: customerId("ola"), name: "Ola" },
        order: { status: "cancelled" },
        session,
      }),
    ],
    session,
    waitlist: [],
  };
  // Attendance shows once the session has started.
  const base: Props = { ...sheetProps(detail), now: session.startsAt + 60_000 };
  using _view = await renderWithRouter(<OpenSheet {...base} />);

  const sheet = await screen.findByRole("dialog");
  expect(within(sheet).getByText(m.roster_paid({ method: m.roster_method_swish() }))).toBeTruthy();
  expect(within(sheet).getByText(m.roster_partly_refunded())).toBeTruthy();
  expect(within(sheet).getByText(m.roster_cancelled_by_coach())).toBeTruthy();
  expect(within(sheet).getByText(m.roster_cancelled_by_client())).toBeTruthy();
  expect(within(sheet).getByText(m.roster_refunded_amount({ amount: "SEK 200" }))).toBeTruthy();

  const maja = within(sheet).getByRole("group", {
    name: m.roster_attendance_label({ name: "Maja Lind" }),
  });
  fireEvent.click(within(maja).getByRole("button", { name: m.roster_no_show() }));
  expect(base.onSetAttendance).toHaveBeenCalledWith({
    bookingId: detail.roster[0]!.booking._id,
    status: "confirmed",
  });
});

test("the waiting list reads in queue order, offered places included", async () => {
  const detail = sessionDetailFixture();
  const ida = detail.waitlist[0]!;
  const queue: SessionDetail = {
    ...detail,
    waitlist: [
      {
        customer: { ...ida.customer, name: "Second in line" },
        entry: { ...ida.entry, _id: fakeId("entry-second"), position: 2, status: "offered" },
      },
      ida,
      {
        customer: { ...ida.customer, name: "Already in" },
        entry: { ...ida.entry, _id: fakeId("entry-promoted"), position: 3, status: "promoted" },
      },
    ],
  };
  using _view = await renderWithRouter(<OpenSheet {...sheetProps(queue)} />);

  const sheet = await screen.findByRole("dialog");
  expect(within(sheet).getByText(m.roster_waitlist_title({ count: 2 }))).toBeTruthy();
  const names = within(sheet)
    .getAllByRole("button", { name: m.roster_promote() })
    .map((button) => button.closest("li")?.textContent ?? "");
  expect(names[0]).toContain("Ida Nilsson");
  expect(names[1]).toContain("Second in line");
});
