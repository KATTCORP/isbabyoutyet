// @vitest-environment jsdom
import type { api } from "@strongbysofie/backend/convex/_generated/api";
import type { Id } from "@strongbysofie/backend/convex/_generated/dataModel";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { FunctionReturnType } from "convex/server";
import { expect, test, vi } from "vitest";

import { ActivityView } from "@/components/admin/activity-view";
import type { ActivityFilter } from "@/components/admin/activity-view";
import { gapLabel } from "@/lib/admin-bookings";
import { loadPele } from "@/lib/machine-diagram";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";

type Page = NonNullable<FunctionReturnType<typeof api.activity.list>>;
type Diagrams = NonNullable<FunctionReturnType<typeof api.activity.diagrams>>;

const AT = Date.parse("2027-01-12T09:30:00.000Z");

function bookingId(id: string): Id<"bookings"> {
  // SAFETY: a Convex id is a string with a type-level brand; these never leave the tests.
  return id as Id<"bookings">;
}

function emailId(id: string): Id<"bookingEmails"> {
  // SAFETY: as `bookingId`.
  return id as Id<"bookingEmails">;
}

const PAGE: Page = {
  nextBefore: AT - 1000,
  rows: [
    {
      at: AT + 2000,
      bookingId: bookingId("b1"),
      by: "bookingEmail",
      email: null,
      event: "CONFIRMATION_SETTLED",
      from: "pending",
      ignored: [],
      kind: "step",
      machine: "adminNotice",
      problem: false,
      reasons: [],
      reference: "SBSDEMS17",
      to: "sent",
    },
    {
      at: AT + 1000,
      bookingId: bookingId("b1"),
      by: "server",
      email: "confirmation",
      event: "BOUNCED",
      from: "accepted",
      ignored: [],
      kind: "step",
      machine: "bookingEmail",
      problem: true,
      reasons: [],
      reference: "SBSDEMS17",
      to: "bounced",
    },
    {
      at: AT,
      bookingId: bookingId("b1"),
      by: "participant",
      email: null,
      event: "PARTICIPANT_BOOKED",
      from: "start",
      ignored: [],
      kind: "step",
      machine: "booking",
      problem: false,
      reasons: [],
      reference: "SBSDEMS17",
      to: "reserved",
    },
  ],
};

const EVERYTHING: ActivityFilter = {
  before: null,
  machine: null,
  problemsOnly: false,
  reference: null,
};

const DIAGRAMS: Diagrams = {
  adminNotice: {
    current: "sent",
    path: [
      { at: AT, event: "PARTICIPANT_BOOKED", from: "start", to: "pending" },
      { at: AT + 2000, event: "CONFIRMATION_SETTLED", from: "pending", to: "sent" },
    ],
    source: `stateDiagram-v2
  direction LR
  state "pending" as pending
  state "sent" as sent
  state "skipped" as skipped
  [*] --> pending : PARTICIPANT_BOOKED (participant) / await
  pending --> sent : CONFIRMATION_SETTLED from bookingEmail / send, starts job notifyAdmins
  pending --> skipped : HANDLED_BY_ADMIN from booking / skip
  pending --> sent : SETTLE_DEADLINE_PASSED after 15 minutes / send, starts job notifyAdmins`,
  },
  booking: {
    current: "reserved",
    path: [{ at: AT, event: "PARTICIPANT_BOOKED", from: "start", to: "reserved" }],
    source: `stateDiagram-v2
  direction LR
  state "reserved" as reserved
  state "paid" as paid
  state "cancelled" as cancelled
  [*] --> reserved : PARTICIPANT_BOOKED (participant) / book
  reserved --> cancelled : ADMIN_CANCELLED (admin) / cancel
  reserved --> paid : ADMIN_MARKED_PAID(receipt) (admin) / markPaid`,
  },
  emails: [
    {
      current: "bounced",
      id: emailId("e1"),
      kind: "confirmation",
      path: [{ at: AT + 1000, event: "BOUNCED", from: "accepted", to: "bounced" }],
      source: `stateDiagram-v2
  [*] --> accepted : ACCEPTED (server)
  accepted --> bounced : BOUNCED (server) / bounced`,
    },
  ],
  reference: "SBSDEMS17",
};

