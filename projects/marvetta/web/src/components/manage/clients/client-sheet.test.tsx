// @vitest-environment jsdom
import { fireEvent, screen, within } from "@testing-library/react";
import type { Doc } from "@marvetta/backend/convex/_generated/dataModel";
import type { ReactNode } from "react";
import { expect, test, vi } from "vitest";

import { useFormGuard } from "@/components/Form";
import { ClientSheetView } from "@/components/manage/clients/client-sheet";
import type { ClientDetail, ClientSheetProps } from "@/components/manage/clients/client-sheet";
import type { OverlayControl } from "@/lib/overlay-nav";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";
import {
  CUSTOMERS,
  OFFERINGS,
  SESSIONS,
  STOCKHOLM,
  STUDIO_ID,
  fakeId,
  rosterEntry,
} from "@/test/studioFixtures";

/** A real, open form guard for the sheet; closing calls `onOpenChange(false)`. */
function OpenOverlay(props: {
  children: (overlay: OverlayControl) => ReactNode;
  onOpenChange: (open: boolean) => void;
}) {
  const guard = useFormGuard({ onOpenChange: props.onOpenChange, open: true });
  return props.children({
    close: guard.close,
    guard,
    rootProps: { ...guard.rootProps, onOpenChangeComplete: () => {} },
  });
}

function historyRow(opts: {
  session: Doc<"sessions">;
  status: Doc<"bookings">["status"];
}): ClientDetail["history"][number] {
  const offering = Object.values(OFFERINGS).find(
    (candidate) => candidate._id === opts.session.offeringId,
  )!;
  return {
    booking: rosterEntry({
      booking: { status: opts.status },
      customer: CUSTOMERS.maja,
      order: {},
      session: opts.session,
    }).booking,
    offering: { _id: offering._id, kind: offering.kind, title: offering.title },
    session: {
      _id: opts.session._id,
      localDate: opts.session.localDate,
      startsAt: opts.session.startsAt,
      status: opts.session.status,
      timeZone: opts.session.timeZone,
    },
  };
}

type ClientOrder = ClientDetail["orders"][number];
type ClientQueuePlace = ClientDetail["waitlist"][number];

function order(overrides: Partial<ClientOrder>): ClientOrder {
  return {
    _creationTime: Date.UTC(2026, 11, 1),
    _id: fakeId<"orders">("order-1"),
    accessToken: "token",
    cancelledAt: null,
    createdAt: Date.UTC(2026, 11, 1),
    currency: "SEK",
    customerId: CUSTOMERS.maja._id,
    offeringId: OFFERINGS.beginners._id,
    offeringTitle: OFFERINGS.beginners.title,
    paidAt: Date.UTC(2026, 11, 1),
    paymentMethod: "card",
    platformFeeOre: 0,
    refundedOre: 0,
    status: "paid",
    studioId: STUDIO_ID,
    totalOre: 20_000,
    ...overrides,
  };
}

function waitlistEntry(overrides: Partial<ClientQueuePlace>): ClientQueuePlace {
  return {
    _creationTime: Date.UTC(2026, 11, 12),
    _id: fakeId<"waitlistEntries">("entry-1"),
    createdAt: Date.UTC(2026, 11, 12),
    customerId: CUSTOMERS.maja._id,
    offeringId: OFFERINGS.women._id,
    offeringTitle: OFFERINGS.women.title,
    position: 2,
    sessionId: SESSIONS.womenThursday._id,
    status: "waiting",
    studioId: STUDIO_ID,
    ...overrides,
  };
}

/** Maja: two sessions ahead, an attended class, a no-show and a cancelled one; three orders; two queues. */
function majaDetail(): ClientDetail {
  return {
    customer: CUSTOMERS.maja,
    // Newest first, as `clients.get` returns it.
    history: [
      historyRow({ session: SESSIONS.beginnersNextWeek, status: "confirmed" }),
      historyRow({ session: SESSIONS.womenThursday, status: "held" }),
      historyRow({ session: SESSIONS.beginnersToday, status: "attended" }),
      historyRow({ session: SESSIONS.cancelledFriday, status: "cancelled" }),
      historyRow({ session: SESSIONS.beginnersLastWeek, status: "noShow" }),
    ].toSorted((a, b) => b.session.startsAt - a.session.startsAt),
    orders: [
      order({}),
      order({
        _id: fakeId<"orders">("order-2"),
        paymentMethod: "swish",
        refundedOre: 5000,
        status: "partiallyRefunded",
      }),
      order({
        _id: fakeId<"orders">("order-3"),
        offeringId: OFFERINGS.pt._id,
        offeringTitle: OFFERINGS.pt.title,
        paidAt: null,
        paymentMethod: "on_site",
        status: "pending",
      }),
    ],
    waitlist: [
      waitlistEntry({}),
      waitlistEntry({
        _id: fakeId<"waitlistEntries">("entry-2"),
        offeringId: OFFERINGS.intro._id,
        offeringTitle: OFFERINGS.intro.title,
        sessionId: null,
        status: "promoted",
      }),
    ],
  };
}

async function renderSheet(overrides: Partial<Omit<ClientSheetProps, "overlay">> = {}) {
  const onSaveNotes = vi.fn<(notes: string) => Promise<void>>(async () => {});
  const onOpenChange = vi.fn<(open: boolean) => void>();
  const view = await renderWithRouter(
    <OpenOverlay onOpenChange={onOpenChange}>
      {(overlay) => (
        <ClientSheetView
          currency="SEK"
          detail={majaDetail()}
          now={SESSIONS.beginnersToday.startsAt + 1}
          onSaveNotes={onSaveNotes}
          overlay={overlay}
          studioId={STUDIO_ID}
          timeZone={STOCKHOLM}
          {...overrides}
        >
          {null}
        </ClientSheetView>
      )}
    </OpenOverlay>,
  );
  return Object.assign(view, { onOpenChange, onSaveNotes });
}

