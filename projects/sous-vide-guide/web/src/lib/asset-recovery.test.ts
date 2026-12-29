// @vitest-environment jsdom
import { expect, test, vi } from "vitest";
import type { Mock } from "vitest";

import { recoverMissingAssets } from "./asset-recovery";

const OPTIONS = {
  delayStepMs: 100,
  key: "asset-reloads",
  maxReloads: 2,
} satisfies Parameters<typeof recoverMissingAssets>[0];

type OpenPage = {
  fire: (type: string, target: Element | null) => void;
  image: Element;
  reload: Mock<() => void>;
  script: Element;
};

/** Loads a page that names `/assets/app.js`, and tells how often it asked to reload. */
function openPage(): OpenPage {
  const page = document.implementation.createHTMLDocument();
  const script = page.createElement("script");
  script.setAttribute("src", "/assets/app.js");
  const image = page.createElement("img");
  image.setAttribute("src", "/photo.jpg");
  page.head.append(script);
  page.body.append(image);
  const reload = vi.fn<() => void>();
  const events = new EventTarget();
  vi.stubGlobal("document", page);
  vi.stubGlobal("location", { reload });
  vi.stubGlobal("addEventListener", events.addEventListener.bind(events));
  recoverMissingAssets(OPTIONS);
  const fire = (type: string, target: Element | null) => {
    const event = new Event(type);
    Object.defineProperty(event, "target", { value: target });
    events.dispatchEvent(event);
  };
  return { fire, image, reload, script };
}

function setUp(): Disposable {
  vi.useFakeTimers();
  sessionStorage.clear();
  return {
    [Symbol.dispose]: () => {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    },
  };
}

test("a missing script reloads the page, later each time, and then gives up", () => {
  using _setUp = setUp();

  const first = openPage();
  first.fire("error", first.script);
  first.fire("error", first.script);
  vi.advanceTimersByTime(0);
  expect(first.reload).toHaveBeenCalledTimes(1);

  const second = openPage();
  second.fire("error", second.script);
  vi.advanceTimersByTime(99);
  expect(second.reload).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(second.reload).toHaveBeenCalledTimes(1);

  const third = openPage();
  third.fire("error", third.script);
  vi.advanceTimersByTime(1000);
  expect(third.reload).not.toHaveBeenCalled();
});

test("a page that loads starts the count again, and other failures don't reload", () => {
  using _setUp = setUp();
  sessionStorage.setItem(OPTIONS.key, "2");

  const page = openPage();
  page.fire("error", page.image);
  page.fire("load", null);
  vi.advanceTimersByTime(1000);

  expect(page.reload).not.toHaveBeenCalled();
  expect(sessionStorage.getItem(OPTIONS.key)).toBeNull();
});
