import type { MouseEvent } from "react";

/**
 * The in-app browsers of Instagram, Facebook and Messenger (`FBAN`, `FBAV`,
 * `FB_IAB`), Threads (`Barcelona`), TikTok (`musical_ly`,
 * `BytedanceWebview`, `TikTok`), LinkedIn, Snapchat, Pinterest and LINE
 * (`Line/`), by the tokens their apps add to the user agent.
 */
const IN_APP_BROWSER =
  /Instagram|FBAN|FBAV|FB_IAB|Barcelona|musical_ly|BytedanceWebview|TikTok|LinkedInApp|Snapchat|Pinterest|Line\//;

/**
 * Where to send a link (`url`, absolute) instead when the page runs in an
 * app's in-app browser (`userAgent`), or `null` to follow it as is: on
 * iOS 17+ `x-safari-https://…` (Safari), on Android an `intent://` with no
 * package (the default browser), falling back to the same address. That is
 * how Instagram, Facebook and similar apps pass a link on to the system.
 * Anything else, older iOS and non-http(s) links get `null`.
 */
export function systemBrowserUrl(input: { readonly url: URL; readonly userAgent: string }) {
  const { url, userAgent } = input;
  if (!IN_APP_BROWSER.test(userAgent) || !["http:", "https:"].includes(url.protocol)) {
    return null;
  }
  if (/iPhone|iPad|iPod/.test(userAgent)) {
    const iosVersion = Number(/OS (\d+)_/.exec(userAgent)?.[1]);
    return iosVersion >= 17 ? `x-safari-${url.href}` : null;
  }
  if (/Android/.test(userAgent)) {
    // Chrome's documented form: https://developer.chrome.com/docs/android/intents
    const scheme = url.protocol.slice(0, -1);
    return `intent://${url.host}${url.pathname}${url.search}${url.hash}#Intent;scheme=${scheme};S.browser_fallback_url=${encodeURIComponent(url.href)};end`;
  }
  return null;
}

/**
 * A link's `onClick`: in an in-app browser, opens the link's address in the
 * system browser (`systemBrowserUrl`) instead; elsewhere it does nothing
 * and the link is followed. It reads the user agent on the click, never
 * while rendering, so server-rendered (and CDN-cached) HTML and hydration
 * are the same for everyone.
 */
export function openInSystemBrowser(event: MouseEvent<HTMLAnchorElement>) {
  const userAgent = navigator.userAgent;
  if (event.defaultPrevented || !IN_APP_BROWSER.test(userAgent)) {
    return;
  }
  const target = systemBrowserUrl({ url: new URL(event.currentTarget.href), userAgent });
  if (target === null) {
    return;
  }
  event.preventDefault();
  window.location.assign(target);
}
