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
import { toast } from "sonner";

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
  "password-reset": { hint: m.admin_email_password_reset_hint, name: m.admin_email_password_reset },
  receipt: { hint: m.admin_email_receipt_hint, name: m.admin_email_receipt },
} as const satisfies Record<EmailPreviewId, { hint: () => string; name: () => string }>;

const variantNames = {
  course: m.admin_email_variant_course,
  "course-invoiced": m.admin_email_variant_course_invoiced,
  "course-paid": m.admin_email_variant_course_paid,
  default: m.admin_email_variant_default,
  "no-email": m.admin_email_variant_no_email,
  single: m.admin_email_variant_single,
  "single-invoiced": m.admin_email_variant_single_invoiced,
  "single-paid": m.admin_email_variant_single_paid,
  "single-vat": m.admin_email_variant_single_vat,
} as const satisfies Record<EmailPreviewVariant, () => string>;

/** A made-up case's name: "Kurs, betald med Swish". */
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
