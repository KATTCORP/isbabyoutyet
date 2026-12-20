/**
 * Form drafts live in cookies (`@workspace/ui-patterns/form`'s
 * `FormDraftCookies`), and the server renders them, with no flash of the
 * empty form on a reload, only on pages the CDN never shares:
 * `/dashboard` and below (the `_auth` layout): every response there is `private, no-store`. `/auth/login` and `/auth/signup` are shared pages here (`personal-cache-key.ts`), so not these.
 *
 * Everywhere else a draft cookie would put one visitor's draft into a copy
 * served to others, so it never reaches the app: `server.ts` strips draft
 * cookies from those requests (`withoutFormDraftCookies`), the page
 * renders the defaults, and the draft fills in after hydration, as with
 * `sessionStorage`. As a last guard `finishCaching` never shares a
 * response whose request still carried one.
 */
import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequestUrl } from "@tanstack/react-start/server";
import { withoutFormDraftCookies, type FormDraftCookies } from "@workspace/ui-patterns/form";
import { session } from "@workspace/ui-patterns/session";

/** The pages whose server render reads draft cookies. A path left out only keeps the flash. */
const DRAFT_PAGES = /^\/dashboard(?:\/|$)/;

/**
 * Whether the server render of `pathname` reads draft cookies (`server.ts` keeps them for it).
 *
 * @internal Exported for tests.
 */
export function draftCookiesReachServer(pathname: string) {
  return DRAFT_PAGES.test(pathname);
}

/**
 * `request` as the app gets it (`server.ts`): with its draft cookies on a
 * page that reads them, without them everywhere else (pages the CDN may
 * share, server functions, `/api`, which also forwards cookies to Convex).
 */
export function keepDraftCookiesWhereRead(request: Request) {
  return draftCookiesReachServer(new URL(request.url).pathname)
    ? request
    : withoutFormDraftCookies(request);
}

/** The app's drafts, for `AppFormProvider`: the same answer on the server and while hydrating. */
export const formDraftCookies: FormDraftCookies = {
  readOnServer: createIsomorphicFn()
    .server(() => draftCookiesReachServer(getRequestUrl().pathname))
    .client(() => draftCookiesReachServer(window.location.pathname)),
  session,
};
