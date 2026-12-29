import { getTraceMetaTags } from "@sentry/tanstackstart-react";
import { expect, test } from "vitest";

import { withoutSharedTraceMeta } from "./traceMeta";

/** What Sentry's server SDK writes into `<head>`: its own function, so a change of format fails here. */
const TRACE_META = getTraceMetaTags({
  baggage: "sentry-environment=production,sentry-trace_id=0123456789abcdef0123456789abcdef",
  "sentry-trace": "0123456789abcdef0123456789abcdef-0123456789abcdef-1",
});

const RELEASE_META = '<meta name="sentry-release" content="abc"/>';

/** A page as the Sentry-wrapped server entry answers it: the trace in the first chunk's `<head>`. */
function page(cdnCacheControl: string | null) {
  const encoder = new TextEncoder();
  const chunks = [
    `<!doctype html><html><head>${TRACE_META}${RELEASE_META}<title>Kurser</title>`,
    "</head><body>Hej då, välkommen</body></html>",
  ];
  const headers = new Headers({
    "content-length": "1",
    "content-type": "text/html; charset=utf-8",
  });
  if (cdnCacheControl !== null) {
    headers.set("vercel-cdn-cache-control", cdnCacheControl);
  }
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });
  return new Response(body, { headers, status: 200 });
}

test("Sentry writes the trace tags this removes", () => {
  expect(TRACE_META).toContain('<meta name="sentry-trace" content="0123456789abcdef');
  expect(TRACE_META).toContain('<meta name="baggage" content="sentry-environment=production');
});

test("a page the CDN shares goes without the trace, and keeps everything else", async () => {
  const response = withoutSharedTraceMeta(
    page("public, s-maxage=300, stale-while-revalidate=86400"),
  );

  expect(await response.text()).toBe(
    `<!doctype html><html><head>${RELEASE_META}<title>Kurser</title></head><body>Hej då, välkommen</body></html>`,
  );
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8");
  expect(response.headers.get("content-length")).toBeNull();
});

test("a page Cloudflare shares goes without the trace too", async () => {
  const response = page(null);
  response.headers.set("cloudflare-cdn-cache-control", "max-age=86400");

  expect(await withoutSharedTraceMeta(response).text()).not.toContain("sentry-trace");
});

test("a private page, or one without a CDN header, keeps its trace", async () => {
  for (const cdnCacheControl of ["private, no-store", null]) {
    const response = withoutSharedTraceMeta(page(cdnCacheControl));

    expect(await response.text()).toContain(TRACE_META);
  }
});

test("anything but HTML is left alone", () => {
  const ics = new Response("BEGIN:VCALENDAR", {
    headers: { "content-type": "text/calendar", "vercel-cdn-cache-control": "s-maxage=300" },
  });
  const redirect = new Response(null, {
    headers: { "content-type": "text/html", "vercel-cdn-cache-control": "s-maxage=300" },
    status: 302,
  });

  expect(withoutSharedTraceMeta(ics)).toBe(ics);
  expect(withoutSharedTraceMeta(redirect)).toBe(redirect);
});

test("a shared page without a body (a HEAD request's) is left alone", () => {
  const head = new Response(null, {
    headers: { "content-type": "text/html", "vercel-cdn-cache-control": "s-maxage=300" },
  });

  expect(withoutSharedTraceMeta(head)).toBe(head);
});

test("a response without a content type is left alone", () => {
  const bare = new Response(new TextEncoder().encode("ok"), {
    headers: { "vercel-cdn-cache-control": "s-maxage=300" },
  });

  expect(bare.headers.get("content-type")).toBeNull();

  expect(withoutSharedTraceMeta(bare)).toBe(bare);
});

test("a page cut off inside a character keeps what it has", async () => {
  const cut = new Uint8Array([...new TextEncoder().encode("<p>H"), 0xc3]);
  const response = withoutSharedTraceMeta(
    new Response(cut, {
      headers: { "content-type": "text/html", "vercel-cdn-cache-control": "s-maxage=300" },
    }),
  );

  expect(await response.text()).toBe("<p>H\uFFFD");
});
