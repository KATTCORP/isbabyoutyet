import { describe, expect, test, vi } from "vitest";

import type { CallToolAnswer, ErrorContent, LinkedValue, McpToolResult } from "@/lib/mcp/results";
import { MAX_MCP_BODY_BYTES, bearerToken, handleMcpRequest } from "@/lib/mcp/server";
import type { McpAccess, McpBackend } from "@/lib/mcp/server";
import type { McpCall } from "@/lib/mcp/tools";
import { courseId, venueId } from "@/test/adminFixtures";

const TOKEN = "sbs_mcp_q7Jc0mVb3xZk_9-PfL2aWnE5sYtRu8Hd1GiOoKjMlNv";
const SITE = "https://strongbysofie.se";
const ENDPOINT = `${SITE}/api/mcp`;

type McpCourse = Extract<
  Extract<McpToolResult, { ok: true }>["value"],
  { course: unknown }
>["course"];

const COURSE: McpCourse = {
  activeBookings: 3,
  endDate: "2027-02-25",
  id: courseId("course-1"),
  kind: "mammatraning",
  prices: [{ amountSek: 960, sessionsPerWeek: 1 }],
  sessions: [
    { endTime: "11:00", id: "tue", note: null, spotsLeft: 5, startTime: "10:00", weekday: 2 },
  ],
  slug: "mammatraning-var-2027",
  spotsPerSession: 8,
  startDate: "2027-01-19",
  status: "open",
  summary: { en: "Six weeks.", sv: "Sex veckor." },
  title: { en: "Postnatal training, spring", sv: "Mammaträning vår" },
  updatedAt: 0,
  venue: { address: "Barkgatan 9", city: "Malmö", name: "Malmö Muay Thai" },
  venueId: venueId("venue-gym"),
  weeks: 6,
};

/** A backend that lets the token through and answers `result` to every tool call. */
function fakeBackend(opts: { access: McpAccess; result: McpToolResult }) {
  const answer: CallToolAnswer =
    opts.access.status === "ok" ? { result: opts.result, status: "done" } : opts.access;
  return {
    authenticate: vi.fn<McpBackend["authenticate"]>(async () => opts.access),
    callTool: vi.fn<McpBackend["callTool"]>(async () => answer),
    recordInvalidCall: vi.fn<McpBackend["recordInvalidCall"]>(async () => opts.access),
  } satisfies McpBackend;
}

const OK: McpAccess = { status: "ok" };
const LISTED: McpToolResult = { ok: true, value: { courses: [COURSE] } };

type RequestInit = { body: string | null; headers: Record<string, string>; method: string };

/** A JSON value, as a client sends it. */
type Json =
  | boolean
  | number
  | string
  | null
  | ReadonlyArray<Json>
  | { readonly [key: string]: Json };

/** A POST with `text` as its body, as is. */
function postRaw(text: string, headers: Record<string, string> = {}): RequestInit {
  return {
    body: text,
    headers: {
      Accept: "application/json, text/event-stream",
      Authorization: `Bearer ${TOKEN}`,
      "Content-Type": "application/json",
      ...headers,
    },
    method: "POST",
  };
}

/** A POST of one JSON message, with the token. */
function post(message: Json, headers: Record<string, string> = {}): RequestInit {
  return postRaw(JSON.stringify(message), headers);
}

async function send(opts: { backend: McpBackend; init: RequestInit }) {
  return await handleMcpRequest(new Request(ENDPOINT, opts.init), {
    backend: opts.backend,
    siteOrigin: SITE,
  });
}

function rpc(method: string, params: { readonly [key: string]: Json } = {}): Json {
  return { id: 1, jsonrpc: "2.0", method, params };
}

function toolCall(name: string, args: Json): Json {
  return rpc("tools/call", { arguments: args, name });
}

type ToolCallBody = {
  result: {
    content: Array<{ text: string; type: string }>;
    isError: boolean;
    structuredContent: ErrorContent | LinkedValue;
  };
};

