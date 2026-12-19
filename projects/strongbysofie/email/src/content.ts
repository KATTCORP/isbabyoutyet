/**
 * What an email says, as a list of blocks. The HTML (`layout.tsx`) and the
 * plain text (`text.ts`) are both laid out from the same blocks, so the two
 * versions of a message can't say different things.
 */

/** The site's languages. */
export type EmailLocale = "en" | "sv";

/** A label and its value; the value may span lines (`\n`). */
export type EmailRow = readonly [label: string, value: string];

/** A link and what it says. */
type EmailLink = {
  readonly label: string;
  readonly url: string;
};

/** A message ready to send: one subject, an HTML body and its plain-text twin. */
export type RenderedEmail = {
  readonly html: string;
  readonly subject: string;
  readonly text: string;
};

/** Where a message is sent from: every input to a `render*` function carries these. */
export type EmailEnvelope = {
  /** The site the links, the logo and the fonts are on, e.g. `https://strongbysofie.se`. */
  readonly siteUrl: string;
  /** `[Preview] ` on previews, `""` on production. Also turns on the preview banner. */
  readonly subjectPrefix: string;
};

export type EmailBlock =
  /** The big condensed heading the message opens with. */
  | { readonly kind: "heading"; readonly text: string }
  | { readonly kind: "paragraph"; readonly text: string }
  /** Label over value, one after the other: the facts of a booking. */
  | { readonly kind: "facts"; readonly rows: ReadonlyArray<EmailRow> }
  /** One action: a blush button in HTML, the address on its own in text. */
  | {
      readonly intro: string;
      readonly kind: "button";
      readonly label: string;
      readonly url: string;
    }
  /** A few smaller links under an intro: outlined buttons in HTML, `Label: address` lines in text. */
  | {
      readonly intro: string;
      readonly kind: "links";
      readonly links: ReadonlyArray<EmailLink>;
    }
  /** A small aside at the end, with one plain link: how to stop an admin's emails. */
  | { readonly kind: "note"; readonly link: EmailLink; readonly text: string }
  /** A boxed-off part that must not be missed: how to pay. */
  | {
      readonly intro: string;
      readonly kind: "callout";
      readonly outro: string;
      readonly rows: ReadonlyArray<EmailRow>;
      readonly title: string;
    }
  /** The receipt: a bordered table, dark on white, so it prints. */
  | {
      readonly heading: string;
      readonly kind: "receipt";
      readonly note: string;
      readonly rows: ReadonlyArray<EmailRow>;
    };

/** One email, said in full: what both renderings are made from. */
export type EmailContent = EmailEnvelope & {
  readonly blocks: ReadonlyArray<EmailBlock>;
  readonly locale: EmailLocale;
  /** The line inboxes show after the subject. */
  readonly previewText: string;
  /** Without the preview prefix. */
  readonly subject: string;
};
