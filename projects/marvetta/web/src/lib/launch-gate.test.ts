import { describe, expect, it, vi } from "vitest";

import { EARLY_ACCESS_COOKIE, signEarlyAccessToken } from "@/lib/early-access-token";
import type { EarlyAccessSecrets } from "@/lib/early-access-token";
import {
  applyLaunchGate,
  earlyAccessSecretsFrom,
  gatedNotFound,
  isIndexable,
  isLaunchGateOn,
  isOpenWhileGated,
  readCookie,
  studioAddressOf,
} from "@/lib/launch-gate";
import type { LaunchGate, LaunchState, StudioAddress } from "@/lib/launch-gate";
import { m } from "@/paraglide/messages";

const secrets: EarlyAccessSecrets = {
  inviteCode: "orange-kettlebell-42",
  signingSecret: "test-signing-secret-at-least-32-chars",
};

const NOW = Date.UTC(2026, 11, 16, 9, 0, 0);

/** Studios the fake Convex knows are live. */
const LIVE_SLUGS: ReadonlySet<string> = new Set(["kraftmuaythai"]);
const LIVE_TOKENS: ReadonlySet<string> = new Set(["tok_live"]);

async function fakeIsLiveStudio(address: StudioAddress) {
  return address.kind === "slug" ? LIVE_SLUGS.has(address.slug) : LIVE_TOKENS.has(address.token);
}

function gate(enabled: boolean): LaunchGate {
  return { enabled, isLiveStudio: fakeIsLiveStudio, now: () => NOW, secrets };
}

/** What the router would answer: a page, and the launch state it was handed. */
type Rendered = { launch: LaunchState; response: Response };

function fakeNext(response = new Response("<p>the page</p>", { status: 200 })) {
  return vi.fn<(launch: LaunchState) => Promise<Rendered>>(async (launch) => ({
    launch,
    response,
  }));
}

async function cookieFor(nowMs: number) {
  return `${EARLY_ACCESS_COOKIE}=${await signEarlyAccessToken({ nowMs, secrets })}`;
}

function request(path: string, cookie: string | null = null) {
  return new Request(`https://marvetta.com${path}`, {
    headers: cookie ? { cookie: `PARAGLIDE_LOCALE=sv; ${cookie}` } : {},
  });
}

async function responseOf(result: Response | Rendered) {
  return "launch" in result ? result.response : result;
}

type GateCase = { dev: boolean; env: Record<string, string>; name: string; on: boolean };

const gateCases: Array<GateCase> = [
  { dev: false, env: { VERCEL_ENV: "production" }, name: "production", on: true },
  { dev: false, env: {}, name: "an unknown environment (fails closed)", on: true },
  {
    dev: false,
    env: { MARVETTA_LAUNCHED: "true", VERCEL_ENV: "production" },
    name: "production once launched",
    on: false,
  },
  {
    dev: false,
    env: { MARVETTA_LAUNCHED: "yes" },
    name: "a launch flag that isn't `true`",
    on: true,
  },
  { dev: false, env: { VERCEL_ENV: "preview" }, name: "a Vercel preview", on: false },
  { dev: true, env: {}, name: "vite dev", on: false },
  { dev: true, env: { MARVETTA_GATE: "on" }, name: "vite dev, forced on", on: true },
  {
    dev: false,
    env: { MARVETTA_GATE: "on", VERCEL_ENV: "preview" },
    name: "a preview, forced on",
    on: true,
  },
  {
    dev: false,
    env: { MARVETTA_GATE: "on", MARVETTA_LAUNCHED: "true" },
    name: "launched, forced on",
    on: true,
  },
  {
    dev: false,
    env: { MARVETTA_GATE: "off", VERCEL_ENV: "production" },
    name: "production, forced off",
    on: false,
  },
];

describe("isLaunchGateOn", () => {
  it.each(gateCases)("$name", (gateCase) => {
    expect(isLaunchGateOn({ dev: gateCase.dev, env: gateCase.env })).toBe(gateCase.on);
  });
});

describe("earlyAccessSecretsFrom", () => {
  it("reads the invite code and the Better Auth secret", () => {
    expect(
      earlyAccessSecretsFrom({ BETTER_AUTH_SECRET: "s3cret", COACH_INVITE_CODE: " code " }),
    ).toStrictEqual({ inviteCode: "code", signingSecret: "s3cret" });
  });

  it.each([
    {},
    { BETTER_AUTH_SECRET: "s3cret" },
    { COACH_INVITE_CODE: "code" },
    { BETTER_AUTH_SECRET: "s3cret", COACH_INVITE_CODE: "  " },
  ])("is null without both (%j), so nobody can unlock", (env) => {
    expect(earlyAccessSecretsFrom(env)).toBeNull();
  });
});

