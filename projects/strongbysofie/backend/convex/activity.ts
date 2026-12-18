/**
 * The admin's "Avancerat → Aktivitet": what a booking's two machines (the
 * booking itself and its admin notice) and its emails' did, step by step, from the history the `stateMachines` component keeps
 * (`listHistory`), and one booking's machines as diagrams with the path it
 * took. Admins only: every query answers `null` to anyone else. Nothing in
 * it is personal: a booking's reference, which of its emails, the events
 * and states, and who sent each (a role, a timer, the other machine).
 *
 * The component lists one row's history at a time, so the log pages by
 * booking (newest made first, by `_creationTime`), each page every step of
 * its bookings and their emails, newest first (backend README, Activity).
 */
import { drawStateDiagram } from "@convex-dev/state-machines";
import type { HistoryEntry } from "@convex-dev/state-machines";
import { v } from "convex/values";
import type { Infer } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { query } from "./_generated/server";
import type { QueryCtx } from "./_generated/server";
import { isAdminCaller } from "./adminAccess";
import { bookingEmail } from "./bookingEmailMachine";
import { bookingEmailKindValidator } from "./bookingEmailValidators";
import { adminNotice, booking as bookingMachine } from "./bookingMachine";
// The machines' catalog: `listHistory` needs it loaded, and a Convex function file only
// loads what it imports (convex-test loads every module, so only a deployment shows this).
import "./machines";

/** How many bookings one page of the log covers. */
export const ACTIVITY_PAGE_BOOKINGS = 10;

/** More steps than one row takes; a row's history is read up to here. */
const MAX_STEPS_PER_ROW = 200;

/** The states and events that mean something went wrong, for "problems only". */
const PROBLEM_STATES: ReadonlySet<string> = new Set([
  "bounced",
  "complained",
  "failed",
  "gave_up",
  "rejected",
  "suppressed",
]);

const machineValidator = v.union(
  v.literal("booking"),
  v.literal("adminNotice"),
  v.literal("bookingEmail"),
);

/**
 * Events by the names they had before they were named as facts, or before
 * an email could be given on the page of a booking made without one
 * (`PARTICIPANT_CHANGED_EMAIL`): history written then reads with today's
 * names, so the log and the diagrams' paths match the rules.
 */
const RENAMED_EVENTS: ReadonlyMap<string, string> = new Map([
  ["BOOK", "PARTICIPANT_BOOKED"],
  ["CANCEL", "ADMIN_CANCELLED"],
  ["CHANGE_EMAIL", "PARTICIPANT_GAVE_EMAIL"],
  ["CONFIRMATION_DELIVERED", "CONFIRMATION_SETTLED"],
  ["CONFIRMATION_FAILED", "CONFIRMATION_SETTLED"],
  ["MARK_HANDLED", "ADMIN_MARKED_HANDLED"],
  ["MARK_PAID", "ADMIN_MARKED_PAID"],
  ["NOTIFY_ADMINS", "SETTLE_DEADLINE_PASSED"],
  ["PARTICIPANT_CHANGED_EMAIL", "PARTICIPANT_GAVE_EMAIL"],
  ["QUEUE", "EMAIL_REQUESTED"],
  ["RETRY", "RETRY_DUE"],
  ["SEND_CONFIRMATION", "CONFIRMATION_REQUESTED"],
  ["SEND_RECEIPT", "RECEIPT_REQUESTED"],
  ["SILENT", "WEBHOOK_SILENT"],
  ["STALLED", "ATTEMPT_STALLED"],
  ["TRY_FAILED", "SEND_ATTEMPT_FAILED"],
  ["TRY_REFUSED", "SEND_ATTEMPT_REFUSED"],
]);

/** A step as the log shows it: today's event name, and the sending machine without its row id. */
function current(fact: HistoryEntry): HistoryEntry {
  return {
    ...fact,
    // A linked machine's sender is `<machine>:<id>`: the machine is what the log says.
    by: fact.by.split(":")[0] ?? fact.by,
    event: RENAMED_EVENTS.get(fact.event) ?? fact.event,
  };
}

/** The email events that mean a try went wrong. */
const PROBLEM_EVENTS: ReadonlySet<string> = new Set([
  "SEND_ATTEMPT_FAILED",
  "SEND_ATTEMPT_REFUSED",
]);

/**
 * The booking's events that mean its Swish payment went wrong for a reason
 * that isn't the payer's (they declining, or not paying in time, isn't).
 */
const PAYMENT_PROBLEM_EVENTS: ReadonlySet<string> = new Set([
  "SWISH_REPORTED_ERROR",
  "SWISH_REQUEST_REFUSED",
]);

