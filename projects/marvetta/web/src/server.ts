import "./instrument.server";

import handler, { createServerEntry } from "@tanstack/react-start/server-entry";
import { wrapFetchWithSentry } from "@workspace/sentry/server";

import { registerAcceptLanguageStrategy } from "@/lib/locale-strategy";
import { paraglideMiddleware } from "./paraglide/server.js";

registerAcceptLanguageStrategy();

export default createServerEntry(
  wrapFetchWithSentry({
    fetch(request) {
      return paraglideMiddleware(request, (context) => handler.fetch(context.request));
    },
  }),
);
