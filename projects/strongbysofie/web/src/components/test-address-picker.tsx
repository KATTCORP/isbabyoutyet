import { TEST_ADDRESSES, testAddress } from "@strongbysofie/backend/src/testAddresses";
import type { TestAddressName } from "@strongbysofie/backend/src/testAddresses";

import { useId } from "react";

import { m } from "@/paraglide/messages";

const CHIPS = {
  bounced: m.test_address_bounced,
  complained: m.test_address_complained,
  delayed: m.test_address_delayed,
  delivered: m.test_address_delivered,
  flaky: m.test_address_flaky,
  rejected: m.test_address_rejected,
  silent: m.test_address_silent,
  suppressed: m.test_address_suppressed,
} as const satisfies Record<TestAddressName, () => string>;

/**
 * A tester's chips under an email field, one per test address
 * (`@strongbysofie/backend/src/testAddresses`): each fills the field with
 * that case's address plus a unique label (`bounced+k3f9@resend.dev`), so
 * one booking after another stays under the per-address limit, and the
 * backend's fake sender plays out a delivery, a delay, a bounce, … The
 * form shows it only where `showTestAddresses` is on (`vite dev` and
 * previews). Muted and dashed like the other test tools.
 */
export function TestAddressPicker(props: { onPick: (address: string) => void }) {
  const labelId = useId();
  return (
    <div
      aria-labelledby={labelId}
      className="flex flex-wrap items-center gap-1.5 rounded-md border border-dashed border-current/40 px-2.5 py-2 text-xs"
      data-test-addresses=""
      role="group"
    >
      <span className="mr-1 basis-full opacity-75" id={labelId}>
        {m.test_address_label()}
      </span>
      {TEST_ADDRESSES.map((testCase) => (
        <button
          className="min-h-8 rounded-full border border-current/40 px-2.5 hover:bg-current/10"
          data-test-address={testCase.name}
          key={testCase.name}
          onClick={() => {
            // Four characters: never one of the cases' own (longer) labels.
            const unique = Math.random().toString(36).slice(2, 6).padEnd(4, "0");
            props.onPick(testAddress(testCase, unique));
          }}
          type="button"
        >
          {CHIPS[testCase.name]()}
        </button>
      ))}
    </div>
  );
}
