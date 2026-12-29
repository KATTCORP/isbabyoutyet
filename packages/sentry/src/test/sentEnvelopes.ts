import { getClient } from "@sentry/tanstackstart-react";
import { vi } from "vitest";

type SentAttribute = { type: string; value: unknown };

/** A span as Sentry receives it. */
type SentSpan = {
  attributes: Record<string, SentAttribute>;
  end_timestamp: number;
  is_segment: boolean;
  name: string;
  parent_span_id?: string;
  span_id: string;
  start_timestamp: number;
  trace_id: string;
};

type SentEnvelope = [
  headers: object,
  items: Array<[header: { type: string }, payload: { items?: Array<SentSpan> }]>,
];

type ReadEnvelopes = { spans: Array<SentSpan>; types: Set<string> };

/** Keeps every envelope the started SDK would put on the wire, as the text it would send. */
export function recordEnvelopes() {
  const transport = getClient()?.getTransport();
  if (transport === undefined) {
    throw new Error("Start the SDK first");
  }
  const sent: Array<string> = [];
  vi.spyOn(transport, "send").mockImplementation(async (envelope) => {
    sent.push(JSON.stringify(envelope));
    return {};
  });
  return sent;
}

/** The type of every item sent, and every span. */
export function readEnvelopes(sent: Array<string>): ReadEnvelopes {
  const items = sent.flatMap((text) => {
    const [, sentItems]: SentEnvelope = JSON.parse(text);
    return sentItems;
  });
  return {
    spans: items.flatMap(([header, payload]) =>
      header.type === "span" ? (payload.items ?? []) : [],
    ),
    types: new Set(items.map(([header]) => header.type)),
  };
}

/** What the apps do for their own URLs, in short. It throws on `BROKEN`. */
export function redactTestUrls(text: string) {
  if (text.includes("BROKEN")) {
    throw new Error("redact failed");
  }
  return text.replaceAll(
    /((?:\/|%2F)(?:booking|calendar\/admin|baby)(?:\/|%2F))[\w-]+/g,
    "$1[hidden]",
  );
}
