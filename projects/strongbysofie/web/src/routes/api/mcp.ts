import { api } from "@strongbysofie/backend/convex/_generated/api";
import { createFileRoute } from "@tanstack/react-router";
import { ConvexHttpClient } from "convex/browser";

import { handleMcpRequest } from "@/lib/mcp/server";
import type { McpBackend } from "@/lib/mcp/server";
import { siteOrigin } from "@/lib/site-url";

/**
 * The backend as the MCP server calls it: public `mcp.*` functions that take
 * the agent's token and check it themselves. The client has no auth of its
 * own (no admin or deploy key, no cookie).
 */
function convexMcpBackend(): McpBackend {
  const client = new ConvexHttpClient(import.meta.env.VITE_CONVEX_URL);
  return {
    authenticate: async (token) => await client.mutation(api.mcp.authenticate, { token }),
    callTool: async (input) => await client.mutation(api.mcp.callTool, input),
    recordInvalidCall: async (input) => await client.mutation(api.mcp.recordInvalidCall, input),
  };
}

/** The admin MCP server (`src/lib/mcp/server.ts`): course tools for an admin's AI agent. */
export const Route = createFileRoute("/api/mcp")({
  server: {
    handlers: {
      ANY: async (opts) =>
        await handleMcpRequest(opts.request, {
          backend: convexMcpBackend(),
          siteOrigin: siteOrigin(),
        }),
    },
  },
});
