import type { ServerResponse } from "node:http";

import type { Plugin } from "vite";

/**
 * Lets any origin read a file under `/email/` (the email logos and fonts in
 * `public/email/`), as the `/email/(.*)` rule in `vercel.json` does when
 * deployed. The admin's email preview shows each message in a `sandbox=""`
 * frame, whose origin is `null`, and a browser only uses a web font from
 * another origin when the response allows it. Every other path is left alone.
 *
 * @internal Exported for tests.
 */
export function allowEmailAssetsAnyOrigin(
  url: string | undefined,
  response: Pick<ServerResponse, "setHeader">,
) {
  if (url?.startsWith("/email/") === true) {
    response.setHeader("Access-Control-Allow-Origin", "*");
  }
}

/**
 * `vite dev` doesn't read `vercel.json`, and its own CORS only answers
 * `localhost` origins, so the preview fell back to system fonts locally.
 * This brings the deployed `/email/*` header to the dev server, without
 * opening anything else on it to other sites.
 *
 * @internal Consumed by `vite.config.ts`, which `knip --production` does not trace.
 */
export function emailAssetCors(): Plugin {
  return {
    configureServer(server) {
      server.middlewares.use((...args) => {
        allowEmailAssetsAnyOrigin(args[0].url, args[1]);
        args[2]();
      });
    },
    name: "email-asset-cors",
  };
}
