import { Fragment } from "react";
import type { CSSProperties, ReactNode } from "react";
import {
  Body,
  Button,
  Column,
  Container,
  Head,
  Html,
  Img,
  Link,
  Preview,
  Row,
  Section,
  Text,
} from "react-email";
import type { EmailBlock, EmailContent, EmailRow } from "./content";
import { BRAND_COPY, CONTACT_EMAIL, INSTAGRAM_HANDLE, INSTAGRAM_URL } from "./copy";
import { EMAIL_WIDTH, LOGO_SIZE, assetUrl, emailTheme, fontFaces } from "./theme";

const theme = emailTheme;

/** A value over several lines (`\n`), each on its own. */
function Lines(props: { text: string }) {
  const lines = props.text.split("\n");
  return (
    <>
      {lines.map((line, index) => (
        // Lines of a value never move, so their place is their key.
        // oxlint-disable-next-line react/no-array-index-key
        <Fragment key={index}>
          {index > 0 ? <br /> : null}
          {line}
        </Fragment>
      ))}
    </>
  );
}

const paragraph: CSSProperties = {
  color: theme.ink,
  fontFamily: theme.bodyFont,
  fontSize: "16px",
  lineHeight: "26px",
  margin: "0 0 20px",
};

const label: CSSProperties = {
  color: theme.inkSoft,
  fontFamily: theme.bodyFont,
  fontSize: "12px",
  fontWeight: 600,
  letterSpacing: "0.12em",
  lineHeight: "18px",
  margin: "0",
  textTransform: "uppercase",
};

const value: CSSProperties = {
  color: theme.ink,
  fontFamily: theme.bodyFont,
  fontSize: "16px",
  fontWeight: 500,
  lineHeight: "24px",
  margin: "2px 0 0",
};

/** Label over value, ruled apart: reads the same at 600 px and on a phone. */
function Facts(props: { background: string; rows: ReadonlyArray<EmailRow> }) {
  return (
    <Section style={{ backgroundColor: props.background, margin: "0 0 24px" }}>
      {props.rows.map(([name, text], index) => (
        <Row key={name}>
          <Column
            style={{
              backgroundColor: props.background,
              borderTop: index === 0 ? "none" : `1px solid ${theme.line}`,
              padding: "10px 0",
            }}
          >
            <Text style={label}>{name}</Text>
            <Text style={value}>
              <Lines text={text} />
            </Text>
          </Column>
        </Row>
      ))}
    </Section>
  );
}

const receiptCell: CSSProperties = {
  borderTop: "1px solid #bbbbbb",
  color: "#111111",
  fontFamily: "Arial, Helvetica, sans-serif",
  fontSize: "14px",
  lineHeight: "20px",
  padding: "6px 12px",
  verticalAlign: "top",
};

/**
 * The receipt as a table that reads the same in a mail client and on paper:
 * dark text on white, a border instead of a tinted background (which
 * printers drop), a plain font.
 */
