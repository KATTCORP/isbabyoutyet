import { expect, test, vi } from "vitest";
import { toast } from "sonner";

import {
  emailPreviewId,
  emailPreviewSearch,
  sendTestEmail,
  variantName,
  vatNames,
} from "@/lib/email-previews";
import { m } from "@/paraglide/messages";

test("only the emails the site sends have a preview", () => {
  expect(emailPreviewId("receipt")).toBe("receipt");
  expect(emailPreviewId("nyhetsbrev")).toBeNull();
});

test("what the address leaves out is the default: the page's language, the first case, with VAT, as email, desktop", () => {
  const none: Parameters<typeof emailPreviewSearch>[1]["query"] = {
    emailLang: undefined,
    variant: undefined,
    vat: undefined,
    view: undefined,
    width: undefined,
  };
  expect(emailPreviewSearch("receipt", { locale: "en", query: none })).toEqual({
    emailLang: "en",
    variant: "course",
    vat: "registered",
    view: "html",
    width: "desktop",
  });
  expect(
    emailPreviewSearch("receipt", {
      locale: "en",
      query: {
        emailLang: "sv",
        variant: "single",
        vat: "unregistered",
        view: "text",
        width: "phone",
      },
    }),
  ).toEqual({
    emailLang: "sv",
    variant: "single",
    vat: "unregistered",
    view: "text",
    width: "phone",
  });
  // A case the email doesn't have shows its first.
  expect(
    emailPreviewSearch("receipt", { locale: "sv", query: { ...none, variant: "course-payment" } })
      .variant,
  ).toBe("course");
  // The old "single-vat" case is gone (VAT is its own choice): it shows the first.
  expect(
    emailPreviewSearch("receipt", { locale: "sv", query: { ...none, variant: "single-vat" } })
      .variant,
  ).toBe("course");
  expect(variantName("single")).toBe(m.admin_email_variant_single());
  expect(vatNames.unregistered()).toBe(m.admin_email_vat_unregistered());
});

test("a test says where it went, or that it failed", async () => {
  using sent = vi.spyOn(toast, "success").mockImplementation(() => "");
  using failed = vi.spyOn(toast, "error").mockImplementation(() => "");

  await sendTestEmail(async () => ({ to: "sofie@example.com" }));
  expect(sent).toHaveBeenCalledWith(m.admin_emails_sent({ to: "sofie@example.com" }));

  await sendTestEmail(async () => {
    throw new Error("Not authorized");
  });
  expect(failed).toHaveBeenCalledWith(m.admin_emails_send_failed());
});
