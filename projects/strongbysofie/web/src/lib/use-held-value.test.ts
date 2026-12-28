// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { useHeldValue } from "@/lib/use-held-value";

function fakeTimers(): Disposable {
  vi.useFakeTimers();
  return {
    [Symbol.dispose]: () => {
      cleanup();
      vi.useRealTimers();
    },
  };
}

test("each value is shown at least its time, and the newest waiting one wins", () => {
  using _timers = fakeTimers();
  const hook = renderHook((props) => useHeldValue(props.value, 600), {
    initialProps: { value: "sending" },
  });
  expect(hook.result.current).toBe("sending");

  hook.rerender({ value: "accepted" });
  hook.rerender({ value: "delivered" });
  act(() => vi.advanceTimersByTime(599));
  expect(hook.result.current).toBe("sending");
  act(() => vi.advanceTimersByTime(1));
  expect(hook.result.current).toBe("delivered");
});

test("a value that has been up long enough gives way at once", () => {
  using _timers = fakeTimers();
  const hook = renderHook((props) => useHeldValue(props.value, 600), {
    initialProps: { value: "sending" },
  });
  act(() => vi.advanceTimersByTime(5000));
  hook.rerender({ value: "accepted" });
  act(() => vi.advanceTimersByTime(0));
  expect(hook.result.current).toBe("accepted");
});
