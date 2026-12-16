// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { expect, test } from "vitest";

import { browserTimeZone, useViewerTimeZone } from "@/lib/use-viewer-time-zone";

function Zone() {
  return <span>{useViewerTimeZone() ?? "none"}</span>;
}

test("the browser's zone, and none while server-rendering", () => {
  expect(renderHook(() => useViewerTimeZone()).result.current).toBe(browserTimeZone());
  expect(browserTimeZone()).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
  expect(renderToString(<Zone />)).toContain("none");
});