describe("the allowlist", () => {
  it.each([
    "/",
    "/early-access",
    "/robots.txt",
    "/sitemap.xml",
    "/favicon.svg",
    "/assets/main-Ab12_c.js",
    "/assets/archivo-latin.woff2",
  ])("opens %s", (path) => {
    expect(isOpenWhileGated(path)).toBe(true);
  });

  it.each([
    "/features",
    "/login",
    "/auth/login",
    "/studio",
    "/api/auth/get-session",
    "/_serverFn/abc",
    "/early-access/x",
    "/index.html",
    "/assets/",
    "/assets/nested/file.js",
    "/kraftmuaythai",
  ])("keeps %s shut", (path) => {
    expect(isOpenWhileGated(path)).toBe(false);
  });

  it("lets search engines index only the front page and the crawl files", () => {
    expect(["/", "/robots.txt", "/sitemap.xml"].every(isIndexable)).toBe(true);
    expect(["/early-access", "/features", "/assets/a.js"].some(isIndexable)).toBe(false);
  });
});

describe("readCookie", () => {
  it("finds a cookie among others", () => {
    expect(readCookie("a=1; marvetta_early_access=v1.2.x; b=2", EARLY_ACCESS_COOKIE)).toBe(
      "v1.2.x",
    );
    expect(readCookie("xmarvetta_early_access=1", EARLY_ACCESS_COOKIE)).toBeUndefined();
    expect(readCookie(null, EARLY_ACCESS_COOKIE)).toBeUndefined();
  });
});

