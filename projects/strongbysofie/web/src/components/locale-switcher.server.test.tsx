import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { renderToString } from "react-dom/server";
import { expect, test } from "vitest";

import { LocaleSwitcher } from "@/components/locale-switcher";
import { keepAddressLocale } from "@/lib/address-locale";
import { registerLocaleStrategies } from "@/lib/locale-strategy";
import { paraglideMiddleware } from "@/paraglide/server";
import { Route as LoginRoute } from "@/routes/auth/login";

registerLocaleStrategies();

type PageRequest = {
  readonly address: string;
  /** The visitor's locale cookie. */
  readonly cookie: string;
};

type ServerLink = Record<"href" | "hrefLang" | "label" | "lang", string | undefined>;

/** The language link's `<a>`, in the HTML the server sends for `address`. */
async function serverLink(input: PageRequest): Promise<ServerLink> {
  const rootRoute = createRootRoute({
    component: () => (
      <>
        <LocaleSwitcher />
        <Outlet />
      </>
    ),
    search: { middlewares: [keepAddressLocale] },
  });
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: [input.address] }),
    isServer: true,
    routeTree: rootRoute.addChildren([
      createRoute({ getParentRoute: () => rootRoute, path: "/" }),
      createRoute({ getParentRoute: () => rootRoute, path: "/book/$slug" }),
      createRoute({
        getParentRoute: () => rootRoute,
        path: "/auth/login",
        validateSearch: LoginRoute.options.validateSearch,
      }),
    ]),
  });
  const response = await paraglideMiddleware(
    new Request(`https://sofie.test${input.address}`, {
      headers: { cookie: `PARAGLIDE_LOCALE=${input.cookie}` },
    }),
    async () => {
      await router.load();
      return new Response(renderToString(<RouterProvider router={router} />));
    },
  );
  const link = /<a [^>]*>/.exec(await response.text())?.[0] ?? "";
  const attribute = (name: string) =>
    new RegExp(` ${name}="([^"]*)"`, "i").exec(link)?.[1]?.replaceAll("&amp;", "&");
  return {
    href: attribute("href"),
    hrefLang: attribute("hreflang"),
    label: attribute("aria-label"),
    lang: attribute("lang"),
  };
}

test("the server's HTML links each page to itself in the other language", async () => {
  expect(await serverLink({ address: "/", cookie: "sv" })).toEqual({
    href: "/?lang=en",
    hrefLang: "en",
    label: "Byt språk till English",
    lang: "en",
  });
  expect(await serverLink({ address: "/?lang=en", cookie: "sv" })).toMatchObject({
    href: "/?lang=sv",
    hrefLang: "sv",
    lang: "sv",
  });
  expect(
    await serverLink({ address: "/book/tjejpass-2027?utm_source=mail", cookie: "sv" }),
  ).toMatchObject({ href: "/book/tjejpass-2027?utm_source=mail&lang=en" });
});

test("the Swedish link names Swedish, so it wins over a cookie that says English", async () => {
  const link = await serverLink({ address: "/book/tjejpass-2027", cookie: "en" });
  expect(link.href).toBe("/book/tjejpass-2027?lang=sv");

  // Opened with that same cookie, it is Swedish: it links back to English.
  expect(await serverLink({ address: link.href ?? "", cookie: "en" })).toMatchObject({
    href: "/book/tjejpass-2027?lang=en",
  });
});

test("a login page keeps where it leads", async () => {
  expect(
    await serverLink({ address: "/auth/login?redirect=%2Fadmin%2Fcourses", cookie: "sv" }),
  ).toMatchObject({ href: "/auth/login?redirect=%2Fadmin%2Fcourses&lang=en" });
  expect(
    await serverLink({ address: "/auth/login?lang=en&redirect=%2Fadmin", cookie: "sv" }),
  ).toMatchObject({ href: "/auth/login?lang=sv&redirect=%2Fadmin" });
});
