// @vitest-environment jsdom
import { EMAIL_PREVIEWS, EMAIL_PREVIEW_IDS } from "@strongbysofie/backend/src/emailPreviewCatalog";
import { renderEmailPreview } from "@strongbysofie/backend/src/emailPreviews";
import { fireEvent, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { EmailListView, EmailPreviewView } from "@/components/admin/emails-view";
import type { EmailPreviewSearch } from "@/lib/email-previews";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";

const ENVELOPE: Parameters<typeof renderEmailPreview>[1] = {
  siteUrl: "http://localhost:3004",
  subjectPrefix: "",
};

const SEARCH: EmailPreviewSearch = {
  emailLang: "sv",
  variant: "course-payment",
  vat: "registered",
  view: "html",
  width: "desktop",
};

async function confirmation(search: EmailPreviewSearch) {
  return await renderEmailPreview(
    {
      email: "booking-confirmation",
      locale: search.emailLang,
      variant: search.variant,
      vat: search.vat,
    },
    ENVELOPE,
  );
}

test("the list has every email, each a link to its preview", async () => {
  using _view = await renderWithRouter(<EmailListView emails={EMAIL_PREVIEW_IDS} />);

  for (const email of EMAIL_PREVIEW_IDS) {
    expect(document.querySelector(`[data-email-link="${email}"]`)?.getAttribute("href")).toBe(
      `/admin/emails/${email}`,
    );
  }
  expect(screen.getByText(m.admin_email_receipt())).toBeTruthy();
});

test("a preview shows the subject and the message in a sandboxed frame, at the chosen width", async () => {
  const rendered = await confirmation(SEARCH);
  using _view = await renderWithRouter(
    <EmailPreviewView
      email="booking-confirmation"
      onSendTest={vi.fn()}
      rendered={rendered}
      search={{ ...SEARCH, width: "phone" }}
      sending={false}
      variants={EMAIL_PREVIEWS["booking-confirmation"]}
    />,
  );

  expect(document.querySelector("[data-email-subject]")?.textContent).toBe(
    "Du är bokad: Mammaträning vår 🥊",
  );
  const frame = document.querySelector<HTMLIFrameElement>("[data-email-frame]");
  // `sandbox=""`: nothing in the message runs or reaches the page.
  expect(frame?.getAttribute("sandbox")).toBe("");
  expect(frame?.getAttribute("srcdoc")).toBe(rendered.html);
  expect(frame?.style.width).toBe("375px");
  expect(document.querySelector("[data-email-text]")).toBeNull();
});

test("every choice is a link that changes only its own part of the address", async () => {
  using _view = await renderWithRouter(
    <EmailPreviewView
      email="booking-confirmation"
      onSendTest={vi.fn()}
      rendered={await confirmation(SEARCH)}
      search={SEARCH}
      sending={false}
      variants={EMAIL_PREVIEWS["booking-confirmation"]}
    />,
  );

  const href = (name: string) =>
    new URL(screen.getByRole("link", { name }).getAttribute("href") ?? "", "http://x");
  const single = href(m.admin_email_variant_single_pay_later());
  expect(single.pathname).toBe("/admin/emails/booking-confirmation");
  expect(Object.fromEntries(single.searchParams)).toEqual({
    emailLang: "sv",
    variant: "single-pay-later",
    vat: "registered",
    view: "html",
    width: "desktop",
  });
  expect(Object.fromEntries(href(m.admin_email_vat_unregistered()).searchParams)).toEqual({
    emailLang: "sv",
    variant: "course-payment",
    vat: "unregistered",
    view: "html",
    width: "desktop",
  });
  expect(
    screen.getByRole("link", { name: m.admin_email_vat_registered() }).getAttribute("aria-current"),
  ).toBe("true");
  expect(href(m.locale_en()).searchParams.get("emailLang")).toBe("en");
  expect(href(m.admin_emails_width_phone()).searchParams.get("width")).toBe("phone");
  expect(href(m.admin_emails_view_text()).searchParams.get("view")).toBe("text");
  expect(
    screen
      .getByRole("link", { name: m.admin_email_variant_course_payment() })
      .getAttribute("aria-current"),
  ).toBe("true");
});

test("as text it shows the plain-text version, and the button sends a test", async () => {
  const rendered = await renderEmailPreview(
    { email: "receipt", locale: "en", variant: "course", vat: "registered" },
    ENVELOPE,
  );
  const onSendTest = vi.fn();
  {
    using _view = await renderWithRouter(
      <EmailPreviewView
        email="receipt"
        onSendTest={onSendTest}
        rendered={rendered}
        search={{
          emailLang: "en",
          variant: "course",
          vat: "registered",
          view: "text",
          width: "desktop",
        }}
        sending={false}
        variants={EMAIL_PREVIEWS.receipt}
      />,
    );

    expect(document.querySelector("[data-email-text]")?.textContent).toBe(rendered.text);
    expect(document.querySelector("[data-email-frame]")).toBeNull();
    // No width to choose for text.
    expect(screen.queryByRole("link", { name: m.admin_emails_width_phone() })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: m.admin_emails_send_test() }));
    expect(onSendTest).toHaveBeenCalledOnce();
  }
  using _view = await renderWithRouter(
    <EmailPreviewView
      email="booking-notification"
      onSendTest={onSendTest}
      rendered={rendered}
      search={{
        emailLang: "en",
        variant: "course",
        vat: "registered",
        view: "text",
        width: "desktop",
      }}
      sending
      variants={EMAIL_PREVIEWS["booking-notification"]}
    />,
  );
  expect(
    screen
      .getByRole("button", { name: new RegExp(m.admin_emails_send_test()) })
      .hasAttribute("disabled"),
  ).toBe(true);
  expect(screen.getByText(m.admin_emails_language_note())).toBeTruthy();
});

test("an email with one case and no price has no case or VAT to choose", async () => {
  using _view = await renderWithRouter(
    <EmailPreviewView
      email="password-reset"
      onSendTest={vi.fn()}
      rendered={await renderEmailPreview(
        { email: "password-reset", locale: "sv", variant: "default", vat: "" },
        ENVELOPE,
      )}
      search={{ ...SEARCH, variant: "default" }}
      sending={false}
      variants={EMAIL_PREVIEWS["password-reset"]}
    />,
  );
  expect(screen.queryByText(m.admin_emails_variant())).toBeNull();
  expect(screen.queryByText(m.admin_emails_vat())).toBeNull();
});
