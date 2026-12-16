import { studioLocale } from "@marvetta/backend/src/i18n";
import { load, swr, useQuery } from "@raf-query/react";
import {
  createFileRoute,
  notFound,
  Outlet,
  redirect,
  retainSearchParams,
  useMatch,
  useRouter,
} from "@tanstack/react-router";
import { convexQuery } from "@workspace/convex-query";
import { api } from "@marvetta/backend/convex/_generated/api";
import { use } from "react";

import { StudioSiteView } from "@/components/site/site-shell";
import { StudioNotFoundView } from "@/components/site/site-not-found";
import { setLocaleInPlace } from "@/lib/paraglide-setup";
import { movedHref, studioPageOr404 } from "@/lib/studio-page";
import {
  THEME_PREVIEW_PARAMS,
  lookOverride,
  studioLook,
  themePreviewSearchSchema,
} from "@/lib/theme-preview";
import { m } from "@/paraglide/messages";

/**
 * A studio's public site at `marvetta.com/{slug}`, the catch-all after the
 * app's own routes (which `RESERVED_HANDLES` keeps out of handles). The
 * loader resolves the slug: an unknown one is a 404, an old handle or a
 * claimed placeholder id (or the handle in other letter case) moves for
 * good to the studio's address, keeping the rest of the path. Pages render
 * in the language the visitor picked, else the studio's own; `<body>`
 * takes the studio's theme and accent (see `__root.tsx`). A showcase studio
 * takes `?theme=` and `?accent=` to try another look (`theme-preview.ts`),
 * kept on every link and navigation inside the site.
 */
export const Route = createFileRoute("/$handle")({
  validateSearch: themePreviewSearchSchema,
  search: { middlewares: [retainSearchParams([...THEME_PREVIEW_PARAMS])] },
  loaderDeps: (opts) => lookOverride(opts.search),
  loader: async (opts) => {
    const slug = opts.params.handle;
    const [handles, data] = await load(opts.context.queryClient, {
      page: swr(convexQuery(api.publicStudio.page), { slug }),
    });
    const page = data.page;
    if (page === null) {
      throw notFound();
    }
    if (page.kind === "redirect" || page.studio.slug !== slug) {
      throw redirect({
        href: movedHref({
          pathname: opts.location.pathname,
          search: opts.location.searchStr,
          slug: page.kind === "redirect" ? page.handle : page.studio.slug,
        }),
        statusCode: 301,
      });
    }
    return {
      locale: studioLocale({ studio: page.studio, wanted: opts.context.localeChoice() }),
      look: studioLook({ override: opts.deps, studio: page.studio }),
      page: handles.page,
    };
  },
  component: StudioLayout,
  notFoundComponent: StudioNotFound,
});

function StudioLayout() {
  const data = Route.useLoaderData();
  const [pageThenable] = useQuery(convexQuery(api.publicStudio.page), data.page);
  const page = studioPageOr404(use(pageThenable));
  const router = useRouter();
  const schedule = useMatch({ from: "/$handle/schedule", shouldThrow: false });
  const home = useMatch({ from: "/$handle/", shouldThrow: false });
  const booking = useMatch({ from: "/$handle/booking/$token", shouldThrow: false });

  return (
    <StudioSiteView
      locale={data.locale}
      look={data.look}
      onLocaleChange={(next) => {
        // The choice goes in the language cookie; invalidating re-runs the
        // loaders, which read it and re-render every page in it.
        void setLocaleInPlace(next).then(() => router.invalidate());
      }}
      page={schedule ? "schedule" : home ? "home" : booking ? "booking" : "other"}
      studio={page.studio}
    >
      <Outlet />
    </StudioSiteView>
  );
}

function StudioNotFound() {
  return <StudioNotFoundView body={m.site_not_found_body()} title={m.site_not_found_title()} />;
}
