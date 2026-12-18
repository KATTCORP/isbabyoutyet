# `@strongbysofie/backend`

Convex backend for [Strong by Sofie](../README.md): Better Auth (email +
password, password reset by email), user profiles with an admin flag, the
courses the site shows, bookings of them, paid with Swish to be confirmed,
and the receipt each paid booking gets.

The auth layout is ported from [Marvetta](../../marvetta/README.md), which
copied it from [Is Baby Out Yet?](../../isbabyoutyet/backend/README.md).
Before writing Convex code, read `node_modules/convex/docs/what-to-use-when.md`
(docs that match the installed version; this backend doesn't install AI files,
`aiFiles` is off in `convex.json`).

| Path                                                                                                                                                                                                                                                                                                                                                                                                               | What                                                                                                                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [`convex/auth.ts`](convex/auth.ts)                                                                                                                                                                                                                                                                                                                                                                                 | Better Auth: email + password, reset email, rate limits, profile bootstrap after sign-up / sign-in                                                                                                                                                           |
| [`convex/emailSender.ts`](convex/emailSender.ts), [`convex/authEmail.ts`](convex/authEmail.ts)                                                                                                                                                                                                                                                                                                                     | Email port (the fake sender on previews and `EMAIL_SENDER=fake` backends, Resend elsewhere), `deliverEmail`, and the password-reset email in `sv` / `en`                                                                                                     |
| [`convex/profile.ts`](convex/profile.ts), [`convex/profileBootstrap.ts`](convex/profileBootstrap.ts)                                                                                                                                                                                                                                                                                                               | `profile.get` (with `isAdmin`), and the `userProfiles` row made on first auth                                                                                                                                                                                |
| [`convex/adminAccess.ts`](convex/adminAccess.ts), [`convex/admins.ts`](convex/admins.ts)                                                                                                                                                                                                                                                                                                                           | `requireAdmin` / `isAdminCaller` (an admin with a live session), `admins:setAdmin` for the CLI, and the addresses booking notifications go to                                                                                                                |
| [`convex/courses.ts`](convex/courses.ts), [`convex/courseSpots.ts`](convex/courseSpots.ts), [`convex/courseSlugs.ts`](convex/courseSlugs.ts)                                                                                                                                                                                                                                                                       | `courses.listPublic`, `courses.getPublicByRef`, the admin course functions, the count of places left per session day, and course slugs and their history                                                                                                     |
| [`convex/bookings.ts`](convex/bookings.ts), [`convex/bookingValidators.ts`](convex/bookingValidators.ts), [`convex/bookingMachine.ts`](convex/bookingMachine.ts)                                                                                                                                                                                                                                                   | `bookings.start`, `bookings.byToken`, `giveEmail` and `retryPayment` (public), the admin functions `listForCourse`, `listAll`, `personalData`, `counts`, `markPaid` (legacy invoiced bookings), `cancel`, and the `booking` and `adminNotice` state machines |
| [`convex/bookingEmail.ts`](convex/bookingEmail.ts), [`src/emailInputs.ts`](src/emailInputs.ts)                                                                                                                                                                                                                                                                                                                     | The confirmation (with the receipt) and the admins' notification when a booking is paid, the receipt email when a legacy invoiced booking is marked paid (`sv` / `en`), and their facts                                                                      |
| [`convex/bookingEmailMachine.ts`](convex/bookingEmailMachine.ts), [`convex/machines.ts`](convex/machines.ts), [`convex/emailDeliveries.ts`](convex/emailDeliveries.ts), [`convex/bookingEmailValidators.ts`](convex/bookingEmailValidators.ts), [`convex/resendComponent.ts`](convex/resendComponent.ts), [`convex/resendWebhook.ts`](convex/resendWebhook.ts), [`src/emailDeliveries.ts`](src/emailDeliveries.ts) | Where each booking email stands ([Delivery status](#delivery-status)): the `bookingEmail` state machine, its attempts and timed retries, the Resend component, then Resend's signed webhook events                                                           |
| [`convex/fakeEmailSender.ts`](convex/fakeEmailSender.ts), [`src/testAddresses.ts`](src/testAddresses.ts)                                                                                                                                                                                                                                                                                                           | The [fake sender](#the-fake-sender) previews and local backends send through, and the test addresses it (and the web app's picker) reads                                                                                                                     |
| [`src/calendarLinks.ts`](src/calendarLinks.ts)                                                                                                                                                                                                                                                                                                                                                                     | The addresses of the web app's calendar routes (`/calendar/<id or slug>.ics?sessions=`, `/calendar/<id or slug>/google/<sessionId>`, `?lang=`), and a booking's link as a whole URL (by course id) for its emails                                            |
| [`src/emailPreviews.ts`](src/emailPreviews.ts), [`convex/emailPreview.ts`](convex/emailPreview.ts)                                                                                                                                                                                                                                                                                                                 | Every email with made-up data for the admin's email preview, and `emailPreview.sendTest` (to the signed-in admin only)                                                                                                                                       |
| [`convex/calendarFeed.ts`](convex/calendarFeed.ts)                                                                                                                                                                                                                                                                                                                                                                 | Each admin's [admin calendar](#admin-calendar) token, and the counts it shows                                                                                                                                                                                |
| [`convex/settings.ts`](convex/settings.ts), [`src/payment.ts`](src/payment.ts)                                                                                                                                                                                                                                                                                                                                     | `settings.getSeller` / `settings.saveSeller`: the seller details receipts print, and the Swish number participants pay                                                                                                                                       |
| [`convex/swish.ts`](convex/swish.ts), [`convex/swishNode.ts`](convex/swishNode.ts), [`src/swish/`](src/swish/)                                                                                                                                                                                                                                                                                                     | Paying a booking with [Swish](#swish): the payment request, Swish's callback and the checks that read it back over mutual TLS, reconciling the answer, the fake Swish, and which Swish a deployment may talk to                                              |
| [`convex/migrations.ts`](convex/migrations.ts)                                                                                                                                                                                                                                                                                                                                                                     | The data migrations `configure:vercel` runs on every deploy, and the widened validators of the first of a schema change's deploys ([Schema changes](#schema-changes))                                                                                        |
| [`convex/personalData.ts`](convex/personalData.ts), [`src/personalDataCrypto.ts`](src/personalDataCrypto.ts)                                                                                                                                                                                                                                                                                                       | Sealing and opening personnummer with the deployment's `PERSONAL_DATA_KEY` (AES-256-GCM), and the keyed hash the per-person rate limit counts by                                                                                                             |
| [`convex/cdnPurge.ts`](convex/cdnPurge.ts), [`src/cacheTags.ts`](src/cacheTags.ts)                                                                                                                                                                                                                                                                                                                                 | Purging the web app's CDN when a public course changes ([CDN purge](#cdn-purge))                                                                                                                                                                             |
| [`convex/seed.ts`](convex/seed.ts), [`src/demoData.ts`](src/demoData.ts), [`src/seedCredentials.ts`](src/seedCredentials.ts)                                                                                                                                                                                                                                                                                       | The demo courses, seller, bookings and admin (`DEMO_ADMIN`) for local backends and previews                                                                                                                                                                  |
| [`src/courses.ts`](src/courses.ts), [`src/courseRules.ts`](src/courseRules.ts)                                                                                                                                                                                                                                                                                                                                     | The public course contract (`PublicCourse`, placeholders) and the rules a course must follow, shared with the web app                                                                                                                                        |
| [`src/bookings.ts`](src/bookings.ts), [`src/bookingRules.ts`](src/bookingRules.ts), [`src/personalNumber.ts`](src/personalNumber.ts)                                                                                                                                                                                                                                                                               | The booking contract (statuses, participant and contact, `BookingConfirmation`, `BookingView`), the rules a booking request must follow, and reading a personnummer                                                                                          |
| [`src/receipts.ts`](src/receipts.ts), [`src/seller.ts`](src/seller.ts)                                                                                                                                                                                                                                                                                                                                             | The receipt a paid booking gets (number, fixed copy, VAT, wording), and the seller details and their rules                                                                                                                                                   |
| [`convex/mcp.ts`](convex/mcp.ts), [`convex/mcpTokens.ts`](convex/mcpTokens.ts), [`src/mcpTokens.ts`](src/mcpTokens.ts)                                                                                                                                                                                                                                                                                             | The [MCP server](#mcp-server-for-ai-agents)'s backend (token check, rate limit, course tools, audit log) and admins' personal access tokens                                                                                                                  |
| [`scripts/`](scripts/)                                                                                                                                                                                                                                                                                                                                                                                             | Vercel build tasks (`deploy:vercel`, `configure:vercel`), local env setup, `setup:resend-webhook` ([Delivery status](#delivery-status)) and `setup:log-stream` ([Deploy](#deploy-vercel))                                                                    |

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
while its Swish payment is under way, and keeps it once it is paid (as does
a legacy invoiced booking); an attempt that isn't paid gives it back after
4 minutes at most, and so does cancelling
([The booking's machines](#the-bookings-machines)).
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
calls `requestCdnPurge` in its own transaction, and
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
  minutes and served stale for a day at most (its calendar entries ten
  minutes), so by then the CDN has dropped every copy from before the
  write.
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
| `delete_course`     | `id`                                                    | The soft delete `courses.remove` does, but a course with bookings that hold a place (being paid, paid, or legacy invoiced) is only deleted once it is `closed` (`COURSE_HAS_BOOKINGS`)                                                                                                                                                           |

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

A booking is one participant's place on a course, **paid with Swish to be
confirmed**: fill in the form, pay with Swish, booked. The booking form asks
what Sofie's own (Google) booking form asks, in its order: first and last
name, personnummer, address and email (optional), the days, an Instagram
username for the round's group chat, health and injuries, and for
mammaträning the baby's age; then two boxes to tick. The form's page then
opens the payment in the Swish app ([Swish](#swish)). Nothing is confirmed,
and nothing is emailed to anyone, until Swish reports it paid. An attempt
that isn't paid holds its places only while its payment request is live
(at most 4 minutes), then gives them back, and the participant can try
again from the booking's page. Rows live in the `bookings` table and are
never deleted. Each booking is two small **state machines** on its row
([The booking's machines](#the-bookings-machines)).

Bookings made before Swish payments were invoiced by Sofie from Fortnox:
they stay `reserved`, holding their places, until an admin marks one paid
(`bookings.markPaid`) or cancels it. No new booking is invoiced.

People who book get no account. Their way back to a booking is **its own
page, `/booking/<token>`**: `bookings.start` answers a random token, the
confirmation links to the page, and `bookings.byToken` answers what the page
shows. Whoever holds the token sees the booking, so it is long (128 random
bits, 22 base64url characters; older links have 43), never the short
reference, and stored only as a SHA-256 hash (to find the booking by) and
sealed (to write the links in the emails). The email is optional: without
one, the booking's page is where the participant sees it confirmed, with its
receipt number, and they may give an email there later
([Giving an email](#giving-an-email)). See
[The booking's page](#the-bookings-page).

```mermaid
sequenceDiagram
  participant Form as Booking form (book in lib/bookings.ts)
  participant Start as bookings.start (mutation) and the booking machine
  participant Pay as swish.ts (requestPayment, checkPayment)
  participant Swish as Swish (Commerce API)
  participant Page as /booking/<token> (bookings.byToken, live)
  participant Email as bookingEmail machine + bookingEmail.attempt
  Form->>Start: the request
  Start-->>Form: rejected (a problem, no Swish number, a rate limit, a full day): shown on the form
  Start-->>Form: paying + token
  Start->>Start: PARTICIPANT_BOOKED: requestingPayment (places held), its admin notice awaitingPayment
  Start->>Pay: the requestPayment job
  Form->>Page: navigate (replace)
  Pay->>Swish: PUT the payment request (mutual TLS)
  alt Swish takes it
    Pay->>Start: SWISH_REQUEST_CREATED (token): awaitingPayment, checks scheduled
    Page-->>Page: "Öppna Swish" (a swish:// link) on a phone, a QR code elsewhere
    Swish->>Pay: POST /swish/callback (only names the request), or a scheduled check
    Pay->>Swish: GET the request back, reconciled with what was sent
    alt PAID
      Pay->>Start: SWISH_REPORTED_PAID: the receipt issued, paid (places kept)
      Page-->>Page: paid: booked, with the receipt number
      Start->>Email: CONFIRMATION_REQUESTED, with an email: the confirmation, with the receipt
      Start->>Start: PAYMENT_CONFIRMED: the admins hear of it once (at once without an email)
    else DECLINED, ended by Swish, a mismatch, TM01
      Pay->>Start: paymentFailed or expired: places free
      Page-->>Page: "Försök igen" (bookings.retryPayment)
    end
  else Swish refuses it, or can't be reached
    Pay->>Start: SWISH_REQUEST_REFUSED: paymentFailed, places free
  end
  Start->>Start: not paid in 4 minutes: PAYMENT_WINDOW_PASSED, expired, places free
```

```text
booking:      start ─PARTICIPANT_BOOKED─► requestingPayment ─SWISH_REQUEST_CREATED─► awaitingPayment ─SWISH_REPORTED_PAID─► paid (receipt issued)
                                                │                                        │
                                                ├─SWISH_REQUEST_REFUSED─► paymentFailed ◄─┤ SWISH_REPORTED_DECLINED or _ERROR
                                                └─PAYMENT_WINDOW_PASSED─► expired ◄──────┘ PAYMENT_WINDOW_PASSED or SWISH_REPORTED_EXPIRED
              paymentFailed, expired ─PARTICIPANT_RETRIED─► requestingPayment (a new request)
              any state but paid ─ADMIN_CANCELLED─► cancelled (final: places free)
              reserved (legacy) ─ADMIN_MARKED_PAID─► paid
adminNotice:  start ─PARTICIPANT_BOOKED─► awaitingPayment ─PAYMENT_CONFIRMED─► pending ─CONFIRMATION_SETTLED or SETTLE_DEADLINE_PASSED─► sent (once)
                                                ├─PAYMENT_CONFIRMED (no email)──────────────────────────────────────────────────► sent
                                                └─HANDLED_BY_ADMIN (cancelled first)─► skipped
```

### `bookings.start` (public mutation, no sign-in)

A **mutation**: it books, holding the places, and answers at once; the
Swish request is sent after it (the machine's `requestPayment` job). The
form then goes straight to the booking's page, which follows the payment
live (above).

```ts
// args
{
  courseId: string; // PublicCourse.id
  sessionIds: Array<string>; // which session days, in the order chosen
  participant: {
    firstName: string; // "Förnamn", 1–60 characters once trimmed
    lastName: string; // "Efternamn", 1–60 characters once trimmed
    contact: { kind: "email"; email: string } | { kind: "none" }; // the email field, or left empty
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
  status: "paying";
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
    contact: { kind: "email"; email: string } | { kind: "none" }; // the email lowercased
    name: string; // the full name, "First Last", single spaces
  }
}
```

1. **Book** (`bookings.start`): it checks the request, that Sofie has a
   Swish number saved, the [rate limits](#rate-limits) and the places left
   in one transaction, so two people can't take the last place, and makes
   the booking (`PARTICIPANT_BOOKED`: `requestingPayment`, its admin notice
   `awaitingPayment`), the personnummer sealed. The amount comes from the
   course's price for `sessionIds.length` days, never from the client. From
   here the booking holds its places, for 4 minutes at most
   (`PAYMENT_WINDOW_MS`) unless it is paid. It answers the booking with its
   token: the only handle the browser gets. Nothing is emailed.
2. **The payment request** (`swish.requestPayment`, the machine's
   `requestPayment` job) goes to Swish for the booking's amount, to the
   Swish number saved when it was made, marked with the reference. Swish
   answers a token (`SWISH_REQUEST_CREATED`: `awaitingPayment`), or refuses
   (`SWISH_REQUEST_REFUSED`: `paymentFailed`). See [Swish](#swish).
3. **Paying.** The booking's page opens the request in the Swish app (a
   link on a phone, a QR code elsewhere). Swish's callback and the
   scheduled checks have the request read back from Swish; when Swish says
   PAID, `swish.applyDecision` issues the [receipt](#receipts) and marks the
   booking `paid` (`SWISH_REPORTED_PAID`) in one transaction. The booking is
   confirmed, and keeps its places.
4. **The confirmation**, only with an email: the paid step creates it
   (`CONFIRMATION_REQUESTED`), with the receipt, and its first try
   (`bookingEmail.attempt`) is scheduled at once (at most 15 seconds for
   Resend, `RESEND_TIMEOUT_MS`; on previews and local backends the
   [fake sender](#the-fake-sender) takes it). The page shows where it is,
   offers to give another address if the address was the trouble (Resend
   refused it, a bounce, a suppression: [Giving an email](#giving-an-email)),
   and says "vi skickar bekräftelsen så snart vi kan" if the trouble was
   ours or Resend's (our key or domain, a bug, Resend's failure, every try
   spent), which an admin tries again (`bookings.retryEmail`). A refused
   address is someone's typo, not an incident: `booking.email_undeliverable`,
   a warning, and the booking stands, paid.
5. **The admins' notification** goes exactly once per booking (the
   `adminNotice` machine's `notifyAdmins` job), once it is paid
   (`PAYMENT_CONFIRMED`): when the confirmation settles (delivered, didn't
   arrive, or isn't to be tried again by itself), or
   `NOTIFY_ADMINS_WITHIN_MS` (15 minutes) after the payment (its
   `SETTLE_DEADLINE_PASSED` timer), whichever comes first; at once for a
   booking without an email. It says where the confirmation is then:
   "Bekräftelsen är levererad till …", "… är skickad till … (ingen
   leveransrapport än)", "… till … skickas fortfarande", "… kom inte fram
   till …", or "Hen bokade utan e-post, så ingen bekräftelse har skickats".
   A confirmation that fails after it went is a to-do on `/admin`, never a
   second email.
6. **Not paid.** The payer says no in the app, Swish ends the request, its
   answer doesn't match what was sent, or nobody pays in time: the booking
   is `paymentFailed` or `expired`, its places free, and nobody is told. Its
   page offers to pay again ([Paying again](#paying-again)).

The reason a confirmation failed never carries an address (`emailSender.ts`
cuts out anything shaped like one, also in Resend's own text), a token or a
personnummer.

A first try whose action dies is tried again by the email machine's
`ATTEMPT_STALLED` timer ([Sending and retrying](#sending-and-retrying)).
Leaving or reloading the page breaks nothing: the payment goes on in the
Swish app, and the page follows it when opened again.

### Giving an email

`bookings.giveEmail({ token, email })` (public, the token is the key) →
`{ outcome: "given" } | { outcome: "rejected", problem }`:

| `problem`           | When                                                                                                                                                                                    |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NOT_FOUND`         | The token is nobody's                                                                                                                                                                   |
| `NOT_NEEDED`        | Not what the page offers (`canGiveEmail`): the booking is cancelled, or it has an email whose latest confirmation wasn't refused or bounced for its address (or none has been sent yet) |
| `EMAIL_INVALID`     | Not an email address (`normalizeEmail`)                                                                                                                                                 |
| `TOO_MANY_ATTEMPTS` | Three per booking per hour (`confirmationEmailChanges`, [Rate limits](#rate-limits))                                                                                                    |

The page offers it (`canGiveEmail`) for a booking that isn't cancelled and
either has no email, or whose latest confirmation didn't arrive for its
address (`undelivered`: refused, bounced or suppressed, a late bounce too);
one still being retried or delayed is Resend's trouble, not the address's.
Otherwise it stores the email as the booking's `contact` and sends the
booking `PARTICIPANT_GAVE_EMAIL`:

- **Paid** (or `reserved`, legacy): its step creates a confirmation to that
  address (`CONFIRMATION_REQUESTED`; a paid booking's carries the receipt)
  and sends each earlier one that didn't arrive `REPLACED` (its problem
  marked handled, or its retries stopped: `replaced`). The admins hear
  nothing more.
- **Not paid yet** (paying, `paymentFailed`, `expired`): it is only noted;
  the confirmation goes there once the booking is paid.

Each confirmation has its own idempotency key,
`<bookingId>:confirmation:<emailId>`, so Resend never answers a new one as
an old one. The page follows the new one live. Logged as
`booking.email_given`, by reference, never an address. Admin sees every
confirmation on the booking's card, each with its address.

### Paying again

`bookings.retryPayment({ token })` (public, the token is the key) →
`{ outcome: "retrying" } | { outcome: "rejected", problem }`, for a booking
that is `paymentFailed` or `expired`. In one transaction with its checks it
sends `PARTICIPANT_RETRIED`: the booking is `requestingPayment` again, holds
its places for another 4 minutes, and a new Swish request (a new
instruction id, to the Swish number saved now) is sent for the booking's
own amount. The page offers it from `byToken`'s `retry` (the same checks,
but for the rate limit).

| `problem`            | When                                                                                   |
| -------------------- | -------------------------------------------------------------------------------------- |
| `NOT_FOUND`          | The token is nobody's                                                                  |
| `NOT_NEEDED`         | The booking isn't `paymentFailed` or `expired`                                         |
| `COURSE_NOT_OPEN`    | Its course is no longer live or `open`                                                 |
| `COURSE_ENDED`       | Its course's last class was before today in Stockholm                                  |
| `PAYMENT_NOT_SET_UP` | Sofie has no Swish number saved                                                        |
| `SESSION_FULL`       | One of its days has no place left (it held none meanwhile)                             |
| `TOO_MANY_ATTEMPTS`  | Five tries per booking per ten minutes (`paymentRetries`, [Rate limits](#rate-limits)) |

### Rate limits

The official [`@convex-dev/rate-limiter`](https://www.convex.dev/components/rate-limiter)
component (`bookingRateLimiter` in [`bookings.ts`](convex/bookings.ts)),
token buckets that refill evenly:

| Limit                      | Key                                                                            | Capacity, refill    | Problem                              |
| -------------------------- | ------------------------------------------------------------------------------ | ------------------- | ------------------------------------ |
| `bookingsPerPerson`        | the person: a keyed hash of the personnummer ([Personal data](#personal-data)) | 3, 3 per 10 minutes | `TOO_MANY_ATTEMPTS`                  |
| `bookingsPerEmail`         | email address, only when one is given                                          | 3, 3 per 10 minutes | `TOO_MANY_ATTEMPTS`                  |
| `bookingsSiteWide`         | –                                                                              | 30, 30 per minute   | `BUSY`                               |
| `confirmationEmailChanges` | booking                                                                        | 3, 3 per hour       | `TOO_MANY_ATTEMPTS` (`giveEmail`)    |
| `paymentRetries`           | booking                                                                        | 5, 5 per 10 minutes | `TOO_MANY_ATTEMPTS` (`retryPayment`) |

`start` checks its three without taking a token, then the places, and takes
a token from each only for a booking it makes (in the same transaction), so
a refused request never counts. Without an email, the per-person limit is
the one that holds; a token is never given back, as no booking is removed.

Stored normalized: the first and last name with single spaces
(`participant.nameParts`), and the full name (`participant.name`, "First
Last") next to them, which is what the emails, the receipt's buyer, the
booking's page and admin show; the email lowercased
(`participant.contact`, or `{ kind: "none" }`), the postal code as
`NNN NN`, the Instagram handle without `@`, the health text trimmed, and
the personnummer as twelve digits, [sealed](#personal-data).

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
address is the person's to fix, not an error. It answers before it has
written anything. Only a request
the argument validator refuses (say, a box not ticked) still throws.

```ts
{
  code: "BOOKING_REJECTED";
  problems: Array<BookingProblem>; // every reason, in a stable order
  fullSessionIds: Array<string>; // the chosen days that are full; [] unless SESSION_FULL
}
```

| `BookingProblem`              | When                                                                                                                  |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `COURSE_NOT_FOUND`            | `courseId` isn't a live course (reported alone)                                                                       |
| `COURSE_NOT_OPEN`             | The course's status isn't `open` (draft, full or closed)                                                              |
| `COURSE_ENDED`                | The course is `open`, but its last class was before today in Stockholm                                                |
| `SESSIONS_EMPTY`              | No session day chosen                                                                                                 |
| `SESSION_DUPLICATE`           | The same session id twice                                                                                             |
| `SESSION_UNKNOWN`             | A session id the course doesn't have                                                                                  |
| `PRICE_MISSING`               | The course has no price for that number of days                                                                       |
| `FIRST_NAME_INVALID`          | First name empty or longer than 60 characters (once trimmed)                                                          |
| `LAST_NAME_INVALID`           | Last name empty or longer than 60 characters (once trimmed)                                                           |
| `EMAIL_INVALID`               | An email was given, and it isn't an email address                                                                     |
| `PERSONAL_NUMBER_INVALID`     | Not one of the four formats, not a real date that has happened, or a wrong check digit                                |
| `ADDRESS_STREET_INVALID`      | Street shorter than 2 or longer than 100 characters                                                                   |
| `ADDRESS_POSTAL_CODE_INVALID` | Not five digits (spaces allowed), or starting with 0                                                                  |
| `ADDRESS_CITY_INVALID`        | City empty or longer than 60 characters                                                                               |
| `HEALTH_TOO_LONG`             | Health and injuries over 2000 characters                                                                              |
| `BABY_AGE_TOO_LONG`           | Baby age over 60 characters (mammaträning)                                                                            |
| `INSTAGRAM_INVALID`           | Not an Instagram handle (letters, digits, `.` and `_`, at most 30)                                                    |
| `PAYMENT_NOT_SET_UP`          | Sofie has no Swish number saved ([Seller details](#seller-details)); logged as `booking.payment_not_set_up`, an error |
| `TOO_MANY_ATTEMPTS`           | This person, or this email address, has used its three bookings per ten minutes ([Rate limits](#rate-limits))         |
| `BUSY`                        | 30 bookings site-wide in the last minute                                                                              |
| `SESSION_FULL`                | A chosen day has no place left; `fullSessionIds` says which. The whole booking is refused                             |

The first seventeen come from `checkBooking` (`COURSE_NOT_FOUND` alone, the
rest together), which the form can run itself before sending
(`checkBooking({ course, request, today })`, with `today` from
`stockholmDate(Date.now())` in [`timeZone.ts`](src/timeZone.ts)). The
others need the database and come one step at a time, each only for a
request that passed the steps before: `PAYMENT_NOT_SET_UP` alone, then the
rate limits (`TOO_MANY_ATTEMPTS` and `BUSY`, alone or together), then
`SESSION_FULL` alone.

A personnummer must be a real date that isn't in the future with the right
(Luhn) check digit. A space may stand where the dash does. A ten-digit one
is read as the latest such birthday, or a century before that when it is
written with a plus (`YYMMDD+NNNN`: someone who has turned 100).
Coordination numbers (samordningsnummer, the day plus 60) pass. Someone
without either can't book online.

### The booking's machines

A booking is two state machines on its row
([`bookingMachine.ts`](convex/bookingMachine.ts), on
[`@convex-dev/state-machines`](https://www.convex.dev/components/state-machines);
the library's "two independent things on one row"), each a union with one
member per state, each holding only its own data, that only its machine
writes. Whether the confirmation arrived is the confirmation's own machine's
to say (`bookingEmail`), not the booking's.

| `booking` (`state`) | Means                                                                                                                                                                                         | Its own data                                                                            |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `requestingPayment` | Its places are held while the Swish payment request is sent                                                                                                                                   | `instructionId`, `payeeAlias`, `expiresAt` (the `PAYMENT_WINDOW_PASSED` timer), `since` |
| `awaitingPayment`   | Swish has the request (`token` opens it in the Swish app); its places are held until it is paid or runs out                                                                                   | `instructionId`, `payeeAlias`, `expiresAt`, `requestedAt`, `since`, `token`             |
| `paymentFailed`     | Swish ended the request unpaid: the payer declined (`declined`), or Swish refused or ended it, or its answer didn't match (`error`, with the code). Its places are free; it may be paid again | `at`, `failure`, `instructionId`, `payeeAlias` (the request, for a late answer)         |
| `expired`           | Nobody paid in time (the 4-minute timer, or Swish's `TM01`). Its places are free; it may be paid again                                                                                        | `at`, `instructionId`, `payeeAlias`                                                     |
| `paid`              | Paid with Swish (or, legacy, marked paid by an admin), with the receipt's fixed copy: the booking is confirmed. Final, but an email may still be given                                        | `at`, `receipt`                                                                         |
| `cancelled`         | Cancelled by an admin; its places are free again. Final                                                                                                                                       | `at`                                                                                    |
| `reserved`          | Legacy: booked before Swish payments, its places held while Sofie invoices it by hand. No new booking ends here                                                                               | `since`                                                                                 |

`instructionId` is our id for the Swish request (a UUID without dashes,
uppercase), `payeeAlias` the Swish number it pays. A new attempt
(`PARTICIPANT_RETRIED`) gets a new id, so an answer about an older request
is refused by the `forThisRequest` guard.

| `adminNotice` (`adminNoticeState`) | Means                                                                                               | Its own data                                    |
| ---------------------------------- | --------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| `awaitingPayment`                  | Not paid yet: the admins hear of it once it is                                                      | –                                               |
| `pending`                          | Paid, with an email: the admins haven't heard of it yet                                             | `notifyBy` (the `SETTLE_DEADLINE_PASSED` timer) |
| `sent`                             | Their notification went. Final: never a second                                                      | `at`                                            |
| `skipped`                          | An admin cancelled it (or, legacy, marked it paid or cancelled it) before the notice was due. Final | `at`                                            |

`requestingPayment`, `awaitingPayment`, `paid` and `reserved` hold the
booking's places ([`courseSpots.ts`](convex/courseSpots.ts), through the
`by_courseId_and_state_kind` index on `["courseId", "state.kind"]`);
`paymentFailed`, `expired` and `cancelled` hold none. The admin API reads
the states for Sofie (`BookingStatus` in [`src/bookings.ts`](src/bookings.ts)):
`paying` (`requestingPayment`, `awaitingPayment`), `unpaid`
(`paymentFailed`, `expired`), `paid`, `cancelled`, and `invoiced`
(`reserved`). The booking's page has its own (`BookingPageState`,
[The booking's page](#the-bookings-page)).

**Events are facts.** Each event says what happened, in the past tense
(`SWISH_REQUEST_CREATED`, `SWISH_REQUEST_REFUSED`, `SWISH_REPORTED_PAID`,
`SWISH_REPORTED_DECLINED`, `SWISH_REPORTED_EXPIRED`, `SWISH_REPORTED_ERROR`,
`PAYMENT_WINDOW_PASSED`, `PAYMENT_CONFIRMED`, `CONFIRMATION_SETTLED`,
`SETTLE_DEADLINE_PASSED`), or what a person did (`PARTICIPANT_BOOKED`,
`PARTICIPANT_GAVE_EMAIL`, `PARTICIPANT_RETRIED`, `ADMIN_MARKED_PAID`,
`ADMIN_CANCELLED`); what follows from it (sending the Swish request,
emailing the admins, scheduling an attempt) is the transition's effect or
job, named as the action it is.

**Who sends what.** `PARTICIPANT_BOOKED` (both machines are born by it),
`PARTICIPANT_GAVE_EMAIL` and `PARTICIPANT_RETRIED` come from the
`participant` role (`bookings.start`, `giveEmail` and `retryPayment`, which
check the request and the token first); `ADMIN_MARKED_PAID` and
`ADMIN_CANCELLED` from an `admin` (the role checks the profile; the
mutations check the live session first); the `SWISH_*` events from the
server ([`swish.ts`](convex/swish.ts): `recordRequestCreated`,
`recordRequestRefused`, `applyDecision`); `PAYMENT_WINDOW_PASSED` from the
booking's timer (at `expiresAt`) and `SETTLE_DEADLINE_PASSED` from the
notice's; `CONFIRMATION_SETTLED` from the booking's latest confirmation as
it settles; `PAYMENT_CONFIRMED` and `HANDLED_BY_ADMIN` from the booking,
when it is paid with Swish and when an admin cancels it (or marks a legacy
one paid).

**How they talk.** The booking's steps create its emails (paid with Swish,
with an email: the confirmation by `CONFIRMATION_REQUESTED`; an email given
on a paid or legacy booking's page: another confirmation by
`CONFIRMATION_REQUESTED`, the ones before `REPLACED`; a legacy booking
marked paid: the receipt by `RECEIPT_REQUESTED`), stop a legacy booking's
emails still being tried when it is cancelled (`BOOKING_CANCELLED`), and
tell its notice it is paid (`PAYMENT_CONFIRMED`) or an admin acted
(`HANDLED_BY_ADMIN`). The latest confirmation tells the notice when it
settles. Every link is `ignore`: a notice already `sent` refuses, which the
email's history records, and the step stands. The Swish request and its
checks are the booking's jobs (`requestPayment`, `scheduleChecks`), which
schedule the actions in [`swish.ts`](convex/swish.ts), and the admins'
notifications are queued by the notice's `notifyAdmins` job
(`EMAIL_REQUESTED`), as only a function can ask Better Auth who the admins
are; none of them shows as an arrow below.

```mermaid
flowchart LR
  adminNotice["adminNotice<br/>bookings.adminNoticeState"]
  booking["booking<br/>bookings.state"]
  bookingEmail["bookingEmail<br/>bookingEmails.state"]
  booking -.->|"HANDLED_BY_ADMIN (ignore)"| adminNotice
  booking -->|"creates 1+ by CONFIRMATION_REQUESTED"| bookingEmail
  booking -.->|"PAYMENT_CONFIRMED (ignore)"| adminNotice
  booking -.->|"REPLACED (ignore)"| bookingEmail
  booking -.->|"BOOKING_CANCELLED (ignore)"| bookingEmail
  booking -->|"creates 1+ by RECEIPT_REQUESTED"| bookingEmail
  bookingEmail -.->|"CONFIRMATION_SETTLED (ignore)"| adminNotice
```

**The admins hear of a booking once, once it is paid.** Nothing leaves
`awaitingPayment` but `PAYMENT_CONFIRMED` and `HANDLED_BY_ADMIN`, so an
attempt that is never paid tells nobody. Paid without an email, the notice
goes to `sent` at once. Paid with one, it waits in `pending`, the only state
with the 15-minute timer, and both its ways out into `sent` run the
`notifyAdmins` job; nothing goes back. So whichever comes first wins, and
the other finds the notice `sent`: a confirmation that settles later is
refused by it (and is a to-do on `/admin` if it didn't arrive), and a timer
whose state was left is never delivered (leaving a state takes its
deadline). The tests run both orders, and a delivery that arrives while
the timer is already overdue. A legacy booking's notice was `pending` from
when it was booked, and is `skipped` when an admin marks it paid or cancels
it first.

<details>
<summary>The full <code>booking</code> and <code>adminNotice</code> diagrams, drawn from the machines' rules</summary>

[`bookingMachine.test.ts`](convex/bookingMachine.test.ts) fails when the
`booking` copy, or the one of all three machines above, is out of date.

```mermaid
stateDiagram-v2
  direction LR
  state "requestingPayment" as requestingPayment
  requestingPayment : instructionId, payeeAlias, expiresAt, since
  note right of requestingPayment
Its places are held while the Swish
payment request is sent.
  end note
  state "awaitingPayment" as awaitingPayment
  awaitingPayment : instructionId, payeeAlias, expiresAt, requestedAt, since, token
  note right of awaitingPayment
Swish has the payment request; its
places are held until it is paid or runs
out.
  end note
  state "paymentFailed" as paymentFailed
  paymentFailed : instructionId, payeeAlias, at, failure
  note right of paymentFailed
Swish ended the request unpaid; its
places are free. The participant may try
again.
  end note
  state "expired" as expired
  expired : instructionId, payeeAlias, at
  note right of expired
Nobody paid in time; its places are
free. The participant may try again.
  end note
  state "paid" as paid
  paid : at, receipt
  note right of paid
Paid, with its receipt's fixed copy: the
booking is confirmed. Final.
  end note
  state "cancelled" as cancelled
  cancelled : at
  note right of cancelled
An admin cancelled it; its places are
free again. Final.
  end note
  state "reserved" as reserved
  reserved : since
  note right of reserved
Legacy: booked before Swish payments;
its places held while Sofie invoices it
by hand.
  end note
  [*] --> requestingPayment : PARTICIPANT_BOOKED(instructionId, payeeAlias) (participant) / book, starts job requestPayment
  requestingPayment --> cancelled : ADMIN_CANCELLED (admin) / cancel, sends HANDLED_BY_ADMIN to adminNotice (ignore)
  requestingPayment --> requestingPayment : PARTICIPANT_GAVE_EMAIL(to) (participant) / noteEmail
  requestingPayment --> expired : PAYMENT_WINDOW_PASSED at expiresAt / expire
  requestingPayment --> awaitingPayment : SWISH_REQUEST_CREATED(instructionId, token) (server) [forThisRequest] / awaitPayment, starts job scheduleChecks
  requestingPayment --> paymentFailed : SWISH_REQUEST_REFUSED(code, instructionId) (server) [forThisRequest] / refuse
  awaitingPayment --> cancelled : ADMIN_CANCELLED (admin) / cancel, sends HANDLED_BY_ADMIN to adminNotice (ignore)
  awaitingPayment --> awaitingPayment : PARTICIPANT_GAVE_EMAIL(to) (participant) / noteEmail
  awaitingPayment --> paid : SWISH_REPORTED_PAID(instructionId, receipt) (server) [1. forThisRequestWithEmail] / paidWithEmail, creates 1+ bookingEmail by CONFIRMATION_REQUESTED, sends PAYMENT_CONFIRMED to adminNotice (ignore)
  awaitingPayment --> paid : SWISH_REPORTED_PAID(instructionId, receipt) (server) [2. forThisRequest] / paid, sends PAYMENT_CONFIRMED to adminNotice (ignore)
  awaitingPayment --> expired : PAYMENT_WINDOW_PASSED at expiresAt / expire
  awaitingPayment --> paymentFailed : SWISH_REPORTED_DECLINED(instructionId) (server) [forThisRequest] / decline
  awaitingPayment --> paymentFailed : SWISH_REPORTED_ERROR(code, instructionId) (server) [forThisRequest] / fail
  awaitingPayment --> expired : SWISH_REPORTED_EXPIRED(instructionId) (server) [forThisRequest] / expire
  paymentFailed --> cancelled : ADMIN_CANCELLED (admin) / cancel, sends HANDLED_BY_ADMIN to adminNotice (ignore)
  paymentFailed --> paymentFailed : PARTICIPANT_GAVE_EMAIL(to) (participant) / noteEmail
  paymentFailed --> requestingPayment : PARTICIPANT_RETRIED(instructionId, payeeAlias) (participant) / requestAgain, starts job requestPayment
  paymentFailed --> paid : SWISH_REPORTED_PAID(instructionId, receipt) (server) [1. forThisRequestWithEmail] / paidWithEmail, creates 1+ bookingEmail by CONFIRMATION_REQUESTED, sends PAYMENT_CONFIRMED to adminNotice (ignore)
  paymentFailed --> paid : SWISH_REPORTED_PAID(instructionId, receipt) (server) [2. forThisRequest] / paid, sends PAYMENT_CONFIRMED to adminNotice (ignore)
  expired --> cancelled : ADMIN_CANCELLED (admin) / cancel, sends HANDLED_BY_ADMIN to adminNotice (ignore)
  expired --> expired : PARTICIPANT_GAVE_EMAIL(to) (participant) / noteEmail
  expired --> requestingPayment : PARTICIPANT_RETRIED(instructionId, payeeAlias) (participant) / requestAgain, starts job requestPayment
  expired --> paid : SWISH_REPORTED_PAID(instructionId, receipt) (server) [1. forThisRequestWithEmail] / paidWithEmail, creates 1+ bookingEmail by CONFIRMATION_REQUESTED, sends PAYMENT_CONFIRMED to adminNotice (ignore)
  expired --> paid : SWISH_REPORTED_PAID(instructionId, receipt) (server) [2. forThisRequest] / paid, sends PAYMENT_CONFIRMED to adminNotice (ignore)
  paid --> paid : PARTICIPANT_GAVE_EMAIL(to) (participant) / sendConfirmation, creates 1+ bookingEmail by CONFIRMATION_REQUESTED, sends REPLACED to bookingEmail (ignore)
  reserved --> cancelled : ADMIN_CANCELLED (admin) / cancel, sends BOOKING_CANCELLED to bookingEmail (ignore), sends HANDLED_BY_ADMIN to adminNotice (ignore)
  reserved --> paid : ADMIN_MARKED_PAID(receipt) (admin) [1. withEmail] / markPaidWithEmail, creates 1+ bookingEmail by RECEIPT_REQUESTED, sends HANDLED_BY_ADMIN to adminNotice (ignore)
  reserved --> paid : ADMIN_MARKED_PAID(receipt) (admin) [else] / paid, sends HANDLED_BY_ADMIN to adminNotice (ignore)
  reserved --> reserved : PARTICIPANT_GAVE_EMAIL(to) (participant) / sendConfirmation, creates 1+ bookingEmail by CONFIRMATION_REQUESTED, sends REPLACED to bookingEmail (ignore)
  cancelled --> [*]
```

```mermaid
stateDiagram-v2
  direction LR
  state "awaitingPayment" as awaitingPayment
  note right of awaitingPayment
Not paid yet: the admins hear of it once
it is.
  end note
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
  [*] --> awaitingPayment : PARTICIPANT_BOOKED(instructionId, payeeAlias) (participant) / awaitPayment
  awaitingPayment --> skipped : HANDLED_BY_ADMIN from booking / skip
  awaitingPayment --> pending : PAYMENT_CONFIRMED from booking [1. hasEmail] / await
  awaitingPayment --> sent : PAYMENT_CONFIRMED from booking [else] / send, starts job notifyAdmins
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
  words beside them. Each booking's card links to its history.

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
    contact:
      | {
          kind: "email";
          email: string;
          // The latest confirmation (ConfirmationPhase): undelivered is the address's trouble,
          // held ours or Resend's; unknown while none has been sent (not paid yet, or a booking
          // from before they were rows)
          confirmation: "sending" | "accepted" | "retrying" | "sent" | "delivered" | "undelivered" | "held" | "unknown";
        }
      | { kind: "none" };
  }
  canGiveEmail: boolean; // the page offers to give an email (Giving an email)
  state: // BookingPageState: the booking machine's state, with only what the page needs
    | { kind: "startingPayment" } // requestingPayment
    | { kind: "awaitingPayment"; token: string; expiresAt: number } // the token opens the Swish app until expiresAt (ms)
    | { kind: "paymentFailed"; reason: "declined" | "error"; retry: RetryOffer }
    | { kind: "expired"; retry: RetryOffer }
    | { kind: "paid"; paidOn: string; receiptNumber: string } // "YYYY-MM-DD", "SBS-2027-0001"
    | { kind: "invoiced" } // legacy reserved: Sofie invoices it by hand
    | { kind: "cancelled" };
}
// RetryOffer: whether the page offers to pay again (bookings.retryPayment)
//   { kind: "available" }
// | { kind: "unavailable"; problem: "COURSE_ENDED" | "COURSE_NOT_OPEN" | "PAYMENT_NOT_SET_UP" | "SESSION_FULL" }
```

The page ([web](../web/README.md)) follows `state` and the confirmation
live. While the request is being sent it says so ("Vi skapar din
Swish-betalning…"); once Swish has it, "Öppna Swish" opens the Swish app on
a phone and a QR code is there to scan from another (built from `token`,
[Swish](#swish)), with the time the request runs out. Declined, ended or
run out, it says no money was taken and the place isn't booked, with
"Försök igen" while `retry` is `available` (or why not). Paid, the booking
is confirmed, with its receipt number; with an email the page follows the
confirmation (sending, retrying, sent, delivered, didn't arrive: then a
form for another address), and without one it is the participant's
confirmation and receipt, with a form to give an email. A legacy booking
says the invoice comes by email.

It answers `null` for anything that isn't a booking's token: a wrong one,
the reference, or text that doesn't have a token's shape (which is never
hashed or looked up). The token is hashed with SHA-256 and the booking
found through the `by_accessTokenHash` index. **Never the personnummer or
the address.** `retry` is read live too: a course that fills up or closes
while the page is open stops offering it.

The token ([`accessToken.ts`](src/accessToken.ts)) lives in three places
only: the URL of the page, the participant's emails, and the booking row,
as `accessTokenHash` and as `accessTokenEncrypted` (sealed like a
personnummer, see [Personal data](#personal-data), and opened only by the
email actions). It is never logged, never an argument of a scheduled
function, and the web app cuts it out of what it sends to Sentry. The admin
API never answers it. Swish's own `token` (in `awaitingPayment`) is another
thing: it only opens that one payment request in the Swish app.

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
    status: "paying" | "unpaid" | "paid" | "cancelled" | "invoiced"; // BookingStatus (The booking's machines)
    reference: string;
    createdAt: number; // ms
    updatedAt: number;
    amountSek: number;
    sessionsPerWeek: number;
    sessionIds: Array<string>;
    locale: "sv" | "en";
    participant: {
      name: string; // the full name, "First Last"
      firstName: string | null; // null for a booking made when the form asked for one "För- och efternamn"
      lastName: string | null;
      contact: { kind: "email"; email: string } | { kind: "none" };
      personalNumber: string | null; // twelve digits; null if it can't be opened (see Personal data)
      address: { street: string; postalCode: string; city: string }; // postal code "NNN NN"
    };
    details: { babyAge; health; instagramHandle };
    receiptNumber: string | null; // "SBS-2027-0001"; null unless paid
    paidOn: string | null; // "YYYY-MM-DD"; null unless paid
    paymentMethod: "bankgiro" | "swish" | "other" | null; // swish for a Swish payment, else what an admin said; null unless paid
    // Each email of the booking and where it stands, in the order written
    // (Delivery status). [] for seeded bookings without one.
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

- `bookings.listAll({})` → every booking of every course, any status, newest
  first (at most 1000): what the admin's bookings and customers pages and
  its overview list. **It opens no personnummer and carries no address**:

  ```ts
  Array<{
    id: Id<"bookings">;
    status: "paying" | "unpaid" | "paid" | "cancelled" | "invoiced";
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
      firstName: string | null; // null for an old booking (as above)
      lastName: string | null;
      contact: { kind: "email"; email: string } | { kind: "none" };
    };
    receiptNumber: string | null; // null unless paid
    paidOn: string | null;
    paymentMethod: "bankgiro" | "swish" | "other" | null;
  }>;
  ```

  The web app groups these into its customers; there is no customers
  table.

- `bookings.personalData({ bookingIds: Array<Id<"bookings">> })` →
  `Array<{ id: Id<"bookings">; personalNumber: string | null; address: {
  street; postalCode; city } }>`: the personnummer (opened) and address of
  the bookings named, each once, ids of no booking left out. The admin asks
  for it when it exports a list from `listAll` as CSV, so a personnummer is
  only opened for a detail (`listForCourse`) or an export.
- `bookings.counts({})` → `Array<{ courseId: Id<"courses">; paid: number;
  unpaid: number; sessions: Array<{ id: string; spotsLeft: number | null }> }>`
  for every live course, drafts included: how many bookings hold places
  paid, and how many unpaid (paying now, or invoiced from before Swish), and
  the places left on each session day as `PublicCourse` counts them (`null`
  for no limit). The admin's course list shows a course as full from it.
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
  booking's card still shows its status. Throws `Not authenticated` / `Not
  authorized` for anyone else.
- `bookings.markPaid({ bookingId: Id<"bookings">, paidOn: string, method:
  "bankgiro" | "swish" | "other" })` → `{ alreadyPaid: boolean;
  receiptNumber: string }`: **legacy only**, for an invoiced booking
  (`reserved`) whose money has arrived; every other booking is paid with
  Swish and marked paid by it. `paidOn` is the day the money arrived,
  `YYYY-MM-DD`, today (in Stockholm) at the latest, and `method` how. It
  issues the [receipt](#receipts) (`legacyManual`) and sends the booking
  `ADMIN_MARKED_PAID`, whose step keeps its fixed copy in the `paid` state
  and queues the receipt email, in one transaction. Marking a paid booking
  again changes nothing and answers its receipt number with
  `alreadyPaid: true`.
- `bookings.cancel({ bookingId: Id<"bookings"> })` → `null`:
  `ADMIN_CANCELLED`, from any state but `paid` (paying, unpaid, or a legacy
  invoiced one), which frees its places. Cancelling a cancelled booking
  changes nothing. Nothing is emailed.

What they throw, as `ConvexError` data `{ code }` (`BookingAdminError` in
[`bookings.ts`](convex/bookings.ts)):

| `code`                 | From       | When                                                                                                     |
| ---------------------- | ---------- | -------------------------------------------------------------------------------------------------------- |
| `BOOKING_NOT_FOUND`    | both       | No booking has that id                                                                                   |
| `BOOKING_CANCELLED`    | `markPaid` | A cancelled booking can't be paid                                                                        |
| `BOOKING_NOT_INVOICED` | `markPaid` | Not an invoiced (legacy `reserved`) booking: it is paid with Swish                                       |
| `PAID_ON_INVALID`      | `markPaid` | `paidOn` isn't a real `YYYY-MM-DD` date, or it is after today                                            |
| `SELLER_MISSING`       | `markPaid` | No seller details are saved yet, so no receipt can be issued: save them with `settings.saveSeller` first |
| `BOOKING_PAID`         | `cancel`   | A paid booking can't be cancelled: there are no refunds or credit receipts yet                           |

### Emails

Every email is laid out by [`@strongbysofie/email`](../email/README.md) in
the site's Noir look, as HTML and plain text from the same content. This
backend formats the facts ([`emailInputs.ts`](src/emailInputs.ts): days,
dates, amounts, the receipt's rows) and calls the package's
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
retrying](#sending-and-retrying)), which also says how each fared
([Delivery status](#delivery-status)).

- **When a booking is paid with Swish, and it has an email:** the
  participant's confirmation, in the language they booked in, its first try
  scheduled at once ([above](#bookingsstart-public-mutation-no-sign-in)).
  It is their only lasting record, so it says everything: "Du är bokad!",
  course, the chosen days and times, start date, length, place, price,
  booking reference, **the receipt** (the same rows as a
  [receipt](#receipts), and that it works for friskvårdsbidrag), a link to
  the booking's own page, what to bring, and that she adds them to the
  Instagram group chat when they gave their username. For tjejträning it
  also says, kindly, that the class is without babies. Nothing is sent
  before the payment, and nothing to a booking without an email: its page
  is the record. An email given on the page later gets the same
  confirmation then ([Giving an email](#giving-an-email)). A legacy
  booking's confirmation, sent again to an address given on its page, says
  the invoice comes from Sofie instead of carrying a receipt.
- **Then:** once, when the confirmation settles or 15 minutes after the
  payment, or at once without an email
  ([The booking's machines](#the-bookings-machines)), a notification in
  Swedish, to every admin account's email address
  ([`adminNotificationEmails`](convex/admins.ts)): course, days, name,
  email (or "–"), Instagram, health and injuries, baby age (mammaträning),
  language, amount and reference, where the confirmation is (or that they
  booked without an email, "noEmail"), and a link to `/admin` for the
  personnummer and address. Nothing for an attempt that is never paid. The
  demo admin is skipped (`test@example.com` receives nothing), so a preview
  whose only admin is the demo one sends no notification.
- **When an admin marks a legacy invoiced booking paid:** the
  [receipt](#receipts) to the participant, in an email of its own, with the
  same link to the booking's page. A Swish payment's receipt is in its
  confirmation instead.
- **Calendar links**, in the confirmation and the receipt: for exactly the
  days booked, in the participant's language, as outlined buttons under
  the booking's link (and `Label: URL` lines in the text): one link, the
  `.ics` file with every booked day (a Google "add event" link holds only
  one), on the web app's own route
  ([`calendarLinks.ts`](src/calendarLinks.ts)), so it follows the course
  as it is when opened. A receipt for a course that
  is deleted or back to draft (or no longer has the booked days) has none.

**No email carries a personnummer or the participant's address.**

#### Sending and retrying

Every booking email (confirmation, notifications, receipt) goes the same
way, and one **state machine** runs it from start to end: `bookingEmail`
([`bookingEmailMachine.ts`](convex/bookingEmailMachine.ts), on
[`@convex-dev/state-machines`](https://www.convex.dev/components/state-machines)),
whose state is the row's `state` in `bookingEmails`. It is born `sending`
by `EMAIL_REQUESTED` (`emailDeliveries.notifyAdmins`, for the admins'
notifications) or by its booking's step (`CONFIRMATION_REQUESTED` when it is
paid with Swish with an email, or an email is given on its page;
`RECEIPT_REQUESTED` when a legacy booking is marked paid), whose `attempt` job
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

| First try                                                                                                            | Tried again?                                                                                                            | Participant sees                                                                 | Booking                                                                                |
| -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Resend accepts                                                                                                       | –                                                                                                                       | the booking's page: sending, then delivered                                      | stays                                                                                  |
| 400/422 about the `to` field (`recipient`)                                                                           | no (`rejected`)                                                                                                         | the booking's page: "Vi kunde inte skicka till …" and a form for another address | stays; a warning, and a to-do on `/admin`                                              |
| 429, 5xx, 408, a 409 still in progress, a timeout, the network (`transient`)                                         | yes, 12 tries in all, [backing off](#backoff) from 1 min (at most 20½ hours in all; a 429's `Retry-After` is respected) | the booking's page: the confirmation on its way, with the progress               | stays                                                                                  |
| 401/403: the key, the domain not verified; no `RESEND_API_KEY` (`config`)                                            | no (`rejected`): final, as the Convex Resend component treats them                                                      | the same                                                                         | stays; an error-level log line ([Alerts](#alerts)) and a to-do on `/admin`             |
| any other 4xx (a 409 `invalid_idempotent_request` too), or an email that can't be written (`payload`, a bug of ours) | no (`rejected`)                                                                                                         | the same                                                                         | stays; an error-level log line and a to-do on `/admin`                                 |
| every try failed                                                                                                     | – (`gave_up`)                                                                                                           | –                                                                                | stays; an error-level log line and a to-do: "kom aldrig fram, gav upp efter 12 försök" |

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
[Alerts](#alerts). When a confirmation or a receipt went is its own row's
to say. A confirmation that settles (delivered, or didn't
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
  [*] --> sending : EMAIL_REQUESTED, CONFIRMATION_REQUESTED or RECEIPT_REQUESTED (first attempt scheduled)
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
email (`confirmation`, `notification`, `receipt`), who it was for, and its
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
| `replaced`                                      | The participant gave another address while it was being retried (its booking's `PARTICIPANT_GAVE_EMAIL`); a new confirmation went there                                                                                              | –                                                  |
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

Admin shows each booking's emails on its card ("Bekräftelse: levererad",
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
  [*] --> sending : RECEIPT_REQUESTED from booking / begin, starts job attempt
  sending --> accepted : ACCEPTED(resendId) (server) / accept
  sending --> logged : LOGGED (server) / log, sends CONFIRMATION_SETTLED to adminNotice (ignore), starts job logSettled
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

**Test emails.** `emailPreview.sendTest({ email, variant, locale })`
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
field for giving an email, on `vite dev` and previews) fills in a case's
address with a unique four-character label, e.g.
`delivered+delay+k3f9@resend.dev`, so one test booking after another
stays under the per-address [rate limit](#rate-limits); no case's own
label is four characters, so it never changes the case. `+flaky` knows the
first try from the attempt number the machine hands each try
(`emailDeliveries.pending`'s `attempt`), not from any state of its own.
[`fakeEmailSender.test.ts`](convex/fakeEmailSender.test.ts) plays every
case on a fake clock.

## Swish

Bookings are paid with **Swish Handel**, through Swish's Commerce API in its
m-commerce flow: we create a payment request without the payer's number,
and the payer opens it in the Swish app with the token Swish answers. The
money goes to Sofie's Swish Handel number (`123…`), the **payee alias**
every request names. That number is her setting, saved with the
[seller details](#seller-details); the merchant certificate that lets this
backend talk to Swish is the deployment's env (below).

| Path                                                                                                                                                                                                         | What                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`convex/swish.ts`](convex/swish.ts)                                                                                                                                                                         | `requestPayment`, `checkPayment`, `applyDecision` and `onCallback`: the request, reading it back, and handing Swish's answer to the booking machine       |
| [`convex/swishNode.ts`](convex/swishNode.ts)                                                                                                                                                                 | One HTTP call to Swish over mutual TLS (`node:https`, so a Node action), the certificate and key from the env                                             |
| [`src/swish/paymentRequest.ts`](src/swish/paymentRequest.ts), [`src/swish/reconcile.ts`](src/swish/reconcile.ts), [`src/swish/client.ts`](src/swish/client.ts), [`src/swish/target.ts`](src/swish/target.ts) | What is sent and what Swish answers (pure), what an answer means for the booking, the client port with the fake, and which Swish a deployment may talk to |

**The flow.**

1. **Request.** The booking machine's `requestPayment` job schedules
   `swish.requestPayment`, which `PUT`s
   `<SWISH_API_URL>/api/v2/paymentrequests/<instructionId>`: the booking's
   amount (from the course's price, as `"1650.00"`), `SEK`, the payee alias
   held in the booking's state, `payeePaymentReference` the booking
   reference, a message of the course's Swedish title cut to fit and the
   reference (at most 50 characters Swish accepts, e.g. "Mammaträning vår
   Q2MXHP"), and `callbackUrl` this deployment's `<CONVEX_SITE_URL>/swish/callback`.
   Swish answers `201` with a `PaymentRequestToken` header
   (`SWISH_REQUEST_CREATED`: `awaitingPayment`, with the token), or refuses
   with its error codes (`SWISH_REQUEST_REFUSED`: `paymentFailed`, with the
   first code, logged as `swish.request_refused`). Swish that can't be
   reached or doesn't answer in 15 seconds is refused as `UNREACHABLE`.
2. **The token.** The booking's page turns it into a way to pay: on a
   phone, the "Öppna Swish" link,
   `swish://paymentrequest?token=<token>&callbackurl=<the page>`, which
   opens the Swish app and sends the payer back; elsewhere a QR code of `D`
   and the token, scanned with the Swish app on a phone. The web app does
   both ([web](../web/README.md)).
3. **Never trusting the callback.** Swish posts each change to
   `POST /swish/callback` on the deployment's HTTP actions URL (routed in
   [`http.ts`](convex/http.ts)). Only the body's `id` is read: a body
   without one that looks like ours is `400`, anything else `200` at once.
   `swish.onCallback` finds the booking whose state holds that request
   (the `by_state_instructionId` index) and schedules `swish.checkPayment`,
   which reads the request back from Swish itself over mutual TLS
   (`GET <SWISH_API_URL>/api/v1/paymentrequests/<instructionId>`). Anyone
   can post to the callback; only Swish's own answer counts.
4. **Reconciling** (`reconcileDecision`, pure): the answer must match what
   was sent, or it is an error, never a payment: the id (`MISMATCH_ID`),
   the payee alias (`MISMATCH_PAYEE`), the currency (`MISMATCH_CURRENCY`),
   the amount (`MISMATCH_AMOUNT`) and the reference
   (`MISMATCH_REFERENCE`). Then by Swish's status: `CREATED` is still
   waiting (nothing changes); `PAID` is paid, with Swish's own
   `paymentReference` (a `PAID` without one is the error
   `PAID_WITHOUT_REFERENCE`); `DECLINED` is declined; `ERROR` with `TM01`
   (the payer didn't answer in time) is expired; any other `ERROR`, and
   `CANCELLED`, is an error with Swish's code. `swish.applyDecision` hands
   it to the booking: `SWISH_REPORTED_PAID`, `_DECLINED`, `_EXPIRED` or
   `_ERROR`, which the `forThisRequest` guard refuses for a request the
   booking no longer holds. A mismatch is logged as
   `swish.payment_error` at error level (it may be an attack, or our bug);
   Swish's own errors as a warning.
5. **Paid, once.** For `PAID`, `applyDecision` takes the receipt's number
   (`bookings.issueBookingReceipt`), builds the receipt
   (`method: "swish"`, Swish's reference, `paidOn` the day Swish says it
   was paid, in Stockholm) and marks the booking `paid`, in one transaction,
   and only while the booking's state holds that request and isn't paid:
   a repeated `PAID` (a callback and a check, or two checks) issues one
   receipt. Logged as `booking.paid`, by reference and receipt number.

**Checks and the window.** Callbacks get lost, so `checkPayment` also runs
5 s, 20 s, 1 min and 3 min 10 s after Swish took the request
(`PAYMENT_CHECKS_AFTER_MS`, the machine's `scheduleChecks` job); the last
comes after Swish's own 3 minutes, when its answer is final. A failed read
(Swish unreachable, `404`, an answer it can't read) is logged as
`swish.check_failed` and left to the next check. Swish lets a request be
paid for 3 minutes; the booking holds its places for 4
(`PAYMENT_WINDOW_MS`, from when the attempt began), a minute more for a
callback or a check to report it. Then its `PAYMENT_WINDOW_PASSED` timer
expires it and frees its places. A check for a booking that no longer holds
the request (paid, cancelled, or tried again with a new one) does nothing.

**Late and odd answers.** `paymentFailed` and `expired` keep the request
(its id and payee), so a callback for it is still read back and
reconciled: a `PAID` for it then pays and confirms the booking, as the
money moved all the same, holding its places again even if that makes one
too many (`swish.paid_late`, a warning). A `cancelled` booking keeps no
request, so a payment Swish takes for one Sofie cancelled while it was
being paid (the request stays payable at Swish for its 3 minutes) only
logs its callback as `swish.callback_unknown`, a warning; Sofie would see
the money arrive without a booking, and pays it back by hand.
`applyDecision` also refuses such a `PAID` itself
(`swish.paid_after_cancel`, an error), should one reach it.

**Environments.** Which Swish a deployment talks to is `SWISH_API_URL`
([`client.ts`](src/swish/client.ts)):

| Where           | `SWISH_API_URL`                                                      | Certificate                                                                                   | Payee                                                      |
| --------------- | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Local and tests | `fake` (set by [`localDevEnv.ts`](src/localDevEnv.ts))               | none: `createFakeSwishClient` answers, and reports every request `PAID` 3 s after it was sent | any saved number; the demo seller has the simulator's      |
| Previews        | Swish's simulator (MSS), `https://mss.cpc.getswish.net/swish-cpcapi` | Swish's public test certificate and the simulator's root CA                                   | the simulator's test merchant, `1234679304`; no real money |
| Production      | `https://cpc.getswish.net/swish-cpcapi`                              | Sofie's merchant certificate and Swish's production root CA                                   | Sofie's Swish Handel number, saved at `/admin`             |

The env vars, declared in `convex/convex.config.ts` and checked by
[`src/env.ts`](src/env.ts):

- `SWISH_API_URL`: `fake`, or the API's URL.
- `SWISH_CERT_PEM`: the merchant certificate (its chain).
- `SWISH_KEY_PEM`: its private key, unencrypted.
- `SWISH_SERVER_CA_PEM`: Swish's root CA (the simulator's and production's
  differ).

Each PEM variable is PEM text, or base64 of it for places that mangle
multi-line values. Not a `.p12`: base64 of one is over Convex's 8 KB limit
for a value. `fake` needs none of the three. On Vercel all four are
required for Production and Preview ([Deploy](#deploy-vercel)), and
`deploy:vercel` refuses, before pushing anything, a production pointed at
anything but the real API (the simulator or `fake` would confirm bookings
nobody paid for) and a preview pointed at the real API (test bookings would
take real money): `SwishTargetError`
([`target.ts`](src/swish/target.ts)).

**Before production takes payments**, Sofie needs:

1. A **Swish Handel** agreement through her bank, which gives her Swish
   number (`123…`).
2. A **certificate** for that number from Swish's certificate portal: make
   a key and a signing request, download the certificate, and set the
   certificate and its unencrypted key as PEM on the Vercel project for
   Production (`SWISH_CERT_PEM`, `SWISH_KEY_PEM`, Sensitive).
3. **Swish's production root CA** as `SWISH_SERVER_CA_PEM`, and
   `SWISH_API_URL` set to the production API.
4. Her Swish number saved at `/admin` (the settings' seller details). Until
   it is, every booking is refused with `PAYMENT_NOT_SET_UP`, and `/admin`
   asks for it.

## Receipts

A paid booking gets a receipt from us. There is no PDF and no receipt page:
a booking paid with Swish carries it in its confirmation email, and a
legacy invoiced booking marked paid by hand gets it in an email of its own.
Either way it is HTML (one plain table, inline styles, dark on white, so it
prints) and plain text. It works for friskvårdsbidrag, and the email says
so. A booking without an email shows its receipt number on its own page,
and gets the whole receipt with its confirmation once an email is given
there.

**What it says:** the receipt number, the receipt date, the seller (name,
address, organisation number, "Godkänd för F-skatt"), the buyer's name, what
was bought (course type and title, start date, weeks, the chosen days and
times, the number of sessions; for a single class its date instead), the
amount, the VAT in it (rate, VAT and the amount without it) or "Ingen moms
debiteras", the payment date and method, for Swish Swish's own reference
("Swish-referens"), and the booking reference.

**The number** is `SBS-<year>-<sequence>`, e.g. `SBS-2027-0001`: one series
per year, counting up from 1 with no gaps, at least four digits. The year is
`paidOn`'s. The `receiptCounters` table holds one row per year with the next
sequence, read and bumped (`bookings.issueBookingReceipt`) in the mutation
that marks the booking paid: `swish.applyDecision` when Swish reports it
paid, or `bookings.markPaid` for a legacy invoiced booking. Convex
mutations are serializable transactions, so two receipts never share a
number and a number is only taken by a booking that becomes paid. Numbers
follow the order bookings are marked paid in, which need not be the order
of their payment dates.

**The fixed copy.** The `paid` state's `receipt` (`StoredReceipt` in
[`receipts.ts`](src/receipts.ts)) stores everything the
receipt prints: number, `kind`, `issuedAt`, the seller as she was, the
buyer's name, the payment, the item (course kind and title in both
languages, start date, weeks, sessions, sessions per week, session count),
the amount, the VAT and the booking reference. The email is built from that
copy, so editing the course or the seller details later never changes a
receipt that was issued. Nothing edits it. The payment is one of:

```ts
// ReceiptPayment (src/receipts.ts)
| { method: "swish"; paidOn: string; paymentReference: string } // Swish reported it paid: the day it says, in Stockholm, and Swish's reference
| { method: "legacyManual"; paidOn: string; via: "bankgiro" | "swish" | "other" } // an admin marked an invoiced booking paid; every receipt from before Swish payments
```

**VAT** is included in the price: `amount × rate / (100 + rate)`, rounded to
the öre (93,40 kr of 1 650 kr at 6 %). Whether any is charged is the seller's
`vat` setting.

**Refunds** have no flow yet, which is why a paid booking can't be
cancelled. The data leaves room for one: a credit receipt would be
`kind: "credit"` (today only `"sale"` exists) with the next number of the
same series and the original's number in `creditsNumber` (`null` on every
sale).

### Seller details

Who sells, as every receipt prints it, and the Swish number participants
pay. They live in the one row of the `settings` table, not in this public
repo: a sole trader's organisation number is her personnummer. **Sofie must
save them, with her Swish number, at `/admin` before anyone can book**
(`PAYMENT_NOT_SET_UP` until then; `SELLER_MISSING` for `markPaid`).

```ts
// src/seller.ts
type Seller = {
  name: string; // the legal name: hers for a sole trader, or the company's
  organisationNumber: string; // "NNNNNN-NNNN"; 10 or 12 digits accepted, with or without "-"
  addressLines: Array<string>; // one to four lines: street, then postcode and town
  approvedForFSkatt: boolean; // false leaves the "Godkänd för F-skatt" line out
  vat: { registered: false } | { registered: true; ratePercent: number }; // e.g. 6
  // Where participants pay (src/payment.ts); never on a receipt.
  payment: {
    swishNumber: string; // her Swish Handel number, "123 456 78 90"; spaces, dashes and brackets ignored
  };
};
```

The Swish number is stored beside the seller in the `settings` row
(`settings.payment`) as `{ kind: "swish", swishNumber }`, ten digits
(`1234567890`): the payee alias every payment request goes to, read when a
booking is made or paid again, and kept in its state. A row saved before
Swish payments holds `{ kind: "legacyInvoice", bankgiro, swish, termsDays }`,
the bankgiro, Swish number and days to pay Sofie invoiced with, kept as it
was and read by nothing; no booking can be made until she saves a Swish
number, which replaces it.

- `settings.getSeller({})` → `{ seller: Seller | null } | null`: `{ seller:
  null }` until they are saved, and `null` for anyone who isn't an admin.
  The Swish number comes back formatted (`123 456 78 90`), or `""` for a
  `legacyInvoice` row, to be entered.
- `settings.saveSeller({ seller: Seller })` → `null`, replacing what was
  there; receipts already issued keep theirs, and a booking already paying
  keeps the number it was made with. Throws `Not authenticated` / `Not
  authorized` for anyone else, and a `ConvexError` `{ code:
  "SELLER_REJECTED", problems }` (`SellerRejection`) with every reason:

| `SellerProblem`               | When                                                                                        |
| ----------------------------- | ------------------------------------------------------------------------------------------- |
| `NAME_MISSING`                | Name empty or over 100 characters                                                           |
| `ADDRESS_MISSING`             | No address line, more than four, or one over 100 characters                                 |
| `ORGANISATION_NUMBER_INVALID` | Not 10 (or 12) digits with the right check digit                                            |
| `VAT_RATE_INVALID`            | Registered for VAT with a rate that isn't above 0 and below 100                             |
| `SWISH_INVALID`               | Not a Swish Handel number (`123` and seven more digits); required, as every booking pays it |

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
  bookings hold a place on it (paying, `paid` or legacy `reserved`,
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

A participant's **personnummer** and the seller's **organisation number**
(a sole trader's is her personnummer) are encrypted before they are stored,
so nobody can read them in the Convex dashboard, in an export or in a
backup. The address, name, email and health text are stored as they are.

| Value                        | Stored as                                                              | Read by                                                         |
| ---------------------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------- |
| Participant's personnummer   | `bookings.participant.personalNumberEncrypted`                         | `bookings.listForCourse`, `bookings.personalData` (admins)      |
| Seller's organisation number | `settings.seller.organisationNumberEncrypted`                          | `settings.getSeller` (admins)                                   |
| A booking's page token       | `bookings.accessTokenEncrypted` (and its SHA-256 as `accessTokenHash`) | `bookingEmail.ts`, to link the page in the participant's emails |
| Its copy on each receipt     | `bookings.state.receipt.seller.organisationNumberEncrypted` (paid)     | `bookingEmail.attempt`, to print the receipt                    |

**How** ([`personalDataCrypto.ts`](src/personalDataCrypto.ts)): AES-256-GCM
through WebCrypto. Each value gets a fresh random 96-bit IV, and GCM's tag
makes a changed or truncated value fail to open. The stored text is
`v1.<iv>.<ciphertext and tag>`, both base64url; the version names the scheme
and the key, so a later key or scheme can be added as `v2` while `v1` values
still open. The same personnummer sealed twice gives different text, so two
bookings by one person can't be matched in the dashboard either (and
nothing looks a booking up by personnummer).

**The per-person rate limit** (`bookingsPerPerson`, [Rate limits](#rate-limits))
needs a key that is the same for one person every time, so it can't be the
sealed text. It is never the personnummer either: `personPseudonym`
([`personalData.ts`](convex/personalData.ts)) answers an HMAC-SHA-256 of it
under the deployment's `PERSONAL_DATA_KEY`, base64url, which is all the rate
limiter's own table holds. A plain hash wouldn't do: there are few enough
personnummer to try them all.

Resend's webhook bodies are read for the email's id, the event, its time
and Resend's bounce or failure text, and nothing else is kept (not the
addresses or the subject); `bookingEmails.to` repeats the address the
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

| Function                      | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Safe to run again because                                                                             |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `seed:seedPlaceholderCourses` | Inserts `DEMO_COURSES`: the three placeholder courses (an open mammaträning, an open tjejträning, a full mammaträning), each with `spotsPerSession`, and a single class (`weeks: 1`, one session)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | It does nothing once any course exists, deleted ones included                                         |
| `seed:seedDemoBookings`       | Saves the demo seller details, with the Swish number of Swish's simulator's test merchant (`123 467 93 04`, `SWISH_SIMULATOR_PAYEE`), so a booking can be paid at once, and inserts 21 bookings, a booking in every state: 16 paid with receipts `SBS-2026-0001`–`0016` (9 from before Swish payments, marked paid by hand, and 7 paid with Swish), 1 awaiting payment (its request made up, running out 4 minutes after the seed), 1 declined, 1 expired, 1 legacy invoiced and 1 cancelled; 3 without an email. The autumn mammaträning is full on both days; the spring one has 2 places left on Tuesdays (3 once the paying one runs out) and 5 on Thursdays; the women's course 12 | It only saves the seller when none is saved, and only inserts bookings into an empty `bookings` table |
| `seed:seedDemoAdmin`          | The [demo admin](#demo-admin), and its [admin calendar](#admin-calendar) token when it has none                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | It keeps an existing account                                                                          |

Seeded bookings send no email and ask Swish nothing. Each confirmed one
with an email has its confirmation recorded as delivered (a legacy one
marked paid its receipt too); the unpaid ones and those without an email
(Karin, Olivia, Ulla) have none. Three confirmations of bookings paid with
Swish had trouble: Petra's bounced, Saga's is still being retried
("försöker igen (3/12)"; its `RETRY_DUE` timer is set at the end of time, so
it is never actually tried again) and Vera's is delayed. The seed writes
each state straight into its row, round the machine (nothing was sent),
and the history those steps would have left ([Activity](#activity)), so the
admin has a bounce, a delay and a retry to show
(`DEMO_CONFIRMATION_TROUBLE`). The booking still paying holds its places
until its `PAYMENT_WINDOW_PASSED` timer runs out, as a live request would;
its Swish token is made up, so the app can't open it. **On previews** `configure:vercel`
([`configureVercel.ts`](scripts/configureVercel.ts)) runs all three, in that
order, on every deploy, right after it has set the env and run the
migrations (the bookings seed needs `PERSONAL_DATA_KEY`). **Locally** `pnpm setup-dev` runs them, and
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
- Local backends never talk to Swish and need no certificate
  (`SWISH_API_URL=fake`, set by [`localDevEnv.ts`](src/localDevEnv.ts)):
  every payment request is taken with a made-up token and reported paid
  three seconds after it was sent ([Swish](#swish)).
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
  `PERSONAL_DATA_KEY`, `SWISH_API_URL`, `SWISH_CERT_PEM`, `SWISH_KEY_PEM`,
  `SWISH_SERVER_CA_PEM` and, on production only, `RESEND_API_KEY` and (when
  the Vercel project has it) `RESEND_WEBHOOK_SECRET` from the Vercel
  project, plus `SITE_URL` and `VERCEL_ENV` from the deployment. Then, on
  production and previews alike, it starts the data migrations
  (`migrations:runAll`) and waits up to five minutes for
  `migrations:deploymentStatus` to say they are done, failing the build
  when one fails or they don't finish ([Schema changes](#schema-changes));
  each is quick once it has run. On previews it then removes `RESEND_API_KEY` and `RESEND_WEBHOOK_SECRET`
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
- **Swish:** `SWISH_API_URL`, `SWISH_CERT_PEM`, `SWISH_KEY_PEM` and
  `SWISH_SERVER_CA_PEM` are required for Production and Preview: the real
  API and Sofie's certificate on production, the simulator and Swish's
  public test certificate on previews ([Swish](#swish)). A production
  pointed at anything but the real API, or a preview pointed at it, fails
  `deploy:vercel` before anything is pushed (`SwishTargetError`).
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

**Swish payments finished the transients that were here.** Bookings and
settings from before had optional fields: a participant with only the full
name (no `firstName` / `lastName`), the old form's questions (`phone`,
`experience`, `joinGroupChat`, `note`, and no `health`), `bookings.emails`
(when the confirmation and the receipt went), and `settings.payment`
missing on a row saved before payment details existed. Today's
[`schema.ts`](convex/schema.ts) is narrow: the participant has `contact`
and `nameParts` (`fullOnly` for a booking made when the form asked for one
"För- och efternamn": the full name is never split by guessing, and the
admin API answers `null` for its parts), the details have `health`, the
`emails` field is gone (each email's own row says when it went), a receipt's
payment is `swish` or `legacyManual`, and `settings.payment` is required
(`swish` or `legacyInvoice`). The `by_participant_email_and_createdAt`
index is gone with the email it was on.

[`convex/migrations.ts`](convex/migrations.ts)
([`@convex-dev/migrations`](https://www.convex.dev/components/migrations))
rewrites older rows into today's shapes:

- `upgradeBookings`: the email becomes `contact: { kind: "email" }`, the
  name parts `nameParts`, an old row's `note` its `health` (the other old
  questions dropped), `emails` dropped, and a receipt marked paid by hand
  `{ method: "legacyManual", via }`. Round the booking machines on purpose:
  no state changes kind, so there are no steps to record and no timers to
  wake. `reserved` bookings stay `reserved`.
- `upgradeSettingsRow`: payment details from before Swish payments, or
  none, become `legacyInvoice` (no bankgiro, no Swish and 10 days for a
  row without any).
- `runAll` starts every one not yet finished, in order, and
  `deploymentStatus` answers whether all are done and which failed.
  `configure:vercel` runs `runAll` on every deploy and waits for
  `deploymentStatus` ([Deploy](#deploy-vercel)). Each leaves a row already
  in today's shape alone, so a later run is a no-op. One can also be run
  by hand: `convex run migrations:run '{"fn": "migrations:upgradeBookings"}'`.

The `widened*` validators in `migrations.ts` (`widenedBookingFieldsValidator`,
`widenedSettingsFieldsValidator`) take both shapes: they are what the
tables' schema is in the first of the deploys below, and the only place the
old optional fields are still written down.

`courses.spotsPerSession` is optional in the table
(`storedCourseFieldsValidator`), because course rows saved before courses
had a limit lack it and Convex refuses a deploy whose schema stored rows
don't fit. Every read treats a missing value as `null` (no limit), and the
API never shows the difference. To finish it: backfill `null` into rows
without the field (a migration in `migrations.ts`), ship that, then make
the field required in a later PR.

### Deploy order

Convex checks every stored row against the schema before any function of
the new deploy runs, so a migration can't fix a row the new schema refuses.
On a backend with rows from before (production), this change must ship as
**three deploys**, even though this PR holds all of it:

1. **Widen:** the tables take both shapes (`widenedBookingFieldsValidator`
   and `widenedSettingsFieldsValidator` as the `bookings` and `settings`
   tables' fields), the code reads both, and the migrations ship with it;
   `configure:vercel` runs them.
2. **Wait** until `migrations:deploymentStatus` says `isDone` on
   production.
3. **Narrow:** today's `schema.ts`.

Previews are emptied and reseeded on every deploy, and a preview whose
stored rows don't fit the new schema is recreated by `deploy:vercel`, so
previews take this PR in one go.

Once production has data, read
[`convex-schema-migration`](../../isbabyoutyet/backend/.agents/skills/convex-schema-migration/SKILL.md)
before changing `schema.ts`.
