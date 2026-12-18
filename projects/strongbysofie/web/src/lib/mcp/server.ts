/**
 * The admin MCP server at `/api/mcp`: MCP's Streamable HTTP transport,
 * stateless, answering each JSON-RPC request with one JSON response (no
 * sessions, no server-sent events). Written by hand rather than with the
 * MCP SDK: the server needs five methods, and this keeps the Vercel
 * function free of the SDK's Node transport and session handling.
 *
 * Every request must carry `Authorization: Bearer <personal access token>`
 * (made at `/admin/advanced/api-keys`). The token is checked by the backend (`mcp.ts`)
 * on every request, in the same transaction as a tool's write; a request
 * without a valid one gets `401` and no detail. Cookies are never read, and
 * no CORS header is sent: it is not for browsers, and one sending an
 * `Origin` is refused.
 */
import type { api } from "@strongbysofie/backend/convex/_generated/api";
import { isMcpToken } from "@strongbysofie/backend/src/mcpTokens";
import type { McpToolName } from "@strongbysofie/backend/src/mcpTokens";
import type { FunctionReturnType } from "convex/server";
import { z } from "zod";

import { callToolResult, invalidArgumentsResult } from "@/lib/mcp/results";
import type { CallToolAnswer } from "@/lib/mcp/results";
import {
  SERVER_INSTRUCTIONS,
  isMcpToolName,
  mcpToolDefinitions,
  parseToolCall,
} from "@/lib/mcp/tools";
import type { McpCall } from "@/lib/mcp/tools";

/**
 * Whether a request may go on (`mcp.authenticate`).
 *
 * @internal Exported for tests.
 */
export type McpAccess = FunctionReturnType<typeof api.mcp.authenticate>;

/** The backend calls the server makes, each with the request's token. */
export type McpBackend = {
  authenticate: (token: string) => Promise<McpAccess>;
  callTool: (input: { call: McpCall; token: string }) => Promise<CallToolAnswer>;
  recordInvalidCall: (input: { token: string; tool: McpToolName }) => Promise<McpAccess>;
};

export type McpServerOptions = {
  backend: McpBackend;
  /** This deployment's address, for the links in tool results. */
  siteOrigin: string;
};

/** Newest first; the first is answered to a client asking for one we don't speak. */
const MCP_PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"] as const;

/**
 * Far more than 50 courses take.
 *
 * @internal Exported for tests.
 */
export const MAX_MCP_BODY_BYTES = 1024 * 1024;

const SERVER_INFO = {
  name: "strongbysofie-courses",
  title: "Strong by Sofie: courses",
  version: "1.0.0",
} as const satisfies Record<string, string>;

/** On every answer: never cached, never indexed. No CORS header, ever. */
const BASE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
} as const satisfies Record<string, string>;

const JSON_RPC_ERRORS = {
  internalError: -32_603,
  invalidParams: -32_602,
  invalidRequest: -32_600,
  methodNotFound: -32_601,
  parseError: -32_700,
  rateLimited: -32_000,
} as const satisfies Record<string, number>;

type JsonRpcId = number | string | null;

function emptyResponse(opts: { headers: Record<string, string>; status: number }) {
  return new Response(null, { headers: { ...BASE_HEADERS, ...opts.headers }, status: opts.status });
}

function jsonResponse(opts: { body: unknown; headers: Record<string, string>; status: number }) {
  return new Response(JSON.stringify(opts.body), {
    headers: { ...BASE_HEADERS, "Content-Type": "application/json", ...opts.headers },
    status: opts.status,
  });
}

function rpcResult(opts: { id: JsonRpcId; result: unknown }) {
  return jsonResponse({
    body: { id: opts.id, jsonrpc: "2.0", result: opts.result },
    headers: {},
    status: 200,
  });
}

function rpcError(opts: { code: number; id: JsonRpcId; message: string; status: number }) {
  return jsonResponse({
    body: { error: { code: opts.code, message: opts.message }, id: opts.id, jsonrpc: "2.0" },
    headers: {},
    status: opts.status,
  });
}

