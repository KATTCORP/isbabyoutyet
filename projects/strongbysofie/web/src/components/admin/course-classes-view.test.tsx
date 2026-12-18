// @vitest-environment jsdom
import type { Id } from "@strongbysofie/backend/convex/_generated/dataModel";
import { fireEvent, screen, within } from "@testing-library/react";
import { QueryClientProvider, removeAll } from "@raf-query/react";
import type { ClassCancelledEmailContext } from "@strongbysofie/backend/src/emailInputs";
import type { RenderedEmail } from "@strongbysofie/backend/src/emailPreviewCatalog";
import { subscribingReader } from "@workspace/convex-query";
import { makeTestConvexClient } from "@workspace/convex-query/testing";
import { toast } from "sonner";
import { expect, test, vi } from "vitest";

import { CourseClassesView } from "@/components/admin/course-classes-view";
import type {
  ClassActions,
  ClassesCourse,
  CourseClassesData,
} from "@/components/admin/course-classes-view";
import { priceLabel } from "@/lib/course-format";
import { classCancelledEmailQueryOf } from "@/lib/email-previews";
import { makeQueryClient } from "@/lib/query-client";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";
import { renderWithRouter } from "@/test/renderWithRouter";

/** Ids as Convex types them, for fixtures that never reach a backend. */
function id<TTable extends "bookingEmails" | "bookings" | "classCancellations" | "courses">(
  value: string,
): Id<TTable> {
  // SAFETY: a Convex id is a string with a type-level brand; these never leave the tests.
  return value as Id<TTable>;
}

/** Three weeks of Tuesdays from 19 January 2027. */
const COURSE: ClassesCourse = {
  _id: id("course-mamma"),
  sessions: [{ endTime: "11:00", id: "tue", note: null, startTime: "10:00", weekday: 2 }],
  slug: "mammatraning-var-2027",
  startDate: "2027-01-19",
  status: "open",
  title: { en: "Postnatal training, spring", sv: "Mammaträning vår" },
  venue: { address: "Barkgatan 9", city: "Malmö", name: "Malmö Muay Thai" },
  weeks: 3,
};

const ANNA = {
  amountSek: 960,
  email: "anna@example.com",
  id: id<"bookings">("booking-anna"),
  locale: "sv",
  name: "Anna Andersson",
  reference: "ANNA22",
  sessionIds: ["tue"],
  status: "paid",
} as const satisfies CourseClassesData["bookings"][number];

const BEA = {
  ...ANNA,
  email: "bea@example.com",
  id: id<"bookings">("booking-bea"),
  locale: "en",
  name: "Bea Berg",
  reference: "BEA222",
  status: "booked",
} as const satisfies CourseClassesData["bookings"][number];

/** The second Tuesday, cancelled and emailed: Anna's arrived, Bea's was given up on. */
const CANCELLED: CourseClassesData["cancellations"][number] = {
  at: Date.parse("2027-01-20T10:00:00Z"),
  date: "2027-01-26",
  effectiveAt: null,
  emailParticipants: true,
  emails: [
    {
      attempts: 1,
      bookingId: ANNA.id,
      id: id("email-anna"),
      problem: null,
      retryable: false,
      status: "delivered",
      statusAt: Date.parse("2027-01-20T10:00:05Z"),
      to: ANNA.email,
    },
    {
      attempts: 12,
      bookingId: BEA.id,
      id: id("email-bea"),
      problem: "Gave up after 12 attempts: Resend rejected the message (503)",
      retryable: true,
      status: "gave_up",
      statusAt: Date.parse("2027-01-21T06:00:00Z"),
      to: BEA.email,
    },
  ],
  id: id("cancellation-1"),
  matches: true,
  message: "Vi ses nästa vecka!",
  reason: "Jag är sjuk 🤒",
  sessionId: "tue",
};

/** A stand-in for the backend's rendering of the email: the reason and the date. */
function previewRender() {
  return vi.fn<(context: ClassCancelledEmailContext) => Promise<RenderedEmail>>(
    async (context) => ({
      html: `<p>${context.cancellation.reason}</p>`,
      subject: `Inställt: ${context.cancellation.date}`,
      text: context.cancellation.reason,
    }),
  );
}

