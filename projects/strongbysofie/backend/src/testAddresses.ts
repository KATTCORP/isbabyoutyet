/**
 * The test addresses: what the fake email sender (`convex/fakeEmailSender.ts`)
 * does with a message, by who it is for. Previews (`VERCEL_ENV=preview`)
 * and backends marked `EMAIL_SENDER=fake` (local dev) send through it, and
 * the web app's test-address picker offers one chip per case, so both read
 * this one list.
 *
 * An address is `<base>[+<label>…]@<domain>`. A case with a `label` is
 * recognised by that label anywhere after the first `+`, on any domain
 * (`anna+delay@example.com`, `delivered+delay+k3f9@resend.dev`); one
 * without is recognised by its base on `resend.dev` (`bounced@resend.dev`,
 * `bounced+k3f9@resend.dev`), like Resend's own test addresses. A label wins
 * over a base. With several case labels, this list's order decides, not
 * where they stand in the address: `anna+reject+delay@…` is `delayed`, as
 * `delay` comes first here. Anything else is `delivered`. The picker adds a unique
 * label of four characters, which never spells a case's label (all longer),
 * so repeated bookings don't trip the per-address limit.
 */
import type { WebhookEventStatus } from "./emailDeliveries";

/** Where the test addresses live: Resend's test domain, which reaches nobody. */
const TEST_DOMAIN = "resend.dev";

export const TEST_ADDRESS_NAMES = [
  "delivered",
  "delayed",
  "bounced",
  "complained",
  "suppressed",
  "flaky",
  "rejected",
  "silent",
] as const;

export type TestAddressName = (typeof TEST_ADDRESS_NAMES)[number];

/** A webhook event the fake sender plays back, `afterMs` after the send. */
type FakeWebhookEvent = {
  readonly afterMs: number;
  /** What Resend's webhook explains it with (a bounce's reason), or `null`. */
  readonly problem: string | null;
  readonly status: WebhookEventStatus;
};

/**
 * How the fake sender answers a send: takes it, refuses the recipient
 * (`recipient`, at once), or fails the first attempt of an email that is
 * retried (`transient`) and takes the retry.
 */
type FakeSend = "accepted" | "fails_once" | "refused";

export type TestAddress = {
  readonly base: string;
  /** Its webhook events after an accepted send; none means it goes `silent` after 2 minutes. */
  readonly events: ReadonlyArray<FakeWebhookEvent>;
  readonly label: string | null;
  readonly name: TestAddressName;
  readonly send: FakeSend;
};

const SECOND = 1000;

const SENT: FakeWebhookEvent = { afterMs: SECOND, problem: null, status: "sent" };
const DELIVERED: FakeWebhookEvent = { afterMs: 3 * SECOND, problem: null, status: "delivered" };

/** The cases, in the order the picker shows them. */
export const TEST_ADDRESSES = [
  {
    base: "delivered",
    events: [SENT, DELIVERED],
    label: null,
    name: "delivered",
    send: "accepted",
  },
  {
    base: "delivered",
    events: [
      SENT,
      { afterMs: 3 * SECOND, problem: null, status: "delivery_delayed" },
      { afterMs: 20 * SECOND, problem: null, status: "delivered" },
    ],
    label: "delay",
    name: "delayed",
    send: "accepted",
  },
  {
    base: "bounced",
    events: [
      SENT,
      {
        afterMs: 4 * SECOND,
        problem: "Permanent/General: The recipient's mail server rejected it (a test address)",
        status: "bounced",
      },
    ],
    label: null,
    name: "bounced",
    send: "accepted",
  },
  {
    base: "complained",
    events: [SENT, DELIVERED, { afterMs: 6 * SECOND, problem: null, status: "complained" }],
    label: null,
    name: "complained",
    send: "accepted",
  },
  {
    // Resend sends nothing to an address on its suppression list: no `sent`, only this.
    base: "suppressed",
    events: [
      {
        afterMs: SECOND,
        problem: "The address is on the suppression list (a test address)",
        status: "suppressed",
      },
    ],
    label: null,
    name: "suppressed",
    send: "accepted",
  },
  {
    base: "delivered",
    events: [SENT, DELIVERED],
    label: "flaky",
    name: "flaky",
    send: "fails_once",
  },
  { base: "delivered", events: [], label: "reject", name: "rejected", send: "refused" },
  { base: "delivered", events: [], label: "silent", name: "silent", send: "accepted" },
] as const satisfies ReadonlyArray<TestAddress>;

/** The case for `address` (see the file's comment); `delivered` for any ordinary address. */
export function testAddressCase(address: string): TestAddress {
  const at = address.lastIndexOf("@");
  const [base = "", ...labels] = address.slice(0, Math.max(at, 0)).toLowerCase().split("+");
  const domain = address.slice(at + 1).toLowerCase();
  const cases: ReadonlyArray<TestAddress> = TEST_ADDRESSES;
  return (
    cases.find((candidate) => candidate.label !== null && labels.includes(candidate.label)) ??
    cases.find(
      (candidate) => candidate.label === null && domain === TEST_DOMAIN && candidate.base === base,
    ) ??
    TEST_ADDRESSES[0]
  );
}

/** A case's address with `unique` as one more label: `bounced+k3f9@resend.dev`, `delivered+delay+k3f9@resend.dev`. */
export function testAddress(testCase: TestAddress, unique: string) {
  const labels = [testCase.base, testCase.label, unique].filter((part) => part !== null);
  return `${labels.join("+")}@${TEST_DOMAIN}`;
}