/** `401`, the same for every reason: no token, a malformed, unknown, revoked or expired one, or no longer an admin. */
function unauthorized() {
  return emptyResponse({ headers: { "WWW-Authenticate": "Bearer" }, status: 401 });
}

/** The answer to a request the token isn't allowed to make, or `null` when it may go on. */
function refusal(opts: { access: McpAccess; id: JsonRpcId }) {
  const access = opts.access;
  if (access.status === "unauthorized") {
    return unauthorized();
  }
  if (access.status === "rate_limited") {
    return jsonResponse({
      body: {
        error: {
          code: JSON_RPC_ERRORS.rateLimited,
          message: `Rate limit reached: try again in ${access.retryAfterSeconds} s.`,
        },
        id: opts.id,
        jsonrpc: "2.0",
      },
      headers: { "Retry-After": String(access.retryAfterSeconds) },
      status: 429,
    });
  }
  return null;
}

const BEARER = /^Bearer\s+(\S+)\s*$/i;

/**
 * The token from `Authorization: Bearer …`, if it has a token's shape.
 *
 * @internal Exported for tests.
 */
export function bearerToken(header: string | null) {
  const token = header === null ? null : (BEARER.exec(header)?.[1] ?? null);
  return token !== null && isMcpToken(token) ? token : null;
}

const jsonRpcRequest = z.object({
  id: z.union([z.string(), z.number()]).optional(),
  jsonrpc: z.literal("2.0"),
  method: z.string(),
  params: z.record(z.string(), z.unknown()).optional(),
});

/** A response from the client (to a request this server never makes). */
const jsonRpcResponse = z.object({
  id: z.union([z.string(), z.number(), z.null()]),
  jsonrpc: z.literal("2.0"),
});

const toolCallParams = z.object({ arguments: z.unknown().optional(), name: z.string() });

type JsonRpcRequest = z.infer<typeof jsonRpcRequest>;

/** The protocol version to speak: the client's when we know it, else our newest. */
function negotiatedVersion(params: JsonRpcRequest["params"]) {
  const asked = params?.["protocolVersion"];
  return MCP_PROTOCOL_VERSIONS.find((version) => version === asked) ?? MCP_PROTOCOL_VERSIONS[0];
}

/** A request that calls no tool: the token is checked, then the method answered. */
async function answerMethod(opts: {
  options: McpServerOptions;
  request: JsonRpcRequest;
  token: string;
}): Promise<Response> {
  const request = opts.request;
  const id = request.id ?? null;
  const refused = refusal({ access: await opts.options.backend.authenticate(opts.token), id });
  if (refused) {
    return refused;
  }
  // A notification gets no answer.
  if (request.id === undefined) {
    return emptyResponse({ headers: {}, status: 202 });
  }
  switch (request.method) {
    case "initialize": {
      return rpcResult({
        id,
        result: {
          capabilities: { tools: { listChanged: false } },
          instructions: SERVER_INSTRUCTIONS,
          protocolVersion: negotiatedVersion(request.params),
          serverInfo: SERVER_INFO,
        },
      });
    }
    case "ping": {
      return rpcResult({ id, result: {} });
    }
    case "tools/list": {
      return rpcResult({ id, result: { tools: mcpToolDefinitions() } });
    }
    case "tools/call": {
      return rpcError({
        code: JSON_RPC_ERRORS.invalidParams,
        id,
        message: "Unknown tool. tools/list names the tools.",
        status: 200,
      });
    }
    default: {
      return rpcError({
        code: JSON_RPC_ERRORS.methodNotFound,
        id,
        message: "Method not found",
        status: 200,
      });
    }
  }
}

