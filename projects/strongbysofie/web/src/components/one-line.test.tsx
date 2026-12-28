// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { expect, test } from "vitest";

import { OneLine, SessionDay } from "./one-line";

function keptTogether(container: HTMLElement) {
  return [...container.querySelectorAll(".whitespace-nowrap")].map((part) => part.textContent);
}

test("a sentence keeps its dates and numbers whole, in the order they come", () => {
  const text = "Betala till Swish 123 456 78 90 senast 5 januari 2027.";
  const { container, unmount } = render(
    <OneLine keep={["5 januari 2027", "Swish 123 456 78 90"]} text={text} />,
  );
  expect(container.textContent).toBe(text);
  expect(keptTogether(container)).toEqual(["Swish 123 456 78 90", "5 januari 2027"]);
  unmount();
});

test("a session day never breaks inside the date or the time", () => {
  const { container, unmount } = render(
    <SessionDay
      course={{ startDate: "2026-12-29", weeks: 1 }}
      locale="sv"
      session={{
        endTime: "19:15",
        startTime: "18:00",
        weekday: 2,
      }}
    />,
  );
  expect(container.textContent).toBe("Tisdag 29 december 18:00–19:15");
  expect(keptTogether(container)).toEqual(["29 december", "18:00–19:15"]);
  unmount();
});