function actions(overrides: Partial<ClassActions>): ClassActions {
  return {
    loadedAt: Date.now(),
    now: "2027-01-22T09:00",
    onCancel: vi.fn<ClassActions["onCancel"]>(async () => ({ alreadyCancelled: false })),
    onRetryEmail: vi.fn<ClassActions["onRetryEmail"]>(async () => {}),
    onUndo: vi.fn<ClassActions["onUndo"]>(async () => "undone"),
    previewQuery: classCancelledEmailQueryOf(previewRender()),
    ...overrides,
  };
}

/** The page under a real router and a browser query client (the email preview reads through it). */
async function renderClasses(opts: {
  actions: ClassActions;
  data: Omit<CourseClassesData, "undoWindowMs">;
  locale: Locale;
}) {
  const backend = makeTestConvexClient(vi.fn());
  const queryClient = makeQueryClient({
    isServer: false,
    live: null,
    reader: subscribingReader(backend.client),
  });
  const view = await renderWithRouter(
    <QueryClientProvider client={queryClient}>
      <CourseClassesView
        actions={opts.actions}
        course={COURSE}
        data={{ ...opts.data, undoWindowMs: 60_000 }}
        locale={opts.locale}
      />
    </QueryClientProvider>,
  );
  return {
    [Symbol.dispose]: () => {
      view[Symbol.dispose]();
      removeAll(queryClient);
    },
  } satisfies Disposable;
}

function row(date: string) {
  const found = document.querySelector<HTMLElement>(`[data-class="tue-${date}"]`);
  if (!found) {
    throw new Error(`expected the class on ${date}`);
  }
  return within(found);
}

test("every class in order: a past one, a cancelled one with its emails, and one to cancel", async () => {
  const onRetryEmail = vi.fn<ClassActions["onRetryEmail"]>(async () => {});
  using _view = await renderClasses({
    actions: actions({ onRetryEmail }),
    data: { bookings: [ANNA, BEA], cancellations: [CANCELLED] },
    locale: "sv",
  });

  const states = [...document.querySelectorAll("[data-class]")].map((li) => [
    li.getAttribute("data-class"),
    li.getAttribute("data-class-state"),
  ]);
  expect(states).toEqual([
    ["tue-2027-01-19", "past"],
    ["tue-2027-01-26", "cancelled"],
    ["tue-2027-02-02", "on"],
  ]);
  expect(row("2027-01-19").queryByRole("button", { name: m.admin_class_cancel() })).toBeNull();
  expect(row("2027-02-02").getByRole("button", { name: m.admin_class_cancel() })).toBeTruthy();
  expect(row("2027-02-02").getByText(m.admin_classes_booked({ booked: 2, paid: 1 }))).toBeTruthy();

  const cancelled = row("2027-01-26");
  expect(cancelled.getByText(m.admin_classes_cancelled_badge())).toBeTruthy();
  expect(cancelled.getByText("Jag är sjuk 🤒")).toBeTruthy();
  expect(cancelled.getByText("Vi ses nästa vecka!")).toBeTruthy();
  // Each person, whether they paid (refunds are Sofie's), and where their email stands.
  const lines = [...document.querySelectorAll("[data-email-status]")].map((li) => [
    li.getAttribute("data-email-status"),
    li.textContent ?? "",
  ]);
  expect(lines.map(([status]) => status)).toEqual(["delivered", "gave_up"]);
  expect(lines[0]?.[1]).toContain(
    `Anna Andersson · ${m.admin_class_paid({ amount: priceLabel(960, "sv") })}`,
  );
  expect(lines[1]?.[1]).toContain(`Bea Berg · ${m.admin_class_unpaid()}`);
  expect(lines[1]?.[1]).toContain("Resend rejected the message (503)");

  fireEvent.click(cancelled.getByRole("button", { name: m.admin_class_email_retry() }));
  expect(onRetryEmail).toHaveBeenCalledWith("email-bea");
});