test("the log lists each step, newest first, with its booking, machine, change and sender; problems stand out", async () => {
  using view = await renderWithRouter(
    <ActivityView diagrams={null} filter={EVERYTHING} locale="sv" onFilter={vi.fn()} page={PAGE} />,
  );
  const rows = view.container.querySelectorAll("[data-activity-row]");
  expect([...rows].map((row) => row.textContent)).toEqual([
    expect.stringContaining("CONFIRMATION_SETTLED"),
    expect.stringContaining("BOUNCED"),
    expect.stringContaining("PARTICIPANT_BOOKED"),
  ]);
  // SAFETY: the three rows were just matched above.
  const bounced = rows[1] as HTMLElement;
  expect(bounced.dataset["problem"]).toBe("");
  expect(within(bounced).getByText(m.admin_activity_problem())).toBeTruthy();
  expect(bounced.textContent).toContain(
    m.admin_activity_machine_label_email({ kind: m.admin_activity_email_confirmation() }),
  );
  expect(bounced.textContent).toContain("accepted → bounced");
  expect(rows[0]?.textContent).toContain(m.admin_activity_by_bookingEmail());
  expect(rows[0]?.textContent).toContain(m.admin_activity_machine_label_adminNotice());
  expect(rows[2]?.textContent).toContain(m.admin_activity_machine_label_booking());
  expect(rows[2]?.textContent).toContain(m.admin_activity_by_participant());
  // Each reference leads to that booking's own history.
  // SAFETY: as `bounced`.
  const booked = rows[2] as HTMLElement;
  expect(within(booked).getByRole("link", { name: "SBSDEMS17" }).getAttribute("href")).toBe(
    "/admin/advanced/activity?reference=SBSDEMS17",
  );
});

test('what an admin did reads in plain words over the event\'s name: "Släppte in gratis"', async () => {
  const step = PAGE.rows[0];
  if (!step) {
    throw new Error("expected a step");
  }
  using view = await renderWithRouter(
    <ActivityView
      diagrams={null}
      filter={EVERYTHING}
      locale="sv"
      onFilter={vi.fn()}
      page={{
        ...PAGE,
        rows: [
          {
            ...step,
            by: "admin",
            event: "ADMIN_LET_IN_FREE",
            from: "reserved",
            machine: "booking",
            to: "free",
          },
        ],
      }}
    />,
  );
  const row = view.container.querySelector("[data-activity-row]");
  expect(row?.querySelector("[data-activity-plain]")?.textContent).toBe(
    m.admin_activity_event_let_in_free(),
  );
  expect(row?.textContent).toContain("ADMIN_LET_IN_FREE");
  expect(row?.textContent).toContain("reserved → free");
});

test("the filters and the pages are the address's: reference, machine, problems only, older", async () => {
  const onFilter = vi.fn<(filter: ActivityFilter) => void>();
  using _view = await renderWithRouter(
    <ActivityView
      diagrams={null}
      filter={{ ...EVERYTHING, before: AT }}
      locale="sv"
      onFilter={onFilter}
      page={PAGE}
    />,
  );
  fireEvent.change(screen.getByLabelText(m.admin_activity_filter_reference()), {
    target: { value: " sbsdems17 " },
  });
  fireEvent.change(screen.getByLabelText(m.admin_activity_filter_machine()), {
    target: { value: "adminNotice" },
  });
  fireEvent.click(screen.getByLabelText(m.admin_activity_filter_problems()));
  fireEvent.click(screen.getByRole("button", { name: m.admin_activity_filter_apply() }));
  expect(onFilter).toHaveBeenLastCalledWith({
    before: null,
    machine: "adminNotice",
    problemsOnly: true,
    reference: "SBSDEMS17",
  });

  fireEvent.click(screen.getByRole("button", { name: m.admin_activity_older() }));
  expect(onFilter).toHaveBeenLastCalledWith({ ...EVERYTHING, before: AT - 1000 });
  fireEvent.click(screen.getByRole("button", { name: m.admin_activity_newest() }));
  expect(onFilter).toHaveBeenLastCalledWith(EVERYTHING);
  fireEvent.click(screen.getByRole("button", { name: m.admin_activity_filter_clear() }));
  expect(onFilter).toHaveBeenLastCalledWith(EVERYTHING);
});

