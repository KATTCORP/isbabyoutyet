/**
 * The admin's email preview (`/admin/emails`): what each email and each of
 * its made-up cases is called, and how a preview is chosen in the address.
 * The emails and their data are the backend's (`emailPreviews.ts`), rendered
 * by the same `render*` functions the backend sends with.
 */
import { EMAIL_PREVIEW_IDS, previewVariant } from "@strongbysofie/backend/src/emailPreviewCatalog";
import type {
  EmailPreviewId,
  EmailPreviewVariant,
  RenderedEmail,
} from "@strongbysofie/backend/src/emailPreviewCatalog";
import type { ClassCancelledEmailContext } from "@strongbysofie/backend/src/emailInputs";
import { toast } from "sonner";

import { queryOptions } from "@/lib/query-client";

import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

export const EMAIL_WIDTHS = ["desktop", "phone"] as const;
export type EmailWidth = (typeof EMAIL_WIDTHS)[number];

/** How wide the frame is, in CSS pixels: the classic email width, and a common phone. */
export const EMAIL_WIDTH_PX = { desktop: 600, phone: 375 } as const satisfies Record<
  EmailWidth,
  number
>;

export const EMAIL_VIEWS = ["html", "text"] as const;
type EmailView = (typeof EMAIL_VIEWS)[number];

/** Each email's name and what it is for, as the list says them. */
export const emailNames = {
  "booking-confirmation": {
    hint: m.admin_email_booking_confirmation_hint,
    name: m.admin_email_booking_confirmation,
  },
  "booking-notification": {
    hint: m.admin_email_booking_notification_hint,
    name: m.admin_email_booking_notification,
  },
  "class-cancelled": {
    hint: m.admin_email_class_cancelled_hint,
    name: m.admin_email_class_cancelled,
  },
  "password-reset": { hint: m.admin_email_password_reset_hint, name: m.admin_email_password_reset },
  receipt: { hint: m.admin_email_receipt_hint, name: m.admin_email_receipt },
} as const satisfies Record<EmailPreviewId, { hint: () => string; name: () => string }>;

const variantNames = {
  course: m.admin_email_variant_course,
  "course-invoice": m.admin_email_variant_course_invoice,
  "course-payment": m.admin_email_variant_course_payment,
  default: m.admin_email_variant_default,
  single: m.admin_email_variant_single,
  "single-invoice": m.admin_email_variant_single_invoice,
  "single-payment": m.admin_email_variant_single_payment,
  "single-vat": m.admin_email_variant_single_vat,
} as const satisfies Record<EmailPreviewVariant, () => string>;

/** A made-up case's name: "Kurs, med bankgiro och Swish". */
export function variantName(variant: EmailPreviewVariant) {
  return variantNames[variant]();
}

/** The email an address names, or `null` for one the site doesn't send. */
export function emailPreviewId(param: string): EmailPreviewId | null {
  return EMAIL_PREVIEW_IDS.find((id) => id === param) ?? null;
}

/** What the preview shows, all of it in the address. */
export type EmailPreviewSearch = {
  readonly lang: Locale;
  readonly variant: EmailPreviewVariant;
  readonly view: EmailView;
  readonly width: EmailWidth;
};

/** The address's choices, each left out meaning its default: the page's language, the first case, as email, desktop. */
export type EmailPreviewQuery = {
  readonly lang: Locale | undefined;
  readonly variant: string | undefined;
  readonly view: EmailView | undefined;
  readonly width: EmailWidth | undefined;
};

/** Every choice made: the address's, or the default. */
export function emailPreviewSearch(
  email: EmailPreviewId,
  opts: { locale: Locale; query: EmailPreviewQuery },
): EmailPreviewSearch {
  return {
    lang: opts.query.lang ?? opts.locale,
    variant: previewVariant({ email, variant: opts.query.variant ?? "" }),
    view: opts.query.view ?? "html",
    width: opts.query.width ?? "desktop",
  };
}

/**
 * The email rendered as the backend would send it from `siteUrl`, in the
 * chosen case and language. Imported on demand, so React Email stays out of
 * every other page's bundle.
 */
export async function renderPreview(
  request: { email: EmailPreviewId; lang: Locale; variant: string },
  siteUrl: string,
): Promise<RenderedEmail> {
  const previews = await import("@strongbysofie/backend/src/emailPreviews");
  return await previews.renderEmailPreview(
    { email: request.email, locale: request.lang, variant: request.variant },
    { siteUrl, subjectPrefix: "" },
  );
}

/**
 * The cancel form's email preview as a query, rendered by `render` (the
 * route passes the backend's own rendering, imported on demand; tests a
 * stand-in). One factory per page, made once: raf-query keys its entries by
 * the factory and the email's context, so each thing typed is one rendering,
 * read with `waterfallHandle` (the input is only known while typing).
 */
export function classCancelledEmailQueryOf(
  render: (context: ClassCancelledEmailContext) => Promise<RenderedEmail>,
) {
  return (context: ClassCancelledEmailContext) =>
    queryOptions({
      queryFn: async () => await render(context),
      queryKey: ["classCancelledEmail", context],
      // The same text renders the same email: never stale, and a failure isn't retried.
      retry: false,
      staleTime: Infinity,
    });
}

/** The cancel form's email preview query (`classCancelledEmailQueryOf`). */
export type ClassCancelledEmailQuery = ReturnType<typeof classCancelledEmailQueryOf>;

/** Sends the test and says where it went, or that it failed. */
export async function sendTestEmail(send: () => Promise<{ to: string }>) {
  await send().then(
    (sent) => {
      toast.success(m.admin_emails_sent({ to: sent.to }));
    },
    () => {
      toast.error(m.admin_emails_send_failed());
    },
  );
}