function Receipt(props: { block: Extract<EmailBlock, { kind: "receipt" }> }) {
  return (
    <>
      <table
        cellPadding={0}
        cellSpacing={0}
        role="presentation"
        style={{
          backgroundColor: theme.white,
          border: "2px solid #111111",
          borderCollapse: "collapse",
          color: "#111111",
          margin: "0 0 16px",
          width: "100%",
        }}
      >
        <tbody>
          <tr>
            <th
              colSpan={2}
              style={{
                ...receiptCell,
                borderTop: "none",
                fontSize: "18px",
                padding: "12px",
                textAlign: "left",
              }}
            >
              {props.block.heading}
            </th>
          </tr>
          {props.block.rows.map(([name, text]) => (
            <tr key={name}>
              <th
                scope="row"
                style={{ ...receiptCell, fontWeight: "normal", textAlign: "left", width: "38%" }}
              >
                {name}
              </th>
              <td style={receiptCell}>
                <Lines text={text} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Text style={paragraph}>
        <Lines text={props.block.note} />
      </Text>
    </>
  );
}

function Block(props: { block: EmailBlock }): ReactNode {
  const block = props.block;
  switch (block.kind) {
    case "heading": {
      return (
        <Text
          style={{
            color: theme.ink,
            fontFamily: theme.displayFont,
            fontSize: "40px",
            fontWeight: 700,
            letterSpacing: "0.01em",
            lineHeight: "42px",
            margin: "0 0 20px",
            textTransform: "uppercase",
          }}
        >
          {block.text}
        </Text>
      );
    }
    case "paragraph": {
      return (
        <Text style={paragraph}>
          <Lines text={block.text} />
        </Text>
      );
    }
    case "facts": {
      return <Facts background={theme.paper} rows={block.rows} />;
    }
    case "button": {
      return (
        <Section style={{ margin: "4px 0 28px" }}>
          <Text style={{ ...paragraph, margin: "0 0 12px" }}>{block.intro}</Text>
          {/* Sized to its label: React Email's default max-width overflows narrow clients. */}
          <Button
            href={block.url}
            style={{
              backgroundColor: theme.blush,
              border: `2px solid ${theme.ink}`,
              borderRadius: "2px",
              color: theme.ink,
              display: "inline-block",
              fontFamily: theme.bodyFont,
              fontSize: "15px",
              fontWeight: 600,
              letterSpacing: "0.14em",
              lineHeight: "20px",
              maxWidth: "none",
              padding: "14px 24px",
              textDecoration: "none",
              textTransform: "uppercase",
            }}
          >
            {block.label}
          </Button>
        </Section>
      );
    }
    case "links": {
      return (
        <Section style={{ margin: "0 0 24px" }}>
          <Text style={{ ...paragraph, margin: "0 0 12px" }}>{block.intro}</Text>
          {block.links.map((link) => (
            // One per line: outlined, smaller than the page's one blush button.
            <Text key={link.url} style={{ margin: "0 0 10px" }}>
              <Link
                href={link.url}
                style={{
                  backgroundColor: theme.paper,
                  border: `2px solid ${theme.ink}`,
                  borderRadius: "2px",
                  color: theme.ink,
                  display: "inline-block",
                  fontFamily: theme.bodyFont,
                  fontSize: "15px",
                  fontWeight: 600,
                  lineHeight: "20px",
                  padding: "10px 16px",
                  textDecoration: "none",
                }}
              >
                {link.label}
              </Link>
            </Text>
          ))}
        </Section>
      );
    }
    case "note": {
      return (
        <Text
          style={{
            ...paragraph,
            color: theme.inkSoft,
            fontSize: "14px",
            lineHeight: "22px",
            margin: "8px 0 24px",
          }}
        >
          {`${block.text} `}
          <Link href={block.link.url} style={{ color: theme.ink, textDecoration: "underline" }}>
            {block.link.label}
          </Link>
        </Text>
      );
    }
    case "callout": {
      return (
        <Section
          style={{
            backgroundColor: theme.blush,
            border: `2px solid ${theme.ink}`,
            margin: "0 0 28px",
            padding: "20px 20px 4px",
          }}
        >
          <Text
            style={{
              color: theme.ink,
              fontFamily: theme.displayFont,
              fontSize: "26px",
              fontWeight: 700,
              lineHeight: "30px",
              margin: "0 0 10px",
              textTransform: "uppercase",
            }}
          >
            {block.title}
          </Text>
          <Text style={{ ...paragraph, margin: "0 0 12px" }}>{block.intro}</Text>
          <Facts background={theme.blush} rows={block.rows} />
          <Text style={{ ...paragraph, fontSize: "14px", lineHeight: "22px", margin: "0 0 16px" }}>
            {block.outro}
          </Text>
        </Section>
      );
    }
    case "receipt": {
      return <Receipt block={block} />;
    }
  }
}

const footerText: CSSProperties = {
  color: theme.bone,
  fontFamily: theme.bodyFont,
  fontSize: "14px",
  lineHeight: "22px",
  margin: "0 0 4px",
};

const footerLink: CSSProperties = { color: theme.blush, textDecoration: "underline" };

function Footer(props: { content: EmailContent }) {
  const copy = BRAND_COPY[props.content.locale];
  const site = props.content.siteUrl.replace(/\/$/, "");
  return (
    <Section style={{ backgroundColor: theme.black, padding: "28px 24px 32px" }}>
      <Text style={{ ...footerText, fontWeight: 600, margin: "0 0 12px" }}>{copy.tagline}</Text>
      <Text style={footerText}>
        <Link href={`mailto:${CONTACT_EMAIL}`} style={footerLink}>
          {CONTACT_EMAIL}
        </Link>
        {" · "}
        <Link href={INSTAGRAM_URL} style={footerLink}>
          {`Instagram @${INSTAGRAM_HANDLE}`}
        </Link>
      </Text>
      <Text style={{ ...footerText, color: theme.ash, margin: "0" }}>
        <Link href={site} style={{ ...footerLink, color: theme.ash }}>
          {site.replace(/^https?:\/\//, "")}
        </Link>
      </Text>
    </Section>
  );
}

function PreviewBanner(props: { text: string }) {
  return (
    <Section style={{ backgroundColor: theme.blush, padding: "10px 16px" }}>
      <Text
        style={{
          color: theme.ink,
          fontFamily: theme.bodyFont,
          fontSize: "13px",
          fontWeight: 600,
          lineHeight: "18px",
          margin: "0",
          textAlign: "center",
        }}
      >
        {props.text}
      </Text>
    </Section>
  );
}

/**
 * Every email in the site's Noir look: a near-black header with the logo,
 * the message on paper, and a near-black footer with how to reach Sofie.
 * The colour scheme is declared light, and each colour is paired with its
 * background, so clients that force a dark mode invert both together.
 */
export function EmailDocument(props: { content: EmailContent }): ReactNode {
  const content = props.content;
  const copy = BRAND_COPY[content.locale];
  return (
    <Html dir="ltr" lang={content.locale}>
      <Head>
        <meta content="light" name="color-scheme" />
        <meta content="light" name="supported-color-schemes" />
        <style>{`:root{color-scheme:light;supported-color-schemes:light;}\n${fontFaces(content.siteUrl)}`}</style>
      </Head>
      <Preview>{content.previewText}</Preview>
      <Body style={{ backgroundColor: theme.cream, margin: "0", padding: "24px 8px" }}>
        <Container
          style={{ backgroundColor: theme.paper, maxWidth: `${EMAIL_WIDTH}px`, width: "100%" }}
        >
          {content.subjectPrefix === "" ? null : <PreviewBanner text={copy.previewBanner} />}
          <Section
            style={{ backgroundColor: theme.black, padding: "28px 24px", textAlign: "center" }}
          >
            <Link href={content.siteUrl}>
              <Img
                alt={copy.logoAlt}
                height={LOGO_SIZE.height}
                src={assetUrl(content.siteUrl, "logo-on-black@2x.png")}
                style={{
                  backgroundColor: theme.black,
                  color: theme.bone,
                  display: "block",
                  fontFamily: theme.displayFont,
                  fontSize: "28px",
                  margin: "0 auto",
                }}
                width={LOGO_SIZE.width}
              />
            </Link>
          </Section>
          <Section style={{ backgroundColor: theme.paper, padding: "36px 24px 12px" }}>
            {content.blocks.map((block, index) => (
              // Blocks are fixed for a message, so their place is their key.
              // oxlint-disable-next-line react/no-array-index-key
              <Block block={block} key={index} />
            ))}
          </Section>
          <Footer content={content} />
        </Container>
      </Body>
    </Html>
  );
}
