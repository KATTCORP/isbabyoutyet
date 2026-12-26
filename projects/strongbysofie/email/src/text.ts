/**
 * The plain-text version of an email, from the same blocks as the HTML:
 * what a client without HTML shows, and what screen readers and spam
 * filters read. Rows line up as `Label: value`, the receipt stands between
 * two rules, and every link is written out in full.
 */
import type { EmailBlock, EmailContent, EmailRow } from "./content";
import { BRAND_COPY, CONTACT_EMAIL, INSTAGRAM_HANDLE } from "./copy";

function rowsText(rows: ReadonlyArray<EmailRow>) {
  return rows
    .map(([label, value]) => {
      // Continuation lines line up under the first one.
      const indent = `\n${" ".repeat(label.length + 2)}`;
      return `${label}: ${value.replaceAll("\n", indent)}`;
    })
    .join("\n");
}

const RULE = "=".repeat(40);

function blockText(block: EmailBlock): string {
  switch (block.kind) {
    case "heading": {
      return block.text.toUpperCase();
    }
    case "paragraph": {
      return block.text;
    }
    case "facts": {
      return rowsText(block.rows);
    }
    case "button": {
      return `${block.intro} ${block.url}`;
    }
    case "links": {
      return [block.intro, ...block.links.map((link) => `${link.label}: ${link.url}`)].join("\n");
    }
    case "note": {
      return `${block.text} ${block.link.label}: ${block.link.url}`;
    }
    case "callout": {
      return [
        block.title.toUpperCase(),
        block.intro,
        "",
        rowsText(block.rows),
        "",
        block.outro,
      ].join("\n");
    }
    case "receipt": {
      return [
        RULE,
        block.heading.toUpperCase(),
        RULE,
        rowsText(block.rows),
        RULE,
        "",
        block.note,
      ].join("\n");
    }
  }
}

/** The footer every message ends with: who it is from and how to reach her. */
function footerText(content: EmailContent) {
  return [
    "--",
    `Strong by Sofie · ${BRAND_COPY[content.locale].tagline}`,
    `${CONTACT_EMAIL} · Instagram @${INSTAGRAM_HANDLE}`,
    content.siteUrl.replace(/\/$/, ""),
  ].join("\n");
}

export function emailText(content: EmailContent) {
  const banner = content.subjectPrefix === "" ? [] : [BRAND_COPY[content.locale].previewBanner];
  // Ordinary spaces: the no-break ones are for the HTML's narrow columns.
  return [...banner, ...content.blocks.map((block) => blockText(block)), footerText(content)]
    .join("\n\n")
    .replaceAll("\u00A0", " ");
}
