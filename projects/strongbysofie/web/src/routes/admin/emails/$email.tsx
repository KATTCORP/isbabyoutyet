import { createFileRoute, notFound } from "@tanstack/react-router";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { EMAIL_PREVIEWS, EMAIL_PREVIEW_VATS } from "@strongbysofie/backend/src/emailPreviewCatalog";
import { useAction } from "convex/react";
import { useTransition } from "react";
import { z } from "zod";

import { EmailPreviewView } from "@/components/admin/emails-view";
import { searchLocale } from "@/lib/address-locale";
import {
  EMAIL_VIEWS,
  EMAIL_WIDTHS,
  emailNames,
  emailPreviewId,
  emailPreviewSearch,
  renderPreview,
  sendTestEmail,
} from "@/lib/email-previews";
import { siteOrigin } from "@/lib/site-url";
import { useLocale } from "@/lib/use-locale";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";

export const Route = createFileRoute("/admin/emails/$email")({
  // Case, VAT, language, width and view live in the address, so a preview can be
  // linked to and the back button undoes a choice.
  validateSearch: z.object({
    emailLang: z.enum(["sv", "en"]).optional(),
    variant: z.string().optional(),
    vat: z.enum(EMAIL_PREVIEW_VATS).optional(),
    view: z.enum(EMAIL_VIEWS).optional(),
    width: z.enum(EMAIL_WIDTHS).optional(),
  }),
  loaderDeps: (opts) => ({
    emailLang: opts.search.emailLang,
    // The default for `emailLang`.
    lang: searchLocale(opts.search),
    variant: opts.search.variant,
    vat: opts.search.vat,
  }),
  // Rendered with the very `render*` functions the backend sends with, from
  // the made-up data built into `emailPreviews.ts`.
  loader: async (opts) => {
    const email = emailPreviewId(opts.params.email);
    if (email === null) {
      throw notFound();
    }
    const rendered = await renderPreview(
      {
        email,
        lang: opts.deps.emailLang ?? getLocale(),
        variant: opts.deps.variant ?? "",
        vat: opts.deps.vat ?? "",
      },
      siteOrigin(),
    );
    return { rendered };
  },
  head: (opts) => {
    const email = emailPreviewId(opts.params.email);
    const name = email === null ? m.admin_emails_title() : emailNames[email].name();
    return { meta: [{ title: `${name} · ${m.app_name()}` }] };
  },
  component: EmailPreviewPage,
});

function EmailPreviewPage() {
  const locale = useLocale();
  const params = Route.useParams();
  const query = Route.useSearch();
  const rendered = Route.useLoaderData({ select: (data) => data.rendered });
  const sendTest = useAction(api.emailPreview.sendTest);
  const [sending, startSending] = useTransition();
  // The loader turned away anything else.
  const email = emailPreviewId(params.email) ?? "booking-confirmation";
  const search = emailPreviewSearch(email, {
    locale,
    query: {
      emailLang: query.emailLang,
      variant: query.variant,
      vat: query.vat,
      view: query.view,
      width: query.width,
    },
  });

  return (
    <EmailPreviewView
      email={email}
      onSendTest={() => {
        startSending(async () => {
          await sendTestEmail(
            async () =>
              await sendTest({
                email,
                locale: search.emailLang,
                variant: search.variant,
                vat: search.vat,
              }),
          );
        });
      }}
      rendered={rendered}
      search={search}
      sending={sending}
      variants={EMAIL_PREVIEWS[email]}
    />
  );
}
