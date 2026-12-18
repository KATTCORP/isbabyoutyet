// @vitest-environment jsdom
import { act } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";

import { useStockholmToday } from "@/lib/use-stockholm-today";

function Today(props: { rendered: string }) {
  return <p>{useStockholmToday(props.rendered)}</p>;
}

/** The clock at `iso`; disposing gives the real one back. */
function clockAt(iso: string): Disposable {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(iso));
  return {
    [Symbol.dispose]() {
      vi.useRealTimers();
    },
  };
}

test("a page rendered yesterday hydrates with its own day, then shows the browser's", async () => {
  // A CDN copy rendered on the 25th, opened at 00:30 on the 26th in Stockholm.
  using _clock = clockAt("2027-02-25T23:30:00.000Z");
  const container = document.createElement("div");
  container.innerHTML = renderToString(<Today rendered="2027-02-25" />);
  expect(container.textContent).toBe("2027-02-25");
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const onRecoverableError = vi.fn();

  const root = await act(() =>
    hydrateRoot(container, <Today rendered="2027-02-25" />, { onRecoverableError }),
  );
  using _root: Disposable = {
    [Symbol.dispose]: () => {
      root.unmount();
      vi.unstubAllGlobals();
    },
  };

  expect(container.textContent).toBe("2027-02-26");
  // No hydration mismatch: the first browser render used the server's day.
  expect(onRecoverableError).not.toHaveBeenCalled();
});
