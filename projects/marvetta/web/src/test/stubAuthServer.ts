import { vi } from "vitest";
import { makeResource } from "@marvetta/backend/convex/test.resource";

/** A request the Better Auth client sent, by path under `/api/auth`. */
export type AuthRequest = {
  /** The parsed JSON body, `undefined` for a GET. */
  body: unknown;
  /** The path under `/api/auth`, e.g. `/sign-in/email`. */
  path: string;
  /** Full URL, for the few tests that check where a request went. */
  url: string;
};

/**
 * Stands in for the app's `/api/auth/*` (Better Auth) by answering every
 * `fetch` with `respond`, and records each request. Restores `fetch` when
 * disposed.
 */
export function stubAuthServerResource(respond: (request: AuthRequest) => Response) {
  const requests: Array<AuthRequest> = [];
  const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const sent = new Request(input, init);
    const text = await sent.text();
    const request: AuthRequest = {
      body: text === "" ? undefined : JSON.parse(text),
      path: new URL(sent.url).pathname.replace(/^\/api\/auth/, ""),
      url: sent.url,
    };
    requests.push(request);
    return respond(request);
  });
  return makeResource({ fetchMock, requests }, () => {
    fetchMock.mockRestore();
  });
}

/** A Better Auth error response, as the client reads it (`error.code`, `error.status`). */
export function authError(code: string, status: number) {
  return Response.json({ code, message: code }, { status });
}