describe("applyLaunchGate, gated", () => {
  it("answers 404 for a gated page without the cookie, and never renders it", async () => {
    const next = fakeNext();

    const response = await responseOf(
      await applyLaunchGate(request("/features"), { gate: gate(true), next }),
    );

    expect(next).not.toHaveBeenCalled();
    expect(response.status).toBe(404);
    expect(response.headers.get("X-Robots-Tag")).toBe("noindex");
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.text()).not.toContain("the page");
  });

  it("answers 404 for server functions and API routes too", async () => {
    const next = fakeNext();

    for (const path of ["/_serverFn/abc123", "/api/auth/get-session"]) {
      const response = await responseOf(
        await applyLaunchGate(request(path), { gate: gate(true), next }),
      );
      expect(response.status).toBe(404);
    }
    expect(next).not.toHaveBeenCalled();
  });

  it("serves the front page to everyone, indexable but never shared-cached", async () => {
    const next = fakeNext();

    const response = await responseOf(
      await applyLaunchGate(request("/"), { gate: gate(true), next }),
    );

    expect(next).toHaveBeenCalledExactlyOnceWith({ gated: true, unlocked: false });
    expect(response.status).toBe(200);
    expect(response.headers.get("X-Robots-Tag")).toBeNull();
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("serves /early-access, noindex", async () => {
    const response = await responseOf(
      await applyLaunchGate(request("/early-access"), { gate: gate(true), next: fakeNext() }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("X-Robots-Tag")).toBe("noindex");
  });

  it("leaves the crawl files' and assets' caching alone", async () => {
    const cached = () =>
      fakeNext(
        new Response("User-agent: *", { headers: { "Cache-Control": "public, max-age=3600" } }),
      );

    for (const path of ["/robots.txt", "/sitemap.xml", "/assets/app-1a2b.css"]) {
      const response = await responseOf(
        await applyLaunchGate(request(path), { gate: gate(true), next: cached() }),
      );
      expect(response.headers.get("Cache-Control")).toBe("public, max-age=3600");
    }
  });

  it("lets a valid cookie through to every page, telling the app it's unlocked", async () => {
    const next = fakeNext();

    const response = await responseOf(
      await applyLaunchGate(request("/features", await cookieFor(NOW)), { gate: gate(true), next }),
    );

    expect(next).toHaveBeenCalledExactlyOnceWith({ gated: true, unlocked: true });
    expect(response.status).toBe(200);
    expect(response.headers.get("X-Robots-Tag")).toBe("noindex");
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("refuses a forged cookie", async () => {
    const forged = `${EARLY_ACCESS_COOKIE}=v1.${Math.floor(NOW / 1000) + 1000}.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`;
    const next = fakeNext();

    const response = await responseOf(
      await applyLaunchGate(request("/features", forged), { gate: gate(true), next }),
    );

    expect(response.status).toBe(404);
    expect(next).not.toHaveBeenCalled();
  });

  it("refuses an expired cookie", async () => {
    const ninetyOneDaysAgo = NOW - 91 * 24 * 60 * 60 * 1000;
    const response = await responseOf(
      await applyLaunchGate(request("/features", await cookieFor(ninetyOneDaysAgo)), {
        gate: gate(true),
        next: fakeNext(),
      }),
    );

    expect(response.status).toBe(404);
  });

  it("refuses every cookie when the server has no secrets", async () => {
    const response = await responseOf(
      await applyLaunchGate(request("/features", await cookieFor(NOW)), {
        gate: { enabled: true, isLiveStudio: fakeIsLiveStudio, now: () => NOW, secrets: null },
        next: fakeNext(),
      }),
    );

    expect(response.status).toBe(404);
  });
});

describe("studioAddressOf", () => {
  it.each([
    ["/kraftmuaythai", { kind: "slug", slug: "kraftmuaythai" }],
    ["/KraftMuayThai/schedule", { kind: "slug", slug: "kraftmuaythai" }],
    ["/c-ab12cd/j57abc/book", { kind: "slug", slug: "c-ab12cd" }],
    ["/kraftmuaythai/booking/tok_1/cancel", { kind: "slug", slug: "kraftmuaythai" }],
    ["/api/bookings/tok_1/calendar", { kind: "bookingToken", token: "tok_1" }],
  ] as const)("%s belongs to a studio", (path, address) => {
    expect(studioAddressOf(path)).toStrictEqual(address);
  });

  it.each([
    "/",
    "/studio",
    "/auth/login",
    "/features",
    "/early-access",
    "/api/auth/get-session",
    "/api/bookings/tok_1",
    "/api/bookings//calendar",
    "/ab",
    "/has_underscore",
    "/%E0%A4%A",
  ])("%s doesn't", (path) => {
    expect(studioAddressOf(path)).toBeNull();
  });
});

describe("applyLaunchGate, a live studio while gated", () => {
  it.each([
    "/kraftmuaythai",
    "/kraftmuaythai/schedule",
    "/kraftmuaythai/booking/tok_live",
    "/api/bookings/tok_live/calendar",
  ])("opens %s to everyone, still noindex", async (path) => {
    const next = fakeNext();

    const response = await responseOf(
      await applyLaunchGate(request(path), { gate: gate(true), next }),
    );

    expect(next).toHaveBeenCalledExactlyOnceWith({ gated: true, unlocked: false });
    expect(response.status).toBe(200);
    expect(response.headers.get("X-Robots-Tag")).toBe("noindex");
  });

  it.each(["/norrsken-studio", "/api/bookings/tok_other/calendar", "/studio"])(
    "keeps %s shut",
    async (path) => {
      const response = await responseOf(
        await applyLaunchGate(request(path), { gate: gate(true), next: fakeNext() }),
      );

      expect(response.status).toBe(404);
    },
  );

  it("fails closed when the lookup fails", async () => {
    const response = await responseOf(
      await applyLaunchGate(request("/kraftmuaythai"), {
        gate: {
          ...gate(true),
          isLiveStudio: async () => {
            throw new Error("Convex is down");
          },
        },
        next: fakeNext(),
      }),
    );

    expect(response.status).toBe(404);
  });

  it("doesn't ask when the gate is down or the visitor is unlocked", async () => {
    const isLiveStudio = vi.fn(fakeIsLiveStudio);

    await applyLaunchGate(request("/norrsken-studio"), {
      gate: { ...gate(false), isLiveStudio },
      next: fakeNext(),
    });
    await applyLaunchGate(request("/norrsken-studio", await cookieFor(NOW)), {
      gate: { ...gate(true), isLiveStudio },
      next: fakeNext(),
    });

    expect(isLiveStudio).not.toHaveBeenCalled();
  });
});

describe("applyLaunchGate, not gated", () => {
  it("serves every page, still noindex except the front page", async () => {
    const next = fakeNext();

    const page = await responseOf(
      await applyLaunchGate(request("/features"), { gate: gate(false), next }),
    );
    const home = await responseOf(
      await applyLaunchGate(request("/"), { gate: gate(false), next: fakeNext() }),
    );

    expect(next).toHaveBeenCalledWith({ gated: false, unlocked: false });
    expect(page.status).toBe(200);
    expect(page.headers.get("X-Robots-Tag")).toBe("noindex");
    expect(page.headers.get("Cache-Control")).toBeNull();
    expect(home.headers.get("X-Robots-Tag")).toBeNull();
  });

  it("still reports a valid cookie, so previews can try the unlocked view", async () => {
    const next = fakeNext();

    await applyLaunchGate(request("/early-access", await cookieFor(NOW)), {
      gate: gate(false),
      next,
    });

    expect(next).toHaveBeenCalledExactlyOnceWith({ gated: false, unlocked: true });
  });

  it("adds its headers to a redirect, whose own headers are immutable", async () => {
    const result = await applyLaunchGate(request("/old"), {
      gate: gate(false),
      next: fakeNext(Response.redirect("https://marvetta.com/new", 307)),
    });
    const response = await responseOf(result);

    expect(response.status).toBe(307);
    expect(response.headers.get("Location")).toBe("https://marvetta.com/new");
    expect(response.headers.get("X-Robots-Tag")).toBe("noindex");
  });
});

describe("gatedNotFound", () => {
  it("is a small static page in the visitor's language, with a way home", async () => {
    const response = gatedNotFound();
    const html = await response.text();

    expect(response.status).toBe(404);
    expect(response.headers.get("Content-Type")).toBe("text/html; charset=utf-8");
    expect(html).toContain(`<title>${m.not_found_title()}</title>`);
    expect(html).toContain('<a href="/">');
    expect(html).toContain('<meta name="robots" content="noindex">');
    expect(html).not.toContain("<script");
  });
});