test("the cancel sheet names who is booked and who has paid, previews the email, and cancels", async () => {
  const onCancel = vi.fn<ClassActions["onCancel"]>(async () => ({ alreadyCancelled: false }));
  const render = previewRender();
  const given = actions({ onCancel, previewQuery: classCancelledEmailQueryOf(render) });
  using _view = await renderClasses({
    actions: given,
    data: { bookings: [ANNA, BEA], cancellations: [] },
    locale: "sv",
  });

  fireEvent.click(row("2027-02-02").getByRole("button", { name: m.admin_class_cancel() }));
  const sheet = within(await screen.findByRole("dialog"));
  expect(sheet.getByText(m.admin_class_booked_title({ count: 2 }))).toBeTruthy();
  const booked = [...document.querySelectorAll("[data-booked]")].map((li) => li.textContent);
  expect(booked).toEqual([
    `Anna Andersson${m.admin_class_paid({ amount: priceLabel(960, "sv") })}`,
    `Bea Berg${m.admin_class_unpaid()}`,
  ]);
  expect(sheet.getByText(m.admin_class_refund_note())).toBeTruthy();

  // Without a reason it won't go.
  fireEvent.click(sheet.getByRole("button", { name: m.admin_class_cancel_submit() }));
  expect(await sheet.findByText(m.admin_class_cancel_reason_missing())).toBeTruthy();
  expect(onCancel).not.toHaveBeenCalled();

  fireEvent.change(sheet.getByLabelText(m.admin_class_cancel_reason()), {
    target: { value: "Jag är sjuk 🤒" },
  });
  // Unticked, there is no message to write; ticked again, there is.
  fireEvent.click(sheet.getByRole("checkbox"));
  expect(sheet.queryByLabelText(m.admin_class_cancel_message())).toBeNull();
  fireEvent.click(sheet.getByRole("checkbox"));
  fireEvent.change(sheet.getByLabelText(m.admin_class_cancel_message()), {
    target: { value: "Vi ses på torsdag!" },
  });
  // The preview is the email as the first booked gets it, with what the form says now.
  await vi.waitFor(() => {
    expect(render).toHaveBeenLastCalledWith(
      expect.objectContaining({
        booking: expect.objectContaining({ locale: "sv", participant: { name: "Anna Andersson" } }),
        cancellation: {
          date: "2027-02-02",
          message: "Vi ses på torsdag!",
          reason: "Jag är sjuk 🤒",
          sessionId: "tue",
        },
      }),
    );
  });
  expect(
    await sheet.findByText(m.admin_class_preview_caption({ subject: "Inställt: 2027-02-02" })),
  ).toBeTruthy();

  fireEvent.click(sheet.getByRole("button", { name: m.admin_class_cancel_submit() }));
  await vi.waitFor(() => {
    expect(onCancel).toHaveBeenCalledWith({
      courseId: "course-mamma",
      date: "2027-02-02",
      emailParticipants: true,
      message: "Vi ses på torsdag!",
      reason: "Jag är sjuk 🤒",
      sessionId: "tue",
    });
  });
});

test("with nobody booked yet, whoever books before it is final can still be emailed; a refusal is said in the sheet", async () => {
  const onCancel = vi.fn<ClassActions["onCancel"]>(async () => {
    throw new Error(m.admin_class_error_started());
  });
  using _view = await renderClasses({
    actions: actions({ onCancel }),
    data: { bookings: [], cancellations: [] },
    locale: "sv",
  });

  fireEvent.click(row("2027-02-02").getByRole("button", { name: m.admin_class_cancel() }));
  const sheet = within(await screen.findByRole("dialog"));
  expect(sheet.getByText(m.admin_class_booked_none())).toBeTruthy();
  const box = sheet.getByRole("checkbox");
  expect(box).toHaveProperty("checked", false);
  expect(box).toHaveProperty("disabled", false);
  expect(sheet.getByText(m.admin_class_cancel_email_nobody())).toBeTruthy();
  expect(sheet.queryByLabelText(m.admin_class_cancel_message())).toBeNull();

  fireEvent.change(sheet.getByLabelText(m.admin_class_cancel_reason()), {
    target: { value: "Gymmet är stängt" },
  });
  fireEvent.click(sheet.getByRole("button", { name: m.admin_class_cancel_submit() }));
  expect(await sheet.findByRole("alert")).toHaveProperty(
    "textContent",
    m.admin_class_error_started(),
  );
  expect(onCancel).toHaveBeenCalledWith(
    expect.objectContaining({ emailParticipants: false, message: null }),
  );
  // Ticked, it goes as she set it.
  fireEvent.click(box);
  fireEvent.click(sheet.getByRole("button", { name: m.admin_class_cancel_submit() }));
  await vi.waitFor(() => {
    expect(onCancel).toHaveBeenLastCalledWith(expect.objectContaining({ emailParticipants: true }));
  });
});