async function toolResult(response: Response) {
  expect(response.status).toBe(200);
  const body: ToolCallBody = await response.json();
  return body.result;
}

function expectNoCors(response: Response) {
  for (const name of response.headers.keys()) {
    expect(name.toLowerCase().startsWith("access-control-")).toBe(false);
  }
}

describe("who may call", () => {
  test("a request without a token of the right shape gets 401 and no detail, before the backend is asked", async () => {
    const backend = fakeBackend({ access: OK, result: LISTED });
    const headers: Array<Record<string, string>> = [
      {},
      { Authorization: "" },
      { Authorization: TOKEN },
      { Authorization: "Basic dXNlcjpwYXNz" },
      { Authorization: `Bearer ${TOKEN.slice(0, -2)}` },
      { Authorization: "Bearer sbs_mcp_short" },
    ];
    for (const header of headers) {
      const init = post(rpc("tools/list"), header);
      if (!("Authorization" in header)) {
        delete init.headers["Authorization"];
      }
      const response = await send({ backend, init });
      expect(response.status).toBe(401);
      expect(response.headers.get("WWW-Authenticate")).toBe("Bearer");
      expect(await response.text()).toBe("");
    }
    expect(backend.authenticate).not.toHaveBeenCalled();
    expect(backend.callTool).not.toHaveBeenCalled();
  });

  test("a token the backend refuses (unknown, revoked, expired, not an admin) gets the same 401", async () => {
    const backend = fakeBackend({ access: { status: "unauthorized" }, result: LISTED });
    const messages = [
      rpc("initialize"),
      rpc("tools/list"),
      toolCall("list_courses", {}),
      toolCall("create_course", { nope: true }),
      toolCall("no_such_tool", {}),
      { jsonrpc: "2.0", method: "notifications/initialized" },
      "not a request",
      [rpc("ping")],
    ];
    for (const message of messages) {
      const response = await send({ backend, init: post(message) });
      expect(response.status).toBe(401);
      expect(await response.text()).toBe("");
    }
    expect(backend.authenticate).toHaveBeenCalledWith(TOKEN);
    expect(backend.callTool).toHaveBeenCalledWith({
      call: { tool: "list_courses", when: "all" },
      token: TOKEN,
    });
    expect(backend.recordInvalidCall).toHaveBeenCalledWith({ token: TOKEN, tool: "create_course" });
  });

  test("the bearer token is read case-insensitively and nothing else is", () => {
    expect(bearerToken(`bearer ${TOKEN}`)).toBe(TOKEN);
    expect(bearerToken(`Bearer  ${TOKEN} `)).toBe(TOKEN);
    expect(bearerToken(`Bearer ${TOKEN} extra`)).toBeNull();
    expect(bearerToken(null)).toBeNull();
  });

  test("a token over its rate limit gets 429 with when to try again", async () => {
    const limited: McpAccess = { retryAfterSeconds: 42, status: "rate_limited" };
    const backend = fakeBackend({ access: limited, result: LISTED });

    for (const message of [
      rpc("tools/list"),
      toolCall("list_courses", {}),
      toolCall("get_course", {}),
    ]) {
      const response = await send({ backend, init: post(message) });
      expect(response.status).toBe(429);
      expect(response.headers.get("Retry-After")).toBe("42");
      expect(await response.json()).toMatchObject({ error: { code: -32_000 }, id: 1 });
    }
  });

  test("browsers are turned away: an Origin is refused, and no answer carries a CORS header", async () => {
    const backend = fakeBackend({ access: OK, result: LISTED });

    const fromBrowser = await send({
      backend,
      init: post(rpc("tools/list"), { Origin: "https://evil.example" }),
    });
    expect(fromBrowser.status).toBe(403);
    expectNoCors(fromBrowser);
    expect(backend.authenticate).not.toHaveBeenCalled();

    const preflight = await send({ backend, init: { body: "", headers: {}, method: "OPTIONS" } });
    expect(preflight.status).toBe(405);
    expectNoCors(preflight);
  });

  test("cookies are never used: a session cookie without a token is 401", async () => {
    const backend = fakeBackend({ access: OK, result: LISTED });
    const init = post(rpc("tools/list"), { Cookie: "better-auth.session_token=abc" });
    delete init.headers["Authorization"];

    expect((await send({ backend, init })).status).toBe(401);
  });
});

