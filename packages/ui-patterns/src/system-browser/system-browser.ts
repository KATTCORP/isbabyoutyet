import type { MouseEvent } from "react";

/**
 * The in-app browsers of Instagram, Facebook and Messenger (`FBAN`, `FBAV`,
 * `FB_IAB`), TikTok (`musical_ly`, `BytedanceWebview`, `TikTok`), LinkedIn
 * and Snapchat, by the tokens their apps add to the user agent.
 */
const IN_APP_BROWSER =
  /Instagram|FBAN|FBAV|FB_IAB|musical_ly|BytedanceWebview|TikTok|LinkedInApp|Snapchat/;

/**
 * Where to send a link (`url`, absolute) instead when the page runs in an
 * app's in-app browser (`userAgent`), or `null` to follow it as is: on iOS
 * `x-safari-https://…` (iOS 17+ opens Safari), on Android an `intent://`
 * with no package (the default browser, or an app that takes the address),
 * falling back to the same address. In-app browsers pass both schemes on
 * to the OS.
 */
export function systemBrowserUrl(input: { readonly url: URL; readonly userAgent: string }) {
  if (!IN_APP_BROWSER.test(input.userAgent)) {
    return null;
  }
  if (/iPhone|iPad|iPod/.test(input.userAgent)) {
    return `x-safari-${input.url.href}`;
  }
  if (/Android/.test(input.userAgent)) {
    // Chrome's documented form: https://developer.chrome.com/docs/android/intents
    const scheme = input.url.protocol.slice(0, -1);
    return `intent://${input.url.host}${input.url.pathname}${input.url.search}#Intent;scheme=${scheme};S.browser_fallback_url=${encodeURIComponent(input.url.href)};end`;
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
  const target = systemBrowserUrl({
    url: new URL(event.currentTarget.href),
    userAgent: navigator.userAgent,
  });
  if (target === null) {
    return;
  }
  event.preventDefault();
  window.location.assign(target);
}
