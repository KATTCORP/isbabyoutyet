/**
 * The studio a public page belongs to, for the routes under `/$handle`:
 * the layout's loader resolves the slug (404, redirect) and picks the
 * page's language; children read both from here, live.
 */
import { useQuery } from "@raf-query/react";
import { getRouteApi, notFound } from "@tanstack/react-router";
import { convexQuery } from "@workspace/convex-query";
import { api } from "@marvetta/backend/convex/_generated/api";
import type { StudioPage } from "@marvetta/backend/convex/publicDto";
import type { FunctionReturnType } from "convex/server";
import { use } from "react";

import type { Locale } from "@/paraglide/runtime";

const studioRoute = getRouteApi("/$handle");

/** What every page under `/$handle` knows about its studio. */
export type StudioSite = {
  /** The visitor's chosen language, else the studio's own. */
  locale: Locale;
  /**
   * The studio, its content and published offerings, live; the studio in
   * the look the page renders in (a showcase studio's `?theme=` try-out).
   */
  page: StudioPage;
};

/**
 * What a live query under `/$handle` answered, or the router's 404 when it
 * no longer answers: the loaders turned a missing studio, offering or
 * booking away, so null here means it went while the page was open.
 */
export function found<Value>(value: Value | null): Value {
  if (value === null) {
    throw notFound();
  }
  return value;
}

/** `publicStudio.page` as a studio's page; a redirect or nothing is a 404 (the handle changed while open). */
export function studioPageOr404(
  page: FunctionReturnType<typeof api.publicStudio.page>,
): StudioPage {
  return found(page?.kind === "studio" ? page : null);
}

/** The studio page (live) and the language the page renders in. */
export function useStudioSite(): StudioSite {
  const data = studioRoute.useLoaderData();
  const [pageThenable] = useQuery(convexQuery(api.publicStudio.page), data.page);
  const page = studioPageOr404(use(pageThenable));
  return { locale: data.locale, page: { ...page, studio: { ...page.studio, ...data.look } } };
}

/** `/old-name/schedule?week=1` moved to `new-name`: `/new-name/schedule?week=1`. */
export function movedHref(opts: { pathname: string; search: string; slug: string }): string {
  const rest = opts.pathname.split("/").slice(2).join("/");
  return `/${opts.slug}${rest ? `/${rest}` : ""}${opts.search}`;
}
