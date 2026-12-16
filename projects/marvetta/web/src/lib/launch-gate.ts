/**
 * The launch gate: until Marvetta launches, marvetta.com shows only the
 * coming-soon page. Every other page and API route answers 404, unless the
 * browser carries the early-access cookie (`early-access-token.ts`), which
 * `/early-access` sets for the coach invite code. It runs as global request
 * middleware (`src/start.ts`), before the router or any server function, so a
 * gated page never renders.
 *
 * A studio its coach has made live (`studios.live`) is the exception: its
 * public pages and its booking links' calendar files stay open to everyone
 * (`studioAddressOf`), checked against Convex and failing closed.
 *
 * It also keeps everything but the front page out of search results: every
 * other response gets `X-Robots-Tag: noindex`, gate or no gate.
 *
 * The gate hides the website. Convex's public queries and mutations stay
 * reachable on the deployment's own URL.
 */
import { isReservedHandle } from "@marvetta/backend/src/handles";

import { EARLY_ACCESS_COOKIE, verifyEarlyAccessToken } from "@/lib/early-access-token";
import type { EarlyAccessSecrets } from "@/lib/early-access-token";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";

export type LaunchGateEnv = Readonly<Record<string, string | undefined>>;

/**
 * Whether the gate is on. `MARVETTA_GATE=on` / `off` forces it either way
 * (tests, a local check). Otherwise `MARVETTA_LAUNCHED=true` lifts it, and
 * it is off in `vite dev` and on Vercel previews, so the product stays
 * testable there. Anything else, production included, is gated: an unknown
 * environment fails closed.
 */
export function isLaunchGateOn(opts: { dev: boolean; env: LaunchGateEnv }) {
  const forced = opts.env["MARVETTA_GATE"];
  if (forced === "on" || forced === "off") {
    return forced === "on";
  }
  if (opts.env["MARVETTA_LAUNCHED"] === "true") {
    return false;
  }
  return !opts.dev && opts.env["VERCEL_ENV"] !== "preview";
}

/**
 * The invite code and signing secret from the server's env, or `null` when
 * either is missing: then nobody can unlock, and the gate stays shut.
 */
export function earlyAccessSecretsFrom(env: LaunchGateEnv): EarlyAccessSecrets | null {
  const inviteCode = env["COACH_INVITE_CODE"]?.trim();
  const signingSecret = env["BETTER_AUTH_SECRET"];
  return inviteCode && signingSecret ? { inviteCode, signingSecret } : null;
}

/** Pages and files anyone may load while gated. */
const OPEN_PATHS: ReadonlySet<string> = new Set([
  "/",
  "/early-access",
  "/favicon.svg",
  "/robots.txt",
  "/sitemap.xml",
]);

/** Vite's hashed build output. Vercel serves it before the app, but local servers may not. */
const BUILD_ASSET = /^\/assets\/[\w.-]+\.\w+$/;

/** @internal exported for tests */
export function isOpenWhileGated(pathname: string) {
  return OPEN_PATHS.has(pathname) || BUILD_ASSET.test(pathname);
}

/** A gated path that a live studio opens: one of its pages, or a booking's calendar file. */
export type StudioAddress =
  | { kind: "slug"; slug: string }
  | { kind: "bookingToken"; token: string };

const SLUG = /^[a-z0-9-]{3,30}$/;

function decodedSegment(segment: string | undefined) {
  try {
    return segment === undefined ? "" : decodeURIComponent(segment);
  } catch {
    return "";
  }
}

/**
 * The studio a path belongs to: `/{slug}` and everything under it (schedule,
 * offerings, booking, booking links), or `/api/bookings/{token}/calendar`.
 * `null` for anything else, reserved top-level names included.
 *
 * @internal exported for tests
 */
export function studioAddressOf(pathname: string): StudioAddress | null {
  const segments = pathname.split("/").slice(1);
  if (segments[0] === "api") {
    const token = decodedSegment(segments[2]);
    const isCalendar =
      segments.length === 4 && segments[1] === "bookings" && segments[3] === "calendar";
    return isCalendar && token !== "" ? { kind: "bookingToken", token } : null;
  }
  const slug = decodedSegment(segments[0]).toLowerCase();
  if (!SLUG.test(slug) || isReservedHandle(slug)) {
    return null;
  }
  return { kind: "slug", slug };
}

/** Open files that look the same to everyone, so shared caches may keep them. */
function isOpenFile(pathname: string) {
  return isOpenWhileGated(pathname) && pathname !== "/" && pathname !== "/early-access";
}

/** The only responses search engines may index: the front page and the crawl files. */
const INDEXABLE_PATHS: ReadonlySet<string> = new Set(["/", "/robots.txt", "/sitemap.xml"]);

/** @internal exported for tests */
export function isIndexable(pathname: string) {
  return INDEXABLE_PATHS.has(pathname);
}

/**
 * A cookie's value from a `Cookie` header, or `undefined`.
 *
 * @internal exported for tests
 */
