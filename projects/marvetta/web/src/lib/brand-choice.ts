import { createIsomorphicFn } from "@tanstack/react-start";
import { getCookie, setCookie } from "@tanstack/react-start/server";

import { DEFAULT_BRAND, isBrandKey } from "@/lib/brands";
import type { BrandKey } from "@/lib/brands";

/**
 * Remembers the brand a previewer last picked, across reloads.
 * @internal exported for tests
 */
export const BRAND_COOKIE = "MARVETTA_BRAND";

/** The query parameter that picks a brand: `/?brand=ringside`. */
const BRAND_PARAM = "brand";

const ONE_YEAR_IN_SECONDS = 60 * 60 * 24 * 365;

/** Where the saved choice lives: the request on the server, `document.cookie` in the browser. */
export type BrandCookieStore = {
  read: () => string | undefined;
  write: (brand: BrandKey) => void;
};

/**
 * What decides the brand of a page view.
 * @internal exported for tests
 */
export type BrandRequest = {
  /** Off in production: every page renders {@link DEFAULT_BRAND}. */
  enabled: boolean;
  /** The `?brand=` value, if any. */
  param: string | null;
  /** The {@link BRAND_COOKIE} value, if any. */
  saved: string | undefined;
};

/**
 * The brand to render: a valid `?brand=`, then the saved one, then the default.
 * @internal exported for tests
 */
export function resolveBrand(request: BrandRequest): BrandKey {
  if (!request.enabled) {
    return DEFAULT_BRAND;
  }
  if (isBrandKey(request.param)) {
    return request.param;
  }
  return isBrandKey(request.saved) ? request.saved : DEFAULT_BRAND;
}

/**
 * The `?brand=` value in a location's search string (`?brand=…&…`).
 * @internal exported for tests
 */
export function brandParam(searchStr: string) {
  return new URLSearchParams(searchStr).get(BRAND_PARAM);
}

/**
 * A `document.cookie` assignment that saves `brand` for a year, site-wide.
 * @internal exported for tests
 */
export function serializeBrandCookie(brand: BrandKey) {
  return `${BRAND_COOKIE}=${brand}; Path=/; Max-Age=${ONE_YEAR_IN_SECONDS}; SameSite=Lax`;
}

/**
 * The {@link BRAND_COOKIE} value in a `Cookie` header or `document.cookie`.
 * @internal exported for tests
 */
export function readBrandCookie(cookies: string) {
  for (const pair of cookies.split(";")) {
    const [name, value] = pair.trim().split("=");
    if (name === BRAND_COOKIE) {
      return value;
    }
  }
  return undefined;
}

/**
 * The browser's cookie jar.
 * @internal exported for tests
 */
export const documentBrandCookie: BrandCookieStore = {
  read: () => readBrandCookie(document.cookie),
  write: (brand) => {
    // oxlint-disable-next-line unicorn/no-document-cookie -- Cookie Store API is not in Safari < 18.4
    document.cookie = serializeBrandCookie(brand);
  },
};

/**
 * The cookie store for where this code runs: the request's cookies (and the
 * response's `Set-Cookie`) on the server, `document.cookie` in the browser.
 * The Start compiler keeps one branch per bundle. `getRouter` puts it in
 * router context, so tests (which run uncompiled) can hand in their own.
 */
export const brandCookieStore = createIsomorphicFn()
  .server((): BrandCookieStore => ({
    read: () => getCookie(BRAND_COOKIE),
    write: (brand) => {
      setCookie(BRAND_COOKIE, brand, {
        maxAge: ONE_YEAR_IN_SECONDS,
        path: "/",
        sameSite: "lax",
      });
    },
  }))
  .client(() => documentBrandCookie);

/** How {@link chooseBrand} reaches the outside world. */
export type BrandChoiceDeps = {
  enabled: boolean;
  store: BrandCookieStore;
};

/**
 * The brand for a navigation to `searchStr`. Runs in the root `beforeLoad`, on
 * the server for the first render (so the HTML already wears the brand) and in
 * the browser after that. A valid `?brand=` is saved, so the choice sticks
 * after the parameter is gone.
 */
export function chooseBrand(searchStr: string, deps: BrandChoiceDeps): BrandKey {
  if (!deps.enabled) {
    return DEFAULT_BRAND;
  }
  const param = brandParam(searchStr);
  const brand = resolveBrand({ enabled: true, param, saved: deps.store.read() });
  if (brand === param) {
    deps.store.write(brand);
  }
  return brand;
}
