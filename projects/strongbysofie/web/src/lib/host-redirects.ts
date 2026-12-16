type HostRedirectsInput = {
  /** Hosts to send away, e.g. `strongbysofie.katt.dev`. */
  readonly hosts: ReadonlyArray<string>;
  /** Where they go, without a trailing slash, e.g. `https://strongbysofie.se`. */
  readonly target: string;
};

/** A Vercel route that answers every path on one host with a redirect. */
type HostRedirectRoute = {
  readonly has: ReadonlyArray<{ readonly type: "host"; readonly value: string }>;
  readonly headers: { readonly Location: string };
  readonly src: string;
  readonly status: 308;
};

function escapeRegExp(value: string) {
  return value.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
}

/**
 * Vercel routes that permanently redirect every path on the given hosts to
 * the same path on `target`. They match on the host alone, so the target's
 * own requests can never be caught by them.
 *
 * @internal Consumed by `vite.config.ts`, which `knip --production` does not trace.
 */
export function hostRedirectRoutes(input: HostRedirectsInput): ReadonlyArray<HostRedirectRoute> {
  return input.hosts.map((host) => ({
    has: [{ type: "host", value: escapeRegExp(host) }],
    headers: { Location: `${input.target}/$1` },
    src: "^/(.*)$",
    status: 308,
  }));
}