/** One step in the log. */
const activityRowValidator = v.object({
  at: v.number(),
  bookingId: v.id("bookings"),
  /** A role (`participant`, `admin`), `server`, `timer`, or the other machine. */
  by: v.string(),
  /** Which email, for an email machine's step; `null` for the booking's own. */
  email: v.union(bookingEmailKindValidator, v.null()),
  event: v.string(),
  from: v.string(),
  /**
   * A step's links the other machine didn't take, in the library's words
   * without the row's id (`adminNotice refused HANDLED_BY_ADMIN: sent is
   * final. …`). Every link here is `onRefused: "ignore"`, so they are a
   * designed no-op, not a problem: kept on the step, not a row of their own.
   */
  ignored: v.array(v.string()),
  /** `step`, or what else the history recorded (`refused`: an event this machine didn't take). */
  kind: v.string(),
  machine: machineValidator,
  /** Something went wrong: a refused event, a failed try, an email that didn't arrive. */
  problem: v.boolean(),
  reasons: v.array(v.string()),
  reference: v.string(),
  to: v.string(),
});

type ActivityRow = Infer<typeof activityRowValidator>;

/** A row of one of the machines (a booking's row has two). */
type MachineRow =
  | { readonly id: Id<"bookings">; readonly machine: "adminNotice" | "booking" }
  | { readonly id: Id<"bookingEmails">; readonly machine: "bookingEmail" };

/** Every step a row took, newest first (up to {@link MAX_STEPS_PER_ROW}), with today's names. */
async function stepsOf(ctx: QueryCtx, row: MachineRow): Promise<Array<HistoryEntry>> {
  const options = {
    order: "desc",
    paginationOpts: { cursor: null, numItems: MAX_STEPS_PER_ROW },
  } as const satisfies Parameters<typeof bookingEmail.listHistory>[2];
  const history =
    row.machine === "bookingEmail"
      ? await bookingEmail.listHistory(ctx, row.id, options)
      : await (row.machine === "booking" ? bookingMachine : adminNotice).listHistory(
          ctx,
          row.id,
          options,
        );
  return history.page.map(current);
}

/** A booking's emails, in the order they were written. */
async function emailsOf(ctx: QueryCtx, bookingId: Id<"bookings">) {
  const rows = await ctx.db
    .query("bookingEmails")
    .withIndex("by_bookingId_and_kind", (q) => q.eq("bookingId", bookingId))
    .take(20);
  return rows.toSorted((a, b) => a._creationTime - b._creationTime);
}

/**
 * A row's facts, newest first, with each `ignored` fact (the library records
 * one after a step whose `onRefused: "ignore"` links were refused: same event,
 * from and to) folded into that step's `ignored`, so a step is one row of the
 * log. One whose step is past {@link MAX_STEPS_PER_ROW} stays as it is.
 */
function foldIgnored(facts: ReadonlyArray<HistoryEntry>) {
  const folded: Array<HistoryEntry & { ignored: Array<string> }> = [];
  for (const fact of facts.toReversed()) {
    // `<machine> <id> refused <event>: …`: the row's id says nothing to the admin.
    const ignored = fact.reasons.map((reason) =>
      reason.replace(/^(\S+) \S+ refused /, "$1 refused "),
    );
    const step =
      fact.kind === "ignored"
        ? folded.findLast(
            (earlier) =>
              earlier.kind === "step" &&
              earlier.event === fact.event &&
              earlier.from === fact.from &&
              earlier.to === fact.to,
          )
        : undefined;
    if (step) {
      step.ignored.push(...ignored);
    } else {
      folded.push({ ...fact, ignored: fact.kind === "ignored" ? ignored : [] });
    }
  }
  return folded.toReversed();
}

/** Every step of a booking and its emails, as log rows. */
async function bookingActivity(ctx: QueryCtx, booking: Doc<"bookings">) {
  const own = await Promise.all(
    (["booking", "adminNotice"] as const).map(async (machine) =>
      foldIgnored(await stepsOf(ctx, { id: booking._id, machine })).map((fact): ActivityRow => ({
        ...fact,
        bookingId: booking._id,
        email: null,
        machine,
        problem:
          (fact.kind !== "step" && fact.kind !== "ignored") ||
          PAYMENT_PROBLEM_EVENTS.has(fact.event),
        reference: booking.reference,
      })),
    ),
  );
  const emails = await Promise.all(
    (await emailsOf(ctx, booking._id)).map(async (email) =>
      foldIgnored(await stepsOf(ctx, { id: email._id, machine: "bookingEmail" })).map(
        (fact): ActivityRow => ({
          ...fact,
          bookingId: booking._id,
          email: email.kind,
          machine: "bookingEmail",
          problem:
            (fact.kind !== "step" && fact.kind !== "ignored") ||
            PROBLEM_EVENTS.has(fact.event) ||
            PROBLEM_STATES.has(fact.to),
          reference: booking.reference,
        }),
      ),
    ),
  );
  return [...own.flat(), ...emails.flat()];
}

