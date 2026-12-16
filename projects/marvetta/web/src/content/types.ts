/**
 * Long-form copy the marketing site renders (help articles, the FAQ, the
 * legal pages): plain bilingual data, one side per UI language, so it can
 * be written and reviewed like documents instead of catalogue keys.
 */
import type { Locale } from "@/paraglide/runtime";

/** One block of an article's section. */
export type ContentBlock =
  | { kind: "paragraph"; text: string }
  /** Numbered steps to follow in order. */
  | { items: ReadonlyArray<string>; kind: "steps" }
  | { items: ReadonlyArray<string>; kind: "list" }
  /** A highlighted hint beside the steps. */
  | { kind: "tip"; text: string }
  /** Something to be careful about, or a limit worth knowing. */
  | { kind: "note"; text: string };

/** A headed part of a document; `id` is its anchor in the table of contents. */
type ContentSection = {
  blocks: ReadonlyArray<ContentBlock>;
  heading: string;
  id: string;
};

/** A document in one language. */
export type ContentDocument = {
  sections: ReadonlyArray<ContentSection>;
  summary: string;
  title: string;
};

/** Both languages of something written once per language. */
export type Bilingual<T> = Readonly<Record<Locale, T>>;
