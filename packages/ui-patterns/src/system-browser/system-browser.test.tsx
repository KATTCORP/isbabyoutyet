import { cleanup, fireEvent, render } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { openInSystemBrowser, systemBrowserUrl } from "./system-browser.js";

const ICS_URL = new URL("https://strongbysofie.se/calendar/mamma-2027.ics?sessions=thu,tue");

/** Real user agents, one per app and system. */
const USER_AGENTS = {
  androidChrome:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  androidFacebook:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP2A.240805.005; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.39 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/490.0.0.27.68;]",
  androidInstagram:
    "Mozilla/5.0 (Linux; Android 14; SM-S911B Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.39 Mobile Safari/537.36 Instagram 358.0.0.51.97 Android (34/14; 480dpi; 1080x2340; samsung; SM-S911B; dm1q; qcom; sv_SE; 668297227)",
  androidThreads:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP2A.240805.005; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.39 Mobile Safari/537.36 Barcelona 358.0.0.42.110 Android (34/14; 420dpi; 1080x2400; Google/google; Pixel 8; shiba; shiba; sv_SE; 669219826)",
  androidTikTok:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP2A.240805.005; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.39 Mobile Safari/537.36 trill_370104 BytedanceWebview/d8a21c6",
  desktopChrome:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  iosFacebook:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/490.0.0.35.108;FBBV/672420180;FBDV/iPhone15,2;FBMD/iPhone;FBSN/iOS;FBSV/18.1;FBSS/3;FBID/phone;FBLC/sv_SE;FBOP/5;FBRV/0]",
  iosInstagram:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 358.0.0.27.92 (iPhone15,2; iOS 18_1; sv_SE; sv; scale=3.00; 1179x2556; 668297227)",
  iosInstagram16:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 16_7_10 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 358.0.0.27.92 (iPhone12,1; iOS 16_7_10; sv_SE; sv; scale=2.00; 828x1792; 668297227)",
  iosLine:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.19.0",
  iosLinkedIn:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [LinkedInApp]/9.30.2421",
  iosMessenger:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 LightSpeed [FBAN/MessengerLiteForiOS;FBAV/490.0.0.40.109;FBBV/672486870;FBDV/iPhone15,2;FBMD/iPhone;FBSN/iOS;FBSV/18.1;FBSS/3;FBCR/;FBID/phone;FBLC/sv_SE;FBOP/0]",
  iosPinterest:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [Pinterest/iOS]",
  iosSafari:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  iosSnapchat:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Snapchat/13.18.0.43 (like Safari/8618.1.15.10.15, panda)",
  iosTikTok:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 musical_ly_37.4.0 JsSdk/2.0 NetType/WIFI Channel/App Store ByteLocale/sv Region/SE",
} as const satisfies Record<string, string>;

test("in an iPhone app's in-app browser, a link opens in Safari", () => {
  for (const userAgent of [
    USER_AGENTS.iosInstagram,
    USER_AGENTS.iosFacebook,
    USER_AGENTS.iosMessenger,
    USER_AGENTS.iosTikTok,
    USER_AGENTS.iosLinkedIn,
    USER_AGENTS.iosSnapchat,
    USER_AGENTS.iosPinterest,
    USER_AGENTS.iosLine,
  ]) {
    expect(systemBrowserUrl({ url: ICS_URL, userAgent })).toBe(
      "x-safari-https://strongbysofie.se/calendar/mamma-2027.ics?sessions=thu,tue",
    );
  }
});

test("in an Android app's in-app browser, a link opens in the default browser", () => {
  for (const userAgent of [
    USER_AGENTS.androidInstagram,
    USER_AGENTS.androidFacebook,
    USER_AGENTS.androidTikTok,
    USER_AGENTS.androidThreads,
  ]) {
    expect(systemBrowserUrl({ url: ICS_URL, userAgent })).toBe(
      "intent://strongbysofie.se/calendar/mamma-2027.ics?sessions=thu,tue#Intent;scheme=https;S.browser_fallback_url=https%3A%2F%2Fstrongbysofie.se%2Fcalendar%2Fmamma-2027.ics%3Fsessions%3Dthu%2Ctue;end",
    );
  }
});

