# `@strongbysofie/email`

Every email [Strong by Sofie](../README.md) sends, in the site's Noir look:
a near-black header with the logo, the message on paper, condensed bold
headings, a blush button, and a near-black footer with Sofie's email,
Instagram and the site. The footer names no venue: courses aren't all held
in one place, so a course's place is in its email's facts. Built with
[React Email](https://react.email), modelled on [`@isbabyoutyet/email`](../../isbabyoutyet/email/).

| Email                                                                                | `render*`                        | Language    |
| ------------------------------------------------------------------------------------ | -------------------------------- | ----------- |
| Booking confirmation, to the participant (with how to pay, or that Sofie emails how) | `renderBookingConfirmationEmail` | `sv` / `en` |
| New booking, to the admins                                                           | `renderBookingNotificationEmail` | always `sv` |
| Receipt, to the participant                                                          | `renderReceiptEmail`             | `sv` / `en` |
| "You're in, on me": let in for free, to the participant (no receipt)                 | `renderFreeBookingEmail`         | `sv` / `en` |
| Password reset                                                                       | `renderPasswordResetEmail`       | `sv` / `en` |

Each takes one input with the facts already formatted (the backend's
[`emailInputs.ts`](../backend/src/emailInputs.ts) makes them: days, dates,
amounts, the receipt's rows) plus `siteUrl` and `subjectPrefix`, and
answers `{ subject, html, text }`. The confirmation and the notification
take `vatNote` too ("Inkl. 6% moms", "Ingen moms tillkommer" or `null`),
printed on the line under the price. The notification ends with a small
`note` block, "Vill du inte få de här mejlen? Stäng av dem under
Inställningar", linking to `<adminUrl>/settings#notifications`. The copy, in Sofie's voice, is in
[`src/copy.ts`](src/copy.ts). The receipt's rows are printed exactly as
given, in a bordered dark-on-white table that prints. The free-place email
is built like the receipt's, without the receipt: the course, the days and
the reference, that there is nothing to pay and no receipt, the booking's
link and its calendar.

- **One content, two renderings.** Each email is a list of blocks
  ([`src/content.ts`](src/content.ts), built in [`src/emails.ts`](src/emails.ts));
  the HTML ([`src/layout.tsx`](src/layout.tsx)) and the plain text
  ([`src/text.ts`](src/text.ts)) are both laid out from it, so they can't
  say different things.
- **Calendar links:** the confirmation and the receipt take `calendar`
  (`CalendarLinks`: one `.ics` URL with every booked day, from the
  backend's `bookingCalendarLinks`) and show it as a `links` block under
  "Lägg in dina pass i kalendern 📅": an outlined button, "Öppna i
  kalendern", in HTML, a `Label: URL` line in text. A receipt's
  `calendar` is `null` when the course is gone from the site.
- **Who uses it:** the backend sends with it
  ([`bookingEmail.ts`](../backend/convex/bookingEmail.ts),
  [`authEmail.ts`](../backend/convex/authEmail.ts)), and the admin's email
  preview (`/admin/emails`) renders the same functions with made-up data
  ([`emailPreviews.ts`](../backend/src/emailPreviews.ts)).
- **Assets** are served by the site from
  [`web/public/email/`](../web/public/email/) and referenced by absolute
  URL on `siteUrl`: the logo (`logo-on-black@2x.png`, 480×150 shown at
  240×75; `logo-white@2x.png` is the same on transparent) and the fonts
  (Jost 400/500/600 and Barlow Condensed 700, latin, from `@fontsource`).
  Clients that don't load web fonts get the system fallbacks in
  [`src/theme.ts`](src/theme.ts). The logo PNGs were drawn from the SVG in
  `web/src/components/designs/noir/noir-ui.tsx` (+ `noir-logo-figure.ts`)
  with headless Chromium at 480 px; redraw them the same way if the logo
  changes.
- **Dark mode:** the colour scheme is declared light, and every text colour
  sits on a background set beside it, so a client that forces dark mode
  inverts both together and nothing disappears.
- **Previews** (`subjectPrefix` not empty) get the prefix on the subject
  and a banner at the top.

## Develop

```sh
pnpm email-sofie                                   # React Email's preview server on :3335 (from the repo root)
pnpm --filter @strongbysofie/email test            # render tests
```

The preview server shows [`emails/`](emails/), one file per email with
made-up props from [`src/samples.ts`](src/samples.ts). Tests check what each
email says and links to in both versions, not its exact HTML.
