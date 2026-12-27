/**
 * Receipts as PDFs: white A4, a page each, with the logo and the rows of the
 * emailed receipt as the backend worded them (`receipts.printable`). Many
 * come as a zip with a PDF per receipt, as a bookkeeping program files them.
 *
 * Import it only on demand (`download-receipts.ts` does): it brings
 * react-pdf, fflate and the fonts, which no page should wait for. The fonts are built into this chunk, so making a PDF
 * fetches nothing.
 */
import barlowCondensedBold from "@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff?inline";
import barlowCondensedVietnamese from "@fontsource/barlow-condensed/files/barlow-condensed-vietnamese-400-normal.woff?inline";
import jostCyrillic from "@fontsource/jost/files/jost-cyrillic-400-normal.woff?inline";
import jostLatinExt from "@fontsource/jost/files/jost-latin-ext-400-normal.woff?inline";
import jostLatin from "@fontsource/jost/files/jost-latin-400-normal.woff?inline";
import {
  Document,
  Font,
  G,
  Page,
  Path,
  pdf,
  Rect,
  StyleSheet,
  Svg,
  Text,
  View,
} from "@react-pdf/renderer";
import type { api } from "@strongbysofie/backend/convex/_generated/api";
import type { FunctionReturnType } from "convex/server";
import { zipSync } from "fflate";
import type { Zippable } from "fflate";

import { BYLINE, FIGURE_PATH, FIGURE_TRANSFORM, LETTERS } from "@/components/logo-figure";
import type { BlobFile } from "@/lib/download-file";
import { m } from "@/paraglide/messages";

/** A receipt as `receipts.printable` answers it. */
export type PrintableReceipt = FunctionReturnType<typeof api.receipts.printable>[number];

const DISPLAY = "Barlow Condensed";
/** Each letter is drawn by the first of these that has it. Jost has no Vietnamese; Barlow Condensed does. */
const SANS = ["Jost", "Jost Latin Extended", "Jost Cyrillic", "Barlow Condensed Vietnamese"];

Font.register({ family: DISPLAY, fontWeight: 700, src: barlowCondensedBold });
Font.register({ family: "Jost", src: jostLatin });
Font.register({ family: "Jost Latin Extended", src: jostLatinExt });
Font.register({ family: "Jost Cyrillic", src: jostCyrillic });
Font.register({ family: "Barlow Condensed Vietnamese", src: barlowCondensedVietnamese });

const INK = "#14110f";
const INK_SOFT = "#594f49";
const LINE = "#d9cbc0";
const LOGO_WIDTH = 132;

const styles = StyleSheet.create({
  byline: { fontSize: 6.5, letterSpacing: 2.6, lineHeight: 1, paddingBottom: 3.5 },
  bylineRow: { alignItems: "center", flexDirection: "row", gap: 5, marginTop: 4 },
  bylineRule: { backgroundColor: INK, flexGrow: 1, height: 0.8 },
  header: {
    alignItems: "flex-end",
    borderBottom: `2 solid ${INK}`,
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
    paddingBottom: 16,
  },
  heading: {
    fontFamily: DISPLAY,
    fontSize: 34,
    fontWeight: 700,
    lineHeight: 1,
    textTransform: "uppercase",
  },
  label: { color: INK_SOFT, flexShrink: 0, width: 150 },
  page: {
    backgroundColor: "#ffffff",
    color: INK,
    fontFamily: SANS,
    fontSize: 10.5,
    lineHeight: 1.45,
    paddingHorizontal: 56,
    paddingVertical: 52,
  },
  row: { borderBottom: `0.75 solid ${LINE}`, flexDirection: "row", gap: 16, paddingVertical: 7 },
  value: { flexBasis: 0, flexGrow: 1 },
});

/** So many of the fonts' widest letters still fit a line (`receipt-pdf.test.ts`). */
const LONGEST_WHOLE_WORD = 28;

/**
 * Words aren't hyphenated, so a name or an address reads as it was typed.
 * Only one that may be too long for a line of its own is broken, without a
 * hyphen. react-pdf asks per run of one font, not per word, so in a line too
 * long for the page it may still break a word where a fallback font takes over.
 */
function wordParts(word: string) {
  return word.length > LONGEST_WHOLE_WORD
    ? Array.from(word, (letter) => ({ hyphen: null, string: letter }))
    : [word];
}