test("in a browser of its own, a link is followed as it is", () => {
  for (const userAgent of [
    USER_AGENTS.iosSafari,
    USER_AGENTS.androidChrome,
    USER_AGENTS.desktopChrome,
  ]) {
    expect(systemBrowserUrl({ url: ICS_URL, userAgent })).toBeNull();
  }
});

test("on iOS before 17, which has no x-safari-https, a link is followed as it is", () => {
  expect(systemBrowserUrl({ url: ICS_URL, userAgent: USER_AGENTS.iosInstagram16 })).toBeNull();
});

test("a link that isn't http(s) is followed as it is", () => {
  for (const userAgent of [USER_AGENTS.iosInstagram, USER_AGENTS.androidInstagram]) {
    expect(systemBrowserUrl({ url: new URL("mailto:sofie@example.test"), userAgent })).toBeNull();
  }
});

test("on Android the intent keeps the link's hash, as its fallback does", () => {
  expect(
    systemBrowserUrl({
      url: new URL("https://example.test/page?a=1#faq"),
      userAgent: USER_AGENTS.androidInstagram,
    }),
  ).toBe(
    "intent://example.test/page?a=1#faq#Intent;scheme=https;S.browser_fallback_url=https%3A%2F%2Fexample.test%2Fpage%3Fa%3D1%23faq;end",
  );
});

type RenderedLink = Disposable & {
  readonly assign: ReturnType<typeof vi.fn<(url: string) => void>>;
  readonly followed: ReadonlyArray<boolean>;
  readonly link: HTMLAnchorElement | null;
};

/** Renders one link with `openInSystemBrowser` under `userAgent`; `assign` stands in for `location.assign`. */
function renderLink(userAgent: string): RenderedLink {
  const assign = vi.fn<(url: string) => void>();
  vi.stubGlobal("navigator", { userAgent });
  vi.stubGlobal("location", { ...window.location, assign });
  const view = render(
    <a href="/calendar/c.ics" onClick={openInSystemBrowser}>
      calendar
    </a>,
  );
  // Notes whether the link was let through, then stops jsdom, which can't navigate.
  const followed: Array<boolean> = [];
  const noteClick = (event: Event) => {
    followed.push(!event.defaultPrevented);
    event.preventDefault();
  };
  document.addEventListener("click", noteClick);
  return {
    assign,
    followed,
    link: view.container.querySelector("a"),
    [Symbol.dispose]() {
      document.removeEventListener("click", noteClick);
      cleanup();
      vi.unstubAllGlobals();
    },
  };
}

test("a click in an in-app browser goes to the system browser with the link's absolute address", () => {
  using view = renderLink(USER_AGENTS.iosInstagram);

  if (view.link !== null) {
    fireEvent.click(view.link);
  }

  expect(view.followed).toEqual([false]);
  expect(view.assign).toHaveBeenCalledWith(
    `x-safari-${new URL("/calendar/c.ics", document.baseURI).href}`,
  );
});

test("a click in a browser of its own follows the link", () => {
  using view = renderLink(USER_AGENTS.iosSafari);

  if (view.link !== null) {
    fireEvent.click(view.link);
  }

  expect(view.followed).toEqual([true]);
  expect(view.assign).not.toHaveBeenCalled();
});

test("a click something else already handled is left alone", () => {
  using view = renderLink(USER_AGENTS.iosInstagram);

  // The link's own listener runs before React's, which listens at the root.
  view.link?.addEventListener("click", (event) => event.preventDefault());
  if (view.link !== null) {
    fireEvent.click(view.link);
  }

  expect(view.assign).not.toHaveBeenCalled();
});
