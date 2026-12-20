# `@strongbysofie/backend`

Convex backend for [Strong by Sofie](../README.md): Better Auth (email +
password, password reset by email), user profiles with an admin flag, the
courses the site shows, bookings of them (no online payment: participants
pay by Swish or bankgiro), and the receipts she issues from `/admin` when
the money has arrived.

The auth layout is ported from
[Is Baby Out Yet?](../../isbabyoutyet/backend/README.md).
Before writing Convex code, read `node_modules/convex/docs/what-to-use-when.md`
(docs that match the installed version; this backend doesn't install AI files,
`aiFiles` is off in `convex.json`).

| Path                                                                                                                                                                                                                                                                                                                                                                                                               | What                                                                                                                                                                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`convex/auth.ts`](convex/auth.ts)                                                                                                                                                                                                                                                                                                                                                                                 | Better Auth: email + password, reset email, rate limits, profile bootstrap after sign-up / sign-in                                                                                                                |
| [`convex/emailSender.ts`](convex/emailSender.ts), [`convex/authEmail.ts`](convex/authEmail.ts)                                                                                                                                                                                                                                                                                                                     | Email port (the fake sender on previews and `EMAIL_SENDER=fake` backends, Resend elsewhere), `deliverEmail`, and the password-reset email in `sv` / `en`                                                          |
| [`convex/profile.ts`](convex/profile.ts), [`convex/profileBootstrap.ts`](convex/profileBootstrap.ts)                                                                                                                                                                                                                                                                                                               | `profile.get` (with `isAdmin`), and the `userProfiles` row made on first auth                                                                                                                                     |
| [`convex/adminAccess.ts`](convex/adminAccess.ts), [`convex/admins.ts`](convex/admins.ts)                                                                                                                                                                                                                                                                                                                           | `requireAdmin` / `isAdminCaller` (an admin with a live session), `admins:setAdmin` for the CLI, and the addresses booking notifications go to                                                                     |
| [`convex/courses.ts`](convex/courses.ts), [`convex/courseSpots.ts`](convex/courseSpots.ts), [`convex/courseSlugs.ts`](convex/courseSlugs.ts)                                                                                                                                                                                                                                                                       | `courses.listPublic`, `courses.getPublicByRef`, the admin course functions, the count of places left per session day, and course slugs and their history                                                          |
| [`convex/bookings.ts`](convex/bookings.ts), [`convex/bookingValidators.ts`](convex/bookingValidators.ts), [`convex/bookingMachine.ts`](convex/bookingMachine.ts)                                                                                                                                                                                                                                                   | `bookings.start` and `bookings.byToken` (public), the admin functions `listForCourse`, `listAll`, `personalData`, `counts`, `markPaid`, `cancel`, and the `booking` state machine                                 |
| [`convex/bookingEmail.ts`](convex/bookingEmail.ts), [`src/emailInputs.ts`](src/emailInputs.ts)                                                                                                                                                                                                                                                                                                                     | The confirmation and the admins' notification when a booking is made, and the receipt email when it is marked paid (`sv` / `en`), and their facts                                                                 |
| [`convex/bookingEmailMachine.ts`](convex/bookingEmailMachine.ts), [`convex/machines.ts`](convex/machines.ts), [`convex/emailDeliveries.ts`](convex/emailDeliveries.ts), [`convex/bookingEmailValidators.ts`](convex/bookingEmailValidators.ts), [`convex/resendComponent.ts`](convex/resendComponent.ts), [`convex/resendWebhook.ts`](convex/resendWebhook.ts), [`src/emailDeliveries.ts`](src/emailDeliveries.ts) | Where each booking email stands ([Delivery status](#delivery-status)): the `bookingEmail` state machine, its attempts and timed retries, the Resend component, then Resend's signed webhook events                |
| [`convex/fakeEmailSender.ts`](convex/fakeEmailSender.ts), [`src/testAddresses.ts`](src/testAddresses.ts)                                                                                                                                                                                                                                                                                                           | The [fake sender](#the-fake-sender) previews and local backends send through, and the test addresses it (and the web app's picker) reads                                                                          |
| [`src/calendarLinks.ts`](src/calendarLinks.ts)                                                                                                                                                                                                                                                                                                                                                                     | The addresses of the web app's calendar routes (`/calendar/<id or slug>.ics?sessions=`, `/calendar/<id or slug>/google/<sessionId>`, `?lang=`), and a booking's link as a whole URL (by course id) for its emails |
| [`src/emailPreviews.ts`](src/emailPreviews.ts), [`convex/emailPreview.ts`](convex/emailPreview.ts)                                                                                                                                                                                                                                                                                                                 | Every email with made-up data for the admin's email preview, and `emailPreview.sendTest` (to the signed-in admin only)                                                                                            |
| [`convex/calendarFeed.ts`](convex/calendarFeed.ts)                                                                                                                                                                                                                                                                                                                                                                 | Each admin's [admin calendar](#admin-calendar) token, and the counts it shows                                                                                                                                     |
| [`convex/settings.ts`](convex/settings.ts), [`src/payment.ts`](src/payment.ts)                                                                                                                                                                                                                                                                                                                                     | `settings.getSeller` / `settings.saveSeller`: the seller details receipts print, and the payment details (bankgiro, Swish, days to pay)                                                                           |
| [`convex/personalData.ts`](convex/personalData.ts), [`src/personalDataCrypto.ts`](src/personalDataCrypto.ts)                                                                                                                                                                                                                                                                                                       | Sealing and opening personal data (the seller's organisation number, a booking's page token) with the deployment's `PERSONAL_DATA_KEY` (AES-256-GCM)                                                              |
| [`convex/cdnPurge.ts`](convex/cdnPurge.ts), [`src/cacheTags.ts`](src/cacheTags.ts)                                                                                                                                                                                                                                                                                                                                 | Purging the web app's CDN when a public course changes, or a day of one fills or frees up ([CDN purge](#cdn-purge))                                                                                               |
| [`convex/seed.ts`](convex/seed.ts), [`src/demoData.ts`](src/demoData.ts), [`src/seedCredentials.ts`](src/seedCredentials.ts)                                                                                                                                                                                                                                                                                       | The demo courses, seller, bookings and admin (`DEMO_ADMIN`) for local backends and previews                                                                                                                       |
| [`convex/participantCleanup.ts`](convex/participantCleanup.ts)                                                                                                                                                                                                                                                                                                                                                     | Removes the personnummer and address old bookings were stored with, on every deploy ([Schema changes](#schema-changes))                                                                                           |
| [`src/courses.ts`](src/courses.ts), [`src/courseRules.ts`](src/courseRules.ts)                                                                                                                                                                                                                                                                                                                                     | The public course contract (`PublicCourse`, placeholders) and the rules a course must follow, shared with the web app                                                                                             |
| [`src/bookings.ts`](src/bookings.ts), [`src/bookingRules.ts`](src/bookingRules.ts), [`src/personalNumber.ts`](src/personalNumber.ts)                                                                                                                                                                                                                                                                               | The booking contract (statuses, participant, `BookingConfirmation`), the rules a booking request must follow, and reading an organisation number                                                                  |
| [`convex/receipts.ts`](convex/receipts.ts)                                                                                                                                                                                                                                                                                                                                                                         | Issued receipts opened to print: for the receipt email, and for the PDFs an admin downloads (`receipts.printable`)                                                                                                |
| [`src/receipts.ts`](src/receipts.ts), [`src/seller.ts`](src/seller.ts)                                                                                                                                                                                                                                                                                                                                             | The receipt a paid booking gets (number, fixed copy, VAT, wording), and the seller details and their rules                                                                                                        |
| [`convex/mcp.ts`](convex/mcp.ts), [`convex/mcpTokens.ts`](convex/mcpTokens.ts), [`src/mcpTokens.ts`](src/mcpTokens.ts)                                                                                                                                                                                                                                                                                             | The [MCP server](#mcp-server-for-ai-agents)'s backend (token check, rate limit, course tools, audit log) and admins' personal access tokens                                                                       |
| [`scripts/`](scripts/)                                                                                                                                                                                                                                                                                                                                                                                             | Vercel build tasks (`deploy:vercel`, `configure:vercel`), local env setup, `setup:resend-webhook` ([Delivery status](#delivery-status)) and `setup:log-stream` ([Deploy](#deploy-vercel))                         |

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
from the moment it is made until it is cancelled ([The booking's machines](#the-bookings-machines)).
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
  course starts at the venue of the course that starts last, closed and
  deleted ones skipped (so recorded past rounds at an old venue don't
  count), or of the closed one that starts last when every course is
  closed, or Malmö Muay Thai before there is any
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
- **Rounds that ended while open.** Nothing closes a round when its last
  class passes; its status stays what Sofie set. From the next day in
  Stockholm it counts as over all the same, read from the date (no cron,
  no write): `bookings.start` refuses it with `COURSE_ENDED`, the public
  pages treat it as `closed` (`closedOnceEnded` in the web app), and the
  admin list files it under "Avslutade". A round that has started but not
  ended stays bookable, for late joiners.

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
  The web app redirects an id to the current slug, but for the `.ics`
  file, which a calendar may subscribe to by id: that is served as it is,
  not redirected on every refresh. Pages on the site link the slug.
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
calls `requestCdnPurge` in its own transaction, as does a booking
(`bookings.start`) or cancellation (`bookings.cancel`) that fills one of a
course's days or gives a full day a place back, which changes "Fullbokad"
on the pages and the share image they name, and
[`cdnPurge.ts`](convex/cdnPurge.ts) has the web app drop the tag
[`cdnPurge.ts`](convex/cdnPurge.ts) has the web app drop the tag
(`POST <SITE_URL>/api/cache/purge`, [`@workspace/cdn-purge`](../../../packages/cdn-purge/README.md)):

- **Coalesced:** a write only marks the tag (`cdnPurgeTags`). The first
  mark schedules a flush two seconds later, and every mark made before it
  runs joins its one call. It is a window, not a debounce: an agent's
  batch of courses written within two seconds shares a call, a slower one
  makes a call per window.
- **Durable and twice:** the flush is a scheduled mutation that sends, then
  runs again a minute later while a mark is left. A mark goes once the
  web app has purged its tag twice at its latest version, so a page
  rendered from the old data that reached the CDN after the first purge
  is dropped by the second. A write in between starts the count over.
- **Failures** throw in `cdnPurge.send`, so Convex reports them
  (Sentry), and are tried again after a tenth of the mark's age (a minute
  at first, half an hour at most). A mark nobody could purge for 25 hours
  is given up (`cdn_purge.given_up`): a course page is fresh for five
  minutes and served stale for ten minutes at most, so by then the CDN has
  dropped every copy from before the write.
- **Never stuck:** the scheduled flush is recorded in `cdnPurgeFlush`. A
  row whose flush failed, was cancelled or doesn't exist (an imported
  table) is replaced rather than waited for, and a cron (`cdnPurge.resume`,
  every ten minutes) schedules a flush for marks a failed flush left
  behind.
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

**Auth: personal access tokens.** An admin makes one at `/admin/advanced/api-keys`
("Avancerat → API-nycklar"; the old `/admin/api-keys` redirects there) with a name and a lifetime (30, 90 (default) or 365 days,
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
  outlive taking it back. A signed-in password change
  (`/api/auth/change-password`) does the same, and always signs every
  other session out. Nor can a Convex JWT signed before that make a new
  key in the minutes it stays valid: admin functions require the
  JWT's session to still exist ([`adminAccess.ts`](convex/adminAccess.ts)).
  The admin makes new keys afterwards. The check, the rate limit and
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
their own tokens' last 30 calls at `/admin/advanced/api-keys` ("Senaste
API-anrop"); a daily cron ([`crons.ts`](convex/crons.ts),
`mcp.pruneAuditLog`) deletes calls older than 90 days. Preview resets
empty the log but keep the tokens (people made them, no seed does).

**Connect.** Make a key at `/admin/advanced/api-keys`, then:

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
the booking form asks the days, first and last name and email, then what
Sofie's own (Google) booking form asks: an Instagram username for the
round's group chat, health and injuries, and for mammaträning the baby's
age; then two boxes to tick. The participant pays by Swish or bankgiro
with the details in the confirmation, and Sofie marks the booking paid at
`/admin` when the money has arrived, which sends the receipt. Rows live in the `bookings` table and are never
deleted: a confirmation that doesn't arrive leaves the booking standing,
its places held, and the participant is asked to fix the address (below).
Each booking is two small **state machines** on its row ([The booking's machines](#the-bookings-machines)).

People who book get no account. Their way back to a booking is **its own
page, `/booking/<token>`**: `bookings.start` answers a random token, the
confirmation and receipt emails link to the page, and `bookings.byToken`
answers what the page shows. Whoever holds the token sees the booking, so
it is long (128 random bits, 22 base64url characters; older links have 43), never the short reference, and
stored only as a SHA-256 hash (to find the booking by) and sealed (to
write the links in the emails). See [The booking's page](#the-bookings-page).

```mermaid
sequenceDiagram
  participant Form as Booking form (book in lib/bookings.ts)
  participant Start as bookings.start (mutation)
  participant Page as /booking/<token> (bookings.byToken, live)
  participant Email as bookingEmail machine + bookingEmail.attempt
  Form->>Start: the request
  Start-->>Form: rejected (a problem, a rate limit, a full day): shown on the form
  Start-->>Form: booked + token
  Start->>Start: PARTICIPANT_BOOKED: the booking reserved (places held), its admin notice pending
  Start->>Email: EMAIL_REQUESTED the confirmation (first try at once)
  Form->>Page: navigate (replace)
  Email->>Resend: send (idempotency key <bookingId>:confirmation:<emailId>)
  Page-->>Page: "Din plats är reserverad": sending, waiting to arrive, retrying; light lines after 8 s
  alt delivered (webhook)
    Email->>Start: CONFIRMATION_SETTLED: the admins hear of it (once)
    Page-->>Page: "Du är bokad! Bekräftelse skickad till …"
  else no webhook within 2 minutes (silent)
    Page-->>Page: "Bekräftelsen är skickad till …" (email.webhook_silent, an error)
  else the address refused, a bounce, a suppression
    Email->>Start: CONFIRMATION_SETTLED: the admins hear of it (once)
    Page-->>Page: "Vi kunde inte skicka till …" + fix the address (bookings.changeConfirmationEmail)
  else our setup or a bug (401/403, payload), Resend failing, every try spent
    Email->>Start: CONFIRMATION_SETTLED: the admins hear of it (once)
    Page-->>Page: "Vi skickar bekräftelsen så snart vi kan" (an admin tries it again)
  end
  Start->>Email: no word in 15 minutes: SETTLE_DEADLINE_PASSED, the admins hear of it anyway
```

```text
booking:      start ──PARTICIPANT_BOOKED──► reserved ──ADMIN_MARKED_PAID──► paid        (final: receipt issued and emailed)
                                                │
                                                ├──ADMIN_LET_IN_FREE──► free        (final: places kept, no receipt, "it's free" emailed)
                                                │
                                                └──ADMIN_CANCELLED────► cancelled   (final: places free, emails still tried stop)
adminNotice:  start ──PARTICIPANT_BOOKED──► pending ──CONFIRMATION_SETTLED or SETTLE_DEADLINE_PASSED──► sent (once)
                                                └──HANDLED_BY_ADMIN (paid, free or cancelled first)──► skipped
```

### `bookings.start` (public mutation, no sign-in)

A **mutation**: it books and queues the confirmation, and answers at once.
The form then goes straight to the booking's page, which follows the
confirmation live (above). Nobody is told they are booked until Resend
reports the confirmation delivered; the place is held throughout.

```ts
// args
{
  courseId: string; // PublicCourse.id
  sessionIds: Array<string>; // which session days, in the order chosen
  participant: {
    firstName: string; // "Förnamn", 1–60 characters once trimmed
    lastName: string; // "Efternamn", 1–60 characters once trimmed
    personalNumber?: string; // sent by a page from before; ignored, never stored (Schema changes)
    email: string;
    address?: { street: string; postalCode: string; city: string }; // sent by a page from before; ignored, never stored (Schema changes)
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
// BookingConfirmation (src/bookings.ts)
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

1. **Book** (`bookings.start`): it checks the request, the
   [rate limits](#rate-limits) and the places left in one transaction, so
   two people can't take the last place, and makes the booking (`PARTICIPANT_BOOKED`:
   `reserved`, its admin notice `pending`) with its confirmation queued in `bookingEmails`
   (`emailDeliveries.queueEmail`: `sending`, its first try scheduled at
   once). The amount comes from the course's price for `sessionIds.length`
   days, never from the client. From here the booking holds its places. It
   answers the booking with its token: the only handle the browser gets.
2. **First try** (`bookingEmail.attempt`, scheduled): it sends the
   participant's [confirmation](#emails) (at most 15 seconds for Resend,
   `RESEND_TIMEOUT_MS`). On previews and local backends the
   [fake sender](#the-fake-sender) takes it instead.
3. **The booking's page** (`bookings.byToken`, live) shows where the
   confirmation is ([The booking's page](#the-bookings-page)):
   "Din plats är reserverad" while it is on its way, "Du är bokad!" once
   Resend reports it delivered, a form to fix the address if the address
   was the trouble (Resend refused it, a bounce, a suppression:
   `bookings.changeConfirmationEmail`, below), and "vi skickar
   bekräftelsen så snart vi kan" if the trouble was ours or Resend's (our
   key or domain, a bug, Resend's failure, every try spent), which an
   admin tries again (`bookings.retryEmail`).
   A refused address is someone's typo, not an incident:
   `booking.email_undeliverable`, a warning, and the booking stands.
4. **The admins' notification** goes exactly once per booking (the
   `adminNotice` machine's `notifyAdmins` job): when the confirmation settles
   (delivered, didn't arrive, or isn't to be tried again by itself), or
   `NOTIFY_ADMINS_WITHIN_MS` (15 minutes) after booking (its
   `SETTLE_DEADLINE_PASSED` timer), whichever comes first. A booking an
   admin marks paid or cancels before either has no notification
   (`skipped`): she has seen it. It says where the confirmation is
   then: "Bekräftelsen är levererad till …", "… är skickad till … (ingen
   leveransrapport än)", "… till … skickas fortfarande", or "… kom inte
   fram till …". A confirmation that fails after it went is a to-do on
   `/admin`, never a second email. It goes to every admin but the demo
   admin and those who turned it off ("Mejl om bokningar" at
   `/admin/settings`, `admins.setNotifications`: a
   `bookingNotificationOptOuts` row for them; none means on). With
   nobody left, none is sent and the notice is `sent` all the same. The
   email's last line links to that switch.

The reason never carries an address (`emailSender.ts` cuts out anything
shaped like one, also in Resend's own text) or a token.

A first try whose action dies is tried again by the machine's `ATTEMPT_STALLED`
timer ([Sending and retrying](#sending-and-retrying)). Nothing removes a
booking: leaving or reloading the page breaks nothing, and the booking's
link is also in the confirmation.

Places are held from step 1, so the wait for Resend doesn't let two people
take the last one.

### Fixing the address

`bookings.changeConfirmationEmail({ token, email })` (public, the token is
the key) → `{ outcome: "changed" } | { outcome: "rejected", problem }`:

| `problem`           | When                                                                                                                                          |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `NOT_FOUND`         | The token is nobody's                                                                                                                         |
| `NOT_NEEDED`        | Not what the page offers (`canChangeEmail`): the booking paid or cancelled, or its latest confirmation not refused or bounced for its address |
| `EMAIL_INVALID`     | Not an email address (`normalizeEmail`)                                                                                                       |
| `TOO_MANY_ATTEMPTS` | Three changes per booking per hour (`confirmationEmailChanges`, [Rate limits](#rate-limits))                                                  |

Otherwise it updates the booking's email and sends the booking
`PARTICIPANT_CHANGED_EMAIL`, whose step creates a new confirmation to the new address
(`CONFIRMATION_REQUESTED`) and sends each earlier one that didn't arrive
`REPLACED` (its problem marked handled, or its retries stopped:
`replaced`). The page offers it only when the address was the trouble
(`undelivered`: refused, bounced or suppressed); one still being retried
or delayed is Resend's trouble, not the address's. The new one has
its own idempotency key, `<bookingId>:confirmation:<emailId>`, so Resend
never answers it as the old one. The page follows the new one live. Logged
as `booking.confirmation_email_changed`, by reference, never an address.
Admin sees both confirmations on the booking's page, each with its
address.

#### Rate limits

The official [`@convex-dev/rate-limiter`](https://www.convex.dev/components/rate-limiter)
component (`bookingRateLimiter` in [`bookings.ts`](convex/bookings.ts)),
two token buckets that refill evenly:

| Limit                      | Key           | Capacity, refill    | Problem                                         |
| -------------------------- | ------------- | ------------------- | ----------------------------------------------- |
| `bookingsPerEmail`         | email address | 3, 3 per 10 minutes | `TOO_MANY_ATTEMPTS`                             |
| `bookingsSiteWide`         | –             | 30, 30 per minute   | `BUSY`                                          |
| `confirmationEmailChanges` | booking       | 3, 3 per hour       | `TOO_MANY_ATTEMPTS` (`changeConfirmationEmail`) |

`start` checks both without taking a token, then the places, and takes a
token from each only for a booking it makes (in the same transaction), so
a refused request never counts.

Stored normalized: the first and last name with single spaces, and the
full name (`participant.name`, "First Last") next to them, which is what
the emails, the receipt's buyer, the booking's page and admin show; the
email lowercased, the Instagram handle without `@`, and the health text
trimmed.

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
email is the person's to fix, not an error. It answers before it has
written anything. Only a request
the argument validator refuses (say, a box not ticked) still throws.

```ts
{
  code: "BOOKING_REJECTED";
  problems: Array<BookingProblem>; // every reason, in a stable order
  fullSessionIds: Array<string>; // the chosen days that are full; [] unless SESSION_FULL
}
```

| `BookingProblem`     | When                                                                                         |
| -------------------- | -------------------------------------------------------------------------------------------- |
| `COURSE_NOT_FOUND`   | `courseId` isn't a live course (reported alone)                                              |
| `COURSE_NOT_OPEN`    | The course's status isn't `open` (draft, full or closed)                                     |
| `COURSE_ENDED`       | The course is `open`, but its last class was before today in Stockholm                       |
| `SESSIONS_EMPTY`     | No session day chosen                                                                        |
| `SESSION_DUPLICATE`  | The same session id twice                                                                    |
| `SESSION_UNKNOWN`    | A session id the course doesn't have                                                         |
| `PRICE_MISSING`      | The course has no price for that number of days                                              |
| `FIRST_NAME_INVALID` | First name empty or longer than 60 characters (once trimmed)                                 |
| `LAST_NAME_INVALID`  | Last name empty or longer than 60 characters (once trimmed)                                  |
| `EMAIL_INVALID`      | Not an email address                                                                         |
| `HEALTH_TOO_LONG`    | Health and injuries over 2000 characters                                                     |
| `BABY_AGE_TOO_LONG`  | Baby age over 60 characters (mammaträning)                                                   |
| `INSTAGRAM_INVALID`  | Not an Instagram handle (letters, digits, `.` and `_`, at most 30)                           |
| `TOO_MANY_ATTEMPTS`  | This email address has used its three bookings per ten minutes ([Rate limits](#rate-limits)) |
| `BUSY`               | 30 bookings site-wide in the last minute                                                     |
| `SESSION_FULL`       | A chosen day has no place left; `fullSessionIds` says which. The whole booking is refused    |

The first sixteen come together from `checkBooking`, which the form can run
itself before sending (`checkBooking({ course, request, today })`, with
`today` from `stockholmDate(Date.now())` in
[`timeZone.ts`](src/timeZone.ts)). The rate limits are only checked for a
request that passes those, and the places only for one that passes the rate
limits: `TOO_MANY_ATTEMPTS` and `BUSY` arrive without the others (alone or
together), and `SESSION_FULL` always alone.

### The booking's machines

A booking is two state machines on its row
([`bookingMachine.ts`](convex/bookingMachine.ts), on
[`@convex-dev/state-machines`](https://www.convex.dev/components/state-machines);
the library's "two independent things on one row"), each a union with one
member per state, each holding only its own data, that only its machine
writes. Whether the confirmation arrived is the confirmation's own machine's
to say (`bookingEmail`), not the booking's.

| `booking` (`state`) | Means                                                          | Its own data    |
| ------------------- | -------------------------------------------------------------- | --------------- |
| `reserved`          | Its places are held; not paid yet                              | `since`         |
| `paid`              | Marked paid (`markPaid`), with the receipt's fixed copy. Final | `at`, `receipt` |
| `free`              | Let in for free (`letInFree`): places kept, no receipt. Final  | `at`, `byName`  |
| `cancelled`         | Cancelled by an admin; its places are free again. Final        | `at`            |

| `adminNotice` (`adminNoticeState`) | Means                                                                    | Its own data                                    |
| ---------------------------------- | ------------------------------------------------------------------------ | ----------------------------------------------- |
| `pending`                          | The admins haven't heard of it yet                                       | `notifyBy` (the `SETTLE_DEADLINE_PASSED` timer) |
| `sent`                             | Their notification went. Final: never a second                           | `at`                                            |
| `skipped`                          | An admin marked it paid or cancelled it before the notice was due. Final | `at`                                            |

`reserved`, `paid` and `free` hold the booking's places
([`courseSpots.ts`](convex/courseSpots.ts), through the
`by_courseId_and_state_kind` index on `["courseId", "state.kind"]`). The
admin API answers `booked` for `reserved`; the booking's page says
`confirmed` ("Du är bokad!") for a reserved booking whose latest
confirmation was delivered.

**Events are facts.** Each event says what happened, in the past tense
(`CONFIRMATION_SETTLED`, `SEND_ATTEMPT_FAILED`, `SETTLE_DEADLINE_PASSED`),
or what a person did (`ADMIN_MARKED_PAID`, `PARTICIPANT_CHANGED_EMAIL`);
what follows from it (emailing the admins, scheduling an attempt) is the
transition's effect or job, named as the action it is.

**Who sends what.** `PARTICIPANT_BOOKED` (both machines are born by it)
and `PARTICIPANT_CHANGED_EMAIL` come from the `participant` role
(`bookings.start` and `changeConfirmationEmail`, which check the request
and the token first); `ADMIN_MARKED_PAID`, `ADMIN_LET_IN_FREE` and `ADMIN_CANCELLED` from an
`admin` (the role checks the profile; the mutations check the live session
first); `SETTLE_DEADLINE_PASSED` from the notice's timer;
`CONFIRMATION_SETTLED` from the booking's latest confirmation as it
settles; `HANDLED_BY_ADMIN` from the booking when an admin marks it paid,
lets it in free or cancels it.

**How they talk.** The booking's steps create its emails
(`PARTICIPANT_CHANGED_EMAIL` a new confirmation by `CONFIRMATION_REQUESTED`,
`ADMIN_MARKED_PAID` the receipt by `RECEIPT_REQUESTED`, `ADMIN_LET_IN_FREE`
the "it's free" email by `FREE_REQUESTED`), replace the
confirmations before (`REPLACED`), stop its emails still being tried when
it is cancelled (`BOOKING_CANCELLED`), and tell its notice an admin acted
(`HANDLED_BY_ADMIN`). The latest confirmation tells the notice when it
settles. Every link is `ignore`: a notice already `sent` refuses, which the
email's history records, and the step stands. The first confirmation is
queued by `bookings.start` itself (`EMAIL_REQUESTED`), as a start can't
create, and the admins' notifications by the `notifyAdmins` job, as only a
function can ask Better Auth who the admins are; neither shows as an arrow
below.

```mermaid
flowchart LR
  adminNotice["adminNotice<br/>bookings.adminNoticeState"]
  booking["booking<br/>bookings.state"]
  bookingEmail["bookingEmail<br/>bookingEmails.state"]
  booking -.->|"BOOKING_CANCELLED (ignore)"| bookingEmail
  booking -.->|"HANDLED_BY_ADMIN (ignore)"| adminNotice
  booking -->|"creates 1+ by FREE_REQUESTED"| bookingEmail
  booking -->|"creates 1+ by RECEIPT_REQUESTED"| bookingEmail
  booking -->|"creates 1+ by CONFIRMATION_REQUESTED"| bookingEmail
  booking -.->|"REPLACED (ignore)"| bookingEmail
  bookingEmail -.->|"CONFIRMATION_SETTLED (ignore)"| adminNotice
```

**The admins hear of a booking once.** Only `pending` has the 15-minute
timer, and both its ways out into `sent` run the `notifyAdmins` job;
nothing goes back to `pending`. So whichever comes first wins, and the
other finds the notice `sent`: a confirmation that settles later is
refused by it (and is a to-do on `/admin` if it didn't arrive), and a timer
whose state was left is never delivered (leaving a state takes its
deadline). The tests run both orders, and a delivery that arrives while
the timer is already overdue.

<details>
<summary>The full <code>booking</code> and <code>adminNotice</code> diagrams, drawn from the machines' rules</summary>

[`bookingMachine.test.ts`](convex/bookingMachine.test.ts) fails when these
copies, or the one of all three machines above, are out of date.

```mermaid
stateDiagram-v2
  direction LR
  state "reserved" as reserved
  reserved : since
  note right of reserved
Its places are held; not paid yet.
  end note
  state "paid" as paid
  paid : at, receipt
  note right of paid
Marked paid, with its receipt's fixed
copy. Final.
  end note
  state "free" as free
  free : at, byName
  note right of free
An admin let the participant in for
free: its places are kept, no receipt.
Final.
  end note
  state "cancelled" as cancelled
  cancelled : at
  note right of cancelled
An admin cancelled it; its places are
free again. Final.
  end note
  [*] --> reserved : PARTICIPANT_BOOKED (participant) / book
  reserved --> cancelled : ADMIN_CANCELLED (admin) / cancel, sends BOOKING_CANCELLED to bookingEmail (ignore), sends HANDLED_BY_ADMIN to adminNotice (ignore)
  reserved --> free : ADMIN_LET_IN_FREE(byName) (admin) / letInFree, creates 1+ bookingEmail by FREE_REQUESTED, sends HANDLED_BY_ADMIN to adminNotice (ignore)
  reserved --> paid : ADMIN_MARKED_PAID(receipt) (admin) / markPaid, creates 1+ bookingEmail by RECEIPT_REQUESTED, sends HANDLED_BY_ADMIN to adminNotice (ignore)
  reserved --> reserved : PARTICIPANT_CHANGED_EMAIL(to) (participant) / changeEmail, creates 1+ bookingEmail by CONFIRMATION_REQUESTED, sends REPLACED to bookingEmail (ignore)
  paid --> [*]
  free --> [*]
  cancelled --> [*]
```

```mermaid
stateDiagram-v2
  direction LR
  state "pending" as pending
  pending : notifyBy
  note right of pending
The admins haven't heard of it yet.
  end note
  state "sent" as sent
  sent : at
  note right of sent
The admins' notification went. Final:
never a second.
  end note
  state "skipped" as skipped
  skipped : at
  note right of skipped
An admin acted on it before the notice
was due. Final.
  end note
  [*] --> pending : PARTICIPANT_BOOKED (participant) / await
  pending --> sent : CONFIRMATION_SETTLED from bookingEmail / send, starts job notifyAdmins
  pending --> skipped : HANDLED_BY_ADMIN from booking / skip
  pending --> sent : SETTLE_DEADLINE_PASSED after 15 minutes / send, starts job notifyAdmins
  sent --> [*]
  skipped --> [*]
```

</details>

### Activity

Admins see what the machines did at `/admin/advanced/activity`
("Avancerat → Aktivitet"), from the history the `stateMachines` component
keeps ([`activity.ts`](convex/activity.ts), admins only: `null` to anyone
else):

- `activity.list({ reference, machine, problemsOnly, before })` → `{ rows,
  nextBefore } | null`: every step of the bookings (both machines on the
  row: the booking and its admin notice) and their emails, newest first,
  each with its time, the booking's reference, which machine (`booking`,
  `adminNotice`, or which email's), the event (by today's name: history
  written before the events were named as facts is read with the new
  names), from → to, who sent it
  (`participant`, `admin`, `server`, `timer`, or the other machine) and
  whether it was a problem (an event a machine refused, a failed try, an
  email that didn't arrive). A step's links the other machine didn't take
  (all are `onRefused: "ignore"`, so a designed no-op, such as marking a
  booking paid after its admin notice went) are not a row of their own,
  nor a problem: the library records them as an `ignored` fact right after
  the step, and the log folds them into that step's `ignored`, shown as a
  muted note under it. Nothing personal: no address, name or
  text. `reference` narrows it to one booking's whole history, `machine`
  to `booking`, `adminNotice` or `bookingEmail`, `problemsOnly` to what
  went wrong.
- **It pages by booking**, ten at a time, newest made first, through the
  table's own creation-time index (`before` is the last page's
  `nextBefore`, a booking's `_creationTime`, which no other booking
  shares, so none is skipped or shown twice): the component
  lists one row's history at a time and has no query across rows, so a
  booking's later steps (a receipt weeks on) show on its booking's page of
  the log, not at the top.
- `activity.diagrams({ reference })` → each of the booking's machines (the
  booking, its admin notice, and each email's) drawn from the rules (`drawStateDiagram`), with
  the state it is in and its steps, oldest first. The web app draws them
  with [Pele](https://pele.run) (its core and state diagrams only, loaded
  only there; at their own size, scrolled sideways on a phone; only the
  part the row has been in), the current state
  filled and the transitions it took marked, with the steps listed in
  words beside them. Each booking's page links to its history.

The demo seed writes the history its bookings' and emails' steps would
have left, so a preview's log has something to show; it is written when
the seed runs, so it carries that time, and a preview reset clears it.

### The booking's page

`bookings.byToken({ token: string })` (public, no sign-in: the token is the
key) → `BookingView | null`, live:

```ts
// BookingView (src/bookings.ts): BookingConfirmation without the token, plus where it stands
{
  reference: string;
  confirmation: "sending" | "accepted" | "retrying" | "sent" | "delivered" | "undelivered" | "held" | "unknown"; // the latest confirmation (ConfirmationPhase): undelivered is the address's trouble, held ours or Resend's, unknown a booking from before
  status: "reserved" | "confirmed" | "paid" | "free" | "cancelled"; // the booking's state; confirmed: reserved, its confirmation delivered
  canChangeEmail: boolean; // the page offers another address: unpaid, its latest confirmation undelivered for its address (a late bounce too)
  paidOn: string | null; // "YYYY-MM-DD"; null unless paid
  receiptNumber: string | null; // "2027-001"; null unless paid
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
  // How to pay (src/payment.ts): only while unpaid (reserved or confirmed), and only when the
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

The page ([web](../web/README.md)) follows `status` and `confirmation`
live. While `reserved`, the confirmation on its
way (`sending`, `accepted`, `retrying`): "Din plats är reserverad 💕",
whose progress block says where it is ("Skickar bekräftelsen till …",
"Nästan klart – väntar på att mejlet ska komma fram…", "Mejlet tar en
liten omväg…", each held at least 600 ms, read out by screen readers), a
bar that fills with the steps, light lines in turn after about 8 seconds
(CSS, in a fixed order per booking, none twice) under the steady "Din
plats är reserverad … länken till din bokning kommer i mejlet". `sent`
(Resend took it, and no webhook said more in 2 minutes: a broken one in
production, or a `+silent` test address): "Bekräftelsen är skickad till …",
still not "bokad". Until delivered, a box asks to save the page's link
(a bounce may come after the person has left), with a button that copies
it.
`confirmed` (the confirmation delivered): "Du är bokad! Bekräftelse skickad till …". `undelivered`:
"Vi kunde inte skicka till …" and a form to fix the address
([Fixing the address](#fixing-the-address)), or Sofie's email.

It answers `null` for anything that isn't a booking's token: a wrong one,
the reference, or text that doesn't have a token's shape (which is never
hashed or looked up). The token is hashed with SHA-256 and the booking
found through the `by_accessTokenHash` index.

The token ([`accessToken.ts`](src/accessToken.ts)) lives in three places
only: the URL of the page, the two emails to the participant, and the
booking row, as `accessTokenHash` and as `accessTokenEncrypted` (sealed
with the deployment's key, see [Personal data](#personal-data), and opened only
by the email actions). It is never logged, never an argument of a
scheduled function, and the web app cuts it out of what it sends to
Sentry. The admin API never answers it.

### Admin API

`bookings.listForCourse`, `bookings.byReference`, `bookings.listAll`, `bookings.personalData`,
`bookings.counts` and `bookings.emailProblems` answer `null` to anyone who
isn't an admin, like `courses.listAll`. `bookings.markPaid` and `bookings.cancel` throw `Not
authenticated` / `Not authorized`, like `courses.create`.

- `bookings.listForCourse({ courseId: string })` → every booking of the
  course, any status, newest first; `[]` for an unknown course id. The
  course's page sums them up and lists who is coming:

  ```ts
  Array<{
    id: Id<"bookings">;
    status: "booked" | "paid" | "free" | "cancelled"; // booked: reserved (The booking's machines)
    letInFree: { at: number; byName: string } | null; // when and by whom (the admin's account name); null unless free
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
      personalNumber: null; // always; an admin page from before needs it (Schema changes)
      address: { street: ""; postalCode: ""; city: "" }; // always; an admin page from before needs it (Schema changes)
    };
    details: { babyAge; health; instagramHandle }; // an old row's note is its health (Schema changes)
    receiptNumber: string | null; // "2027-001"; null unless paid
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
      attempts: number; // tries so far: the 3 of "försöker igen (3/12)"
      problem: string | null; // Resend's bounce or failure text, or why the last try failed
    }>;
  }>;
  ```

- `bookings.byReference({ reference: string })` → one booking for its page at
  `/admin/bookings/<reference>`: a `listForCourse` item with `course` and
  `sessions` as in `listAll`, also when the course is deleted; `null` for an
  unknown reference. `markPaid`, `cancel` and `receipts.printable` work for a
  deleted course's booking too.
- `bookings.listAll({})` → every booking of every course, any status, newest
  first (at most 1000): what the admin's bookings and customers pages and
  its overview list:

  ```ts
  Array<{
    id: Id<"bookings">;
    status: "booked" | "paid" | "free" | "cancelled";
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

- `bookings.personalData({ bookingIds: Array<Id<"bookings">> })` → `[]`,
  always: an admin page from before asks it for the addresses of a CSV
  export, and leaves their cells empty (Schema changes).
- `bookings.counts({})` → `Array<{ courseId: Id<"courses">; booked: number;
  paid: number; free: number; sessions: Array<{ id: string; spotsLeft: number | null }> }>`
  for every live course, drafts included: how many bookings are unpaid,
  paid and let in for free, and the places left on each session day as `PublicCourse` counts
  them (`null` for no limit). The admin's course list shows a course as full
  from it.
- `bookings.emailProblems({})` → the bookings' emails that didn't arrive
  (`bounced`, `complained`, `failed`, `suppressed`, `rejected` when sent,
  or `gave_up` after every retry) and that nobody has marked handled,
  newest first: `Array<{ id: Id<"bookingEmails">; bookingId; reference;
  participantName; course: { id; title; deleted }; kind; to; status;
  statusAt; attempts; problem; retryable }>`. The overview lists them as
  a to-do, with "Försök igen" for a `retryable` one (never sent for a
  reason of ours or Resend's: `rejected` but not for the address, or
  `gave_up`).
- `bookings.retryEmail({ id: Id<"bookingEmails"> })` → `null`: tries such
  an email again (`ADMIN_RETRIED`), once the key, the domain or the bug is
  fixed: a fresh run of attempts. An address Resend refused can't be
  retried this way (the participant gives another). Throws `Not
  authenticated` / `Not authorized` for anyone else.
- `bookings.dismissEmailProblem({ id: Id<"bookingEmails"> })` → `null`:
  Sofie has dealt with it, so `emailProblems` no longer lists it; the
  booking's page still shows its status. Throws `Not authenticated` / `Not
  authorized` for anyone else.
- `bookings.markPaid({ bookingId: Id<"bookings">, paidOn: string, method:
  "bankgiro" | "swish" | "other", receiptSequence: number | null })` →
  `{ alreadyPaid: boolean; receiptNumber: string }`. `paidOn` is the day
  the money arrived, `YYYY-MM-DD`, today (in Stockholm) at the latest.
  `receiptSequence` is the receipt's place in `paidOn`'s year's series
  (`74` for `2026-074`), or `null` for the series' next. It issues the
  [receipt](#receipts) and sends the booking `ADMIN_MARKED_PAID`, whose step keeps
  its fixed copy in the `paid` state and queues the receipt email, in one
  transaction. Marking a paid
  booking again changes nothing and answers its receipt number with
  `alreadyPaid: true`; a booking let in for free is refused (`BOOKING_FREE`).
- `bookings.letInFree({ bookingId: Id<"bookings"> })` → `{ already: "free"
  | "paid" | null }`: "Släpp in gratis". Sends the booking
  `ADMIN_LET_IN_FREE`, whose step stores when and the admin's account name
  in the `free` state and queues the "it's free" email (`free`). The booking
  keeps its places and is final like a paid one, but nothing was sold: no
  receipt, no number taken from the series, no seller details needed. One
  already free or paid changes nothing and says which (`already`); a
  cancelled one is refused (`BOOKING_CANCELLED`).
- `bookings.receiptCounters({})` → `Array<{ year: number; next: number }> |
  null`: each year's series and the number its next receipt gets (a year
  without a row starts at 1), which "Markera som betald" fills in; `null`
  for anyone who isn't an admin.
- `bookings.cancel({ bookingId: Id<"bookings"> })` → `null`: `ADMIN_CANCELLED`, from
  any state but `paid` or `free` (`BOOKING_FREE`), which frees its places. Cancelling a cancelled booking changes
  nothing. Nothing is emailed.

- `receipts.printable({ bookingIds: Array<Id<"bookings">> })` (an action, in
  [`receipts.ts`](convex/receipts.ts)) → the receipts of those paid
  bookings (at most 1000), once each, in the order asked for,
  for the PDFs made at `/admin`:

  ```ts
  Array<{
    number: string; // "2027-001"
    locale: "sv" | "en"; // the language it was emailed in
    paidOn: string; // "YYYY-MM-DD"
    heading: string; // "Kvitto"
    rows: Array<{ label: string; value: string }>; // the email's own rows; a value may span lines
  }>;
  ```

  Every receipt issued, whether or not its email arrived or its course is
  deleted. It is all or nothing: a booking without a receipt, or a receipt
  whose organisation number can't be opened, throws, so the
  bookkeeping never lacks one unnoticed. Throws `Not authenticated` / `Not authorized`
  for anyone else.

What they throw, as `ConvexError` data `{ code }` (`BookingAdminError` in
[`bookings.ts`](convex/bookings.ts)):

| `code`                   | From                    | When                                                                                                     |
| ------------------------ | ----------------------- | -------------------------------------------------------------------------------------------------------- |
| `BOOKING_NOT_FOUND`      | all                     | No booking has that id                                                                                   |
| `SELLER_MISSING`         | `markPaid`              | No seller details are saved yet, so no receipt can be issued: save them with `settings.saveSeller` first |
| `PAID_ON_INVALID`        | `markPaid`              | `paidOn` isn't a real `YYYY-MM-DD` date, or it is after today                                            |
| `BOOKING_CANCELLED`      | `markPaid`, `letInFree` | A cancelled booking can't be paid or let in                                                              |
| `BOOKING_FREE`           | `markPaid`, `cancel`    | A booking let in for free is final: it can't be paid or cancelled                                        |
| `RECEIPT_NUMBER_TAKEN`   | `markPaid`              | A receipt already has that number (`receiptSequence` in `paidOn`'s year)                                 |
| `RECEIPT_NUMBER_INVALID` | `markPaid`              | `receiptSequence` isn't a whole number from 1 to 99 999                                                  |
| `BOOKING_PAID`           | `cancel`                | A paid booking can't be cancelled: there are no refunds or credit receipts yet                           |

### Emails

Every email is laid out by [`@strongbysofie/email`](../email/README.md) in
the site's Noir look, as HTML and plain text from the same content. This
backend formats the facts ([`emailInputs.ts`](src/emailInputs.ts): days,
dates, amounts, the receipt's rows, how to pay) and calls the package's
`render*` functions in [`bookingEmail.ts`](convex/bookingEmail.ts) and
[`authEmail.ts`](convex/authEmail.ts); `deliverEmail` hands the result to
the sender. Links, the logo and the fonts are on the deployment's
`SITE_URL`.

**Only production talks to Resend** (`resolveEmailSender` in
[`authEmail.ts`](convex/authEmail.ts), one rule for every email:
bookings, receipts, admin notifications and password resets):

| Where                                     | What happens to a message                                                                                                                                                                                                        |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Production                                | Sent through Resend to the recipient                                                                                                                                                                                             |
| Vercel previews, local backends and tests | The [fake sender](#the-fake-sender): logged (`email.fake_delivery`, with links on their own lines), never sent, and its delivery played out by the recipient's address. Previews keep `[Preview]` in the subject and sender name |

Sent through the same `EmailSender` as the password reset, each a row of
`bookingEmails` that its state machine tries until it goes ([Sending and
retrying](#sending-and-retrying)); `bookings.emails` on the row records
when the confirmation and the receipt went, and `bookingEmails` how each
fared ([Delivery status](#delivery-status)).

- **When a booking is made:** the participant's confirmation, in the
  language they booked in, its first try scheduled at once
  ([above](#bookingsstart-public-mutation-no-sign-in)). It is their only lasting record, so it says
  everything: course, the chosen days and times, start date, length, place,
  price, booking reference, a link to the booking's own page, how to pay
  (below), a receipt once it is paid, what to bring, and that she adds them to
  the Instagram group chat when they gave their username. For tjejträning it also says,
  kindly, that the class is without babies. **How to pay:** with a
  bankgiro or Swish number saved in the [seller details](#seller-details),
  under the heading "Betala så snart du kan för att säkra din plats 💕":
  "Betala 1 650 kr till bankgiro … eller Swish … senast 22 januari 2027,
  och märk betalningen med SBS…" (the due date, the day of booking plus
  the payment term, is the latest; paying sooner is what secures the
  place, and the booking's page says the same), with the same as rows, and with a Swish
  number that the booking's page (linked right below) opens Swish with
  everything filled in; with neither, that Sofie
  emails how to pay separately.
- **Then:** once, when the confirmation settles or 15 minutes after
  booking ([The booking's machines](#the-bookings-machines)), a notification in Swedish, to every admin account's email
  address ([`adminNotificationEmails`](convex/admins.ts)): course, days,
  name, email, Instagram, health and injuries, baby age (mammaträning),
  language, amount and reference, and a link to `/admin`, where she marks
  it paid when the money arrives. The demo admin is skipped
  (`test@example.com` receives nothing), so a preview whose only admin is
  the demo one sends no notification.
- **When a booking is marked paid:** the [receipt](#receipts) to the
  participant, with the same link to the booking's page.
- **Calendar links**, in the confirmation and the receipt: for exactly the
  days booked, in the participant's language, as outlined buttons under
  the booking's link (and `Label: URL` lines in the text): one link, the
  `.ics` file with every booked day (a Google "add event" link holds only
  one), on the web app's own route
  ([`calendarLinks.ts`](src/calendarLinks.ts)), so it follows the course
  as it is when opened. A receipt for a course that
  is deleted or back to draft (or no longer has the booked days) has none.

#### Sending and retrying

Every booking email (confirmation, notifications, receipt) goes the same
way, and one **state machine** runs it from start to end: `bookingEmail`
([`bookingEmailMachine.ts`](convex/bookingEmailMachine.ts), on
[`@convex-dev/state-machines`](https://www.convex.dev/components/state-machines)),
whose state is the row's `state` in `bookingEmails`. It is born `sending`
by `EMAIL_REQUESTED` (`emailDeliveries.queueEmail` for the first confirmation,
`emailDeliveries.notifyAdmins` for the admins' notifications) or by its
booking's step (`CONFIRMATION_REQUESTED` for another address, `RECEIPT_REQUESTED`
when it is paid), whose `attempt` job
schedules `bookingEmail.attempt` at once. The first try renders the email
from the booking as it is then and keeps it, sealed, in
`bookingEmailContents`; every later try sends exactly that, with **Resend's
idempotency key `<bookingId>:<kind>:<emailId>`**, so a retry after a
timeout never sends twice (Resend remembers a key for 24 hours) and is
never refused for a body that changed under the same key (a notification
saying where the confirmation is now, a course edited since: `409
invalid_idempotent_request`). The kept content goes after 25 hours
(`emailDeliveries.pruneTransient`, daily); an admin's retry days later
writes it again. `emailDeliveries.recordAttempt` hands the outcome to the
machine as an event, by `sendFailure`
([`emailSender.ts`](convex/emailSender.ts)): `ACCEPTED` (with Resend's id),
`SEND_ATTEMPT_FAILED` (`transient`) or `SEND_ATTEMPT_REFUSED` (`recipient`,
`config` or `payload`). (`LOGGED` is from before the fake sender, when a
local backend only printed an email; nothing sends it now.) The machine
decides what follows:

| First try                                                                                                            | Tried again?                                                                                                            | Participant sees                                                                | Booking                                                                                |
| -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Resend accepts                                                                                                       | –                                                                                                                       | "Din plats är reserverad"; "Du är bokad!" once delivered                        | stays                                                                                  |
| 400/422 about the `to` field (`recipient`)                                                                           | no (`rejected`)                                                                                                         | the booking's page: "Vi kunde inte skicka till …" and a form to fix the address | stays; a warning, and a to-do on `/admin`                                              |
| 429, 5xx, 408, a 409 still in progress, a timeout, the network (`transient`)                                         | yes, 12 tries in all, [backing off](#backoff) from 1 min (at most 20½ hours in all; a 429's `Retry-After` is respected) | the booking's page: "Din plats är reserverad", with the progress                | stays                                                                                  |
| 401/403: the key, the domain not verified; no `RESEND_API_KEY` (`config`)                                            | no (`rejected`): final, as the Convex Resend component treats them                                                      | the same                                                                        | stays; an error-level log line ([Alerts](#alerts)) and a to-do on `/admin`             |
| any other 4xx (a 409 `invalid_idempotent_request` too), or an email that can't be written (`payload`, a bug of ours) | no (`rejected`)                                                                                                         | the same                                                                        | stays; an error-level log line and a to-do on `/admin`                                 |
| every try failed                                                                                                     | – (`gave_up`)                                                                                                           | –                                                                               | stays; an error-level log line and a to-do: "kom aldrig fram, gav upp efter 12 försök" |

**Retries are the machine's timers.** A `SEND_ATTEMPT_FAILED` with tries left
(`triesLeft`: fewer than `EMAIL_MAX_ATTEMPTS`, 12, made) enters `retrying`, which holds
`nextAt`, when the next try is due ([Backoff](#backoff)). The library's timers' loop
(one loop on the `stateMachines` component's Batch Worker, which finds due
rows through the `by_state_kind_and_nextAt` index) sends `RETRY_DUE` then,
back to `sending`, whose `attempt` job schedules the try. The last
failure (the 12th) enters `gave_up`. And `sending` has a timer of its own: a try that
hasn't answered in 15 minutes (`STALLED_AFTER_MS`: its action died, and
Convex doesn't retry an action) gets `ATTEMPT_STALLED`, whose `attempt` job tries
again. Nothing else schedules or sweeps: there is no retry cron. An
attempt's answer for an email no longer `sending` (a late or repeated one)
is refused by the machine and changes nothing, and Resend's idempotency
key keeps a repeated try from sending twice.

A notification or a receipt goes the same way (a refused address there is
`rejected` and a to-do, without Sentry). The machine's `report` job logs
each failed try as `booking.email_retrying` (a warning, with the attempt,
the reason and the wait), and a final failure as `booking.email_not_sent`
(an error) or `booking.email_undeliverable` (a warning, for an address),
each with a `message`, e.g. "Booking K7QXMP: confirmation not sent
(attempt 3 of 12, trying again in 3 minutes): Resend rejected the message
(503): internal_server_error: Service unavailable." A refusal of our setup
(401/403, `config`) is final and logged at error level, like a bug of
ours. What is ours to fix is error level, and that is how it reaches Sentry: see
[Alerts](#alerts). Its
`markSent` job marks a sent confirmation or receipt on the booking
(`bookings.emails`). A confirmation that settles (delivered, or didn't
arrive, or isn't to be tried again by itself) logs
`booking.confirmation_settled` (its `logSettled` job) and tells its
booking's admin notice ([The booking's machines](#the-bookings-machines)),
which notifies the admins the first time.

##### Confirmation latency

Every confirmation that settles logs `booking.confirmation_settled` with
`latencyMs` (from booking to delivered, bounced, …: Resend's time for a
webhook's), `outcome` (the state: `delivered`, `bounced`, `rejected`,
`gave_up`, …), `attempts` and the reference; never an address. In Sentry
Logs (`personal-strongbysofie`, Explore → Logs): filter `message:booking.confirmation_settled`,
then visualize `p50(latencyMs)`, `p90(latencyMs)`, `p99(latencyMs)`, grouped by
`outcome`.

##### Alerts

Nothing throws to be noticed any more: a failed email is a structured
log line, and the error-level ones (`booking.email_not_sent`: a
refusal of our setup or a bug, or giving up; `email.webhook_silent`: an
email Resend took that no webhook said more about in 2 minutes, which in
production means the webhook may be broken) reach **Sentry Logs** through the
production log stream ([Deploy](#deploy-vercel)), with the reference,
which email, the attempt and Resend's reason as attributes. The one
mechanism for being told is a **Sentry Logs alert** in the
`personal-strongbysofie` project (Alerts → Create alert → Logs): level
`error`, message `booking.email_not_sent` or `email.webhook_silent`,
notify on any. (Previews have no log stream, and their webhook events are
the fake sender's.) A function that only throws to be reported would make a
Sentry issue of something that hadn't failed, and repeat the log line; the alert lives where the line already is. Preview backends have no
log stream: their lines stay in the Convex dashboard.

##### Backoff

`retryDelayMs` ([`src/emailDeliveries.ts`](src/emailDeliveries.ts), one
pure function) is exponential backoff with **full jitter**: after failed
try _n_ the wait is a random time between 0 and
`min(cap, base × 2^(n−1))` (`backoffCeilingMs`), so emails that failed
together (Resend down for everyone) don't all come back at the same
moment.

| Base  | Cap | Tries | Ceilings of the waits                          | Worst case in all |
| ----- | --- | ----- | ---------------------------------------------- | ----------------- |
| 1 min | 6 h | 12    | 1, 2, 4, 8, 16, 32, 64, 128, 256 min, 6 h, 6 h | 20½ hours         |

(`BACKOFF` and `EMAIL_MAX_ATTEMPTS` in
[`src/emailDeliveries.ts`](src/emailDeliveries.ts). With full jitter the
expected total is half that: about 10 hours of Resend trouble before
giving up.) Only `transient` failures are retried: 401/403 are final, as
in the Convex Resend component.

A 429 with `Retry-After` (seconds or a date, `retryAfterMs` in
[`emailSender.ts`](convex/emailSender.ts)) waits
`max(Retry-After, the jittered wait)`, up to that try's ceiling. So with
or without one, every try of an email stays well inside Resend's 24-hour
idempotency window (the tests assert the worst case is under 23 hours,
even with a day's `Retry-After` every time), and the key still guards a
retry after a timeout. The machine's `retryLater` effect
calls it with `Math.random()`.

In short (every state and event is in the [full diagram](#delivery-status)):

```mermaid
stateDiagram-v2
  direction LR
  [*] --> sending : EMAIL_REQUESTED (first attempt scheduled)
  sending --> accepted : ACCEPTED (Resend's id)
  sending --> retrying : SEND_ATTEMPT_FAILED [triesLeft]
  sending --> gave_up : SEND_ATTEMPT_FAILED (the 12th)
  sending --> rejected : SEND_ATTEMPT_REFUSED (an address, or our bug)
  sending --> sending : ATTEMPT_STALLED after 15 minutes
  retrying --> sending : RETRY_DUE at nextAt (jittered exponential backoff)
  accepted --> delivered : webhook events
  accepted --> trouble : bounced, complained, failed, suppressed
  state trouble {
    bounced
    complained
    failed
    suppressed
  }
  trouble --> trouble : ADMIN_MARKED_HANDLED (admin, once)
  gave_up --> gave_up : ADMIN_MARKED_HANDLED
  rejected --> rejected : ADMIN_MARKED_HANDLED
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
(finished) or 60 (never finished); `bookingEmails` keeps what admin
shows. Its own queue (`resend.sendEmail`) isn't used: it only sends in
batches after the answer, so it can't catch a mistyped address on the
form; it calls nothing back when a send fails or its retries run out,
and shows no attempt count, so neither a to-do nor "försöker igen (3/12)"
could be shown; its backoff is fixed at doubling from 30 seconds; and one
refused message fails its whole batch. So the component is only the
sending client's ledger and the webhook's checker; the lifecycle and the
retries are the machine's. Its test mode is off
(`testMode: false`): only production calls Resend. Elsewhere the fake
sender's sends are written in its ledger the same way, with their made-up
ids; their webhook events skip it (they need no signature check).

#### Delivery status

Each booking email gets a row in `bookingEmails`
([`emailDeliveries.ts`](convex/emailDeliveries.ts)): the booking, which
email (`confirmation`, `notification`, `receipt`, `free`), who it was for, and its
`state`, the `bookingEmail` machine's: a union with one member per status,
each holding only its own data, that only the machine writes (its
builders in [`machines.ts`](convex/machines.ts) refuse any other write).
Never the message itself. Every state has `attempts` and `at` (since
when); the rest is its own:

| Status                                          | Means                                                                                                                                                                                                                                | Its own data                                       |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------- |
| `sending`                                       | A try is being made; nothing heard from it yet                                                                                                                                                                                       | `staleAt` (the `ATTEMPT_STALLED` timer)            |
| `retrying`                                      | A try failed for a reason that may pass; the next is due at `nextAt` ("försöker igen (3/12)", with the reason)                                                                                                                       | `nextAt` (the `RETRY_DUE` timer), `lastProblem`    |
| `logged`                                        | A local backend printed it, before the [fake sender](#the-fake-sender); nothing was sent. No new email ends here                                                                                                                     | –                                                  |
| `rejected`                                      | Resend refused it for good: the address (`recipient`: the page offers another), or ours (`config`, `payload`: an admin tries it again, `ADMIN_RETRIED`); its booking stands                                                          | `failure`, `problem`, `handledAt`                  |
| `gave_up`                                       | All twelve tries failed: it was never sent                                                                                                                                                                                           | `lastProblem`, `handledAt`                         |
| `accepted`                                      | Resend took it and answered its id; nothing heard since. After 2 minutes with no webhook it is `silent`                                                                                                                              | `resendId`                                         |
| `sent`, `delivery_delayed`, `delivered`         | Resend's webhook events: on its way, retrying, in the recipient's mail server                                                                                                                                                        | `resendId`                                         |
| `bounced`, `complained`, `failed`, `suppressed` | It didn't arrive, or was marked as spam: Sofie should reach the person another way                                                                                                                                                   | `resendId`, `problem` (Resend's text), `handledAt` |
| `silent`                                        | Resend took it, and no webhook said more within 2 minutes (`WEBHOOK_SILENT` timer on `accepted` and `sent`, `quietAt`): sent, as far as anyone knows. A later event still moves it along. Logs `email.webhook_silent` at error level | `resendId`                                         |
| `replaced`                                      | The participant gave another address while it was being retried (its booking's `PARTICIPANT_CHANGED_EMAIL`); a new confirmation went there                                                                                           | –                                                  |
| `stopped`                                       | Its booking was cancelled while it was being tried (`BOOKING_CANCELLED`); nothing more is sent                                                                                                                                       | –                                                  |

**Resend's id lives in the states that have one.** It exists from
`accepted` on, so those states carry `resendId: string`, and the ones
before (or without) it carry none: no `null` to check. A webhook event
finds its email through an index on the field inside the union
(`by_state_resendId`, `["state.resendId"]`): Convex indexes a nested path,
and rows whose state has no `resendId` are simply not in that part of the
index. Likewise `by_state_kind_and_handledAt` lists the to-dos, and the two
timers' deadlines have the indexes the timers' loop needs.

Every step a row takes is kept in its history, in the `stateMachines`
component (`bookingEmail.listHistory`, `booking.listHistory`): the event,
from, to, and who sent it (`server`, `admin`, `participant`, a timer, or
the other machine's row), and a link the other machine ignored, with its
reason. It is kept 13 months (`machines.pruneOldHistory`, daily), so
the admin's activity log covers a year.

Admin shows each booking's emails on its page ("Bekräftelse: levererad",
"Kvitto: försöker igen (3/12)" with the last reason, "Bekräftelse:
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
  `200` and ignored; a body that isn't JSON `400`. An event about an id no
  email of ours has yet is parked (`parkedWebhookEvents`, `200`,
  `email.webhook_parked`): Resend can answer its webhook before the
  attempt records `ACCEPTED`, or for an attempt we recorded as timed out
  that it did take (the retry, under the same key, gets the same id).
  When an attempt records that id, its parked events are replayed to its
  machine, oldest first (`email.webhook_replayed`). Ones no email claims
  (password resets, other deployments) go after 48 hours.
- **Idempotent, and out-of-order safe:** each event goes to the email's
  machine (`emailDeliveries.recordEvent`), which refuses what isn't news,
  and a refused event changes nothing (the webhook still answers `200`;
  `changed: false` in the log). An event the state doesn't take is
  `NOT_ACCEPTED`: a `sent` or `delivery_delayed` after `delivered`, a
  `sent` after `delivery_delayed`, anything good after a problem. A move
  between states equally far along (one problem to another, the same
  event again) needs the event to be newer than the state (the `newer`
  guard, else `GUARD_BLOCKED`); `accepted` → `sent` doesn't, as Resend's
  clock and ours differ. So a repeated event
  changes nothing and a bounce stays a bounce unless a later complaint
  comes. `ADMIN_MARKED_HANDLED` is only taken by an email that didn't arrive, and
  once (`notHandled`); a newer problem keeps it handled, and keeps the
  earlier explanation when it brings none.
  [`bookingEmailMachine.test.ts`](convex/bookingEmailMachine.test.ts)
  checks every state against every event, and the webhook's moves against
  the rule from before the machine.
- Logs carry the event type, Resend's id, the reference and which email,
  never an address, the subject or Resend's text: `email.webhook_event`,
  or `booking.email_not_delivered` as an error for a problem;
  `email.webhook_refused` with the reason for a refused request, at most
  once a minute per reason, with how many there were (`refusals`).

<details>
<summary>The full <code>bookingEmail</code> diagram, drawn from the machine's rules</summary>

[`drawStateDiagram`](https://www.convex.dev/components/state-machines)
draws it from the same rules the code runs;
[`bookingEmailMachine.test.ts`](convex/bookingEmailMachine.test.ts) fails
when this copy is out of date.

```mermaid
stateDiagram-v2
  direction LR
  state "sending" as sending
  sending : at, attempts, staleAt
  note right of sending
An attempt is being made; nothing heard
from it yet.
  end note
  state "retrying" as retrying
  retrying : at, attempts, lastProblem, nextAt
  note right of retrying
An attempt failed for a reason that may
pass; "försöker igen (3/12)" until the
next.
  end note
  state "logged" as logged
  logged : at, attempts
  note right of logged
A local backend printed it; nothing was
sent, and no webhook will name it.
  end note
  state "rejected" as rejected
  rejected : at, attempts, handledAt, failure, problem
  note right of rejected
Resend refused it for good: an address
(a to-do), or a bug of ours (a to-do and
an error-level log line). No webhook
names it.
  end note
  state "gave_up" as gave_up
  gave_up : at, attempts, handledAt, lastProblem
  note right of gave_up
Every one of its 12 attempts failed: it
was never sent. A to-do on /admin, and
an error-level log line.
  end note
  state "accepted" as accepted
  accepted : at, attempts, resendId, quietAt
  note right of accepted
Resend took it and answered its id;
waiting for a webhook to say more.
  end note
  state "sent" as sent
  sent : at, attempts, resendId, quietAt
  note right of sent
Resend sent it on.
  end note
  state "silent" as silent
  silent : at, attempts, resendId
  note right of silent
Resend took it, and no webhook said more
in 2 minutes (a broken one in
production, or a +silent test address):
sent, as far as anyone knows. A later
event still moves it along.
  end note
  state "delivery_delayed" as delivery_delayed
  delivery_delayed : at, attempts, resendId
  note right of delivery_delayed
Resend is retrying. Ignores a late sent.
  end note
  state "delivered" as delivered
  delivered : at, attempts, resendId
  note right of delivered
In the recipient's mail server. Ignores
a late sent or delivery_delayed.
  end note
  state "bounced" as bounced
  bounced : at, attempts, resendId, handledAt, problem
  note right of bounced
The recipient's server refused it. Sofie
should reach them another way.
  end note
  state "complained" as complained
  complained : at, attempts, resendId, handledAt, problem
  note right of complained
The recipient marked it as spam.
  end note
  state "failed" as failed
  failed : at, attempts, resendId, handledAt, problem
  note right of failed
Resend couldn't send it.
  end note
  state "suppressed" as suppressed
  suppressed : at, attempts, resendId, handledAt, problem
  note right of suppressed
Resend didn't send it: the address is on
its suppression list.
  end note
  state "replaced" as replaced
  replaced : at, attempts
  note right of replaced
The participant gave another address
before it arrived; a new confirmation
went there instead.
  end note
  state "stopped" as stopped
  stopped : at, attempts
  note right of stopped
Its booking was cancelled while it was
being tried: nothing more is sent.
  end note
  [*] --> sending : CONFIRMATION_REQUESTED from booking / begin, starts job attempt
  [*] --> sending : EMAIL_REQUESTED (server) / begin, starts job attempt
  [*] --> sending : FREE_REQUESTED from booking / begin, starts job attempt
  [*] --> sending : RECEIPT_REQUESTED from booking / begin, starts job attempt
  sending --> accepted : ACCEPTED(resendId) (server) / accept, starts job markSent
  sending --> logged : LOGGED (server) / log, sends CONFIRMATION_SETTLED to adminNotice (ignore), starts job markSent, starts job logSettled
  sending --> retrying : SEND_ATTEMPT_FAILED(reason, retryAfterMs) (server) [1. triesLeft] / retryLater, starts job report
  sending --> gave_up : SEND_ATTEMPT_FAILED(reason, retryAfterMs) (server) [else] / giveUp, sends CONFIRMATION_SETTLED to adminNotice (ignore), starts job report, starts job logSettled
  sending --> rejected : SEND_ATTEMPT_REFUSED(failure, reason) (server) / reject, sends CONFIRMATION_SETTLED to adminNotice (ignore), starts job report, starts job logSettled
  sending --> sending : ATTEMPT_STALLED after 15 minutes, starts job attempt
  sending --> stopped : BOOKING_CANCELLED from booking / stop
  retrying --> stopped : BOOKING_CANCELLED from booking / stop
  retrying --> replaced : REPLACED from booking / replace
  retrying --> sending : RETRY_DUE at nextAt / tryAgain, starts job attempt
  rejected --> rejected : ADMIN_MARKED_HANDLED (admin) [notHandled] / markHandled
  rejected --> sending : ADMIN_RETRIED (admin) [retryable] / retryFresh, starts job attempt
  rejected --> rejected : REPLACED from booking / replacedHandled
  gave_up --> gave_up : ADMIN_MARKED_HANDLED (admin) [notHandled] / markHandled
  gave_up --> sending : ADMIN_RETRIED (admin) / retryFresh, starts job attempt
  gave_up --> gave_up : REPLACED from booking / replacedHandled
  accepted --> bounced : BOUNCED(at, problem) (server) / bounced, sends CONFIRMATION_SETTLED to adminNotice (ignore), starts job logSettled
  accepted --> complained : COMPLAINED(at, problem) (server) / complained, sends CONFIRMATION_SETTLED to adminNotice (ignore), starts job logSettled
  accepted --> failed : FAILED(at, problem) (server) / failed, sends CONFIRMATION_SETTLED to adminNotice (ignore), starts job logSettled
  accepted --> suppressed : SUPPRESSED(at, problem) (server) / suppressed, sends CONFIRMATION_SETTLED to adminNotice (ignore), starts job logSettled
  accepted --> delivered : DELIVERED(at, problem) (server) / delivered, sends CONFIRMATION_SETTLED to adminNotice (ignore), starts job logSettled
  accepted --> delivery_delayed : DELIVERY_DELAYED(at, problem) (server) / delayed
  accepted --> sent : SENT(at, problem) (server) / sent
  accepted --> silent : WEBHOOK_SILENT after 2 minutes / silent, starts job reportSilent
  sent --> silent : WEBHOOK_SILENT after 2 minutes / silent, starts job reportSilent
  sent --> bounced : BOUNCED(at, problem) (server) / bounced, sends CONFIRMATION_SETTLED to adminNotice (ignore), starts job logSettled
  sent --> complained : COMPLAINED(at, problem) (server) / complained, sends CONFIRMATION_SETTLED to adminNotice (ignore), starts job logSettled
  sent --> failed : FAILED(at, problem) (server) / failed, sends CONFIRMATION_SETTLED to adminNotice (ignore), starts job logSettled
  sent --> suppressed : SUPPRESSED(at, problem) (server) / suppressed, sends CONFIRMATION_SETTLED to adminNotice (ignore), starts job logSettled
  sent --> delivered : DELIVERED(at, problem) (server) / delivered, sends CONFIRMATION_SETTLED to adminNotice (ignore), starts job logSettled
  sent --> delivery_delayed : DELIVERY_DELAYED(at, problem) (server) / delayed
  sent --> sent : SENT(at, problem) (server) [newer] / sent
  silent --> bounced : BOUNCED(at, problem) (server) / bounced, sends CONFIRMATION_SETTLED to adminNotice (ignore), starts job logSettled
  silent --> complained : COMPLAINED(at, problem) (server) / complained, sends CONFIRMATION_SETTLED to adminNotice (ignore), starts job logSettled
  silent --> failed : FAILED(at, problem) (server) / failed, sends CONFIRMATION_SETTLED to adminNotice (ignore), starts job logSettled
  silent --> suppressed : SUPPRESSED(at, problem) (server) / suppressed, sends CONFIRMATION_SETTLED to adminNotice (ignore), starts job logSettled
  silent --> delivered : DELIVERED(at, problem) (server) / delivered, sends CONFIRMATION_SETTLED to adminNotice (ignore), starts job logSettled
  silent --> delivery_delayed : DELIVERY_DELAYED(at, problem) (server) / delayed
  delivery_delayed --> bounced : BOUNCED(at, problem) (server) / bounced, sends CONFIRMATION_SETTLED to adminNotice (ignore), starts job logSettled
  delivery_delayed --> complained : COMPLAINED(at, problem) (server) / complained, sends CONFIRMATION_SETTLED to adminNotice (ignore), starts job logSettled
  delivery_delayed --> failed : FAILED(at, problem) (server) / failed, sends CONFIRMATION_SETTLED to adminNotice (ignore), starts job logSettled
  delivery_delayed --> suppressed : SUPPRESSED(at, problem) (server) / suppressed, sends CONFIRMATION_SETTLED to adminNotice (ignore), starts job logSettled
  delivery_delayed --> delivered : DELIVERED(at, problem) (server) / delivered, sends CONFIRMATION_SETTLED to adminNotice (ignore), starts job logSettled
  delivery_delayed --> delivery_delayed : DELIVERY_DELAYED(at, problem) (server) [newer] / delayed
  delivered --> bounced : BOUNCED(at, problem) (server) / bounced, sends CONFIRMATION_SETTLED to adminNotice (ignore), starts job logSettled
  delivered --> complained : COMPLAINED(at, problem) (server) / complained, sends CONFIRMATION_SETTLED to adminNotice (ignore), starts job logSettled
  delivered --> failed : FAILED(at, problem) (server) / failed, sends CONFIRMATION_SETTLED to adminNotice (ignore), starts job logSettled
  delivered --> suppressed : SUPPRESSED(at, problem) (server) / suppressed, sends CONFIRMATION_SETTLED to adminNotice (ignore), starts job logSettled
  delivered --> delivered : DELIVERED(at, problem) (server) [newer] / delivered
  bounced --> bounced : BOUNCED(at, problem) (server) [newer] / bounced
  bounced --> complained : COMPLAINED(at, problem) (server) [newer] / complained
  bounced --> failed : FAILED(at, problem) (server) [newer] / failed
  bounced --> suppressed : SUPPRESSED(at, problem) (server) [newer] / suppressed
  bounced --> bounced : ADMIN_MARKED_HANDLED (admin) [notHandled] / markHandled
  bounced --> bounced : REPLACED from booking / replacedHandled
  complained --> bounced : BOUNCED(at, problem) (server) [newer] / bounced
  complained --> complained : COMPLAINED(at, problem) (server) [newer] / complained
  complained --> failed : FAILED(at, problem) (server) [newer] / failed
  complained --> suppressed : SUPPRESSED(at, problem) (server) [newer] / suppressed
  complained --> complained : ADMIN_MARKED_HANDLED (admin) [notHandled] / markHandled
  complained --> complained : REPLACED from booking / replacedHandled
  failed --> bounced : BOUNCED(at, problem) (server) [newer] / bounced
  failed --> complained : COMPLAINED(at, problem) (server) [newer] / complained
  failed --> failed : FAILED(at, problem) (server) [newer] / failed
  failed --> suppressed : SUPPRESSED(at, problem) (server) [newer] / suppressed
  failed --> failed : ADMIN_MARKED_HANDLED (admin) [notHandled] / markHandled
  failed --> failed : REPLACED from booking / replacedHandled
  suppressed --> bounced : BOUNCED(at, problem) (server) [newer] / bounced
  suppressed --> complained : COMPLAINED(at, problem) (server) [newer] / complained
  suppressed --> failed : FAILED(at, problem) (server) [newer] / failed
  suppressed --> suppressed : SUPPRESSED(at, problem) (server) [newer] / suppressed
  suppressed --> suppressed : ADMIN_MARKED_HANDLED (admin) [notHandled] / markHandled
  suppressed --> suppressed : REPLACED from booking / replacedHandled
  logged --> [*]
  replaced --> [*]
  stopped --> [*]
```

</details>

**Test emails.** `emailPreview.sendTest({ email, variant, locale, vat })`
(admins only, `Not authenticated` / `Not authorized` otherwise) renders one
of [`emailPreviews.ts`](src/emailPreviews.ts)'s made-up emails, the same
ones the admin's email preview shows, and sends it to **the signed-in
admin's own address**: it takes no address. It goes through
`deliverEmail`, so only production sends it; a preview or a local backend
logs it (the fake sender, which plays out no webhook events for it: no
row follows a test email). Answers `{ to }`.

#### The fake sender

**Previews and local backends never talk to Resend, and never have its
key.** Previews (`VERCEL_ENV=preview`) and backends marked
`EMAIL_SENDER=fake` (local dev) send through
[`fakeEmailSender.ts`](convex/fakeEmailSender.ts), behind the same
`EmailSender` port: it logs the message (`email.fake_delivery`, with links
on their own lines), answers a made-up Resend id (`fake_<uuid>`), and
schedules (`ctx.scheduler.runAfter`) the webhook events Resend would send
for it into `resendWebhook.receiveFakeEvent`: the path a genuine webhook
event takes after its signature is checked (`emailDeliveries.recordEvent`,
then the same log lines). So the machine, `/admin` and the booking's page
can't tell a fake email from a real one: it goes `accepted`, `sent`,
`delivered`, bounces, … and a bounce is a to-do with the page offering
another address, exactly as in production. A password reset or a test
email gets no events (no row follows them). A repeated send under one
idempotency key answers the same `fake_` id, as Resend does. The Resend
component's ledger rows for fake emails stay `sent` (their events skip
it) until its 60-day cleanup of unfinished emails; nothing reads them.

Only on a positive signal: a Vercel preview (`VERCEL_ENV=preview`), or a
backend not on Vercel marked `EMAIL_SENDER=fake` (local backends, set by
[`localDevEnv.ts`](src/localDevEnv.ts), and the tests). Anything else,
production and a deployment missing `VERCEL_ENV` included, sends through
Resend, and without `RESEND_API_KEY` every send is refused as a setup
error (`config`), so a misconfigured production fails loudly instead of
showing fake deliveries.

**Previews log every email in full**, the address and the booking's link
(its token) included, in the deployment's Convex logs
(`email.fake_delivery`), as local backends do in the terminal. Previews
have no log stream, so nothing of it reaches Sentry; it stays in the
Convex dashboard. But a preview is a public URL: a real visitor who books
there has their email, with its address and booking link, logged in full
too. Previews are meant for demo data; don't point real people at one.

What happens follows the recipient's address. The cases live in one list,
[`src/testAddresses.ts`](src/testAddresses.ts), which the web app's
test-address picker reads too:

| Address                                    | What happens                                                                                                                                       |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| any other address (`delivered@resend.dev`) | `sent` after 1 s, `delivered` after 3 s                                                                                                            |
| `bounced@resend.dev`                       | `sent`, then `bounced` after 4 s, with a reason                                                                                                    |
| `complained@resend.dev`                    | `sent`, `delivered`, then `complained` after 6 s                                                                                                   |
| `suppressed@resend.dev`                    | `suppressed` after 1 s (no `sent`: Resend sends nothing to an address on its suppression list); the page asks for another address                  |
| a `+delay` label                           | `sent`, `delivery_delayed` after 3 s, `delivered` after 20 s                                                                                       |
| a `+reject` label                          | refused at once as Resend refuses an address (422 about `to`): `rejected`, a `recipient` failure; the page asks for another address                |
| a `+flaky` label                           | the first try times out (`transient`, retried), the retry goes and is delivered. Only an email that is retried: a password reset with it just goes |
| a `+silent` label                          | taken, then no events: `silent` after 2 minutes                                                                                                    |

An address is `<base>[+<label>…]@<domain>`. A label counts anywhere after
the first `+`, on any domain (`anna+delay@example.com`); `bounced`,
`complained` and `suppressed` count as the base on `resend.dev`, with any labels
(`bounced+k3f9@resend.dev`); a label wins over a base. With several case
labels the list's order decides, not where they stand in the address:
`anna+reject+delay@example.com` is delayed (`delay` comes before
`reject` in the list). The web app's
picker (under the booking form's email field, and the booking page's
"fix the address" field, on `vite dev` and previews) fills in a case's
address with a unique four-character label, e.g.
`delivered+delay+k3f9@resend.dev`, so one test booking after another
stays under the per-address [rate limit](#rate-limits); no case's own
label is four characters, so it never changes the case. `+flaky` knows the
first try from the attempt number the machine hands each try
(`emailDeliveries.pending`'s `attempt`), not from any state of its own.
[`fakeEmailSender.test.ts`](convex/fakeEmailSender.test.ts) plays every
case on a fake clock.

## Receipts

A paid booking gets a receipt from us, in an email of its own. The
participant gets no PDF and no receipt page: the email is the receipt, as
HTML (one plain table, inline styles, dark on white, so it prints) and as
plain text. It works for friskvårdsbidrag, and the email says so. Sofie
downloads the same receipts as PDFs at `/admin`
([web](../web/README.md#admin)), which the browser makes from
`receipts.printable`.

**What it says:** the receipt number, the receipt date, the seller (name,
address, organisation number, her VAT number when she charges VAT,
"Godkänd för F-skatt"), the buyer's name, what
was bought (course type and title, start date, weeks, the chosen days and
times, the number of sessions; for a single class its date instead), the
amount, the VAT in it (rate, VAT and the amount without it) or "Ingen moms
debiteras", the payment date and method, and the booking reference.

**The number** is `<year>-<sequence>`, e.g. `2027-001`: one series per
year, at least three digits, the way Sofie numbers the receipts she writes
by hand. The year is `paidOn`'s. Receipts issued before keep their
`SBS-2027-0001`. The `receiptCounters` table holds one row per year with
the next sequence, which "Markera som betald" fills in. Sofie may type
another (`74` the first time, to carry on from her own); `markPaid` refuses
a number a receipt already has (`RECEIPT_NUMBER_TAKEN`, through the
`by_state_receipt_number` index on the paid bookings' receipts) and sets the
next to after the one taken, never back. The check, the counter and the
booking's patch are one mutation, and Convex mutations are serializable
transactions, so two receipts never share a number and a number is only
taken by a booking that becomes paid.

**The fixed copy.** The `paid` state's `receipt` (`StoredReceipt` in
[`receipts.ts`](src/receipts.ts)) stores everything the
receipt prints: number, `kind`, `issuedAt`, the seller as she was, the
buyer's name, the payment (`method`, `paidOn`), the item (course kind and
title in both languages, start date, weeks, sessions, sessions per week,
session count), the amount, the VAT and the booking reference. The email is
built from that copy, so editing the course or the seller details later
never changes a receipt that was issued. Nothing edits it.

**VAT** is included in the price: `amount × rate / (100 + rate)`, rounded to
the öre (93,40 kr of 1 650 kr at 6%). Whether any is charged is the seller's
`vat` setting, copied onto the receipt when it is issued. A registered
seller's receipt also has a "Momsreg.nr" / "VAT number" row under the
organisation number: `SE`, its ten digits and `01` (`vatNumber` in
[`seller.ts`](src/seller.ts); `SE556677889901` for `556677-8899`, a sole
trader's from her personnummer the same way), derived from the copy, so it
needs no setting of its own.

**The booking emails say the same about the price.** The confirmation's
"Pris" and the admins' notification's "Belopp" have the course pages' line
under the amount: "Inkl. 6% moms" / "Incl. 6% VAT" when the seller is
registered, "Ingen moms tillkommer" / "No VAT added" when not, nothing
until the seller details are saved (`bookings.bookingEmailContext`'s
`vat`, read when the email is written).

**Let in for free** (`letInFree`) issues no receipt: a free place isn't a
sale, so the series stays one of real payments. The participant gets the
"you're in, on me" email instead (`free`), and `receipts.printable` refuses
the booking like any other without a receipt.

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

## Admin calendar

Each admin subscribes to a calendar of every class at their own
`<site>/calendar/admin/<token>.ics`, which the web app serves
([web](../web/README.md#the-admins-calendar-of-every-class)). A calendar app
can't sign in, so the token is the key: 32 random bytes as base64url (43
characters), one per admin in the `calendarFeeds` table (`profileId`,
`token`, `createdAt`), kept as it is because the admin is shown the
address. Every admin's feed shows the same courses; the token only says
whose address it is, so one admin's new link leaves the others' working.
A token whose profile is an admin's no longer (`userProfiles.isAdmin`
unset) answers nothing, like an unknown one, and works again if they are
made an admin again.

- `calendarFeed.getToken({})` → `{ token: string | null, visitedAt: number | null } | null`:
  admins only (`null` for anyone else), their own token, `token: null`
  until they make one; `visitedAt` is when a calendar app first fetched
  that address, `null` until one has. `/admin` lists a to-do for that
  admin while it is `null`.
- `calendarFeed.markVisited({ token })` → `null` (no sign-in: the token is
  the key): the web app calls it each time it serves the feed. Only the
  first fetch of an admin's current token writes (one `calendarFeedVisits`
  row: `token`, `visitedAt`), so a calendar polling the feed writes
  nothing after that; any other token is ignored. A separate table, not a
  field on `calendarFeeds`, since a row is made before anything has
  fetched it and fields are never optional.
- `calendarFeed.rotate({})` → the caller's new token (admins;
  `Not authenticated` / `Not authorized` otherwise): their first, or one
  replacing their old one, whose address stops working at once; other
  admins' are left alone. The old token's visit is deleted, so the new
  address counts as never fetched.
- `calendarFeed.courses({ token })` → `Array<{ id, title, status, startDate,
  weeks, venue, spotsPerSession, sessions: Array<{ id, weekday, startTime,
  endTime, note, booked }> }> | null` (no sign-in: the token is the key):
  every live course, drafts included (marked so in the feed; no CDN keeps
  this feed, so a draft's writes need no purge), whose last class is within
  the feed's six months back (`calendarFeedEarliestDate` in
  [`src/calendarFeed.ts`](src/calendarFeed.ts); older courses' bookings
  aren't read), earliest start first, each session day with how many
  bookings hold a place on it (`reserved` or `paid`,
  [The booking's machines](#the-bookings-machines)), counted as the places
  left are (`spotHoldingBookings`). **Counts only**: nothing about who.
  `null` for any other token, or one whose admin is an admin no longer;
  one without a token's shape is never looked up.

The demo admin seed (`seed:seedDemoAdmin`) makes the demo admin a token
when it has none, so local backends and previews have an address to try;
a preview reset keeps every admin's (like API keys), so a subscription to
a preview survives a push. It makes no visit, so a fresh local backend or preview shows the
"Lägg in kalendern i din telefon 📅" to-do until something fetches the
feed; the reset keeps `calendarFeedVisits` along with the tokens.

## Personal data

The seller's **organisation number** (a sole trader's is her personnummer)
and each booking's page token are encrypted before they are stored, so
nobody can read them in the Convex dashboard, in an export or in a backup.
A participant's personnummer and postal address are neither asked for nor
kept: a receipt, for friskvårdsbidrag too, needs only the buyer's name.
The name, email and health text are stored as they are.

| Value                        | Stored as                                                              | Read by                                                                                                           |
| ---------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Seller's organisation number | `settings.seller.organisationNumberEncrypted`                          | `settings.getSeller` (admins)                                                                                     |
| Its copy on each receipt     | `bookings.state.receipt.seller.organisationNumberEncrypted` (paid)     | `openReceipt` in `receipts.ts`: to print the receipt email, and the PDF an admin downloads (`receipts.printable`) |
| A booking's page token       | `bookings.accessTokenEncrypted` (and its SHA-256 as `accessTokenHash`) | `bookingEmail.ts`, to link the page in the participant's emails                                                   |

**How** ([`personalDataCrypto.ts`](src/personalDataCrypto.ts)): AES-256-GCM
through WebCrypto. Each value gets a fresh random 96-bit IV, and GCM's tag
makes a changed or truncated value fail to open. The stored text is
`v1.<iv>.<ciphertext and tag>`, both base64url; the version names the scheme
and the key, so a later key or scheme can be added as `v2` while `v1` values
still open. The same value sealed twice gives different text, so two
sealed values can't be matched in the dashboard either.

Resend's webhook bodies are read for the email's id, the event, its time
and Resend's bounce or failure text, and nothing else is kept (not the
addresses or the subject); `bookingEmails.to` repeats the address the
booking already has.

The plaintext exists only inside the function that needs it. It is never an
argument of a scheduled function (those show in the dashboard), never in an
email other than the organisation number on a receipt, never logged, and
never in an error.

The organisation number also reaches a signed-in admin's browser: in the
seller settings, and on the receipts she downloads as PDF. The PDF is made
there and saved on her device; the site keeps no copy.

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
longer open: `settings.getSeller` then answers an empty `organisationNumber`
(save it again), and the emails of bookings made before fail (their receipt,
and the link to their page); each logs
`personal_data.unreadable` with the field's name. Putting the old key back
restores them. The same happens to a preview's existing data if a Preview
key is added to the Vercel project later.

The development key protects nothing (this repo is public), which is fine
for demo data. A preview where real details are typed should get its own
Preview key first.

## Demo data

Local backends and previews are seeded so every feature has something to
show; production never is, and each seed refuses to run there. All of it is
made up ([`demoData.ts`](src/demoData.ts)), the emails at example.com.

| Function                      | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Safe to run again because                                                                             |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `seed:seedPlaceholderCourses` | Inserts `DEMO_COURSES`: the three placeholder courses (an open mammaträning, an open tjejträning, a full mammaträning), each with `spotsPerSession`, a single class (`weeks: 1`, one session) and a tjejträning round to come that is already marked full                                                                                                                                                                                                               | It does nothing once any course exists, deleted ones included                                         |
| `seed:seedDemoBookings`       | Saves the demo seller details (VAT-registered at 6%, so course pages show "Inkl. 6% moms" and receipts carry the VAT; bankgiro `000-0000` and a fiction-range Swish mobile), so "mark as paid" issues a receipt straight away, and inserts 21 bookings: 11 paid, receipts `2026-062`–`072` (next 73), 1 let in for free (Lova Testberg, no receipt), 8 unpaid, 1 cancelled. The autumn mammaträning is full on both days; the spring one has one place left on Tuesdays | It only saves the seller when none is saved, and only inserts bookings into an empty `bookings` table |
| `seed:seedDemoAdmin`          | The [demo admin](#demo-admin), and its [admin calendar](#admin-calendar) token when it has none                                                                                                                                                                                                                                                                                                                                                                         | It keeps an existing account                                                                          |

The 2026 receipt series starts at 62 (`DEMO_RECEIPTS_BY_HAND`), as if the
demo seller had written 61 receipts by hand, as Sofie has.

Seeded bookings send no email, but each has its emails recorded as
delivered (a paid one's receipt too), except Petra's confirmation, which
bounced, Vera's, which is delayed, and Saga's, which Resend is still
being asked to take ("försöker igen (3/12)"; its `RETRY_DUE` timer is set at
the end of time, so it is never actually tried again; her booking's page
shows the progress and "Din plats är reserverad"). The seed writes each state straight
into its row, round the machine (nothing was sent), and the history those
steps would have left ([Activity](#activity)), so the admin has a bounce, a
delay and a retry to show (`DEMO_CONFIRMATION_TROUBLE`). **On previews** `configure:vercel`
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

Each admin gets [the email about each new booking](#bookings) until they
turn it off for themselves at `/admin/settings` (`admins.getNotifications`
/ `admins.setNotifications`).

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
mutation, and `isAdminCaller` every admin query. Both require the Better
Auth session the caller's Convex JWT was signed for to still exist, be
unexpired and be the caller's, so a password reset or change cuts off a
JWT signed before it at once rather than when it expires. Sign-up is open but nothing public links to it; participants may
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

- Local backends never send email and need no Resend key (`pnpm dev`
  removes the old `RESEND_API_KEY=placeholder` from a backend set up
  before the fake sender, and sets `EMAIL_SENDER=fake`): every email
  goes through the [fake sender](#the-fake-sender), logged in the `pnpm
  dev` output (`email.fake_delivery`), with links on their own lines, and
  its delivery played out by the recipient's address.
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
  `PERSONAL_DATA_KEY` and, on production only, `RESEND_API_KEY` and (when
  the Vercel project has it) `RESEND_WEBHOOK_SECRET` from the Vercel
  project, plus `SITE_URL` and `VERCEL_ENV` from the deployment. `SITE_URL`
  (and the web build's `VITE_SITE_URL`) is `PRODUCTION_SITE_URL` on
  production, `LIVE_PREVIEW_SITE_URL` on the
  [live preview](../README.md#live-preview) and the branch URL on any other
  preview ([`src/site.ts`](src/site.ts)). On every deployment, production
  included, it then runs `participantCleanup:removeFromBookings`
  ([Schema changes](#schema-changes)). On
  previews it then removes `RESEND_API_KEY` and `RESEND_WEBHOOK_SECRET`
  from the deployment (`convex env remove`, a no-op when absent), for a
  preview deployed before the fake sender, and empties
  the demo data ([`demoReset.ts`](convex/demoReset.ts): every table but the
  accounts, and never on production) and runs the three
  [demo data](#demo-data) seeds again, so each push shows the seed its own
  code has, not what an earlier push or a visitor left behind.
- Every variable in [`vercelEnv.ts`](scripts/vercelEnv.ts) is required: a
  missing one fails `deploy:vercel` before anything is pushed. The
  exceptions: `PERSONAL_DATA_KEY` on previews, which falls back to the
  development key (see [Personal data](#personal-data)); production must
  have its own. `RESEND_API_KEY` and `RESEND_WEBHOOK_SECRET` are
  production's alone (`PRODUCTION_ONLY_ENV`): a preview build never reads
  them, even when the Vercel project has them for Preview, and needs
  neither. And `RESEND_WEBHOOK_SECRET` is optional: without it
  production's webhook endpoint answers `503` and statuses stay
  `accepted`.
- **Where the Resend key lives:** only in the Vercel project's Production
  variables, and from there on the production Convex deployment. Code
  can't reach two places that may still hold it for previews: a
  `RESEND_API_KEY` (or `RESEND_WEBHOOK_SECRET`) on Vercel for **Preview**,
  which the build now ignores (delete it in Vercel → Settings →
  Environment Variables), and Convex's **default environment variables
  for preview deployments** (Convex dashboard → project settings), which
  every new preview deployment starts with until `configure:vercel`
  removes them (remove the Resend ones there).
- **Resend's webhook**, production's only, made and kept right by
  [`setupResendWebhook.ts`](scripts/setupResendWebhook.ts) (safe to run
  again):

  ```sh
  RESEND_ADMIN_API_KEY=… VERCEL_TOKEN=… VERCEL_TEAM_ID=team_… VERCEL_PROJECT_ID=prj_… \
    pnpm setup:resend-webhook --site-url https://<prod>.convex.site
  ```

  It finds the webhook by its endpoint,
  `<site-url>/resend/webhook?target=production` (the backend ignores the
  query), creates it or updates its URL, events and status, reads its
  signing secret and upserts it on Vercel as `RESEND_WEBHOOK_SECRET`
  (Sensitive) for Production only; the next production deploy's
  `configure:vercel` copies it to Convex. Nothing secret is printed.
  `RESEND_ADMIN_API_KEY` must be a full-access key (the sending key in
  `RESEND_API_KEY` can't manage webhooks); `VERCEL_TOKEN` needs access to
  the project.

  **Resend's plan allows one webhook endpoint**, and production has it.
  Previews need none: they never send through Resend, and the
  [fake sender](#the-fake-sender) plays their webhook events.

  Clicking it in Resend works too: Webhooks → Add webhook, the endpoint
  above, the seven `email.*` events [Delivery status](#delivery-status)
  records; then copy its signing secret into the Vercel variable.

- Preview backends never send through Resend (see [Emails](#emails)):
  the [fake sender](#the-fake-sender) logs each message, with `[Preview]`
  in the subject and sender name.
- **Resend's sending domain** must be verified in the Resend account that
  owns `RESEND_API_KEY`: the DKIM TXT (`resend._domainkey`) and the `send`
  subdomain's MX and SPF TXT from Resend → Domains, at the DNS host
  (one.com). Until it is, Resend refuses every message with `403`, which
  is final ([Sending and retrying](#sending-and-retrying)): each booking
  email is `rejected`, a to-do on `/admin`, and an error-level log line
  with `Resend rejected the message (403): <Resend's reason>`
  ([Alerts](#alerts)). Verify the domain before taking bookings.
- **Sentry:** Convex reports every uncaught function error, a thrown
  `ConvexError` too (a booking email that failed for a reason of ours is
  a log line instead, [Alerts](#alerts)),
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

**The participant's personnummer and address.** The booking form no longer
asks for a personnummer or a postal address, and nothing writes or reads
them, but bookings made while it did hold them, as
`participant.personalNumberEncrypted` (sealed) and `participant.address`.
Convex refuses a deploy whose schema stored rows don't fit, so both fields
are optional in the table (`storedParticipantValidator` in
[`bookingValidators.ts`](convex/bookingValidators.ts)) until no row has
them. [`participantCleanup.ts`](convex/participantCleanup.ts)
(`removeFromBookings`, one transaction, safe to run again) deletes both
from every booking. `configure:vercel` runs it on every deploy, production
included, right after setting the env, and the build log says how many
bookings it cleared ("Removed the personnummer and address from 3
bookings", or "No booking has a personnummer or address").

Pages loaded before the change keep working while they are open:

- `bookings.start` still takes a `participant.personalNumber` and a
  `participant.address` (optional, ignored, never stored).
- `listForCourse` answers `personalNumber: null`, which an old admin card
  shows as "can't be read", and an empty `address` (`""` for each part),
  which it shows as blank lines and puts in its CSV as empty cells.
  Without them, it throws.
- `bookings.personalData` answers `[]`, so an old bookings page's CSV
  export gives every booking empty address cells.

**Then a PR drops both fields from the schema**, the compat above,
`personalData`, and the cleanup with its test and its `configure:vercel`
step. Merge it only once a production deploy of the cleanup has
succeeded, never in the same merge-queue batch. Every other backend must
be clean too: a preview runs the cleanup on its next deploy, and a local
backend seeded before this change needs `pnpm reset-dev` (then
`pnpm dev`), or
`CONVEX_AGENT_MODE=anonymous pnpm exec convex run participantCleanup:removeFromBookings`
while `pnpm dev` runs. A deploy that still finds either field is refused
by Convex: production keeps running the code it had, but a preview is
recreated, which wipes its accounts, API keys and calendar tokens.

Once the cleanup has run, reverting the change that stopped asking for
them needs a fix forward: the old schema requires
`personalNumberEncrypted` and `address`, which no row has any more, so
Convex refuses it.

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
