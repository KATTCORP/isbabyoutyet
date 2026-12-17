# `@strongbysofie/backend`

Convex backend for [Strong by Sofie](../README.md): Better Auth (email +
password, password reset by email), user profiles with an admin flag, the
courses the site shows, bookings of them (no online payment: Sofie invoices
by hand), and the receipts she issues from `/admin` when an invoice is paid.

The auth layout is ported from [Marvetta](../../marvetta/README.md), which
copied it from [Is Baby Out Yet?](../../isbabyoutyet/backend/README.md).
Before writing Convex code, read `node_modules/convex/docs/what-to-use-when.md`
(docs that match the installed version; this backend doesn't install AI files,
`aiFiles` is off in `convex.json`).

| Path                                                                                                                                                                                                                                                                                                   | What                                                                                                                                                                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`convex/auth.ts`](convex/auth.ts)                                                                                                                                                                                                                                                                     | Better Auth: email + password, reset email, rate limits, profile bootstrap after sign-up / sign-in                                                                                                                |
| [`convex/emailSender.ts`](convex/emailSender.ts), [`convex/authEmail.ts`](convex/authEmail.ts)                                                                                                                                                                                                         | Email port (log locally, Resend on Vercel), `deliverEmail`, and the password-reset email in `sv` / `en`                                                                                                           |
| [`convex/profile.ts`](convex/profile.ts), [`convex/profileBootstrap.ts`](convex/profileBootstrap.ts)                                                                                                                                                                                                   | `profile.get` (with `isAdmin`), and the `userProfiles` row made on first auth                                                                                                                                     |
| [`convex/adminAccess.ts`](convex/adminAccess.ts), [`convex/admins.ts`](convex/admins.ts)                                                                                                                                                                                                               | `requireAdmin` / `isAdminCaller`, `admins:setAdmin` for the CLI, and the addresses booking notifications go to                                                                                                    |
| [`convex/courses.ts`](convex/courses.ts), [`convex/courseSpots.ts`](convex/courseSpots.ts), [`convex/courseSlugs.ts`](convex/courseSlugs.ts)                                                                                                                                                           | `courses.listPublic`, `courses.getPublicByRef`, the admin course functions, the count of places left per session day, and course slugs and their history                                                          |
| [`convex/bookings.ts`](convex/bookings.ts), [`convex/bookingValidators.ts`](convex/bookingValidators.ts)                                                                                                                                                                                               | `bookings.start` and `bookings.byToken` (public) and the admin functions `listForCourse`, `listAll`, `personalData`, `counts`, `markPaid`, `cancel`                                                               |
| [`convex/bookingEmail.ts`](convex/bookingEmail.ts), [`src/emailInputs.ts`](src/emailInputs.ts)                                                                                                                                                                                                         | The confirmation and the admins' notification when a booking is made, and the receipt email when it is marked paid (`sv` / `en`), and their facts                                                                 |
| [`convex/emailDeliveries.ts`](convex/emailDeliveries.ts), [`convex/emailDeliveryValidators.ts`](convex/emailDeliveryValidators.ts), [`convex/resendComponent.ts`](convex/resendComponent.ts), [`convex/resendWebhook.ts`](convex/resendWebhook.ts), [`src/emailDeliveries.ts`](src/emailDeliveries.ts) | Where each booking email stands ([Delivery status](#delivery-status)): its attempts and retries, the Resend component, then Resend's signed webhook events                                                        |
| [`src/calendarLinks.ts`](src/calendarLinks.ts)                                                                                                                                                                                                                                                         | The addresses of the web app's calendar routes (`/calendar/<id or slug>.ics?sessions=`, `/calendar/<id or slug>/google/<sessionId>`, `?lang=`), and a booking's links as whole URLs (by course id) for its emails |
| [`src/emailPreviews.ts`](src/emailPreviews.ts), [`convex/emailPreview.ts`](convex/emailPreview.ts)                                                                                                                                                                                                     | Every email with made-up data for the admin's email preview, and `emailPreview.sendTest` (to the signed-in admin only)                                                                                            |
| [`convex/settings.ts`](convex/settings.ts), [`src/payment.ts`](src/payment.ts)                                                                                                                                                                                                                         | `settings.getSeller` / `settings.saveSeller`: the seller details receipts print, and the payment details (bankgiro, Swish, days to pay)                                                                           |
| [`convex/personalData.ts`](convex/personalData.ts), [`src/personalDataCrypto.ts`](src/personalDataCrypto.ts)                                                                                                                                                                                           | Sealing and opening personnummer with the deployment's `PERSONAL_DATA_KEY` (AES-256-GCM)                                                                                                                          |
| [`convex/cdnPurge.ts`](convex/cdnPurge.ts), [`src/cacheTags.ts`](src/cacheTags.ts)                                                                                                                                                                                                                     | Purging the web app's CDN when a public course changes ([CDN purge](#cdn-purge))                                                                                                                                  |
| [`convex/seed.ts`](convex/seed.ts), [`src/demoData.ts`](src/demoData.ts), [`src/seedCredentials.ts`](src/seedCredentials.ts)                                                                                                                                                                           | The demo courses, seller, bookings and admin (`DEMO_ADMIN`) for local backends and previews                                                                                                                       |
| [`src/courses.ts`](src/courses.ts), [`src/courseRules.ts`](src/courseRules.ts)                                                                                                                                                                                                                         | The public course contract (`PublicCourse`, placeholders) and the rules a course must follow, shared with the web app                                                                                             |
| [`src/bookings.ts`](src/bookings.ts), [`src/bookingRules.ts`](src/bookingRules.ts), [`src/personalNumber.ts`](src/personalNumber.ts)                                                                                                                                                                   | The booking contract (statuses, participant, `BookingConfirmation`), the rules a booking request must follow, and reading a personnummer                                                                          |
| [`src/receipts.ts`](src/receipts.ts), [`src/seller.ts`](src/seller.ts)                                                                                                                                                                                                                                 | The receipt a paid booking gets (number, fixed copy, VAT, wording), and the seller details and their rules                                                                                                        |
| [`convex/mcp.ts`](convex/mcp.ts), [`convex/mcpTokens.ts`](convex/mcpTokens.ts), [`src/mcpTokens.ts`](src/mcpTokens.ts)                                                                                                                                                                                 | The [MCP server](#mcp-server-for-ai-agents)'s backend (token check, rate limit, course tools, audit log) and admins' personal access tokens                                                                       |
| [`scripts/`](scripts/)                                                                                                                                                                                                                                                                                 | Vercel build tasks (`deploy:vercel`, `configure:vercel`), local env setup, `setup:resend-webhook` ([Delivery status](#delivery-status)) and `setup:log-stream` ([Deploy](#deploy-vercel))                         |

## Courses

Courses live in the `courses` table: everything in `PublicCourse` except its
id (the row's `_id`) and the counted `spotsLeft`, plus `status` (`draft`,
`open`, `full`, `closed`), `updatedAt` and `deletedAt`. Sessions and prices
are small arrays on the row. Deleting is soft: `courses.remove` sets
`deletedAt`, and every list skips the row (bookings point at it).

A single class (for example one between Christmas and New Year) is a course
with `weeks: 1` and one session. Emails and receipts name it by its date
("Tisdag 29 december 2026 18:00–19:15") instead of "Tisdagar" and a length.

```ts
// src/courses.ts
type PublicCourse = {
  id: string;
  kind: "mammatraning" | "tjejtraning";
  prices: Array<{ amountSek: number; sessionsPerWeek: number }>; // cheapest first
  sessions: Array<{
    id: string;
    weekday: 1 | 2 | 3 | 4 | 5 | 6 | 7; // ISO, 1 = Monday
    startTime: string; // "HH:MM", Europe/Stockholm
    endTime: string;
    note: { sv: string; en: string } | null;
    spotsLeft: number | null; // places still free on this day; null = no limit
  }>;
  slug: string;
  spotsPerSession: number | null; // places on each session day; null = no limit
  startDate: string; // "YYYY-MM-DD", the first session
  status: "open" | "full" | "closed";
  summary: { sv: string; en: string };
  title: { sv: string; en: string };
  venue: { name: string; address: string; city: string };
  weeks: number;
};
```

**Places.** `spotsPerSession` applies to each session day on its own: "8 on
Tuesdays, 8 on Thursdays". A booking takes a place on every day it chose
while it is `booked` or `paid`, and gives them back when it is cancelled.
`spotsLeft` is `spotsPerSession` minus those, never below zero (an admin may
lower the limit under what is already booked). `status` stays what the admin
set: a course whose days all have `spotsLeft: 0` is still `open` until she
marks it `full`, so show a day with `spotsLeft === 0` as full.

- `courses.listPublic({})` (no sign-in) → `Array<PublicCourse>`: live courses
  that aren't drafts, earliest start first, prices cheapest first. **Empty
  until Sofie has added a course that isn't a draft**, which is the normal
  state of a new production backend.
- `courses.getPublicByRef({ ref })` (no sign-in) → `PublicCourse | null`:
  the course `ref` names, tried in this order: its id, its current slug,
  a slug it had before ([The slug](#the-slug)). Its `slug` is the current
  one, so a page asked for anything else redirects there. `null` for
  drafts, deleted courses and anything unknown, by any of them. The
  booking page and the web app's calendar routes read it.
- Admin reads `courses.listAll({})` (drafts included) and `courses.get({ id })`
  answer the stored row (`_id`, `_creationTime`, `deletedAt`, `updatedAt`,
  `status` and the course fields, always with `spotsPerSession: number |
  null`, without `spotsLeft`), and `null` to anyone who isn't an admin, so
  the web app's `/admin` loaders never throw for a visitor the layout turns
  away.
- **Venue.** Sofie's classes are usually all in one place, so a new
  course starts at the venue of the course added last (deleted ones
  skipped), or Malmö Muay Thai before there is any
  ([`latestVenue`](convex/courses.ts)). The admin form fills it in from
  `courses.newCourseVenue({})` (admins; `null` for anyone else), and the
  MCP tools use it when `venue` is left out. Each course keeps its own
  copy, so changing one course's venue changes no other.
- Admin writes `courses.create({ course })` (every field, `spotsPerSession:
  number | null` and `slug: string | null` included), `courses.update({ id,
  patch })` (an omitted key stays as it is; `spotsPerSession: null` removes
  the limit) and `courses.remove({ id })` throw `Not authenticated` / `Not
  authorized` for anyone else. A course that breaks a rule
  ([`courseRules.ts`](src/courseRules.ts): slug format, a named slug
  another course holds, both languages' texts, a real start date, at least one
  session with `HH:MM` times, at least one price, `spotsPerSession` a whole
  number above zero or `null`, …) is rejected with a `ConvexError`
  `{ code: "COURSE_REJECTED", problems }` (`COURSE_PROBLEMS`, now with
  `SPOTS_INVALID`), which the admin form shows as messages.
- **Past rounds.** A course that is already over (its last class,
  [`lastSessionDate`](src/courseRules.ts), is before today in Stockholm)
  can only be saved as `closed`: that is how Sofie's past rounds are
  recorded, to keep and to copy into the next one. Creating one as `open`,
  `full` or `draft`, or an edit whose status or dates make a course that
  is over anything but `closed`, is refused with `PAST_COURSE_NOT_CLOSED`.
  A round that has started but not ended may stay open, and the texts of
  a course that is over can still be edited. The seeds (`insertCourse`)
  skip this rule. A closed course is never bookable (`COURSE_NOT_OPEN`),
  is not on the home page, its booking page says it is finished, and its
  calendar file still downloads.

### The slug

A course's address, `/book/<slug>`, is made from its Swedish title without
accents plus the year it starts ("Mammaträning vår" starting 2027-01-19 is
`mammatraning-var-2027`, [`courseSlug`](src/courseRules.ts)), and follows
them, much like a baby's public id in
[Is Baby Out Yet?](../../isbabyoutyet/backend/README.md). The rules are in
[`convex/courseSlugs.ts`](convex/courseSlugs.ts):

- **A draft holds no slug.** Its slug is provisional: made again from the
  current title and start year on every save, and it counts against no
  other course, so two drafts may have the same one. Nobody reaches a
  draft anyway.
- **Publishing reserves it.** When a course leaves `draft` (to `open`,
  `full` or `closed`, a past round created as `closed` included), it gets
  the made slug, or `-2`, `-3`, … when a published course has that one or
  it is another live course's old slug.
- **Renaming moves it.** When a published course's Swedish title or start
  year gives a different slug, it gets the new one by the same rules, and
  the old one goes into `courseSlugHistory` (`courseId`, `slug`,
  `createdAt`). An edit that gives the same slug changes nothing. A
  published course set back to draft keeps its slug in the history too,
  so the slug stays its own and old links find it once it is published
  again.
- **Old slugs keep working.** `courses.getPublicByRef` finds a course by
  an old slug, and the web app answers `/book/<old>` and the calendar
  routes with a permanent redirect (`308`) to the current slug.
- **Old slugs stay owned.** No other course gets a slug in a live
  course's history. Renamed back to one of its own old slugs, a course
  takes it back (its history row is removed). A deleted course releases
  its slug and its old ones: lookups and reservations skip it.
- **The id is the permanent link.** Anything that leaves the site and
  may be kept links the course by id: the emails' calendar links, the
  `.ics` file's `URL:` and descriptions, the MCP tools' `bookingUrl`.
  The web app redirects an id to the current slug. Pages on the site link
  the slug.
- **Named slugs.** `courses.create` with a string, or an `update` patch
  naming `slug`, uses it as it is: it must be valid and, for a published
  course, free (`SLUG_TAKEN` otherwise). A draft's named slug is as
  provisional as a made one: the next save that names none makes it again.
  The admin form and the MCP tools never name one.
- **Existing rows** keep the slug they have as their starting point: a
  published course moves only when its title or start year next changes,
  and a draft's slug is made again on its next save. No backfill: the
  history starts empty.

## CDN purge

The web app's CDN keeps the course pages for anonymous visitors
([web: Caching](../web/README.md#caching)), tagged `courses`. Every write
to a course that is or was public (`insertCourse`, `patchCourse`,
`removeCourse`: the admin form, the MCP tools and the seeds; not a draft's)
calls `requestCdnPurge` in its own transaction, and
[`cdnPurge.ts`](convex/cdnPurge.ts) has the web app drop the tag
(`POST <SITE_URL>/api/cache/purge`, [`@workspace/cdn-purge`](../../../packages/cdn-purge/README.md)):

- **Coalesced:** a write only marks the tag (`cdnPurgeTags`); one flush, at
  most two seconds later, sends every mark in one call, so an agent's batch
  of courses purges once.
- **Durable and twice:** the flush is a scheduled mutation that sends, then
  runs again a minute later while a mark is left. A mark goes once the
  web app has purged its tag twice at its latest version, so a page
  rendered from the old data that reached the CDN after the first purge
  is dropped by the second. A write in between starts the count over.
- **Failures** throw in `cdnPurge.send`, so Convex reports them
  (Sentry), and are tried again every minute; a mark nobody could purge
  for an hour is given up (`cdn_purge.given_up`), by when the CDN has
  refreshed the pages itself.
- **Nothing to configure:** the request is signed with a token derived
  from `BETTER_AUTH_SECRET`, which the web function and Convex both have.
  Where `SITE_URL` is `localhost` nothing is marked.

Bookings change the places left without a purge; the pages read those
live.

## MCP server for AI agents

Admins can let an AI agent (Claude Code, Claude Desktop, …) manage courses,
many at once, through an [MCP](https://modelcontextprotocol.io) server at
**`https://strongbysofie.se/api/mcp`** (every deployment has its own:
`<site>/api/mcp`). The web app's route
([`web/src/lib/mcp/server.ts`](../web/src/lib/mcp/server.ts)) speaks the
protocol; this backend ([`convex/mcp.ts`](convex/mcp.ts)) checks the token
and does the work.

**Transport.** Streamable HTTP, stateless: each `POST` carries one JSON-RPC
message and gets one JSON response (no sessions, no server-sent events;
`GET` and `DELETE` answer `405`). It is written by hand rather than with
the MCP SDK: five methods (`initialize`, `ping`, `tools/list`,
`tools/call`, notifications answered `202`) don't need the SDK's Node
transport or session store in a Vercel function. Protocol versions
`2025-11-25`, `2025-06-18` and `2025-03-26`.

**Auth: personal access tokens.** An admin makes one at `/admin/api-keys`
("API-nycklar") with a name and a lifetime (30, 90 (default) or 365 days,
or never), and sees it **once**. A token is `sbs_mcp_` and 256 random
bits (base64url); the `mcpTokens` table stores only its SHA-256 hash and
its first characters (`sbs_mcp_ab12`) to recognise it. An admin may have
ten that work. Every request needs `Authorization: Bearer <token>`:

- The web route refuses anything without a token's shape with `401`
  before calling the backend. It never reads cookies, sends no CORS
  header, refuses any request with an `Origin` (`403`: browsers send one,
  agents don't), caps the body at 1 MB, and answers `Cache-Control:
  no-store` and `X-Robots-Tag: noindex` (`robots.txt` already disallows
  it). API keys are cut out of Sentry events.
- The backend (`mcp.authenticate`, `mcp.callTool`,
  `mcp.recordInvalidCall`; public functions, like `bookings.byToken`,
  because the token is the key) takes the token, never its hash (a leaked
  hash must not work as a key), hashes it and finds it by the
  `by_tokenHash` index only. The token must exist, not be revoked or
  expired, and belong to a profile that is still `isAdmin`. Otherwise:
  `401`, the same for every reason. Revoking a token or removing admin
  rights cuts it off on the next request, and so does a password
  reset: completing one revokes every key of that account
  (`mcpTokens.revokeAllForAuthUser`), as Better Auth revokes its
  sessions, so a key made by someone who got into the account doesn't
  outlive taking it back. The admin makes new keys afterwards. The check, the rate limit and
  a tool's write happen in one mutation, so one transaction.
- **Rate limit:** 120 requests a minute per token (every request counts,
  `MCP_RATE_LIMIT`), a fixed window kept on the token's row. Over it:
  `429` with `Retry-After`.
- The web function holds no Convex deploy or admin key: it calls these
  functions with an unauthenticated `ConvexHttpClient`.

**Tools: courses only.** Nothing about bookings, participants, customers,
settings or emails, and no result carries anyone's details: a course
answers its fields, `spotsLeft` per session day, `activeBookings` (a
count), `endDate` (its last class) and `updatedAt`, plus `adminUrl` and
`bookingUrl` (by course id, which redirects to the current slug; `null`
for a draft) added by the web route. Arguments are
checked against each tool's JSON Schema (strict: unknown keys are refused,
`slug` can't be sent); a call that doesn't fit is logged and answered with
what to fix. Courses are checked by the same code as the admin form
(`createCourse`, `patchCourse`, `courseRules.ts`), so rejections carry the
same `CourseProblem` codes, each explained to the agent.

| Tool                | Arguments                                               | What it does                                                                                                                                                                                                                                                                                                                                     |
| ------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `list_courses`      | `when?: "all" \| "past" \| "upcoming"`                  | Every live course, drafts included, earliest start first. `past`: its last class has been                                                                                                                                                                                                                                                        |
| `get_course`        | `id`                                                    | One live course, or `COURSE_NOT_FOUND`                                                                                                                                                                                                                                                                                                           |
| `create_course`     | `course`                                                | Adds a course; the slug is made from the title and start year ([numbered](#the-slug) once published). Status `draft` unless given, so a person reviews it first. English left out repeats the Swedish; the venue left out is the last added course's; new session days get ids. A past round is recorded with status `closed`                    |
| `create_courses`    | `courses` (1–50)                                        | **All or nothing:** every course is checked first; if any is rejected, none is created and the answer is `BATCH_REJECTED` with a result per course (`rejected` with its problems, or `not_created`). So an agent that fixes one and sends the batch again never makes the others twice. Same titles in one year get `-2`, `-3`, … once published |
| `update_course`     | `id`, `patch` (any of the course's fields but the slug) | Changes only the keys given; arrays are replaced whole. A new title or start year moves a published course's slug (the old one redirects). Also refuses dropping a session day that a booking holds (`SESSION_HAS_BOOKINGS`)                                                                                                                     |
| `set_course_status` | `id`, `status`                                          | `draft`, `open`, `full` or `closed`; a course that is over can only be `closed`                                                                                                                                                                                                                                                                  |
| `delete_course`     | `id`                                                    | The soft delete `courses.remove` does, but a course with bookings that hold a place (booked or paid) is only deleted once it is `closed` (`COURSE_HAS_BOOKINGS`)                                                                                                                                                                                 |

**Audit.** Every tool call is logged in `mcpAuditLog`: the token, its
admin, the tool, the course ids it touched or was refused for, the
outcome (`ok`, `rejected`, `not_found`, `invalid_arguments`) and the
problem codes; never the token or a course's contents. Requests that call
no tool, and requests refused with `401`/`429`, aren't logged. Admins see
their own tokens' last 30 calls at `/admin/api-keys` ("Senaste
API-anrop"); a daily cron ([`crons.ts`](convex/crons.ts),
`mcp.pruneAuditLog`) deletes calls older than 90 days. Preview resets
empty the log but keep the tokens (people made them, no seed does).

**Connect.** Make a key at `/admin/api-keys`, then:

- **Claude Code:** `claude mcp add --transport http strongbysofie
  https://strongbysofie.se/api/mcp --header "Authorization: Bearer
  <token>"` (the page shows this command with the new key filled in).
- **Claude Desktop:** custom connectors in Claude Desktop sign in with
  OAuth, which this server doesn't offer, so connect through
  [`mcp-remote`](https://www.npmjs.com/package/mcp-remote) in
  `claude_desktop_config.json`:

  ```json
  {
    "mcpServers": {
      "strongbysofie": {
        "command": "npx",
        "args": [
          "mcp-remote",
          "https://strongbysofie.se/api/mcp",
          "--header",
          "Authorization:${SBS_TOKEN}"
        ],
        "env": { "SBS_TOKEN": "Bearer <token>" }
      }
    }
  }
  ```

On local backends and previews the page also shows how to connect, with
that deployment's address.

## Bookings

A booking is one participant's place on a course. Nothing is paid online:
the booking form asks what Sofie's own (Google) booking form asks, in its
order: first and last name, personnummer, address and email (what the invoice needs), the
days, an Instagram username for the round's group chat, health and
injuries, and for mammaträning the baby's age; then two boxes to tick. She
invoices from Fortnox, and marks the booking paid at `/admin` when the
money has arrived. Rows live in the `bookings` table and are never
deleted, but for one whose confirmation Resend won't address: the
participant is asked to fix the address instead, so `bookings.start`
removes it again (below).

People who book get no account. Their way back to a booking is **its own
page, `/booking/<token>`**: `bookings.start` answers a random token, the
confirmation and receipt emails link to the page, and `bookings.byToken`
answers what the page shows. Whoever holds the token sees the booking, so
it is long (128 random bits, 22 base64url characters; older links have 43), never the short reference, and
stored only as a SHA-256 hash (to find the booking by) and sealed (to
write the links in the emails). See [The booking's page](#the-bookings-page).

```text
start ──► (address refused) ──► removed again; the form asks to fix the address
  │
  └─────► booked ──markPaid──► paid       (final: receipt issued and emailed)
               │
               └────cancel─────► cancelled  (final: its places are free again)
```

### `bookings.start` (public action, no sign-in)

An **action**, because it answers only once the participant's confirmation
email has had its first try, so a mistyped address is caught while they
are still on the form (the web app calls it with `useAction`).

```ts
// args
{
  courseId: string; // PublicCourse.id
  sessionIds: Array<string>; // which session days, in the order chosen
  participant: {
    firstName: string; // "Förnamn", 1–60 characters once trimmed
    lastName: string; // "Efternamn", 1–60 characters once trimmed
    email: string;
    personalNumber: string; // "YYYYMMDD-NNNN", "YYYYMMDDNNNN", "YYMMDD-NNNN" or "YYMMDDNNNN"; a space or "+" may replace the dash
    address: {
      street: string;
      postalCode: string;
      city: string;
    } // postal code: 5 digits
  }
  details: {
    instagramHandle: string | null; // with or without "@"; given means Sofie adds them to the group chat
    health: string; // "Hälsa och skador": ≤ 2000 characters, may be empty
    babyAge: string | null; // "Hur gammal är bebis vid kursstart?": mammaträning only (≤ 60 characters); dropped for tjejträning
  }
  locale: "sv" | "en"; // the language of their emails
  acceptedResponsibility: true; // "Jag är redo ✨": she listens to her body and adapts the training
  acceptedTerms: true; // "Jag godkänner": the course kind's booking terms
}

// returns BookingStartResult (src/bookingRules.ts):
//   { outcome: "booked"; booking: BookingConfirmation }
// | { outcome: "rejected"; rejection: BookingRejection } (below)
// BookingConfirmation (src/bookings.ts): never the personnummer or address
{
  accessToken: string; // the key to /booking/<accessToken>: 22 base64url characters
  reference: string; // six characters, e.g. "K7QXMP"
  status: "booked";
  amountSek: number; // the course's price for sessionsPerWeek days
  sessionsPerWeek: number; // sessionIds.length
  sessions: Array<{ id; weekday; startTime; endTime; note }>; // the days booked, in the order chosen
  course: {
    id;
    kind;
    slug;
    startDate;
    title;
    venue;
    weeks;
  }
  participant: {
    name: string; // the full name, "First Last"
    email: string;
  } // as stored: single spaces, lowercased
}
```

1. **Book** (`bookings.insertBooking`, an internal mutation): it checks the
   request, the rate limits and the places left in one transaction, so two
   people can't take the last place, and stores the booking as `booked`
   with its confirmation written down in `emailDeliveries` (`sending`).
   The amount comes from the course's price for `sessionIds.length` days,
   never from the client. From here the booking holds its places.
2. **First attempt:** it sends the participant's [confirmation](#emails)
   and waits for Resend's answer (`bookingEmail.attemptDelivery`; at most
   15 seconds, `RESEND_TIMEOUT_MS`). A local backend logs it.
3. **Then**, by how that went (the table in [Emails](#emails)):
   - **Resend won't take the address** (a `validation_error`, 400 or 422,
     about the `to` field): a typo, not an incident. The booking is
     deleted again (`bookings.dropUnconfirmed`, which frees its places and
     drops the details typed; `booking.unconfirmed_dropped`, a warning),
     `booking.confirmation_undeliverable` is logged as a warning with the
     reference and Resend's reason, and `start` answers
     `EMAIL_UNDELIVERABLE`: the form says so on the email field. Nothing
     reaches Sentry, and nobody is notified.
   - **Anything else** keeps the booking and answers it: accepted, or
     retried in the background, or reported
     (`emailDeliveries.recordAttempt`). Its page says "Bekräftelsen kommer
     strax" until the confirmation has gone (`confirmationEmailed`). The
     admins' notifications are queued either way.

The reason never carries an address (`emailSender.ts` cuts out anything
shaped like one, also in Resend's own text), a token or a personnummer.

A safety net covers an action that dies between 1 and 2: `insertBooking`
schedules `dropUnconfirmed` for ten minutes later
(`CONFIRMATION_DEADLINE_MS`), which deletes the booking if its
confirmation still has no recorded attempt and it is still `booked`. A
booking whose confirmation went out or is being retried, or that an admin
already handled, is never touched.

Places are held from step 1, so the wait for Resend doesn't let two people
take the last one. A removed booking frees its places and no longer counts
against the rate limits, so the person can simply try again.

Stored normalized: the first and last name with single spaces, and the
full name (`participant.name`, "First Last") next to them, which is what
the emails, the receipt's buyer, the booking's page and admin show; the
email lowercased, the postal code as `NNN NN`, the
Instagram handle without `@`, the health text trimmed, and the personnummer
as twelve digits, [sealed](#personal-data).

The two boxes are only required, never stored: `bookings.start` refuses a
request without both set to `true` (Convex's argument validation, before
anything is checked or saved), so every booking has accepted both, at the
time it was made (`createdAt`). Which wording they accepted follows from
the course kind and that time.

A request that can't be booked is answered, not thrown:
`{ outcome: "rejected", rejection }`, where `rejection` is
`BookingRejection` ([`bookingRules.ts`](src/bookingRules.ts)). Convex
reports every function that throws to Sentry, a `ConvexError` too (it
arrives as "Uncaught ConvexError: …"), and a full day or a mistyped
address is the person's to fix, not an error. `insertBooking` answers its
rejections the same way, before it has written anything. Only a request
the argument validator refuses (say, a box not ticked) still throws.

```ts
{
  code: "BOOKING_REJECTED";
  problems: Array<BookingProblem>; // every reason, in a stable order
  fullSessionIds: Array<string>; // the chosen days that are full; [] unless SESSION_FULL
}
```

| `BookingProblem`              | When                                                                                            |
| ----------------------------- | ----------------------------------------------------------------------------------------------- |
| `COURSE_NOT_FOUND`            | `courseId` isn't a live course (reported alone)                                                 |
| `COURSE_NOT_OPEN`             | The course's status isn't `open` (draft, full or closed)                                        |
| `SESSIONS_EMPTY`              | No session day chosen                                                                           |
| `SESSION_DUPLICATE`           | The same session id twice                                                                       |
| `SESSION_UNKNOWN`             | A session id the course doesn't have                                                            |
| `PRICE_MISSING`               | The course has no price for that number of days                                                 |
| `FIRST_NAME_INVALID`          | First name empty or longer than 60 characters (once trimmed)                                    |
| `LAST_NAME_INVALID`           | Last name empty or longer than 60 characters (once trimmed)                                     |
| `EMAIL_INVALID`               | Not an email address                                                                            |
| `PERSONAL_NUMBER_INVALID`     | Not one of the four formats, not a real date that has happened, or a wrong check digit          |
| `ADDRESS_STREET_INVALID`      | Street shorter than 2 or longer than 100 characters                                             |
| `ADDRESS_POSTAL_CODE_INVALID` | Not five digits (spaces allowed), or starting with 0                                            |
| `ADDRESS_CITY_INVALID`        | City empty or longer than 60 characters                                                         |
| `HEALTH_TOO_LONG`             | Health and injuries over 2000 characters                                                        |
| `BABY_AGE_TOO_LONG`           | Baby age over 60 characters (mammaträning)                                                      |
| `INSTAGRAM_INVALID`           | Not an Instagram handle (letters, digits, `.` and `_`, at most 30)                              |
| `TOO_MANY_ATTEMPTS`           | This email address made three bookings in the last ten minutes                                  |
| `BUSY`                        | 30 bookings site-wide in the last minute                                                        |
| `SESSION_FULL`                | A chosen day has no place left; `fullSessionIds` says which. The whole booking is refused       |
| `EMAIL_UNDELIVERABLE`         | Resend wouldn't send the confirmation to that address, so the booking was removed again (above) |

The first sixteen come together from `checkBooking`, which the form can run
itself before sending (`checkBooking({ course, request, today })`, with
`today` from `stockholmDate(Date.now())` in
[`timeZone.ts`](src/timeZone.ts)). The rate limits are only checked for a
request that passes those, and the places only for one that passes the rate
limits: `TOO_MANY_ATTEMPTS` and `BUSY` arrive without the others (alone or
together), and `SESSION_FULL` and `EMAIL_UNDELIVERABLE` always alone.

A personnummer must be a real date that isn't in the future with the right
(Luhn) check digit. A space may stand where the dash does. A ten-digit one
is read as the latest such birthday, or a century before that when it is
written with a plus (`YYMMDD+NNNN`: someone who has turned 100).
Coordination numbers (samordningsnummer, the day plus 60) pass. Someone
without either can't book online.

### The booking's page

`bookings.byToken({ token: string })` (public, no sign-in: the token is the
key) → `BookingView | null`, live:

```ts
// BookingView (src/bookings.ts): BookingConfirmation without the token, plus where it stands
{
  reference: string;
  confirmationEmailed: boolean; // false while the confirmation is still being tried: "Bekräftelsen kommer strax"
  status: "booked" | "paid" | "cancelled";
  paidOn: string | null; // "YYYY-MM-DD"; null unless paid
  receiptNumber: string | null; // "SBS-2027-0001"; null unless paid
  amountSek: number;
  sessionsPerWeek: number;
  sessions: Array<{ id; weekday; startTime; endTime; note }>; // the days booked, in the order chosen
  course: {
    id;
    kind;
    slug;
    startDate;
    title;
    venue;
    weeks;
  } // as the course is now
  participant: {
    name: string;
    email: string;
  }
  // How to pay (src/payment.ts): only while `booked`, and only when the
  // seller has a bankgiro or Swish number saved; `null` otherwise. Live:
  // it follows the settings.
  payment: {
    amountSek: number;
    bankgiro: string | null; // "5050-1055"
    swish: string | null; // "123 456 78 90" or "070-123 45 67"
    reference: string; // the booking reference: what to mark the payment with
    dueDate: string; // "YYYY-MM-DD": the day of booking (Stockholm) + the payment term
  } | null;
}
```

It answers `null` for anything that isn't a booking's token: a wrong one,
the reference, or text that doesn't have a token's shape (which is never
hashed or looked up). The token is hashed with SHA-256 and the booking
found through the `by_accessTokenHash` index. **Never the personnummer or
the address.**

The token ([`accessToken.ts`](src/accessToken.ts)) lives in three places
only: the URL of the page, the two emails to the participant, and the
booking row, as `accessTokenHash` and as `accessTokenEncrypted` (sealed
like a personnummer, see [Personal data](#personal-data), and opened only
by the email actions). It is never logged, never an argument of a
scheduled function, and the web app cuts it out of what it sends to
Sentry. The admin API never answers it.

### Admin API

`bookings.listForCourse`, `bookings.listAll`, `bookings.personalData` and
`bookings.counts` and `bookings.emailProblems` answer `null` to anyone who
isn't an admin, like `courses.listAll`. `bookings.markPaid` and `bookings.cancel` throw `Not
authenticated` / `Not authorized`, like `courses.create`.

- `bookings.listForCourse({ courseId: string })` → every booking of the
  course, any status, newest first; `[]` for an unknown course id:

  ```ts
  Array<{
    id: Id<"bookings">;
    status: "booked" | "paid" | "cancelled";
    reference: string;
    createdAt: number; // ms
    updatedAt: number;
    amountSek: number;
    sessionsPerWeek: number;
    sessionIds: Array<string>;
    locale: "sv" | "en";
    participant: {
      name: string; // the full name, "First Last"
      firstName: string | null; // null for a booking made before the form asked for it apart (Schema changes)
      lastName: string | null;
      email: string;
      personalNumber: string | null; // twelve digits; null if it can't be opened (see Personal data)
      address: { street: string; postalCode: string; city: string }; // postal code "NNN NN"
    };
    details: { babyAge; health; instagramHandle }; // an old row's note is its health (Schema changes)
    receiptNumber: string | null; // "SBS-2027-0001"; null unless paid
    paidOn: string | null; // "YYYY-MM-DD"; null unless paid
    paymentMethod: "bankgiro" | "swish" | "other" | null; // null unless paid
    confirmationEmailedAt: number | null; // null: the confirmation hasn't gone out
    receiptEmailedAt: number | null; // null: the receipt hasn't gone out
    // Each email of the booking and where it stands, in the order written
    // (Delivery status). [] for bookings from before they were recorded.
    emails: Array<{
      kind: "confirmation" | "notification" | "receipt";
      to: string; // who it was for
      status: EmailDeliveryStatus; // "retrying", "accepted", "delivered", "bounced", …
      statusAt: number; // ms
      attempts: number; // tries so far: "försöker igen (3/8)"
      problem: string | null; // Resend's bounce or failure text, or why the last try failed
    }>;
  }>;
  ```

- `bookings.listAll({})` → every booking of every course, any status, newest
  first (at most 1000): what the admin's bookings and customers pages and
  its overview list. **It opens no personnummer and carries no address**:

  ```ts
  Array<{
    id: Id<"bookings">;
    status: "booked" | "paid" | "cancelled";
    reference: string;
    createdAt: number; // ms
    amountSek: number;
    course: {
      id: Id<"courses">;
      kind: "mammatraning" | "tjejtraning";
      title: { sv: string; en: string };
      startDate: string;
      weeks: number;
      deleted: boolean; // a deleted course keeps its bookings
    };
    sessions: Array<{ id; weekday; startTime; endTime; note }>; // the days booked, in the order chosen
    participant: {
      name: string; // the full name, "First Last"
      firstName: string | null; // null for an old booking (Schema changes)
      lastName: string | null;
      email: string;
    };
    receiptNumber: string | null; // null unless paid
    paidOn: string | null;
    paymentMethod: "bankgiro" | "swish" | "other" | null;
  }>;
  ```

  The web app groups these by email address into its customers; there is
  no customers table.

- `bookings.personalData({ bookingIds: Array<Id<"bookings">> })` →
  `Array<{ id: Id<"bookings">; personalNumber: string | null; address: {
  street; postalCode; city } }>`: the personnummer (opened) and address of
  the bookings named, each once, ids of no booking left out. The admin asks
  for it when it exports a list from `listAll` as CSV, so a personnummer is
  only opened for a detail (`listForCourse`) or an export.
- `bookings.counts({})` → `Array<{ courseId: Id<"courses">; booked: number;
  paid: number; sessions: Array<{ id: string; spotsLeft: number | null }> }>`
  for every live course, drafts included: how many bookings are unpaid and
  paid, and the places left on each session day as `PublicCourse` counts
  them (`null` for no limit). The admin's course list shows a course as full
  from it.
- `bookings.emailProblems({})` → the bookings' emails that didn't arrive
  (`bounced`, `complained`, `failed`, `suppressed`, `rejected` when sent,
  or `gave_up` after every retry) and that nobody has marked handled,
  newest first: `Array<{ id: Id<"emailDeliveries">; bookingId; reference;
  participantName; course: { id; title; deleted }; kind; to; status;
  statusAt; attempts; problem }>`. The overview lists them as a to-do.
- `bookings.dismissEmailProblem({ id: Id<"emailDeliveries"> })` → `null`:
  Sofie has dealt with it, so `emailProblems` no longer lists it; the
  booking's card still shows its status. Throws `Not authenticated` / `Not
  authorized` for anyone else.
- `bookings.markPaid({ bookingId: Id<"bookings">, paidOn: string, method:
  "bankgiro" | "swish" | "other" })` → `{ alreadyPaid: boolean;
  receiptNumber: string }`. `paidOn` is the day the money arrived,
  `YYYY-MM-DD`, today (in Stockholm) at the latest. It issues the
  [receipt](#receipts), stores its fixed copy on the booking, sets the booking
  `paid` and queues the receipt email, in one transaction. Marking a paid
  booking again changes nothing and answers its receipt number with
  `alreadyPaid: true`.
- `bookings.cancel({ bookingId: Id<"bookings"> })` → `null`: `booked` →
  `cancelled`, which frees its places. Cancelling a cancelled booking changes
  nothing. Nothing is emailed.

What they throw, as `ConvexError` data `{ code }` (`BookingAdminError` in
[`bookings.ts`](convex/bookings.ts)):

| `code`              | From       | When                                                                                                     |
| ------------------- | ---------- | -------------------------------------------------------------------------------------------------------- |
| `BOOKING_NOT_FOUND` | both       | No booking has that id                                                                                   |
| `SELLER_MISSING`    | `markPaid` | No seller details are saved yet, so no receipt can be issued: save them with `settings.saveSeller` first |
| `PAID_ON_INVALID`   | `markPaid` | `paidOn` isn't a real `YYYY-MM-DD` date, or it is after today                                            |
| `BOOKING_CANCELLED` | `markPaid` | A cancelled booking can't be paid                                                                        |
| `BOOKING_PAID`      | `cancel`   | A paid booking can't be cancelled: there are no refunds or credit receipts yet                           |

### Emails

Every email is laid out by [`@strongbysofie/email`](../email/README.md) in
the site's Noir look, as HTML and plain text from the same content. This
backend formats the facts ([`emailInputs.ts`](src/emailInputs.ts): days,
dates, amounts, the receipt's rows, how to pay) and calls the package's
`render*` functions in [`bookingEmail.ts`](convex/bookingEmail.ts) and
[`authEmail.ts`](convex/authEmail.ts); `deliverEmail` hands the result to
the sender. Links, the logo and the fonts are on the deployment's
`SITE_URL`.

**Only production delivers email to its recipient**
([`deliveredMessage`](convex/emailSender.ts), one rule for every email:
bookings, receipts, admin notifications and password resets):

| Where           | What happens to a message                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Production      | Sent through Resend to the recipient                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Vercel previews | Sent through Resend to its test inbox, `delivered@resend.dev`, which accepts and discards: it shows in Resend's log, reaches nobody and never bounces. The subject keeps `[Preview]` and ends with `[To: <who it was for>]`, which is also the body's first line. A message already for one of Resend's test addresses (`bounced@resend.dev`, `complained@resend.dev`, `suppressed@resend.dev`, `delivered@resend.dev`, with any `+label`) keeps it, so a preview booking can try a bounce |
| Local backends  | Logged (`email.skipped_local_delivery`), never sent                                                                                                                                                                                                                                                                                                                                                                                                                                        |

Sent through the same `EmailSender` as the password reset, each written
down in `emailDeliveries` and tried until it goes ([Sending and
retrying](#sending-and-retrying)); `bookings.emails` on the row records
when the confirmation and the receipt went, and `emailDeliveries` how each
fared ([Delivery status](#delivery-status)).

- **When a booking is made:** the participant's confirmation, in the
  language they booked in, first tried by `bookings.start` itself, which
  answers once Resend has answered ([above](#bookingsstart-public-action-no-sign-in)). It is their only lasting record, so it says
  everything: course, the chosen days and times, start date, length, place,
  price, booking reference, a link to the booking's own page, how to pay
  (below), a receipt once it is paid, what to bring, and that she adds them to
  the Instagram group chat when they gave their username. For tjejträning it also says,
  kindly, that the class is without babies. **How to pay:** with a
  bankgiro or Swish number saved in the [seller details](#seller-details),
  "Betala 1 650 kr till bankgiro … eller Swish … senast 22 januari 2027,
  och märk betalningen med SBS…" (the due date is the day of booking plus
  the payment term), with the same as rows; with neither, that the invoice
  comes separately from Sofie, as before.
- **Then:** once the confirmation has had its first try, a notification
  (queued, like the receipt), in Swedish, to every admin account's email
  address ([`adminNotificationEmails`](convex/admins.ts)): course, days,
  name, email, Instagram, health and injuries, baby age (mammaträning),
  language, amount and reference, and a link to `/admin` for the
  personnummer and address. The demo admin is skipped
  (`test@example.com` receives nothing), so a preview whose only admin is
  the demo one sends no notification.
- **When a booking is marked paid:** the [receipt](#receipts) to the
  participant, with the same link to the booking's page.
- **Calendar links**, in the confirmation and the receipt: for exactly the
  days booked, in the participant's language, as outlined buttons under
  the booking's link (and `Label: URL` lines in the text): the `.ics` file
  with only those days and one Google Calendar link per day, all on the
  web app's own routes ([`calendarLinks.ts`](src/calendarLinks.ts)), so
  they follow the course as it is when opened. A receipt for a course that
  is deleted or back to draft (or no longer has the booked days) has none.

**No email carries a personnummer or the participant's address.**

#### Sending and retrying

Every booking email (confirmation, notifications, receipt) goes the same
way. It is written down as a row of `emailDeliveries` (`sending`), then
tried: the confirmation's first try by `bookings.start`, every other try
by `bookingEmail.attempt`, scheduled. Each try renders the email from the
booking as it is now and sends it with **Resend's idempotency key
`<bookingId>:<kind>`** (`<bookingId>:notification:<deliveryId>` for each
admin), so a retry after a timeout never sends twice (Resend remembers a
key for 24 hours). `emailDeliveries.recordAttempt` then decides, by
`sendFailure` ([`emailSender.ts`](convex/emailSender.ts)) and
`afterFailure` ([`src/emailDeliveries.ts`](src/emailDeliveries.ts)):

| First try                                                                   | Tried again?                                                                                           | Participant sees                                                  | Booking                                                                      |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Resend accepts                                                              | –                                                                                                      | "Du är bokad!" and the booking's page                             | stays                                                                        |
| 400/422 about the `to` field (`recipient`)                                  | no                                                                                                     | the email field says to check the address (`EMAIL_UNDELIVERABLE`) | removed                                                                      |
| 429, 5xx, 408/409, a timeout, the network (`transient`)                     | yes: 30 s, 2 min, 10 min, 1 h, 3 h, 6 h, 12 h (`RETRY_DELAYS_MS`, 8 tries, about 22 hours)             | the booking's page: "Bekräftelsen kommer strax"                   | stays                                                                        |
| 401/403: the key, the domain not verified; no `RESEND_API_KEY` (`config`)   | yes, slowly: 10 min, 30 min, 1 h, 2 h, 4 h, 8 h, 8 h (`CONFIG_RETRY_DELAYS_MS`), so it goes once fixed | the same                                                          | stays; a Sentry error at each failed try                                     |
| any other 4xx, or an email that can't be written (`payload`, a bug of ours) | no (`rejected`)                                                                                        | the same                                                          | stays; a Sentry error and a to-do on `/admin`                                |
| every try failed                                                            | – (`gave_up`)                                                                                          | –                                                                 | stays; a Sentry error and a to-do: "kom aldrig fram, gav upp efter 8 försök" |

A notification or a receipt goes the same way (a refused address there is
`rejected` and a to-do, without Sentry). Each failed try logs
`booking.email_retrying` (a warning, with the attempt, the reason and the
wait), and a final failure `booking.email_not_sent` (an error) or
`booking.email_undeliverable` (a warning, for an address); what reaches
Sentry is `emailDeliveries:reportEmailFailure`, which only fails, with
e.g. "Booking K7QXMP: confirmation not sent (attempt 1 of 8, trying again
in 10 minutes): Resend rejected the message (403): validation_error: The
strongbysofie.se domain is not verified." A try for an email that is no
longer `sending` or `retrying` does nothing, so a repeated job never sends
twice. Convex doesn't retry an action that dies, so a cron
(`emailDeliveries.resumeStalled`, every 15 minutes) starts again any try
more than 15 minutes overdue.

```mermaid
flowchart TD
  start["bookings.start"] --> insert["insertBooking: booking + confirmation row (sending)"]
  insert --> first["first try, synchronous (attemptDelivery)"]
  first -->|accepted| ok["accepted: booking answered, page shows it"]
  first -->|"address refused (recipient)"| drop["dropUnconfirmed: booking removed, EMAIL_UNDELIVERABLE on the form"]
  first -->|"transient / config"| retry["retrying (n/8): booking answered, 'Bekräftelsen kommer strax'"]
  first -->|"payload (our bug)"| rejected["rejected: to-do + Sentry"]
  ok --> notify["admins' notifications queued"]
  retry --> notify
  rejected --> notify
  retry -->|"scheduled: 30 s … 12 h (config: 10 min … 8 h)"| again["bookingEmail.attempt"]
  again -->|accepted| ok2["accepted"]
  again -->|"transient / config"| retry
  again -->|"8th try failed"| gaveup["gave_up: to-do + Sentry"]
  ok2 --> webhook["Resend webhook → component → emailDeliveries: sent, delivered, delayed, bounced, complained, failed, suppressed"]
  ok --> webhook
  webhook -->|"bounced / complained / failed / suppressed"| todo["to-do on /admin, red on the card"]
```

**The Resend component.** Every try runs inside the official
[`@convex-dev/resend`](https://www.convex.dev/components/resend)
component's `sendEmailManually` ([`resendComponent.ts`](convex/resendComponent.ts)):
the component writes the email in its own `emails` table, then our sender
calls Resend's `/emails`, and the component marks it `sent` with Resend's
id or `failed` with our reason (Convex dashboard → Data → `resend`). Its
webhook handling checks every Resend event's signature and records it
there too (`deliveryEvents`). A daily cron
(`resendComponent.pruneOldEmails`) deletes its copies after 30 days
(finished) or 60 (never finished); `emailDeliveries` keeps what admin
shows. Its own queue (`resend.sendEmail`) isn't used: it only sends in
batches after the answer, so it can't catch a mistyped address on the
form; it treats 401/403 as final, so a fixed domain would never get the
email; it calls nothing back when a send fails or its retries run out,
and shows no attempt count, so neither a to-do nor "försöker igen (3/8)"
could be shown; its backoff is fixed at doubling from 30 seconds; and one
refused message fails its whole batch. Its test mode is off
(`testMode: false`): previews already send only to Resend's test
addresses ([above](#emails)), and local backends never reach it.

#### Delivery status

Each booking email gets a row in `emailDeliveries`
([`emailDeliveries.ts`](convex/emailDeliveries.ts)): the booking, which
email (`confirmation`, `notification`, `receipt`), who it was for, Resend's
id, its status and when, and Resend's explanation when it didn't arrive.
Never the message itself.

| Status                                          | Means                                                                                                                                 |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `sending`                                       | Written down; its first try not made yet                                                                                              |
| `retrying`                                      | A try failed for a reason that may pass; the next is scheduled ("försöker igen (3/8)", with the reason)                               |
| `logged`                                        | A local backend printed it; nothing was sent                                                                                          |
| `rejected`                                      | Resend refused it for good (an address, or a bug of ours; a confirmation whose address `start` found refused undoes its booking)      |
| `gave_up`                                       | All eight tries failed: it was never sent                                                                                             |
| `accepted`                                      | Resend took it and answered its id; nothing heard since. Where no webhook points at the deployment (previews, usually), it stays here |
| `sent`, `delivery_delayed`, `delivered`         | Resend's webhook events: on its way, retrying, in the recipient's mail server                                                         |
| `bounced`, `complained`, `failed`, `suppressed` | It didn't arrive, or was marked as spam: Sofie should reach the person another way                                                    |

Admin shows each booking's emails on its card ("Bekräftelse: levererad",
"Kvitto: försöker igen (3/8)" with the last reason, "Bekräftelse:
studsade" in red with Resend's reason), and every problem (`rejected`,
`gave_up`, `bounced`, `complained`, `failed`, `suppressed`) not yet
marked handled as the first to-do on `/admin`
(`bookings.emailProblems`, "Markera som klart" →
`bookings.dismissEmailProblem`).

**The webhook.** Resend posts its events to `POST /resend/webhook` on the
deployment's HTTP actions URL (`https://<name>.convex.site`, routed in
[`http.ts`](convex/http.ts), handled by
[`resendWebhook.ts`](convex/resendWebhook.ts)):

- Every request goes to the Resend component first
  (`handleResendEventWebhook`), which checks it against the endpoint's
  signing secret, the Convex env var `RESEND_WEBHOOK_SECRET` (`whsec_…`),
  with Svix's library (the timestamp within five minutes), and records the
  event in its own tables. Unsigned, wrongly signed or stale: `401`.
  Without the env var: `503` (and `email.webhook_not_configured` is
  logged). Same path, same secret as before the component, so the
  production webhook in Resend needed no change.
- Then it records `email.sent`, `email.delivered`, `email.delivery_delayed`,
  `email.bounced`, `email.complained`, `email.failed` and
  `email.suppressed` (which the component doesn't know: it only logs a
  warning about it) on the booking's email, found by Resend's id. Any
  other event, and any email
  this deployment didn't send (Resend's webhooks are per account, so
  password resets and other deployments' emails arrive too), is answered
  `200` and ignored; a body that isn't JSON `400`.
- **Idempotent:** a status only replaces one that is less far along (or
  the same one, from a later event), so a repeated or late event (a
  `sent` after `delivered`) changes nothing, and a bounce stays a bounce.
- Logs carry the event type, Resend's id, the reference and which email,
  never an address, the subject or Resend's text: `email.webhook_event`,
  or `booking.email_not_delivered` as an error for a problem;
  `email.webhook_refused` with the reason for a refused request.

**Test emails.** `emailPreview.sendTest({ email, variant, locale })`
(admins only, `Not authenticated` / `Not authorized` otherwise) renders one
of [`emailPreviews.ts`](src/emailPreviews.ts)'s made-up emails, the same
ones the admin's email preview shows, and sends it to **the signed-in
admin's own address**: it takes no address. It goes through
`deliverEmail`, so a local backend logs it and a preview delivers it to
the test inbox. Answers `{ to }`.

## Receipts

A paid booking gets a receipt from us, in an email of its own. There is no
PDF and no receipt page: the email is the receipt, as HTML (one plain table,
inline styles, dark on white, so it prints) and as plain text. It works for
friskvårdsbidrag, and the email says so.

**What it says:** the receipt number, the receipt date, the seller (name,
address, organisation number, "Godkänd för F-skatt"), the buyer's name, what
was bought (course type and title, start date, weeks, the chosen days and
times, the number of sessions; for a single class its date instead), the
amount, the VAT in it (rate, VAT and the amount without it) or "Ingen moms
debiteras", the payment date and method, and the booking reference.

**The number** is `SBS-<year>-<sequence>`, e.g. `SBS-2027-0001`: one series
per year, counting up from 1 with no gaps, at least four digits. The year is
`paidOn`'s. The `receiptCounters` table holds one row per year with the next
sequence; `markPaid` reads and bumps it in the mutation that marks the
booking paid, and Convex mutations are serializable transactions, so two
receipts never share a number and a number is only taken by a booking that
becomes paid. Numbers follow the order bookings are marked paid in, which
need not be the order of their payment dates.

**The fixed copy.** `bookings.receipt` (`StoredReceipt` in
[`receipts.ts`](src/receipts.ts), `null` until paid) stores everything the
receipt prints: number, `kind`, `issuedAt`, the seller as she was, the
buyer's name, the payment (`method`, `paidOn`), the item (course kind and
title in both languages, start date, weeks, sessions, sessions per week,
session count), the amount, the VAT and the booking reference. The email is
built from that copy, so editing the course or the seller details later
never changes a receipt that was issued. Nothing edits it.

**VAT** is included in the price: `amount × rate / (100 + rate)`, rounded to
the öre (93,40 kr of 1 650 kr at 6 %). Whether any is charged is the seller's
`vat` setting.

**Refunds** have no flow yet, which is why a paid booking can't be
cancelled. The data leaves room for one: a credit receipt would be
`kind: "credit"` (today only `"sale"` exists) with the next number of the
same series and the original's number in `creditsNumber` (`null` on every
sale).

### Seller details

Who sells, as every receipt prints it. They live in the one row of the
`settings` table, not in this public repo: a sole trader's organisation
number is her personnummer. **Sofie must save them at `/admin` before the
first booking can be marked paid** (`SELLER_MISSING` until then).

```ts
// src/seller.ts
type Seller = {
  name: string; // the legal name: hers for a sole trader, or the company's
  organisationNumber: string; // "NNNNNN-NNNN"; 10 or 12 digits accepted, with or without "-"
  addressLines: Array<string>; // one to four lines: street, then postcode and town
  approvedForFSkatt: boolean; // false leaves the "Godkänd för F-skatt" line out
  vat: { registered: false } | { registered: true; ratePercent: number }; // e.g. 6
  // Where participants pay and how soon (src/payment.ts); never on a receipt.
  payment: {
    bankgiro: string | null; // "NNN-NNNN" / "NNNN-NNNN", check digit checked; "" or null = none
    swish: string | null; // a Swish number "123 456 78 90" or a Swedish mobile "070-123 45 67"; "" or null = none
    termsDays: number; // whole days from the day of booking, 1–60; 10 by default
  };
};
```

The payment details are stored beside the seller in the `settings` row
(`settings.payment`); a row saved before they existed reads as no
bankgiro, no Swish and 10 days.

- `settings.getSeller({})` → `{ seller: Seller | null } | null`: `{ seller:
  null }` until they are saved, and `null` for anyone who isn't an admin.
- `settings.saveSeller({ seller: Seller })` → `null`, replacing what was
  there; receipts already issued keep theirs. Throws `Not authenticated` /
  `Not authorized` for anyone else, and a `ConvexError` `{ code:
  "SELLER_REJECTED", problems }` (`SellerRejection`) with every reason:

| `SellerProblem`               | When                                                                 |
| ----------------------------- | -------------------------------------------------------------------- |
| `NAME_MISSING`                | Name empty or over 100 characters                                    |
| `ADDRESS_MISSING`             | No address line, more than four, or one over 100 characters          |
| `ORGANISATION_NUMBER_INVALID` | Not 10 (or 12) digits with the right check digit                     |
| `VAT_RATE_INVALID`            | Registered for VAT with a rate that isn't above 0 and below 100      |
| `BANKGIRO_INVALID`            | Not `NNN-NNNN` / `NNNN-NNNN` (dash optional), or a wrong check digit |
| `SWISH_INVALID`               | Neither a Swish number (`123` + 7 digits) nor a Swedish mobile       |
| `PAYMENT_TERMS_INVALID`       | Not a whole number of days from 1 to 60                              |

## Personal data

A participant's **personnummer** and the seller's **organisation number**
(a sole trader's is her personnummer) are encrypted before they are stored,
so nobody can read them in the Convex dashboard, in an export or in a
backup. The address, name, email and health text are stored as they are.

| Value                        | Stored as                                                              | Read by                                                         |
| ---------------------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------- |
| Participant's personnummer   | `bookings.participant.personalNumberEncrypted`                         | `bookings.listForCourse`, `bookings.personalData` (admins)      |
| Seller's organisation number | `settings.seller.organisationNumberEncrypted`                          | `settings.getSeller` (admins)                                   |
| A booking's page token       | `bookings.accessTokenEncrypted` (and its SHA-256 as `accessTokenHash`) | `bookingEmail.ts`, to link the page in the participant's emails |
| Its copy on each receipt     | `bookings.receipt.seller.organisationNumberEncrypted`                  | `bookingEmail.attempt`, to print the receipt                    |

**How** ([`personalDataCrypto.ts`](src/personalDataCrypto.ts)): AES-256-GCM
through WebCrypto. Each value gets a fresh random 96-bit IV, and GCM's tag
makes a changed or truncated value fail to open. The stored text is
`v1.<iv>.<ciphertext and tag>`, both base64url; the version names the scheme
and the key, so a later key or scheme can be added as `v2` while `v1` values
still open. The same personnummer sealed twice gives different text, so two
bookings by one person can't be matched in the dashboard either (and
nothing looks a booking up by personnummer).

Resend's webhook bodies are read for the email's id, the event, its time
and Resend's bounce or failure text, and nothing else is kept (not the
addresses or the subject); `emailDeliveries.to` repeats the address the
booking already has.

The plaintext exists only inside the function that needs it. It is never an
argument of a scheduled function (those show in the dashboard), never in an
email other than the organisation number on a receipt, never logged, and
never in an error. The address is admin-only too: `bookings.start` doesn't
echo it and no email carries it.

**The key** is the Convex environment variable `PERSONAL_DATA_KEY`: 32
random bytes as base64.

| Where                        | How it gets the key                                                                                                                                                                                                                          |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Local (`pnpm dev`) and tests | The public development key (`DEV_PERSONAL_DATA_KEY`), set by `ensureLocalEnv.ts`. A valid key already set is kept                                                                                                                            |
| Vercel previews              | The Vercel project's `PERSONAL_DATA_KEY` for Preview if there is one, else the development key. `configure:vercel` sets it before it seeds                                                                                                   |
| Production                   | The Vercel project's `PERSONAL_DATA_KEY` for Production, **set by hand** (below). `deploy:vercel` fails before pushing anything when it is missing, malformed or the development key, and the functions refuse the development key there too |

Nothing ever generates a key. To set production's, once:

1. `openssl rand -base64 32`
2. Vercel → project `strongbysofie` → Settings → Environment Variables: add
   `PERSONAL_DATA_KEY` with that value for **Production** only, marked
   Sensitive.
3. Keep a copy in a password manager.

**Never change it once bookings exist.** Values sealed with the old key no
longer open: `bookings.listForCourse` then answers `personalNumber: null`
for those bookings, `settings.getSeller` an empty `organisationNumber` (save
it again), and their receipt emails fail; each logs
`personal_data.unreadable` with the field's name. Putting the old key back
restores them. The same happens to a preview's existing data if a Preview
key is added to the Vercel project later.

The development key protects nothing (this repo is public), which is fine
for demo data. A preview where real details are typed should get its own
Preview key first.

## Demo data

Local backends and previews are seeded so every feature has something to
show; production never is, and each seed refuses to run there. All of it is
made up ([`demoData.ts`](src/demoData.ts)): the personnummer are from
Skatteverket's published test numbers, the emails at example.com.

| Function                      | What it does                                                                                                                                                                                                                                                                                                                           | Safe to run again because                                                                             |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `seed:seedPlaceholderCourses` | Inserts `DEMO_COURSES`: the three placeholder courses (an open mammaträning, an open tjejträning, a full mammaträning), each with `spotsPerSession`, and a single class (`weeks: 1`, one session)                                                                                                                                      | It does nothing once any course exists, deleted ones included                                         |
| `seed:seedDemoBookings`       | Saves the demo seller details (with bankgiro `000-0000` and a fiction-range Swish mobile), so "mark as paid" issues a receipt straight away, and inserts 21 bookings: 12 paid with receipts `SBS-2026-0001`–`0012`, 8 unpaid, 1 cancelled. The autumn mammaträning is full on both days; the spring one has one place left on Tuesdays | It only saves the seller when none is saved, and only inserts bookings into an empty `bookings` table |
| `seed:seedDemoAdmin`          | The [demo admin](#demo-admin)                                                                                                                                                                                                                                                                                                          | It keeps an existing account                                                                          |

Seeded bookings send no email, but each has its emails recorded as
delivered (a paid one's receipt too), except Petra's confirmation, which
bounced, Vera's, which is delayed, and Saga's, which Resend is still
being asked to take ("försöker igen (3/8)", never actually tried again;
her booking's page says the confirmation comes shortly)
(`DEMO_CONFIRMATION_TROUBLE`), so the admin has a bounce, a delay and a
retry to show. **On previews** `configure:vercel`
([`configureVercel.ts`](scripts/configureVercel.ts)) runs all three, in that
order, on every deploy, right after it has set the env (the bookings seed
needs `PERSONAL_DATA_KEY`). **Locally** `pnpm setup-dev` runs them, and
`pnpm seed` runs them again (`pnpm seed:courses`, `pnpm seed:bookings`,
`pnpm seed:demo-admin` one at a time).

A preview backend that already had courses from before a change to the demo
data keeps them as they were; `pnpm reset-dev` (local) or a recreated
preview starts over.

## Admins

Admins are users whose `userProfiles.isAdmin` is `true`. Sign-up creates the
profile with `false`, and nothing in the app grants it. To make someone an
admin, have them sign up (or sign in) once at `/auth/signup`, then either:

- in the Convex dashboard, open the deployment's `userProfiles` table and set
  `isAdmin` to `true` on their row (find it by `userId`, the Better Auth user
  id), or
- run the internal mutation from this directory:
  `pnpm exec convex run admins:setAdmin '{"email":"sofie@example.com","isAdmin":true}'`
  (add `--prod`, or `--preview-name <branch>`, for a deployed backend; locally
  prefix `CONVEX_AGENT_MODE=anonymous`).

### Demo admin

Local and preview backends also have a demo admin, `DEMO_ADMIN` in
[`seedCredentials.ts`](src/seedCredentials.ts): `test@example.com` /
`password`. `seed:seedDemoAdmin` signs it up through Better Auth if the email
is free, makes its profile if it has none and sets `isAdmin`, so it is safe
to run again (a changed password is kept). `pnpm setup-dev` and `pnpm seed`
run it locally (`pnpm seed:demo-admin` alone), and `configureVercel.ts` runs
it on previews only. Production never gets it. The web login form fills it
in where `VITE_HAS_DEMO_LOGIN` is `true` (see [Deploy](#deploy-vercel)).

`requireAdmin` ([`adminAccess.ts`](convex/adminAccess.ts)) gates every admin
mutation. Sign-up is open but nothing public links to it; participants may
get accounts later.

## Local development

`pnpm dev` (or `pnpm dev-sofie` from the repo root, which also starts the web
app) runs an anonymous local Convex backend on ports **3230** (API) and
**3231** (HTTP actions). State lives in `.convex/` here. The first run calls
`pnpm setup-dev`, which provisions the backend, sets the local env
([`ensureLocalEnv.ts`](scripts/ensureLocalEnv.ts), placeholders in
[`localDevEnv.ts`](src/localDevEnv.ts), the development
[`PERSONAL_DATA_KEY`](#personal-data) among them) and seeds the
[demo data](#demo-data) (`pnpm seed` runs the seeds again); every later
`pnpm dev` fills in anything missing from the env.

- Local backends never send email. The password-reset, booking and receipt
  emails are logged in the `pnpm dev` output
  (`email.skipped_local_delivery`), with links on their own lines.
- `pnpm reset-dev` deletes the local backend's data.

## Deploy (Vercel)

There is no separate deploy: the web app's Vercel build deploys this backend
(see the project [Deploy](../README.md#deploy) section).

- [`deployVercel.ts`](scripts/deployVercel.ts) pushes the functions
  (production, or the branch's preview backend with `--preview-name
  <branch>`, recreated only when the new schema rejects stored documents) and
  writes the web build's `VITE_CONVEX_URL`, `VITE_CONVEX_SITE_URL`,
  `VITE_SITE_URL` and `VITE_HAS_DEMO_LOGIN` (`true` on a preview, `false` on
  production and in the merge queue).
- [`configureVercel.ts`](scripts/configureVercel.ts) sets the deployment's env
  in one `convex env set` over stdin: `BETTER_AUTH_SECRET`, `EMAIL_FROM`,
  `RESEND_API_KEY`, `PERSONAL_DATA_KEY` and, when the Vercel project has it
  for the target, `RESEND_WEBHOOK_SECRET` from the Vercel project, plus
  `SITE_URL` and `VERCEL_ENV` from the deployment. On previews it then empties
  the demo data ([`demoReset.ts`](convex/demoReset.ts): every table but the
  accounts, and never on production) and runs the three
  [demo data](#demo-data) seeds again, so each push shows the seed its own
  code has, not what an earlier push or a visitor left behind.
- Every variable in [`vercelEnv.ts`](scripts/vercelEnv.ts) is required: a
  missing one fails `deploy:vercel` before anything is pushed. The
  exceptions: `PERSONAL_DATA_KEY` on previews, which falls back to the
  development key (see [Personal data](#personal-data)); production must
  have its own. And `RESEND_WEBHOOK_SECRET`, which is optional: without
  it the webhook endpoint answers `503` and statuses stay `accepted`.
- **Resend's webhook**, per Vercel target, made and kept right by
  [`setupResendWebhook.ts`](scripts/setupResendWebhook.ts) (safe to run
  again):

  ```sh
  RESEND_ADMIN_API_KEY=… VERCEL_TOKEN=… VERCEL_TEAM_ID=team_… VERCEL_PROJECT_ID=prj_… \
    pnpm setup:resend-webhook --target production --site-url https://<prod>.convex.site
  ```

  It finds the target's webhook by its endpoint,
  `<site-url>/resend/webhook?target=<target>` (the backend ignores the
  query), creates it or updates its URL, events and status, reads its
  signing secret and upserts it on Vercel as `RESEND_WEBHOOK_SECRET`
  (Sensitive) for that target only; the next deploy's `configure:vercel`
  copies it to Convex. Nothing secret is printed. `RESEND_ADMIN_API_KEY`
  must be a full-access key (the sending key in `RESEND_API_KEY` can't
  manage webhooks); `VERCEL_TOKEN` needs access to the project.

  **Resend's plan allows one webhook endpoint**, so there is one: it
  points at production (`--target production`), and previews get no
  webhook, so their statuses stay `accepted`. Creating another answers
  `403 … webhook endpoint limit of your plan` (the script says so). With a
  plan that allows more, `--target preview` makes the preview one, pointed
  at one preview backend at a time (each branch has its own, recreated
  when a schema change rejects its data): run it again with another
  backend's `.convex.site` to move it. To try the webhook on a preview
  meanwhile, point production's at the preview backend for the test
  (Resend → Webhooks → edit the endpoint, keeping `?target=production`),
  put the same secret on Vercel Preview, redeploy the preview, and
  afterwards run the script for production again, which points it back,
  and remove the Preview variable.

  Clicking it in Resend works too: Webhooks → Add webhook, the endpoint
  above, the seven `email.*` events [Delivery status](#delivery-status)
  records; then copy its signing secret into the Vercel variable.

- Preview backends send through Resend, but only ever to its test inbox
  (see [Emails](#emails)), with `[Preview]` in the subject and sender name.
- **Resend's sending domain** must be verified in the Resend account that
  owns `RESEND_API_KEY`: the DKIM TXT (`resend._domainkey`) and the `send`
  subdomain's MX and SPF TXT from Resend → Domains, at the DNS host
  (one.com). Until it is, Resend refuses every message with `403`: each
  booking email is retried slowly for about a day
  ([Sending and retrying](#sending-and-retrying)) and each failed try
  reaches Sentry with `Resend rejected the message (403): <Resend's
  reason>`, so once the domain is verified the waiting emails go by
  themselves.
- **Sentry:** Convex reports every uncaught function error, a thrown
  `ConvexError` too (a booking email that failed for a reason of ours
  arrives as `emailDeliveries:reportEmailFailure`, with Resend's reason;
  see [Sending and retrying](#sending-and-retrying)),
  to the
  `personal-strongbysofie` Sentry project, the one the web app reports to,
  through Convex's Sentry exception integration, which is per deployment
  and needs the Convex Pro plan. Production and the preview default have
  it, with the tag `runtime: "convex"`: the dashboard (Settings →
  Integrations → Sentry, the web app's `VITE_SENTRY_DSN`) or the deployment
  API (`POST <deployment URL>/api/v1/integrations` with
  `{"logStreamType":"sentry",…}` and a deploy key) sets it. Convex tags
  each event with the function, the request id and the environment.
- **Log lines to Sentry Logs** (production): Sentry takes only exceptions
  from Convex, so the `console` lines go through a webhook log stream
  (also Pro) to the site's `/api/logs/convex`
  ([web](../web/README.md#convex-logs)), which checks its signature,
  redacts and forwards them. [`setupLogStream.ts`](scripts/setupLogStream.ts)
  (`setupConvexLogStream` from
  [`@workspace/convex-cli`](../../../packages/convex-cli/README.md#log-stream-to-sentry))
  makes and keeps it right, safe to run again:

  ```sh
  CONVEX_DEPLOY_KEY=<production deploy key> VERCEL_TOKEN=… VERCEL_TEAM_ID=team_… VERCEL_PROJECT_ID=prj_… \
    pnpm setup:log-stream --deployment-url https://<prod>.<region>.convex.cloud
  ```

  It creates the deployment's webhook stream (JSON, topic `console`) pointing at `https://strongbysofie.se/api/logs/convex`,
  or updates one that points elsewhere or that Convex marked failed, and
  upserts its signing secret, which Convex makes, as
  `CONVEX_LOG_STREAM_SECRET` (Sensitive) for Vercel Production. Then
  redeploy production so the function reads it, and run the script once
  more in case the stream gave up on the `503`s meanwhile. Nothing secret
  is printed. Function executions, usage and audit events aren't
  subscribed: failures already arrive as exceptions.

- Env vars the deployment reads are declared in `convex/convex.config.ts` and
  validated by `src/env.ts`.

## Schema changes

`v.optional()` is allowed only as a migration transient
(`workspace/no-undocumented-optional`), as in Is Baby Out Yet?. The permanent
exception is sparse-patch RPCs named `update` / `patch*` that take
`{ id, patch }` (`courses.update`).

Five transients exist.

**Email retries.** `emailDeliveries.attempts`, `nextAttemptAt` and
`emailId` came with the retries and the Resend component; production's
rows from before lack them, so they are optional in the table
(`emailDeliveryFieldsValidator` in
[`emailDeliveryValidators.ts`](convex/emailDeliveryValidators.ts)). Reads
treat a missing `attempts` as one (`attemptsOf`), and nothing reads the
other two from an old row (the stall sweep's index range skips a missing
`nextAttemptAt`). **To finish:** backfill `attempts: 1`, `nextAttemptAt:
null` and `emailId: null` into those rows, ship that, then make the three
required.

**First and last name.** Until the booking form asked for "Förnamn" and
"Efternamn" apart, bookings stored only the full `participant.name` ("För-
och efternamn"). Every booking still stores the full name ("First Last"),
which everything that shows a name reads, and now `firstName` and
`lastName` too. Production may hold rows with only `name`, so in the table
(`storedParticipantValidator` in
[`bookingValidators.ts`](convex/bookingValidators.ts)) the two are
optional. Every read goes through `participantNamePartsFromStored`
([`src/bookings.ts`](src/bookings.ts)), which answers `null` for a part an
old row lacks: the admin API says so, and the CSV leaves its "Förnamn" and
"Efternamn" cells empty (the full name is never split by guessing).
`bookings.start` takes and stores only the new shape. **Make them
required once every row has them**: production's old rows need their
parts typed in by hand or backfilled by a migration (see
[`convex-schema-migration`](../../isbabyoutyet/backend/.agents/skills/convex-schema-migration/SKILL.md)),
shipped on its own, then a PR that tightens the schema.

**The booking form's old questions.** Until the booking form asked exactly
what Sofie's own form asks, bookings stored `participant.phone`,
`details.experience`, `details.joinGroupChat` and `details.note`, and no
`details.health`. Preview backends are emptied on every deploy, but
production may hold rows of that shape, and Convex refuses a deploy whose
schema stored rows don't fit. So in the table (`storedParticipantValidator`
and `storedBookingDetailsValidator` in
[`bookingValidators.ts`](convex/bookingValidators.ts)) the four old fields
are optional and `health` is optional too. Nothing writes or reads the old
ones: every read goes through `bookingDetailsFromStored`
([`src/bookings.ts`](src/bookings.ts)), which answers `health`, or an old
row's `note` as its health, or `""`, so admin shows what such a booking
wrote. The API (`bookings.start`, `listForCourse`, the emails) has only the
new shape. **Remove the four old fields after production has no rows with
them**, and require `health` then: a migration that moves `note` into
`health` and drops the rest (see
[`convex-schema-migration`](../../isbabyoutyet/backend/.agents/skills/convex-schema-migration/SKILL.md)),
shipped on its own, then a PR that tightens the schema.

`settings.payment` is optional because the seller
row saved before payment details existed lacks it; every read treats a
missing value as no bankgiro, no Swish and 10 days (`NO_PAYMENT_DETAILS`).
Finish it like the next one: backfill, ship, make it required.

`courses.spotsPerSession` is optional in the table
(`storedCourseFieldsValidator`), because course rows saved before courses
had a limit lack it and Convex refuses a deploy whose schema stored rows
don't fit. Every read treats a missing value as `null` (no limit), and the
API never shows the difference. To finish it: backfill `null` into rows
without the field (a migration step in `configureVercel.ts`, as its header
says), ship that, then make the field required in a later PR.

Once production has data, read
[`convex-schema-migration`](../../isbabyoutyet/backend/.agents/skills/convex-schema-migration/SKILL.md)
before changing `schema.ts`.