function section(title: string) {
  return screen.getByRole("heading", { name: title }).closest("section")!;
}

test("the panel introduces the client with their totals", async () => {
  using _sheet = await renderSheet();

  const dialog = screen.getByRole("dialog");
  expect(within(dialog).getByRole("heading", { name: "Maja Lind" })).toBeTruthy();
  expect(
    within(dialog).getByRole("link", { name: "maja.lind@example.com" }).getAttribute("href"),
  ).toBe("mailto:maja.lind@example.com");
  expect(within(dialog).getByText(m.client_consent_yes())).toBeTruthy();
  expect(within(dialog).getByText(m.locale_sv())).toBeTruthy();
  expect(within(dialog).getByText(m.client_stat_bookings()).nextElementSibling?.textContent).toBe(
    "24",
  );
});

test("bookings split into what's coming and what's been, each opening its session", async () => {
  using _sheet = await renderSheet();

  const upcoming = within(section(m.client_upcoming_title())).getAllByRole("link");
  // Soonest first.
  expect(upcoming.map((link) => link.textContent)).toEqual([
    expect.stringContaining("Women's training"),
    expect.stringContaining(m.client_session_cancelled()),
    expect.stringContaining("Muay Thai for beginners"),
  ]);
  expect(upcoming[1]?.textContent).toContain(m.client_booking_cancelled());
  expect(upcoming[0]?.textContent).toContain(m.client_booking_held());
  expect(upcoming[0]?.getAttribute("href")).toBe(
    `/studio/${STUDIO_ID}/schedule/${SESSIONS.womenThursday._id}?view=week&week=2026-12-14`,
  );

  const past = within(section(m.client_history_title()));
  expect(past.getByText(m.client_booking_attended())).toBeTruthy();
  expect(past.getByText(m.client_booking_no_show())).toBeTruthy();
});

test("orders show how they were paid and what was refunded; queues their place", async () => {
  using _sheet = await renderSheet();

  const orders = within(section(m.client_orders_title()));
  expect(orders.getByText(m.client_order_refunded({ amount: "SEK 50" }))).toBeTruthy();
  expect(orders.getByText(new RegExp(m.client_order_partly_refunded()))).toBeTruthy();
  expect(orders.getByText(new RegExp(m.client_method_on_site()))).toBeTruthy();
  expect(orders.getByText(OFFERINGS.pt.title.en)).toBeTruthy();

  const queues = within(section(m.client_queue_title()));
  expect(queues.getByText(m.client_queue_place({ position: 2 }))).toBeTruthy();
  expect(queues.getByText(m.client_queue_course())).toBeTruthy();
  expect(queues.getByText(m.client_waitlist_promoted())).toBeTruthy();
});

test("a new client without history says so plainly", async () => {
  using _sheet = await renderSheet({
    detail: {
      customer: { ...CUSTOMERS.johan, marketingConsentAt: null },
      history: [],
      orders: [],
      waitlist: [],
    },
  });

  expect(screen.getByText(m.client_history_empty())).toBeTruthy();
  expect(screen.getByText(m.client_orders_empty())).toBeTruthy();
  expect(screen.getByText(m.client_consent_no())).toBeTruthy();
  expect(screen.queryByRole("heading", { name: m.client_upcoming_title() })).toBeNull();
  expect(screen.queryByRole("heading", { name: m.client_queue_title() })).toBeNull();
  expect(screen.getAllByText(m.clients_never_visited()).length).toBeGreaterThan(0);
});

test("the notes save as written, and too long a note never leaves", async () => {
  using sheet = await renderSheet();

  const notes = screen.getByRole("textbox", { name: m.client_notes_title() });
  expect(notes).toHaveProperty("value", CUSTOMERS.maja.notes);
  fireEvent.change(notes, { target: { value: "x".repeat(2001) } });
  fireEvent.click(screen.getByRole("button", { name: m.client_notes_save() }));
  expect(await screen.findByText(m.client_notes_too_long())).toBeTruthy();
  expect(sheet.onSaveNotes).not.toHaveBeenCalled();

  fireEvent.change(notes, { target: { value: "Knee is fine now. " } });
  fireEvent.click(screen.getByRole("button", { name: m.client_notes_save() }));
  await vi.waitFor(() => {
    expect(sheet.onSaveNotes).toHaveBeenCalledWith("Knee is fine now. ");
  });
  await vi.waitFor(() => {
    expect(notes).toHaveProperty("value", "Knee is fine now.");
  });
});

test("an order with sessions still to come can be cancelled from the panel", async () => {
  const detail = majaDetail();
  const women = detail.history.find((row) => row.session._id === SESSIONS.womenThursday._id)!;
  using _sheet = await renderSheet({
    detail: {
      ...detail,
      orders: [
        order({
          _id: women.booking.orderId,
          offeringId: OFFERINGS.women._id,
          offeringTitle: OFFERINGS.women.title,
        }),
        ...detail.orders,
      ],
    },
  });

  const orders = within(section(m.client_orders_title()));
  // Only the order with a session ahead: the others' sessions have been.
  expect(orders.getAllByText(m.client_order_left({ count: 1 }))).toHaveLength(1);
  expect(
    orders
      .getByRole("link", { name: m.client_order_cancel_label({ title: "Women's training" }) })
      .getAttribute("href"),
  ).toBe(
    `/studio/${STUDIO_ID}/clients/${CUSTOMERS.maja._id}/orders/${women.booking.orderId}/cancel`,
  );
});
