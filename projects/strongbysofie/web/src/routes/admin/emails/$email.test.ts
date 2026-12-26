import { isNotFound } from "@tanstack/react-router";
import type { RenderedEmail } from "@strongbysofie/backend/src/emailPreviewCatalog";
import { expect, test } from "vitest";

import { Route } from "@/routes/admin/emails/$email";

type Deps = {
  emailLang: "en" | "sv" | undefined;
  /** The page's own language, the default for the email's. */
  lang: "en" | "sv" | null;
  variant: string | undefined;
  vat: "registered" | "unregistered" | undefined;
};

// @ts-expect-error — stub loader opts are the fields this route reads
const loader: (opts: {
  deps: Omit<Deps, "lang">;
  params: { email: string };
}) => Promise<{ rendered: RenderedEmail }> = Route.options.loader;

// @ts-expect-error — the head reads only the email from its match
const head: (opts: { params: { email: string } }) => { meta: ReadonlyArray<{ title: string }> } =
  Route.options.head;

test("an email's preview is rendered in the loader, in the page's language unless one is chosen", async () => {
  const sv = await loader({
    deps: { emailLang: undefined, variant: undefined, vat: undefined },
    params: { email: "booking-confirmation" },
  });
  expect(sv.rendered.subject).toBe("Du är bokad: Mammaträning vår 🥊");
  // The first case: a course, with bankgiro and Swish, from a seller with VAT.
  expect(sv.rendered.text).toContain("bankgiro 000-0000");
  expect(sv.rendered.text).toContain("Inkl. 6% moms");

  const en = await loader({
    deps: { emailLang: "en", variant: "single-pay-later", vat: "unregistered" },
    params: { email: "booking-confirmation" },
  });
  expect(en.rendered.subject).toBe("You're booked: Between-the-holidays class 🥊");
  expect(en.rendered.text).not.toContain("bankgiro");
  expect(en.rendered.text).toContain("No VAT added");
});

test("an email the site doesn't send is not found", async () => {
  await expect(
    loader({
      deps: { emailLang: undefined, variant: undefined, vat: undefined },
      params: { email: "nyhetsbrev" },
    }),
  ).rejects.toSatisfy((error) => isNotFound(error));
});

test("the page is titled by the email's name", () => {
  expect(head({ params: { email: "receipt" } }).meta[0]?.title).toMatch(/^Kvitto · /);
  expect(head({ params: { email: "nyhetsbrev" } }).meta[0]?.title).toMatch(/^E-post · /);
});

// @ts-expect-error — loaderDeps reads only the search
const loaderDeps: (opts: { search: Record<string, string> }) => Deps = Route.options.loaderDeps;

test("only the case, the VAT and the languages render the email again; width and view only change the frame", () => {
  expect(
    loaderDeps({
      search: {
        emailLang: "en",
        lang: "sv",
        variant: "single",
        vat: "unregistered",
        view: "text",
        width: "phone",
      },
    }),
  ).toStrictEqual({ emailLang: "en", lang: "sv", variant: "single", vat: "unregistered" });
});