/** `tools/call` for one of the tools: run it, or log arguments that don't fit and say what to fix. */
async function answerToolCall(opts: {
  id: JsonRpcId;
  options: McpServerOptions;
  params: z.infer<typeof toolCallParams> & { name: McpToolName };
  token: string;
}): Promise<Response> {
  const backend = opts.options.backend;
  const parsed = parseToolCall({ args: opts.params.arguments, name: opts.params.name });
  if (!parsed.ok) {
    const access = await backend.recordInvalidCall({ token: opts.token, tool: opts.params.name });
    return (
      refusal({ access, id: opts.id }) ??
      rpcResult({ id: opts.id, result: invalidArgumentsResult(parsed.issues) })
    );
  }
  const answer = await backend.callTool({ call: parsed.call, token: opts.token });
  if (answer.status !== "done") {
    return refusal({ access: answer, id: opts.id }) ?? unauthorized();
  }
  return rpcResult({
    id: opts.id,
    result: callToolResult({ result: answer.result, siteOrigin: opts.options.siteOrigin }),
  });
}

/** Answers one message the token has yet to be checked for. */
async function answerMessage(opts: {
  message: unknown;
  options: McpServerOptions;
  token: string;
}): Promise<Response> {
  const request = jsonRpcRequest.safeParse(opts.message);
  if (!request.success) {
    const refused = refusal({
      access: await opts.options.backend.authenticate(opts.token),
      id: null,
    });
    if (refused) {
      return refused;
    }
    // A client's response to a request: nothing to answer.
    if (jsonRpcResponse.safeParse(opts.message).success) {
      return emptyResponse({ headers: {}, status: 202 });
    }
    return rpcError({
      code: JSON_RPC_ERRORS.invalidRequest,
      id: null,
      message: "Invalid request: send one JSON-RPC 2.0 message (batches are not supported).",
      status: 400,
    });
  }
  const params = toolCallParams.safeParse(request.data.params);
  if (
    request.data.method === "tools/call" &&
    request.data.id !== undefined &&
    params.success &&
    isMcpToolName(params.data.name)
  ) {
    return await answerToolCall({
      id: request.data.id,
      options: opts.options,
      params: { arguments: params.data.arguments, name: params.data.name },
      token: opts.token,
    });
  }
  return await answerMethod({ options: opts.options, request: request.data, token: opts.token });
}

/** The request's body, or `null` when it is larger than {@link MAX_MCP_BODY_BYTES}. */
async function boundedBody(request: Request) {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_MCP_BODY_BYTES) {
    return null;
  }
  const text = await request.text();
  return new TextEncoder().encode(text).length > MAX_MCP_BODY_BYTES ? null : text;
}

function parsedJson(text: string): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false };
  }
}

/** Answers one HTTP request to `/api/mcp`. */
export async function handleMcpRequest(
  request: Request,
  options: McpServerOptions,
): Promise<Response> {
  if (request.method !== "POST") {
    // No server-sent event stream and no sessions: only POST.
    return emptyResponse({ headers: { Allow: "POST" }, status: 405 });
  }
  if (request.headers.has("origin")) {
    // Browsers send an Origin; agents don't. This endpoint is not for browsers.
    return emptyResponse({ headers: {}, status: 403 });
  }
  const token = bearerToken(request.headers.get("authorization"));
  if (token === null) {
    return unauthorized();
  }
  try {
    const body = await boundedBody(request);
    if (body === null) {
      return emptyResponse({ headers: {}, status: 413 });
    }
    const message = parsedJson(body);
    if (!message.ok) {
      const refused = refusal({ access: await options.backend.authenticate(token), id: null });
      return (
        refused ??
        rpcError({
          code: JSON_RPC_ERRORS.parseError,
          id: null,
          message: "Parse error",
          status: 400,
        })
      );
    }
    return await answerMessage({ message: message.value, options, token });
  } catch {
    // Never echo what failed: it could carry the request.
    return rpcError({
      code: JSON_RPC_ERRORS.internalError,
      id: null,
      message: "Internal error",
      status: 500,
    });
  }
}
