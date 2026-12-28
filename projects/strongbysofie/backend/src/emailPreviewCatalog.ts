/**
 * Which emails the admin's email preview (`/admin/emails`) has, and the
 * made-up cases each can be shown in. Apart from `emailPreviews.ts`, which
 * renders them, so the web app can list them without loading React Email.
 */
import type { RenderedEmail } from "@strongbysofie/email";
import type { SupportedLocale } from "./i18n";

export type { RenderedEmail };

/** Every email the site sends, in the order a booking meets them. */
export const EMAIL_PREVIEW_IDS = [
  "booking-confirmation",
  "booking-notification",
  "receipt",
  "free-booking",
  "password-reset",
] as const;

export type EmailPreviewId = (typeof EMAIL_PREVIEW_IDS)[number];

/** The made-up cases each email can be previewed in; the first is the default. */
export const EMAIL_PREVIEWS = {
  "booking-confirmation": [
    "course-payment",
    "course-pay-later",
    "single-payment",
    "single-pay-later",
  ],
  "booking-notification": ["course", "single"],
  "free-booking": ["course", "single"],
  "password-reset": ["default"],
  receipt: ["course", "single"],
} as const satisfies Record<EmailPreviewId, ReadonlyArray<string>>;

export type EmailPreviewVariant = (typeof EMAIL_PREVIEWS)[EmailPreviewId][number];

/**
 * Whether the made-up seller is VAT-registered (at 6%) or not: every
 * email that prints a price can be previewed both ways. The first is the
 * default.
 */
export const EMAIL_PREVIEW_VATS = ["registered", "unregistered"] as const;

export type EmailPreviewVat = (typeof EMAIL_PREVIEW_VATS)[number];

/** The emails whose prices say something about VAT: all but the password reset and the free one. */
export function previewShowsVat(email: EmailPreviewId) {
  return email !== "password-reset" && email !== "free-booking";
}

/** The VAT case `vat` names, else the first. */
export function previewVat(vat: string): EmailPreviewVat {
  return EMAIL_PREVIEW_VATS.find((candidate) => candidate === vat) ?? "registered";
}

/** Which email, in which made-up case and language, from a seller with or without VAT. */
export type EmailPreviewRequest = {
  readonly email: EmailPreviewId;
  readonly locale: SupportedLocale;
  /** One of the email's own; anything else shows its first. */
  readonly variant: string;
  /** One of {@link EMAIL_PREVIEW_VATS}; anything else is `registered`. */
  readonly vat: string;
};

/** The variant `request` names when it is one of the email's, else the email's first. */
export function previewVariant(
  request: Pick<EmailPreviewRequest, "email" | "variant">,
): EmailPreviewVariant {
  const variants: ReadonlyArray<EmailPreviewVariant> = EMAIL_PREVIEWS[request.email];
  return variants.find((variant) => variant === request.variant) ?? variants[0] ?? "default";
}