test("one booking's diagrams: where each machine is, the path drawn, and the steps in words", async () => {
  // Loaded before, as by an earlier diagram: drawn at once (a first one shows "Ritar…" until then).
  await loadPele();
  using view = await renderWithRouter(
    <ActivityView
      diagrams={DIAGRAMS}
      filter={{ ...EVERYTHING, reference: "SBSDEMS17" }}
      locale="sv"
      onFilter={vi.fn()}
      page={PAGE}
    />,
  );
  expect(
    screen.getByRole("heading", { name: m.admin_diagrams_title({ reference: "SBSDEMS17" }) }),
  ).toBeTruthy();
  const [booking, notice, email] =
    view.container.querySelectorAll<HTMLElement>("[data-machine-diagram]");
  expect(booking?.textContent).toContain(m.admin_diagram_booking());
  expect(booking?.textContent).toContain(m.admin_diagram_now({ state: "reserved" }));
  expect(notice?.textContent).toContain(m.admin_diagram_adminNotice());
  expect(notice?.textContent).toContain(m.admin_diagram_now({ state: "sent" }));
  expect(
    [...(notice?.querySelectorAll("[data-diagram-steps] li") ?? [])].map(
      (step) => step.textContent?.split(" (")[0],
    ),
  ).toEqual(["PARTICIPANT_BOOKED: start → pending", "CONFIRMATION_SETTLED: pending → sent"]);
  expect(email?.textContent).toContain(m.admin_diagram_now({ state: "bounced" }));
  // Drawn by Pele once it has loaded: the state it is in, and the transitions it took.
  await waitFor(() => {
    expect(notice?.querySelector(".pele-node.current")?.getAttribute("data-id")).toBe("sent");
  });
  expect(notice?.querySelector(".pele-node.visited")?.getAttribute("data-id")).toBe("pending");
  expect([...(notice?.querySelectorAll("[data-taken]") ?? [])].length).toBe(2);
  expect([...(booking?.querySelectorAll("[data-taken]") ?? [])].length).toBe(1);
  // The drawing is hidden from screen readers: the list says the same.
  expect(notice?.querySelector(".machine-diagram")?.getAttribute("aria-hidden")).toBe("true");
});

test("each step says how long after the same booking's previous step it came, whatever is between", async () => {
  const step = PAGE.rows[0]!;
  using view = await renderWithRouter(
    <ActivityView
      diagrams={null}
      filter={EVERYTHING}
      locale="sv"
      onFilter={vi.fn()}
      page={{
        nextBefore: null,
        rows: [
          { ...step, at: AT + 2340 },
          { ...step, at: AT + 500, bookingId: bookingId("b2") },
          { ...step, at: AT + 340 },
          { ...step, at: AT },
        ],
      }}
    />,
  );
  const rows = [...view.container.querySelectorAll("[data-activity-row]")];
  expect(rows.map((row) => row.querySelector("[data-activity-gap]")?.textContent)).toEqual([
    m.admin_activity_later({ duration: gapLabel(2000, "sv") }),
    undefined,
    m.admin_activity_later({ duration: gapLabel(340, "sv") }),
    undefined,
  ]);
});

test("a gap is told in the largest unit that fits, down to milliseconds", () => {
  const gaps = [0, 340, 999, 1000, 2450, 59_999, 90_000, 5_400_000, 86_400_000, 216_000_000];
  // `Intl` puts a no-break space before the unit.
  expect(gaps.map((gap) => gapLabel(gap, "sv").replaceAll(/\s/g, " "))).toEqual([
    "0 ms",
    "340 ms",
    "999 ms",
    "1 s",
    "2,4 s",
    "59,9 s",
    "1,5 min",
    "1,5 tim",
    "1 d",
    "2,5 d",
  ]);
});

test("nothing to show says so", async () => {
  using _view = await renderWithRouter(
    <ActivityView
      diagrams={null}
      filter={EVERYTHING}
      locale="en"
      onFilter={vi.fn()}
      page={{ nextBefore: null, rows: [] }}
    />,
  );
  expect(screen.getByText(m.admin_activity_empty())).toBeTruthy();
  expect(screen.queryByRole("button", { name: m.admin_activity_older() })).toBeNull();
});

test("a step whose link the other machine ignored notes why, as no problem; an unknown sender is shown as it is", async () => {
  using view = await renderWithRouter(
    <ActivityView
      diagrams={null}
      filter={EVERYTHING}
      locale="sv"
      onFilter={vi.fn()}
      page={{
        nextBefore: null,
        rows: [
          {
            ...PAGE.rows[0]!,
            by: "operator",
            ignored: ["adminNotice refused CONFIRMATION_SETTLED: sent is final."],
          },
        ],
      }}
    />,
  );
  const row = view.container.querySelector("[data-activity-row]");
  expect(row?.textContent).toContain(
    m.admin_activity_ignored({
      reasons: "adminNotice refused CONFIRMATION_SETTLED: sent is final.",
    }),
  );
  expect(row?.textContent).toContain("operator");
  expect(row?.hasAttribute("data-problem")).toBe(false);
  expect(row?.textContent).not.toContain(m.admin_activity_problem());
});
