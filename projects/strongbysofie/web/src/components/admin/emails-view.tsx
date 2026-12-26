import {
  EMAIL_PREVIEW_VATS,
  previewShowsVat,
} from "@strongbysofie/backend/src/emailPreviewCatalog";
import type {
  EmailPreviewId,
  EmailPreviewVariant,
  RenderedEmail,
} from "@strongbysofie/backend/src/emailPreviewCatalog";
import { Link } from "@tanstack/react-router";
import { Button } from "@workspace/ui/components/button";
import { Spinner } from "@workspace/ui/components/spinner";
import type { ReactNode } from "react";

import { PageHeader } from "@/components/admin/admin-ui";
import { EMAIL_WIDTH_PX, emailNames, variantName, vatNames } from "@/lib/email-previews";
import type { EmailPreviewSearch } from "@/lib/email-previews";
import { m } from "@/paraglide/messages";

/**
 * Every email the site sends, each a link to its preview.
 *
 * @internal Exported for tests.
 */
export function EmailListView(props: { emails: ReadonlyArray<EmailPreviewId> }) {
  return (
    <section className="space-y-6">
      <PageHeader actions={null} intro={m.admin_emails_intro()} title={m.admin_emails_title()} />
      <ul className="grid gap-3 sm:grid-cols-2">
        {props.emails.map((email) => (
          <li key={email}>
            <Link
              className="block h-full rounded-lg border border-border p-5 hover:border-primary"
              data-email-link={email}
              params={{ email }}
              to="/admin/emails/$email"
            >
              <span className="block font-display text-2xl uppercase">
                {emailNames[email].name()}
              </span>
              <span className="mt-2 block text-sm text-muted-foreground">
                {emailNames[email].hint()}
              </span>
              <span className="mt-3 block text-sm font-semibold text-primary">
                {m.admin_emails_open()}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const CHOICE =
  "inline-flex min-h-10 items-center rounded-md border border-border px-3 text-sm font-semibold";
const CHOICE_ACTIVE = "border-primary bg-primary text-primary-foreground";

/** One row of choices, each a link that changes one thing in the address. */
function Choices(props: { children: ReactNode; label: string }) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold tracking-[0.15em] text-muted-foreground uppercase">
        {props.label}
      </p>
      <div className="flex flex-wrap gap-2">{props.children}</div>
    </div>
  );
}

function Choice(props: {
  active: boolean;
  email: EmailPreviewId;
  label: string;
  search: EmailPreviewSearch;
}) {
  return (
    <Link
      aria-current={props.active ? "true" : undefined}
      className={`${CHOICE} ${props.active ? CHOICE_ACTIVE : ""}`}
      params={{ email: props.email }}
      replace
      search={props.search}
      to="/admin/emails/$email"
    >
      {props.label}
    </Link>
  );
}

/**
 * One email with its made-up data: the subject, then the message in a
 * sandboxed frame (no scripts, no forms, nothing it can reach) at desktop or
 * phone width, or as the plain text it also carries. Case, VAT, language,
 * width and view are links that change the address. "Send a test to me" sends
 * this very email to the signed-in admin.
 *
 * @internal Exported for tests.
 */
export function EmailPreviewView(props: {
  email: EmailPreviewId;
  onSendTest: () => void;
  rendered: RenderedEmail;
  search: EmailPreviewSearch;
  sending: boolean;
  variants: ReadonlyArray<EmailPreviewVariant>;
}) {
  const search = props.search;
  const name = emailNames[props.email].name();
  return (
    <section className="space-y-6" data-email-preview={props.email}>
      <Link className="text-sm text-muted-foreground hover:text-foreground" to="/admin/emails">
        {m.admin_emails_back()}
      </Link>
      <PageHeader
        actions={
          <Button
            aria-busy={props.sending}
            disabled={props.sending}
            onClick={props.onSendTest}
            type="button"
          >
            {props.sending ? <Spinner className="size-4" /> : null}
            {m.admin_emails_send_test()}
          </Button>
        }
        intro={emailNames[props.email].hint()}
        title={name}
      />
      <p className="text-sm text-muted-foreground">{m.admin_emails_send_hint()}</p>

      <div className="flex flex-wrap gap-6">
        {props.variants.length > 1 ? (
          <Choices label={m.admin_emails_variant()}>
            {props.variants.map((variant) => (
              <Choice
                active={variant === search.variant}
                email={props.email}
                key={variant}
                label={variantName(variant)}
                search={{ ...search, variant }}
              />
            ))}
          </Choices>
        ) : null}
        {previewShowsVat(props.email) ? (
          <Choices label={m.admin_emails_vat()}>
            {EMAIL_PREVIEW_VATS.map((vat) => (
              <Choice
                active={vat === search.vat}
                email={props.email}
                key={vat}
                label={vatNames[vat]()}
                search={{ ...search, vat }}
              />
            ))}
          </Choices>
        ) : null}
        <Choices label={m.admin_emails_language()}>
          <Choice
            active={search.emailLang === "sv"}
            email={props.email}
            label={m.locale_sv()}
            search={{ ...search, emailLang: "sv" }}
          />
          <Choice
            active={search.emailLang === "en"}
            email={props.email}
            label={m.locale_en()}
            search={{ ...search, emailLang: "en" }}
          />
        </Choices>
        <Choices label={m.admin_emails_view()}>
          <Choice
            active={search.view === "html"}
            email={props.email}
            label={m.admin_emails_view_html()}
            search={{ ...search, view: "html" }}
          />
          <Choice
            active={search.view === "text"}
            email={props.email}
            label={m.admin_emails_view_text()}
            search={{ ...search, view: "text" }}
          />
        </Choices>
        {search.view === "html" ? (
          <Choices label={m.admin_emails_width()}>
            <Choice
              active={search.width === "desktop"}
              email={props.email}
              label={m.admin_emails_width_desktop()}
              search={{ ...search, width: "desktop" }}
            />
            <Choice
              active={search.width === "phone"}
              email={props.email}
              label={m.admin_emails_width_phone()}
              search={{ ...search, width: "phone" }}
            />
          </Choices>
        ) : null}
      </div>
      {props.email === "booking-notification" ? (
        <p className="text-sm text-muted-foreground">{m.admin_emails_language_note()}</p>
      ) : null}

      <div className="space-y-1 rounded-lg border border-border p-4">
        <p className="text-xs font-semibold tracking-[0.15em] text-muted-foreground uppercase">
          {m.admin_emails_subject()}
        </p>
        <p className="font-semibold" data-email-subject="">
          {props.rendered.subject}
        </p>
      </div>

      {search.view === "html" ? (
        <div className="overflow-x-auto rounded-lg bg-muted p-4">
          <iframe
            className="mx-auto block h-[80vh] max-w-none border-0 bg-white"
            data-email-frame=""
            // Nothing in the message runs, submits or reaches this page.
            sandbox=""
            srcDoc={props.rendered.html}
            style={{ width: `${EMAIL_WIDTH_PX[search.width]}px` }}
            title={m.admin_emails_frame_title({ name })}
          />
        </div>
      ) : (
        <pre
          className="overflow-x-auto rounded-lg border border-border p-4 text-sm whitespace-pre-wrap"
          data-email-text=""
        >
          {props.rendered.text}
        </pre>
      )}
    </section>
  );
}