export function readCookie(header: string | null, name: string) {
  for (const part of header?.split(";") ?? []) {
    const separator = part.indexOf("=");
    if (separator !== -1 && part.slice(0, separator).trim() === name) {
      return part.slice(separator + 1).trim();
    }
  }
  return undefined;
}

export type LaunchGate = {
  enabled: boolean;
  /** Whether the studio at an address is live; must answer `false` when unsure. */
  isLiveStudio: (address: StudioAddress) => Promise<boolean>;
  /** Milliseconds since the epoch; a seam for tests. */
  now: () => number;
  secrets: EarlyAccessSecrets | null;
};

/** Whether the request carries a valid, unexpired early-access cookie. */
async function hasEarlyAccess(request: Request, gate: LaunchGate) {
  const token = readCookie(request.headers.get("cookie"), EARLY_ACCESS_COOKIE);
  if (!token || !gate.secrets) {
    return false;
  }
  return await verifyEarlyAccessToken(token, { nowMs: gate.now(), secrets: gate.secrets });
}

function escapeHtml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * The 404 a gated visitor gets: a small static page in the track's colours,
 * so nothing of the app (not even its scripts) is sent.
 *
 * @internal exported for tests
 */
export function gatedNotFound() {
  const title = escapeHtml(m.not_found_title());
  const back = escapeHtml(m.not_found_back());
  const html = `<!doctype html>
<html lang="${escapeHtml(getLocale())}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title>
<style>body{margin:0;min-height:100dvh;display:grid;place-content:center;gap:1.25rem;padding:1.5rem;background:#f6f0e4;color:#16120e;font-family:system-ui,sans-serif}h1{margin:0;font-size:clamp(2.5rem,9vw,4.5rem);font-style:italic;font-weight:900;line-height:.9;text-transform:uppercase}a{justify-self:start;border:2px solid currentColor;border-radius:.375rem;padding:.7rem 1rem;color:inherit;font-weight:700;text-decoration:none}a:hover{background:#d8452b;color:#fff;border-color:#d8452b}@media (prefers-color-scheme:dark){body{background:#16120e;color:#f6f0e4}}</style>
</head><body><h1>${title}</h1><a href="/">${back}</a></body></html>
`;
  return new Response(html, {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Type": "text/html; charset=utf-8",
      "X-Robots-Tag": "noindex",
    },
    status: 404,
  });
}

/**
 * Sets `headers` on `response`. Some responses (`Response.redirect`) have
 * immutable headers; those are copied around the same body instead.
 */
function withHeaders(response: Response, headers: Readonly<Record<string, string>>) {
  try {
    for (const [name, value] of Object.entries(headers)) {
      response.headers.set(name, value);
    }
    return response;
  } catch {
    const copy = new Response(response.body, response);
    for (const [name, value] of Object.entries(headers)) {
      copy.headers.set(name, value);
    }
    return copy;
  }
}

/** The headers every response through the gate gets, by path. */
function gateHeaders(opts: { enabled: boolean; pathname: string }) {
  const headers: Record<string, string> = {};
  if (!isIndexable(opts.pathname)) {
    headers["X-Robots-Tag"] = "noindex";
  }
  // While gated a page depends on the visitor's cookie, so no shared cache
  // may keep it. The open files are the same for everyone.
  if (opts.enabled && !isOpenFile(opts.pathname)) {
    headers["Cache-Control"] = "private, no-store";
  }
  return headers;
}

/** Whether `pathname` belongs to a live studio. Any failure keeps it shut. */
async function isLiveStudioPath(pathname: string, gate: LaunchGate) {
  const address = studioAddressOf(pathname);
  return address !== null && (await gate.isLiveStudio(address).catch(() => false));
}

/** What the app needs to know about the gate, passed on as request context. */
export type LaunchState = {
  /** The gate is up: only `/` and `/early-access` are open to everyone. */
  gated: boolean;
  /** This browser has a valid early-access cookie. */
  unlocked: boolean;
};

/**
 * Runs `next` (the router, a server route or a server function) only if the
 * gate lets the request through, handing it the {@link LaunchState}, and adds
 * the gate's headers to what it answers. Otherwise answers
 * {@link gatedNotFound}. Generic over what `next` returns, so the request
 * middleware's result (and its context type) passes straight through.
 */
export async function applyLaunchGate<TResult extends { response: Response }>(
  request: Request,
  opts: { gate: LaunchGate; next: (launch: LaunchState) => Promise<TResult> },
): Promise<TResult | Response> {
  const pathname = new URL(request.url).pathname;
  const launch: LaunchState = {
    gated: opts.gate.enabled,
    unlocked: await hasEarlyAccess(request, opts.gate),
  };
  if (
    launch.gated &&
    !launch.unlocked &&
    !isOpenWhileGated(pathname) &&
    !(await isLiveStudioPath(pathname, opts.gate))
  ) {
    return gatedNotFound();
  }
  const result = await opts.next(launch);
  return {
    ...result,
    response: withHeaders(result.response, gateHeaders({ enabled: launch.gated, pathname })),
  };
}