test("a cancellation an edit left behind is named, and a draft has no classes to cancel", async () => {
  {
    using _view = await renderClasses({
      actions: actions({}),
      data: { bookings: [], cancellations: [{ ...CANCELLED, date: "2027-01-27", matches: false }] },
      locale: "sv",
    });
    expect(screen.getByText(m.admin_classes_orphans({ count: 1 }))).toBeTruthy();
  }
  using _draft = await renderWithRouter(
    <CourseClassesView
      actions={actions({})}
      course={{ ...COURSE, status: "draft" }}
      data={{ bookings: [], cancellations: [], undoWindowMs: 60_000 }}
      locale="sv"
    />,
  );
  expect(screen.getByText(m.admin_classes_draft())).toBeTruthy();
  expect(screen.queryByRole("button", { name: m.admin_class_cancel() })).toBeNull();
});

test("just cancelled, nothing has happened yet: it counts down where the window is, and can be undone", async () => {
  const onUndo = vi.fn<ClassActions["onUndo"]>(async () => "already_undone");
  const at = Date.now() - 15_000;
  using _view = await renderClasses({
    actions: actions({ onUndo }),
    data: {
      bookings: [ANNA],
      cancellations: [
        { ...CANCELLED, at, date: "2027-02-02", effectiveAt: at + 60_000, emails: [] },
      ],
    },
    locale: "sv",
  });

  expect(
    document.querySelector('[data-class="tue-2027-02-02"]')?.getAttribute("data-class-state"),
  ).toBe("pending");
  const pending = row("2027-02-02");
  expect(pending.getByText(m.admin_classes_pending_badge())).toBeTruthy();
  expect(pending.getByText("Jag är sjuk 🤒")).toBeTruthy();
  // The countdown is CSS: a minute long, a quarter of it gone, from 60 seconds.
  const countdown = document.querySelector<HTMLElement>("[data-undo-countdown]");
  expect(countdown?.style.getPropertyValue("--undo-ms")).toBe("60000ms");
  expect(countdown?.style.getPropertyValue("--undo-from")).toBe("60");
  expect(
    Number.parseInt(countdown?.style.getPropertyValue("--undo-delay") ?? "", 10),
  ).toBeLessThanOrEqual(-15_000);
  // No emails to show yet, and nothing to retry.
  expect(document.querySelector("[data-email-status]")).toBeNull();

  // Screen readers hear when it becomes final; the seconds are for the eye.
  expect(countdown?.getAttribute("aria-hidden")).toBe("true");
  expect(pending.getByText(/^Blir slutgiltigt kl\. \d\d:\d\d:\d\d\./)).toBeTruthy();

  const undo = pending.getByRole("button", {
    name: m.admin_class_undo_label({ class: "Tisdag 2 februari 10:00–11:00" }),
  });
  fireEvent.click(undo);
  expect(onUndo).toHaveBeenCalledWith("cancellation-1");
  // While it is on its way it can't be pressed again.
  expect(undo).toHaveProperty("disabled", true);
  await vi.waitFor(() => {
    expect(undo).toHaveProperty("disabled", false);
  });
});

