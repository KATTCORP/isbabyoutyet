import { describe, expect, it, vi } from "vitest";

import type { StudioAddress } from "@/lib/launch-gate";
import {
  cachedLiveStudioLookup,
  LIVE_STUDIO_TIMEOUT_MS,
  LIVE_STUDIO_TTL_MS,
} from "@/lib/live-studio-lookup";

const kraft: StudioAddress = { kind: "slug", slug: "kraftmuaythai" };
const booking: StudioAddress = { kind: "bookingToken", token: "tok_1" };

type FakeClock = { advance: (ms: number) => void; now: () => number };

function clock(): FakeClock {
  let now = 0;
  return {
    advance: (ms: number) => {
      now += ms;
    },
    now: () => now,
  };
}

describe("cachedLiveStudioLookup", () => {
  it("asks once per address, then remembers for a while", async () => {
    const time = clock();
    const lookup = vi.fn<(address: StudioAddress) => Promise<boolean>>(
      async (address) => address.kind === "slug",
    );
    const isLive = cachedLiveStudioLookup({ lookup, now: time.now });

    expect(await isLive(kraft)).toBe(true);
    expect(await isLive(kraft)).toBe(true);
    expect(await isLive(booking)).toBe(false);
    expect(lookup).toHaveBeenCalledTimes(2);

    time.advance(LIVE_STUDIO_TTL_MS);
    expect(await isLive(kraft)).toBe(true);
    expect(lookup).toHaveBeenCalledTimes(3);
  });

  it("answers false for a failed lookup, and asks again next time", async () => {
    const lookup = vi
      .fn<(address: StudioAddress) => Promise<boolean>>()
      .mockRejectedValueOnce(new Error("Convex is down"))
      .mockResolvedValueOnce(true);
    const isLive = cachedLiveStudioLookup({ lookup, now: clock().now });

    expect(await isLive(kraft)).toBe(false);
    expect(await isLive(kraft)).toBe(true);
  });

  it("answers false for a lookup that takes too long", async () => {
    vi.useFakeTimers();
    using _timers: Disposable = {
      [Symbol.dispose]() {
        vi.useRealTimers();
      },
    };
    const isLive = cachedLiveStudioLookup({
      lookup: () => new Promise<boolean>(() => {}),
      now: clock().now,
    });

    const answer = isLive(kraft);
    await vi.advanceTimersByTimeAsync(LIVE_STUDIO_TIMEOUT_MS);

    expect(await answer).toBe(false);
  });
});
