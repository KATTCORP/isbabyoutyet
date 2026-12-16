// @vitest-environment jsdom
import { expect, test } from "vitest";

import { launchAttributes, launchFromDocument } from "@/lib/launch-state";

function onHtml(attributes: Record<string, string>): Disposable {
  for (const [name, value] of Object.entries(attributes)) {
    document.documentElement.setAttribute(name, value);
  }
  return {
    [Symbol.dispose]() {
      for (const name of Object.keys(attributes)) {
        document.documentElement.removeAttribute(name);
      }
    },
  };
}

test("round-trips the launch state through <html>", () => {
  for (const launch of [
    { gated: true, unlocked: false },
    { gated: true, unlocked: true },
    { gated: false, unlocked: false },
  ]) {
    using _html = onHtml(launchAttributes(launch));
    expect(launchFromDocument()).toStrictEqual(launch);
  }
});

test("is null when the server rendered none", () => {
  expect(launchAttributes(null)).toStrictEqual({});
  expect(launchFromDocument()).toBeNull();
});