/** The site's logo in ink (`Logo` in `site-ui.tsx`). */
function Logo() {
  return (
    <View style={{ width: LOGO_WIDTH }}>
      <Svg height={(LOGO_WIDTH * 100) / 410} viewBox="0 0 410 100" width={LOGO_WIDTH}>
        <Path d={LETTERS} fill={INK} fillRule="evenodd" />
        <Rect fill="none" height={99} stroke={INK} strokeWidth={1} width={62.5} x={205.5} y={0.5} />
        <G transform={FIGURE_TRANSFORM}>
          <Path d={FIGURE_PATH} fill={INK} />
        </G>
      </Svg>
      <View style={styles.bylineRow}>
        <View style={styles.bylineRule} />
        <Text style={styles.byline}>{BYLINE}</Text>
        <View style={styles.bylineRule} />
      </View>
    </View>
  );
}

/** A flag, a keycap, or an emoji with all that is joined to it, and the space before it. */
const EMOJI =
  / ?(?:\p{Regional_Indicator}{2}|[#*\d]\u20E3|\p{Extended_Pictographic}\p{Emoji_Modifier}?[\u{E0020}-\u{E007F}]*(?:\u200D\p{Extended_Pictographic}\p{Emoji_Modifier}?)*)/gu;

/**
 * `text` with only letters the fonts have: react-pdf prints any other as
 * junk over its neighbours. An emoji no font has is left out, whole; any
 * other such letter (Greek, Arabic, …) becomes a "?". A letter typed as two
 * (a, then its ring) is made one first.
 */
async function printableText(text: string) {
  await Promise.all(SANS.map(async (fontFamily) => await Font.load({ fontFamily })));
  const fonts = SANS.map((fontFamily) => Font.getFont({ fontFamily }).data);
  const printable = (letter: string) =>
    fonts.some((font) => font?.hasGlyphForCodePoint(letter.codePointAt(0) ?? 0));
  return (
    text
      .normalize("NFC")
      // Asks for a symbol as an emoji or as text; it has no look of its own.
      .replaceAll(/[\uFE0E\uFE0F]/gu, "")
      // © and ™ count as emoji too, and the fonts have them.
      .replaceAll(EMOJI, (emoji) => (Array.from(emoji).every(printable) ? emoji : ""))
      // Pasted with the text, never seen: zero-width spaces, direction marks.
      .replaceAll(/\p{Cf}/gu, "")
      .replaceAll(/^ +/gmu, "")
      .replaceAll(/[^\n]/gu, (letter) => (printable(letter) ? letter : "?"))
  );
}

/** `receipt` as a PDF of one page, named after its number. */
export async function receiptFile(receipt: PrintableReceipt): Promise<BlobFile> {
  const rows = await Promise.all(
    receipt.rows.map(async (row) => ({ label: row.label, value: await printableText(row.value) })),
  );
  const blob = await pdf(
    <Document
      author={m.app_name()}
      creator={m.app_name()}
      language={receipt.locale}
      title={`${receipt.heading} ${receipt.number}`}
    >
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Logo />
          <Text style={styles.heading}>{receipt.heading}</Text>
        </View>
        {rows.map((row) => (
          <View key={row.label} style={styles.row} wrap={false}>
            <Text style={styles.label}>{row.label}</Text>
            <Text hyphenationCallback={wordParts} style={styles.value}>
              {row.value}
            </Text>
          </View>
        ))}
      </Page>
    </Document>,
  ).toBlob();
  // The day it was paid first, so files sort by it.
  return { blob, filename: `${receipt.paidOn}-kvitto-${receipt.number}.pdf` };
}

/**
 * A zip of `receipts` in the order given, a PDF each, in a folder for the
 * month it was paid: `2027-01/2027-01-14-kvitto-2027-001.pdf`. No name says who bought.
 * PDFs are compressed already, so they are only stored.
 */
export async function receiptsZip(receipts: ReadonlyArray<PrintableReceipt>) {
  const entries: Zippable = {};
  for (const receipt of receipts) {
    // One at a time: a phone holds one PDF in the making, not hundreds.
    const file = await receiptFile(receipt);
    const path = `${receipt.paidOn.slice(0, 7)}/${file.filename}`;
    if (path in entries) {
      throw new Error(`Two receipts are numbered ${receipt.number}`);
    }
    entries[path] = new Uint8Array(await file.blob.arrayBuffer());
  }
  return new Blob([zipSync(entries, { level: 0 })], { type: "application/zip" });
}
