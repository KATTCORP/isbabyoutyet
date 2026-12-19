/**
 * Which Swish API a deployment may talk to. Production must take real
 * payments, and nothing else may: a preview pointed at the real API would
 * charge real money for test bookings, and production pointed at the
 * simulator (or the local fake) would confirm bookings nobody paid for.
 * `deploy:vercel` checks this before pushing anything.
 */
export const SWISH_PRODUCTION_API_URL = "https://cpc.getswish.net/swish-cpcapi";

function normalize(url: string) {
  return url.trim().replace(/\/+$/, "");
}

/** Why `swishApiUrl` is wrong for this deployment, or `null` when it's fine. */
export function swishTargetProblem(opts: {
  isProduction: boolean;
  swishApiUrl: string;
}): string | null {
  const isRealApi = normalize(opts.swishApiUrl) === SWISH_PRODUCTION_API_URL;
  if (opts.isProduction && !isRealApi) {
    return `Production must use the real Swish API (${SWISH_PRODUCTION_API_URL}), not ${opts.swishApiUrl}`;
  }
  if (!opts.isProduction && isRealApi) {
    return "Previews must not use the real Swish API: use the simulator (MSS) so test bookings never move real money";
  }
  return null;
}
