# `@strongbysofie/email`

Every email [Strong by Sofie](../README.md) sends, in the site's Noir look:
a near-black header with the logo, the message on paper, condensed bold
headings, a blush button, and a near-black footer with Sofie's email,
Instagram and the site. The footer names no venue: courses aren't all held
in one place, so a course's place is in its email's facts. Built with
[React Email](https://react.email), modelled on [`@isbabyoutyet/email`](../../isbabyoutyet/email/).

| Email                                                                                                                                             | `render*`                        | Language    |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- | ----------- |
| Booking confirmation, to the participant once the booking is paid, with the receipt (a legacy invoiced booking's says the invoice comes by email) | `renderBookingConfirmationEmail` | `sv` / `en` |
| New booking, to the admins, once it is paid                                                                                                       | `renderBookingNotificationEmail` | always `sv` |
| Receipt, to the participant, only for a legacy invoiced booking an admin marks paid                                                               | `renderReceiptEmail`             | `sv` / `en` |
| Password reset                                                                                                                                    | `renderPasswordResetEmail`       | `sv` / `en` |

Each takes one input with the facts already formatted (the backend's
[`emailInputs.ts`](../backend/src/emailInputs.ts) makes them: days, dates,
amounts, the receipt's rows) plus `siteUrl` and `subjectPrefix`, and
answers `{ subject, html, text }`. The copy, in Sofie's voice, is in
[`src/copy.ts`](src/copy.ts). The receipt's rows are printed exactly as
given, in a bordered dark-on-white table that prints.

- **The confirmation carries the receipt.** Its `payment` is
  `{ kind: "paid", receipt }` for a booking paid with Swish: "Tack för din
  betalning, din plats är bokad!", then the receipt (`ReceiptLayout`, the
  same rows `renderReceiptEmail` prints, Swish's reference among them)
  under the booking's facts. `{ kind: "invoiced" }` is a legacy
  booking (made before Swish payments, invoiced by Sofie), whose
  confirmation, sent again to an address given on its page, says the
  invoice comes in an email of its own. Nothing says how to pay: every new
  booking is paid before anything is sent.
- **The notification's `contact`** is the participant's email and where
  their confirmation is (`delivered`, `sent`, `pending`, `undelivered`), or
  `{ kind: "none" }` for a booking made without an email: it then says so
  ("Hen bokade utan e-post, så ingen bekräftelse har skickats …") and shows
  "–" for the email.
- **The receipt email** is only for a legacy invoiced booking that an admin
  marks paid: a booking paid with Swish has its receipt in its
  confirmation.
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
made-up props from [`src/samples.ts`](src/samples.ts): a confirmation paid
with Swish (its receipt with a Swish reference), a notification of a booking
with an email whose confirmation was delivered, a legacy receipt paid by
bankgiro, and a password reset. The admin's email preview
([`emailPreviews.ts`](../backend/src/emailPreviews.ts)) also shows the
invoiced and the no-email cases. Tests check what each
email says and links to in both versions, not its exact HTML.
