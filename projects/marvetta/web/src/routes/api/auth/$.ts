import { createFileRoute } from "@tanstack/react-router";
import { authServer } from "@/lib/auth-server";

/** Proxies Better Auth (`/api/auth/*`) to the Convex deployment's HTTP actions. */
export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: (opts) => authServer.handler(opts.request),
      POST: (opts) => authServer.handler(opts.request),
    },
  },
});
