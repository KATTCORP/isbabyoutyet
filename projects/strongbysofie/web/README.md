# `@strongbysofie/web`

TanStack Start app with Paraglide (`sv` base, `en`). The rules shared by every
web app are in [`projects/`](../../README.md); deploy notes and domain terms
are in [the project README](../README.md).

Run `pnpm dev-sofie` from the repo root to serve it at
[localhost:3004](http://localhost:3004) next to the local Convex backend.
`pnpm setup-dev` (run by `predev` when `.env.local` is missing) copies
[`.env.example`](.env.example).

## Layout

- One public page, `/` ([`src/routes/index.tsx`](src/routes/index.tsx),
  [`HomeView`](src/components/home/home-view.tsx)), in the Noir design. It
  reads nothing from the backend and doesn't list courses, days or prices
  yet: it says what the training is and who Sofie is, and booking is an
  email or an Instagram message to her.
- **Search and sharing** for the home page are in
  [`src/lib/seo.ts`](src/lib/seo.ts): title and description per language,
  a canonical link, Open Graph and Twitter tags with the share image
  (`public/photos/og.jpg`, 1200 by 630: the logo, the line and the group
  photo), and schema.org JSON-LD with the address and contact details.
  `/robots.txt` and `/sitemap.xml` are routes built
  from `VITE_SITE_URL` ([`src/lib/robots.ts`](src/lib/robots.ts)).
  `robots.txt` opens only the home page, the sitemap and the files the page
  is drawn with, and names no other page; every other page also says
  `noindex` itself.
- **Theme:** Noir is the whole site's look. Its colours and fonts are the
  shared tokens in [`src/styles/app.css`](src/styles/app.css), so sign-in,
  admin and "page not found" match the home page; the fonts (Jost, Barlow
  Condensed, Mr Dafoe) are self-hosted `@fontsource` packages.
- The design proposals Sofie chose from stay under `/designs` for
  reference (`src/lib/designs.ts`); nothing public links to them and they
  ask search engines to leave them out (`noindex`). They list
  courses from Convex, and `/designs/noir` is the home page's design with
  those courses. Copy is in
  `messages/{sv,en}.json` (Paraglide `m.*`), written in Sofie's own voice:
  warm, "du", exclamation marks, emoji as section markers.
- **Locale** comes from the `PARAGLIDE_LOCALE` cookie, then `Accept-Language`
  (any `en-*` → `en`, `sv*` → `sv`, see `src/lib/map-language-tag.ts`), then
  `sv`. The header button flips language without a reload
  (`setLocaleInPlace`). Server HTML is cached on Vercel's CDN per locale
  (`src/lib/cdn-cache.ts`, `src/lib/locale-cache-key.ts`, from Sous Vide
  Guide).
- **Build env:** `vite build` calls `parseBuildEnv`
  ([`src/lib/build-env.ts`](src/lib/build-env.ts)) first and fails naming
  every missing variable. `vite dev` does not check.

## Convex, auth and admin

Ported from [Marvetta](../../marvetta/web/README.md): `src/router.tsx` builds
one raf-query client per server request (reads wait for the request's cookie
token, `src/lib/request-convex.ts`) and, in the browser, a live client over
the Convex websocket. Better Auth runs in Convex; `/api/auth/*`
([`src/routes/api/auth/$.ts`](src/routes/api/auth/$.ts)) proxies to its HTTP
actions, and `src/lib/auth-client.ts` owns sign-in, sign-up, sign-out and
password reset.

- `/auth/login`, `/auth/signup`, `/auth/forgot-password`,
  `/auth/reset-password`. Nothing public links to sign-up or login.
  Where `hasDemoLogin` ([`src/lib/has-demo-login.ts`](src/lib/has-demo-login.ts):
  `vite dev`, or `VITE_HAS_DEMO_LOGIN=true` on previews) is on, `/auth/login`
  starts filled in with the demo admin (see
  [the project README](../README.md#demo-login)).
- `/admin` ([`src/routes/admin/route.tsx`](src/routes/admin/route.tsx)) is
  guarded in its loader: signed out → `/auth/login?redirect=…`; signed in
  without `isAdmin` → a friendly "not an admin" page. Admins list, create,
  edit and delete courses. How someone becomes an admin is in
  [the backend README](../backend/README.md#admins).
- Admin forms use `useZodForm` / `Form` / `FormGuardProvider` from
  [`src/components/Form.tsx`](src/components/Form.tsx) (react-hook-form +
  zod + `@workspace/form-guard`).
- **CDN cache:** `src/lib/cdn-cache.ts` never shares a render made with a
  session cookie (its HTML carries the visitor's Convex token) or one whose
  route asks for `private` / `no-store` (`/admin`). Public pages are fresh
  for a minute, then refreshed in the background, since courses change
  without a deploy.

### Public courses

Public pages read courses through one seam,
[`src/lib/public-courses.ts`](src/lib/public-courses.ts): prefetch
`publicCoursesQuery` (`courses.listPublic`) in the loader and read it with
`usePublicCourses` in the component. The entry is live in the browser, so an
admin's edit shows without a reload.

```tsx
import { load, swr } from "@raf-query/react";
import { publicCoursesQuery, usePublicCourses } from "@/lib/public-courses";

export const Route = createFileRoute("/designs/zine")({
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      courses: swr(publicCoursesQuery, {}),
    });
    return handles;
  },
  component: Page,
});

function Page() {
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  const courses = usePublicCourses(Route.useLoaderData().courses);
  return <ZineView courses={courses} locale={locale} />;
}
```

`loadPublicCourses()` still returns the placeholders synchronously for routes
that haven't switched yet.

### Maps and calendar links

- **Addresses** link to Google Maps through `googleMapsUrl(venue)`
  ([`src/lib/maps.ts`](src/lib/maps.ts)), in a new tab. Venue blurbs that
  only name the gym in prose add a "Hitta hit på Google Maps" link instead.
- **Calendar file:** `/calendar/<slug>.ics`
  ([`src/routes/calendar/{$slug}[.]ics.ts`](src/routes/calendar/{$slug}[.]ics.ts),
  linked through `courseCalendarPath`) reads `courses.getPublicBySlug` and
  answers an RFC 5545 download, 404 for drafts and unknown slugs. One
  weekly event per session day (`RRULE:FREQ=WEEKLY;COUNT=<weeks>`) from the
  first matching weekday on or after `startDate`, in `Europe/Stockholm`
  local time with its own `VTIMEZONE`, written in the visitor's locale. The
  pure builder, with escaping, 75-octet folding and CRLFs, is
  [`src/lib/ics.ts`](src/lib/ics.ts).
- **Google Calendar:** `googleCalendarSessionUrl(course, { locale, session })`
  ([`src/lib/calendar.ts`](src/lib/calendar.ts)) builds the same event as a
  Google "add event" link.
- [`<AddToCalendar>`](src/components/add-to-calendar.tsx) is a native
  `<details>` with the `.ics` link and one Google link per session day. It
  is unstyled; each design styles it through `className`.
  [`maps-and-calendar.test.tsx`](src/components/designs/maps-and-calendar.test.tsx)
  checks every design links each address to Maps and each course to its
  `.ics`.
