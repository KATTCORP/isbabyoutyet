// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import type { LinkProps } from "@tanstack/react-router";
import { makeAsyncResource, makeResource } from "@marvetta/backend/convex/test.resource";
import { expect, test, vi } from "vitest";

import {
  closeOverlayLink,
  dismissOverlay,
  openOverlayLink,
  useRouteOverlay,
} from "@/lib/overlay-nav";
import type { OverlayControl } from "@/lib/overlay-nav";

test("opening an overlay pushes a marked history entry and keeps the scroll", () => {
  expect(openOverlayLink({ to: "/studio" })).toEqual({
    resetScroll: false,
    state: { overlay: true },
    to: "/studio",
  });
  expect(closeOverlayLink({ to: "/studio" })).toEqual({
    replace: true,
    resetScroll: false,
    to: "/studio",
  });
});

type HistoryStub = Parameters<typeof dismissOverlay>[0]["history"] & {
  back: ReturnType<typeof vi.fn<(options: { ignoreBlocker: boolean }) => void>>;
};

function historyStub(opts: { canGoBack: boolean; overlay: true | undefined }): HistoryStub {
  return {
    back: vi.fn<(options: { ignoreBlocker: boolean }) => void>(),
    canGoBack: () => opts.canGoBack,
    location: { state: { overlay: opts.overlay } },
  };
}

test("a push-opened overlay closes by going back", () => {
  const history = historyStub({ canGoBack: true, overlay: true });
  const navigate = vi.fn<(link: LinkProps) => void>();

  dismissOverlay({ closeLink: closeOverlayLink({ to: "/studio" }), history, navigate });

  expect(history.back).toHaveBeenCalledExactlyOnceWith({ ignoreBlocker: true });
  expect(navigate).not.toHaveBeenCalled();
});

test("an overlay opened from a link (or without history) replaces to where it closes", () => {
  const closeLink = closeOverlayLink({ to: "/studio" });
  for (const history of [
    historyStub({ canGoBack: true, overlay: undefined }),
    historyStub({ canGoBack: false, overlay: true }),
  ]) {
    const navigate = vi.fn<(link: LinkProps) => void>();
    dismissOverlay({ closeLink, history, navigate });
    expect(history.back).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledExactlyOnceWith({ ...closeLink, ignoreBlocker: true });
  }
});

/** The overlay control the harness rendered last. */
type Latest = { current: OverlayControl | null };

/** Runs animation frames only when the test says so. */
function framesResource() {
  const frames: Array<FrameRequestCallback> = [];
  const request = vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((callback) => {
    frames.push(callback);
    return frames.length;
  });
  const cancel = vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation(() => {});
  return makeResource({ frames }, () => {
    request.mockRestore();
    cancel.mockRestore();
  });
}

test("a route overlay opens after a frame and goes back once its exit transition ends", async () => {
  using animation = framesResource();
  const latest: Latest = { current: null };
  function Overlay() {
    latest.current = useRouteOverlay({ close: { to: "/" } });
    return null;
  }
  const history = createMemoryHistory({ initialEntries: ["/"] });
  history.push("/", { overlay: true });
  const back = vi.spyOn(history, "back");
  const router = createRouter({ history, routeTree: createRootRoute({ component: Overlay }) });
  await router.load();
  await using _view = makeAsyncResource(render(<RouterProvider router={router} />), async () => {
    cleanup();
  });

  expect(latest.current?.rootProps.open).toBe(false);
  act(() => {
    animation.frames[0]?.(0);
  });
  expect(latest.current?.rootProps.open).toBe(true);
  act(() => {
    latest.current?.close();
  });
  expect(latest.current?.rootProps.open).toBe(false);

  act(() => {
    latest.current?.rootProps.onOpenChangeComplete(true);
  });
  expect(back).not.toHaveBeenCalled();
  act(() => {
    latest.current?.rootProps.onOpenChangeComplete(false);
  });
  expect(back).toHaveBeenCalledExactlyOnceWith({ ignoreBlocker: true });
});