test("what Sofie is told: too late or done to undo, and a call that failed", async () => {
  const error = vi.spyOn(toast, "error").mockImplementation(() => 0);
  const success = vi.spyOn(toast, "success").mockImplementation(() => 0);
  using _spies = { [Symbol.dispose]: () => vi.restoreAllMocks() } satisfies Disposable;
  const answers: Array<Awaited<ReturnType<ClassActions["onUndo"]>>> = ["too_late", "undone"];
  const at = Date.now();
  using _view = await renderClasses({
    actions: actions({
      onRetryEmail: vi.fn<ClassActions["onRetryEmail"]>(async () => {
        throw new Error("offline");
      }),
      onUndo: vi.fn<ClassActions["onUndo"]>(async () => {
        const answer = answers.shift();
        if (answer === undefined) {
          throw new Error("offline");
        }
        return answer;
      }),
    }),
    data: {
      bookings: [ANNA, BEA],
      cancellations: [
        CANCELLED,
        { ...CANCELLED, at, date: "2027-02-02", effectiveAt: at + 60_000, emails: [] },
      ],
    },
    locale: "sv",
  });

  // Undo: too late, then done, then the call fails.
  const undo = row("2027-02-02").getByRole("button", {
    name: m.admin_class_undo_label({ class: "Tisdag 2 februari 10:00–11:00" }),
  });
  for (const told of [
    () => error.mock.calls.some(([text]) => text === m.admin_class_undo_too_late_toast()),
    () => success.mock.calls.some(([text]) => text === m.admin_class_undone_toast()),
    () => error.mock.calls.some(([text]) => text === m.admin_class_action_failed()),
  ]) {
    fireEvent.click(undo);
    await vi.waitFor(() => {
      expect(told()).toBe(true);
    });
  }
  // A retry that fails says so.
  error.mockClear();
  fireEvent.click(row("2027-01-26").getByRole("button", { name: m.admin_class_email_retry() }));
  await vi.waitFor(() => {
    expect(error).toHaveBeenCalledWith(m.admin_class_action_failed());
  });
});

test("cancelling a class another tab cancelled first says so, and nothing more", async () => {
  const info = vi.spyOn(toast, "info").mockImplementation(() => 0);
  using _spies = { [Symbol.dispose]: () => vi.restoreAllMocks() } satisfies Disposable;
  using _view = await renderClasses({
    actions: actions({
      onCancel: vi.fn<ClassActions["onCancel"]>(async () => ({ alreadyCancelled: true })),
    }),
    data: { bookings: [ANNA], cancellations: [] },
    locale: "sv",
  });
  fireEvent.click(row("2027-02-02").getByRole("button", { name: m.admin_class_cancel() }));
  const sheet = within(await screen.findByRole("dialog"));
  fireEvent.change(sheet.getByLabelText(m.admin_class_cancel_reason()), {
    target: { value: "Sjuk" },
  });
  fireEvent.click(sheet.getByRole("button", { name: m.admin_class_cancel_submit() }));
  await vi.waitFor(() => {
    expect(info).toHaveBeenCalledWith(m.admin_class_already_cancelled_toast());
  });
});

test("an email that can't be written hides the preview, not the form; with nobody booked it is in the page's language", async () => {
  const render = vi.fn<(context: ClassCancelledEmailContext) => Promise<RenderedEmail>>(
    async () => {
      throw new Error("React Email failed to load");
    },
  );
  using _view = await renderClasses({
    actions: actions({ previewQuery: classCancelledEmailQueryOf(render) }),
    data: { bookings: [], cancellations: [] },
    locale: "en",
  });

  fireEvent.click(row("2027-02-02").getByRole("button", { name: m.admin_class_cancel() }));
  const sheet = within(await screen.findByRole("dialog"));
  await vi.waitFor(() => {
    expect(render).toHaveBeenCalledWith(
      expect.objectContaining({
        booking: expect.objectContaining({ locale: "en", participant: { name: "Anna Andersson" } }),
      }),
    );
    expect(sheet.queryByText(m.admin_class_preview_loading())).toBeNull();
  });
  expect(document.querySelector("[data-class-email-preview]")).toBeNull();
  expect(sheet.getByRole("button", { name: m.admin_class_cancel_submit() })).toBeTruthy();
});

test("a class starting before a cancellation could become final can't be cancelled any more", async () => {
  using _view = await renderClasses({
    locale: "sv",
    // 09:59:30 in Malmö on Tuesday 2 February: with a minute to undo, 10:00 is too soon.
    actions: actions({ loadedAt: Date.parse("2027-02-02T08:59:30Z"), now: "2027-02-02T09:59" }),
    data: { bookings: [ANNA], cancellations: [] },
  });

  expect(
    document.querySelector('[data-class="tue-2027-02-02"]')?.getAttribute("data-class-state"),
  ).toBe("too_soon");
  expect(row("2027-02-02").queryByRole("button", { name: m.admin_class_cancel() })).toBeNull();
  expect(row("2027-02-02").getByText(m.admin_classes_too_soon())).toBeTruthy();
});
