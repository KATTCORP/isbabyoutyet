# system-browser

`@workspace/ui-patterns/system-browser`, part of [`ui-patterns`](../../README.md).

Opens a link in the phone's own browser when the page runs inside an app's
in-app browser: Instagram, Facebook, Messenger, Threads, TikTok, LinkedIn,
Snapchat, Pinterest, LINE (known by the tokens they add to the user agent).
Some links don't work in there:

- An `.ics` file: iOS in-app browsers don't hand it to the calendar the way
  Safari does. The tap does nothing.
- A page that needs a Google sign-in, such as Google Calendar's "add event"
  page: the in-app browser isn't signed in, so it lands on Google's
  marketing page.

```tsx
<a href="/calendar/course.ics" onClick={openInSystemBrowser}>
  Add to calendar
</a>
```

- `openInSystemBrowser(event)`: an anchor's `onClick`. In an in-app browser
  it prevents the default and goes to `systemBrowserUrl` of the link's
  absolute `href`; elsewhere, or if something already prevented the
  default, it does nothing, so the link works as usual.
- `systemBrowserUrl({ url, userAgent })`: the pure part.
  - iOS 17+: `x-safari-https://…`, which opens Safari.
  - Android:
    `intent://<host><path+query+hash>#Intent;scheme=https;S.browser_fallback_url=<encoded url>;end`
    ([Chrome's format](https://developer.chrome.com/docs/android/intents)),
    with no package, so the default browser opens it.
  - `null` otherwise: other browsers, iOS before 17, iPads that report a
    desktop user agent, and links that aren't `http:` or `https:`
    (`mailto:`, `tel:`).

Instagram, Facebook and similar apps pass these schemes on to the system.
An app that doesn't is no worse off than before: the tap does what it did.

**Why on the click:** the user agent is read when the link is tapped, never
while rendering. The `href` stays the plain address, so server HTML can be
cached on a CDN for everyone and hydration never sees a mismatch.

## Source files

- `system-browser.ts` — `systemBrowserUrl` and `openInSystemBrowser`