/**
 * Admins: the machines' log, newest first. `reference` narrows it to one
 * booking (its whole history), `machine` to one machine, `problemsOnly` to
 * what went wrong. Pages by booking, newest made first: `before` is the
 * `nextBefore` of the page before (the last booking's `_creationTime`,
 * unique in its table, so no booking is skipped or shown twice), `null` for
 * the newest. `null` for anyone who isn't an admin.
 */
export const list = query({
  args: {
    before: v.union(v.number(), v.null()),
    machine: v.union(machineValidator, v.null()),
    problemsOnly: v.boolean(),
    reference: v.union(v.string(), v.null()),
  },
  handler: async (ctx, args) => {
    if (!(await isAdminCaller(ctx))) {
      return null;
    }
    const reference = args.reference?.trim().toUpperCase() ?? "";
    let bookings: Array<Doc<"bookings">>;
    let nextBefore: number | null = null;
    if (reference === "") {
      const before = args.before ?? Number.POSITIVE_INFINITY;
      const page = await ctx.db
        .query("bookings")
        .withIndex("by_creation_time", (q) => q.lt("_creationTime", before))
        .order("desc")
        .take(ACTIVITY_PAGE_BOOKINGS + 1);
      bookings = page.slice(0, ACTIVITY_PAGE_BOOKINGS);
      nextBefore =
        page.length > ACTIVITY_PAGE_BOOKINGS ? (bookings.at(-1)?._creationTime ?? null) : null;
    } else {
      const found = await ctx.db
        .query("bookings")
        .withIndex("by_reference", (q) => q.eq("reference", reference))
        .unique();
      bookings = found ? [found] : [];
    }
    const rows = (
      await Promise.all(bookings.map(async (booking) => await bookingActivity(ctx, booking)))
    )
      .flat()
      .filter((row) => args.machine === null || row.machine === args.machine)
      .filter((row) => !args.problemsOnly || row.problem)
      .toSorted((a, b) => b.at - a.at);
    return { nextBefore, rows };
  },
  returns: v.union(
    v.object({
      nextBefore: v.union(v.number(), v.null()),
      rows: v.array(activityRowValidator),
    }),
    v.null(),
  ),
});

/** One machine of a booking, for its diagram: the rules drawn, where it is, and the steps it took. */
const machineDiagramValidator = v.object({
  /** The machine's rules as Mermaid (`drawStateDiagram`), the same the README shows. */
  source: v.string(),
  /** The state it is in. */
  current: v.string(),
  /** Its steps, oldest first: what the diagram marks as the path taken. */
  path: v.array(v.object({ at: v.number(), event: v.string(), from: v.string(), to: v.string() })),
});

/** Steps oldest first, without the ignored links (they moved nothing). */
function pathOf(steps: ReadonlyArray<HistoryEntry>) {
  return steps
    .filter((fact) => fact.kind === "step")
    .toReversed()
    .map((fact) => ({ at: fact.at, event: fact.event, from: fact.from, to: fact.to }));
}

/**
 * Admins: a booking's two machines (the booking, its admin notice) and
 * each of its emails', as diagrams with
 * where each is and the path it took. `null` for anyone else, or for a
 * booking that isn't there.
 */
export const diagrams = query({
  args: { reference: v.string() },
  handler: async (ctx, args) => {
    if (!(await isAdminCaller(ctx))) {
      return null;
    }
    const found = await ctx.db
      .query("bookings")
      .withIndex("by_reference", (q) => q.eq("reference", args.reference.trim().toUpperCase()))
      .unique();
    if (!found) {
      return null;
    }
    const emailSource = drawStateDiagram(bookingEmail.manifest);
    return {
      adminNotice: {
        current: found.adminNoticeState.kind,
        path: pathOf(await stepsOf(ctx, { id: found._id, machine: "adminNotice" })),
        source: drawStateDiagram(adminNotice.manifest),
      },
      booking: {
        current: found.state.kind,
        path: pathOf(await stepsOf(ctx, { id: found._id, machine: "booking" })),
        source: drawStateDiagram(bookingMachine.manifest),
      },
      emails: await Promise.all(
        (await emailsOf(ctx, found._id)).map(async (email) => ({
          current: email.state.kind,
          id: email._id,
          kind: email.kind,
          path: pathOf(await stepsOf(ctx, { id: email._id, machine: "bookingEmail" })),
          source: emailSource,
        })),
      ),
      reference: found.reference,
    };
  },
  returns: v.union(
    v.object({
      adminNotice: machineDiagramValidator,
      booking: machineDiagramValidator,
      emails: v.array(
        machineDiagramValidator.extend({
          id: v.id("bookingEmails"),
          kind: bookingEmailKindValidator,
        }),
      ),
      reference: v.string(),
    }),
    v.null(),
  ),
});