describe("the protocol", () => {
  test("initialize answers the client's protocol version, the server and how to use it", async () => {
    const backend = fakeBackend({ access: OK, result: LISTED });

    const response = await send({
      backend,
      init: post(rpc("initialize", { capabilities: {}, protocolVersion: "2025-06-18" })),
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/json");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    expectNoCors(response);
    const body = await response.json();
    expect(body).toMatchObject({
      id: 1,
      jsonrpc: "2.0",
      result: {
        capabilities: { tools: { listChanged: false } },
        protocolVersion: "2025-06-18",
        serverInfo: { name: "strongbysofie-courses" },
      },
    });
    expect(body.result.instructions).toContain("closed");
  });

  test("a client asking for a version this server doesn't know gets its newest", async () => {
    const backend = fakeBackend({ access: OK, result: LISTED });
    const response = await send({
      backend,
      init: post(rpc("initialize", { protocolVersion: "1999-01-01" })),
    });
    expect((await response.json()).result.protocolVersion).toBe("2025-11-25");
  });

  test("tools/list names the seven course tools and list_venues, each with an object schema and a description", async () => {
    const backend = fakeBackend({ access: OK, result: LISTED });

    const body = await (await send({ backend, init: post(rpc("tools/list")) })).json();

    const tools: Array<{ description: string; inputSchema: { type: string }; name: string }> =
      body.result.tools;
    expect(tools.map((tool) => tool.name)).toEqual([
      "list_courses",
      "get_course",
      "create_course",
      "create_courses",
      "update_course",
      "set_course_status",
      "delete_course",
      "list_venues",
    ]);
    for (const tool of tools) {
      expect(tool.inputSchema.type).toBe("object");
      expect(tool.description.length).toBeGreaterThan(40);
    }
    const create = tools.find((tool) => tool.name === "create_course");
    expect(create?.description).toContain("status closed");
    expect(JSON.stringify(create?.inputSchema)).toContain("spotsPerSession");
    expect(JSON.stringify(create?.inputSchema)).toContain("list_venues");
    expect(tools.find((tool) => tool.name === "list_venues")?.description).toContain("default");
    expect(JSON.stringify(tools)).not.toMatch(/booking[s]?_|personnummer|personalNumber/);
  });

  test("ping answers, notifications and client responses get 202, other methods are not found", async () => {
    const backend = fakeBackend({ access: OK, result: LISTED });

    expect(await (await send({ backend, init: post(rpc("ping")) })).json()).toEqual({
      id: 1,
      jsonrpc: "2.0",
      result: {},
    });
    const notification = await send({
      backend,
      init: post({ jsonrpc: "2.0", method: "notifications/initialized" }),
    });
    expect(notification.status).toBe(202);
    expect(await notification.text()).toBe("");
    const clientResponse = await send({
      backend,
      init: post({ id: 7, jsonrpc: "2.0", result: {} }),
    });
    expect(clientResponse.status).toBe(202);
    expect(await (await send({ backend, init: post(rpc("resources/list")) })).json()).toMatchObject(
      {
        error: { code: -32_601 },
      },
    );
    expect(
      await (await send({ backend, init: post(toolCall("list_bookings", {})) })).json(),
    ).toMatchObject({ error: { code: -32_602 } });
    expect(backend.authenticate).toHaveBeenCalledTimes(5);
  });

  test("only POST is served", async () => {
    const backend = fakeBackend({ access: OK, result: LISTED });
    for (const method of ["GET", "DELETE", "PUT"]) {
      const response = await send({ backend, init: { body: null, headers: {}, method } });
      expect(response.status).toBe(405);
      expect(response.headers.get("Allow")).toBe("POST");
    }
  });

  test("a body that isn't one JSON-RPC message is refused", async () => {
    const backend = fakeBackend({ access: OK, result: LISTED });

    const unparsable = await send({ backend, init: postRaw("{not json") });
    expect(unparsable.status).toBe(400);
    expect(await unparsable.json()).toMatchObject({ error: { code: -32_700 }, id: null });

    for (const message of [[rpc("ping")], { id: 1, method: "ping" }]) {
      const response = await send({ backend, init: post(message) });
      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({ error: { code: -32_600 } });
    }
  });

  test("a body over 1 MB is refused unread", async () => {
    const backend = fakeBackend({ access: OK, result: LISTED });
    const huge = "x".repeat(MAX_MCP_BODY_BYTES + 1);

    expect((await send({ backend, init: postRaw(huge) })).status).toBe(413);
    expect(
      (
        await send({
          backend,
          init: postRaw("{}", { "Content-Length": String(MAX_MCP_BODY_BYTES + 1) }),
        })
      ).status,
    ).toBe(413);
    expect(backend.authenticate).not.toHaveBeenCalled();
  });

  test("a backend failure is a 500 that says nothing about the request", async () => {
    const backend = fakeBackend({ access: OK, result: LISTED });
    backend.callTool.mockRejectedValue(new Error(`boom ${TOKEN}`));

    const response = await send({ backend, init: post(toolCall("list_courses", {})) });

    expect(response.status).toBe(500);
    const text = await response.text();
    expect(text).toContain("Internal error");
    expect(text).not.toContain(TOKEN);
    expect(text).not.toContain("boom");
  });
});

/** The call the backend got for one `tools/call`. */
async function callFor(opts: { args: Json; name: string }) {
  const backend = fakeBackend({ access: OK, result: LISTED });
  await send({ backend, init: post(toolCall(opts.name, opts.args)) });
  expect(backend.callTool).toHaveBeenCalledOnce();
  return backend.callTool.mock.calls[0]?.[0].call;
}

describe("tools", () => {
  test("list_courses answers every course with its links; when defaults to all", async () => {
    const backend = fakeBackend({ access: OK, result: LISTED });

    const result = await toolResult(
      await send({ backend, init: post(rpc("tools/call", { name: "list_courses" })) }),
    );

    expect(backend.callTool).toHaveBeenCalledWith({
      call: { tool: "list_courses", when: "all" },
      token: TOKEN,
    });
    expect(result.isError).toBe(false);
    expect(result.structuredContent).toEqual({
      courses: [
        {
          ...COURSE,
          adminUrl: `${SITE}/admin/courses/course-1`,
          bookingUrl: `${SITE}/book/course-1`,
        },
      ],
    });
    expect(JSON.parse(result.content[0]?.text ?? "")).toEqual(result.structuredContent);
    expect(await callFor({ args: { when: "past" }, name: "list_courses" })).toEqual({
      tool: "list_courses",
      when: "past",
    });
  });

  test("create_course fills in what the admin form does: draft, the default venue, English, a day's id", async () => {
    const call = await callFor({
      args: {
        course: {
          kind: "tjejtraning",
          prices: [{ amountSek: 1299, sessionsPerWeek: 1 }],
          sessions: [{ endTime: "19:15", startTime: "18:00", weekday: 3 }],
          spotsPerSession: 14,
          startDate: "2027-09-01",
          summary: { sv: "  Tolv svettiga onsdagar.  " },
          title: { en: "", sv: "Tjejträning höst" },
          weeks: 12,
        },
      },
      name: "create_course",
    });

    expect(call).toEqual({
      course: {
        kind: "tjejtraning",
        prices: [{ amountSek: 1299, sessionsPerWeek: 1 }],
        sessions: [
          {
            endTime: "19:15",
            id: expect.stringMatching(/^[0-9a-f]{8}$/),
            note: null,
            startTime: "18:00",
            weekday: 3,
          },
        ],
        spotsPerSession: 14,
        startDate: "2027-09-01",
        status: "draft",
        summary: { en: "Tolv svettiga onsdagar.", sv: "Tolv svettiga onsdagar." },
        title: { en: "Tjejträning höst", sv: "Tjejträning höst" },
        venueId: null,
        weeks: 12,
      },
      tool: "create_course",
    } satisfies McpCall);
  });

  test("a past round is sent as given: closed, at the venue it names, with its notes", async () => {
    const call = await callFor({
      args: {
        courses: [
          {
            kind: "mammatraning",
            prices: [{ amountSek: 900, sessionsPerWeek: 1 }],
            sessions: [
              {
                endTime: "11:00",
                id: "tue",
                note: { en: "Mums only", sv: "Bara mammor" },
                startTime: "10:00",
                weekday: 2,
              },
            ],
            spotsPerSession: null,
            startDate: "2025-09-02",
            status: "closed",
            summary: { en: "Autumn.", sv: "Höst." },
            title: { sv: "Mammaträning höst" },
            venueId: "venue-park",
            weeks: 6,
          },
        ],
      },
      name: "create_courses",
    });

    expect(call).toMatchObject({
      courses: [
        {
          sessions: [{ id: "tue", note: { en: "Mums only", sv: "Bara mammor" } }],
          status: "closed",
          venueId: "venue-park",
        },
      ],
      tool: "create_courses",
    });
  });

  test("update_course sends only the patch's keys; set_course_status, get_course and delete_course their id", async () => {
    expect(
      await callFor({
        args: { id: "c1", patch: { spotsPerSession: null, weeks: 8 } },
        name: "update_course",
      }),
    ).toEqual({ id: "c1", patch: { spotsPerSession: null, weeks: 8 }, tool: "update_course" });
    expect(
      await callFor({ args: { id: "c1", status: "open" }, name: "set_course_status" }),
    ).toEqual({
      id: "c1",
      status: "open",
      tool: "set_course_status",
    });
    expect(
      await callFor({ args: { id: "c1", patch: { venueId: null } }, name: "update_course" }),
    ).toEqual({ id: "c1", patch: { venueId: null }, tool: "update_course" });
    expect(await callFor({ args: {}, name: "list_venues" })).toEqual({ tool: "list_venues" });
    expect(await callFor({ args: { id: "c1" }, name: "get_course" })).toEqual({
      id: "c1",
      tool: "get_course",
    });
    expect(await callFor({ args: { id: "c1" }, name: "delete_course" })).toEqual({
      id: "c1",
      tool: "delete_course",
    });
  });

  test("arguments that don't fit the schema are logged and answered with what to fix, never run", async () => {
    const cases: Array<{ args: Json; name: string }> = [
      { args: { course: { title: { sv: "x" } } }, name: "create_course" },
      { args: { id: "c1", patch: {} }, name: "update_course" },
      { args: { id: "c1", patch: { slug: "new-address" } }, name: "update_course" },
      { args: { courses: [] }, name: "create_courses" },
      { args: { id: "c1", status: "published" }, name: "set_course_status" },
      { args: { when: "soon" }, name: "list_courses" },
      { args: "c1", name: "get_course" },
    ];
    for (const invalid of cases) {
      const backend = fakeBackend({ access: OK, result: LISTED });
      const result = await toolResult(
        await send({ backend, init: post(toolCall(invalid.name, invalid.args)) }),
      );

      expect(result.isError).toBe(true);
      expect(result.structuredContent).toMatchObject({ error: { code: "INVALID_ARGUMENTS" } });
      expect(result.content[0]?.text).toContain("input schema");
      expect(backend.callTool).not.toHaveBeenCalled();
      expect(backend.recordInvalidCall).toHaveBeenCalledWith({ token: TOKEN, tool: invalid.name });
    }
  });

  test("more than 50 courses in one batch don't fit the schema", async () => {
    const backend = fakeBackend({ access: OK, result: LISTED });
    const courses = Array.from({ length: 51 }, () => ({}));
    const result = await toolResult(
      await send({ backend, init: post(toolCall("create_courses", { courses })) }),
    );
    expect(result.content[0]?.text).toContain("courses:");
  });
});

describe("tool errors", () => {
  async function errorFor(result: McpToolResult) {
    const backend = fakeBackend({ access: OK, result });
    return await toolResult(
      await send({ backend, init: post(toolCall("get_course", { id: "c1" })) }),
    );
  }

  test("a rejected course says what each problem code means", async () => {
    const result = await errorFor({
      error: {
        code: "COURSE_REJECTED",
        problems: ["SESSION_TIME_INVALID", "PAST_COURSE_NOT_CLOSED"],
      },
      ok: false,
    });

    expect(result.isError).toBe(true);
    expect(result.structuredContent).toEqual({
      error: {
        code: "COURSE_REJECTED",
        problems: ["SESSION_TIME_INVALID", "PAST_COURSE_NOT_CLOSED"],
      },
    });
    const text = result.content[0]?.text ?? "";
    expect(text).toContain("SESSION_TIME_INVALID: A session day's startTime or endTime");
    expect(text).toContain("PAST_COURSE_NOT_CLOSED: The course is already over");
  });

  test("a rejected batch lists each course's result and every problem once", async () => {
    const result = await errorFor({
      error: {
        code: "BATCH_REJECTED",
        results: [
          { index: 0, status: "not_created" },
          { index: 1, problems: ["PRICES_EMPTY"], status: "rejected" },
          { index: 2, problems: ["PRICES_EMPTY", "WEEKS_INVALID"], status: "rejected" },
        ],
      },
      ok: false,
    });

    const text = result.content[0]?.text ?? "";
    expect(text).toContain("No course was created");
    expect(text.match(/- PRICES_EMPTY:/g)).toHaveLength(1);
    expect(text).toContain("- WEEKS_INVALID:");
  });

  test("not found, a booked course and a bad batch size each say what to do", async () => {
    expect(
      (await errorFor({ error: { code: "COURSE_NOT_FOUND" }, ok: false })).content[0]?.text,
    ).toContain("list_courses");
    expect(
      (await errorFor({ error: { activeBookings: 2, code: "COURSE_HAS_BOOKINGS" }, ok: false }))
        .content[0]?.text,
    ).toContain("2 booking(s)");
    expect(
      (await errorFor({ error: { code: "BATCH_SIZE_INVALID", max: 50 }, ok: false })).content[0]
        ?.text,
    ).toContain("between 1 and 50");
  });

  test("created and deleted courses come back with their links; a draft has no booking link", async () => {
    const draft: McpCourse = { ...COURSE, status: "draft" };
    const batch = await errorFor({
      ok: true,
      value: { created: 1, results: [{ course: draft, index: 0, status: "created" }] },
    });
    expect(batch.structuredContent).toEqual({
      created: 1,
      results: [
        {
          course: { ...draft, adminUrl: `${SITE}/admin/courses/course-1`, bookingUrl: null },
          index: 0,
          status: "created",
        },
      ],
    });
    const one = await errorFor({ ok: true, value: { course: COURSE } });
    expect(one.structuredContent).toMatchObject({
      course: { bookingUrl: `${SITE}/book/course-1` },
    });
    const rejectedItem = await errorFor({
      ok: true,
      value: { created: 0, results: [{ index: 0, status: "not_created" }] },
    });
    expect(rejectedItem.structuredContent).toEqual({
      created: 0,
      results: [{ index: 0, status: "not_created" }],
    });
    expect(
      (await errorFor({ ok: true, value: { deleted: courseId("course-1") } })).structuredContent,
    ).toEqual({
      deleted: "course-1",
    });
  });
});
