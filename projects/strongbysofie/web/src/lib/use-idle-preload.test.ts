// @vitest-environment jsdom
import { cleanup, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { useIdlePreload } from "@/lib/use-idle-preload";

/** Fake timers; disposing unmounts the hooks while the stubs they cancel with are still there. */
function hostClock(): Disposable {
  vi.useFakeTimers();
  return {
    [Symbol.dispose]: () => {
      cleanup();
      vi.unstubAllGlobals();
      vi.useRealTimers();
    },
  };
}

it("loads once, when the browser is idle", () => {
  using _clock = hostClock();
  const queue = vi.fn<typeof requestIdleCallback>().mockReturnValue(1);
  vi.stubGlobal("requestIdleCallback", queue);
  vi.stubGlobal("cancelIdleCallback", vi.fn());
  const load = vi.fn(async () => ({}));

  const hook = renderHook(() => useIdlePreload(load));
  hook.rerender();
  expect(load).not.toHaveBeenCalled();
  expect(queue).toHaveBeenCalledTimes(1);

  queue.mock.calls[0]?.[0]({ didTimeout: false, timeRemaining: () => 50 });
  expect(load).toHaveBeenCalledTimes(1);
});

it("without an idle queue waits a second, survives a failed load, and stops with the page", async () => {
  using _clock = hostClock();
  // jsdom has none, like older Safari.
  expect("requestIdleCallback" in globalThis).toBe(false);
  const load = vi.fn().mockRejectedValue(new Error("offline"));

  renderHook(() => useIdlePreload(load)).unmount();
  await vi.advanceTimersByTimeAsync(1000);
  expect(load).not.toHaveBeenCalled();

  renderHook(() => useIdlePreload(load));
  await vi.advanceTimersByTimeAsync(1000);
  expect(load).toHaveBeenCalledTimes(1);
});
