import { redactPersonalData } from "@workspace/sentry/personal-data";

/**
 * A baby's page is `/baby/<publicId>`, and the public ID is made from the
 * baby's name (`/baby/astrid-2027`). Everything sent to Sentry (transaction
 * names, URLs, navigation breadcrumbs, logs) names the route instead:
 * `/baby/:publicId`, URL-encoded links (`%2Fbaby%2F…`, twice: `%252Fbaby%252F…`) too. The route's
 * own name (`/baby/$publicId`) and `/baby/manifest/<id>` have no name in
 * them and stay.
 */
const BABY_PUBLIC_ID_IN_PATH =
  /((?:\/|%(?:25)?2F)baby(?:\/|%(?:25)?2F))(?![$:]publicId(?![\w-])|manifest(?:\/|%(?:25)?2F|$))(?:[^/?#\s"'\\%]|%(?!(?:25)?2F)(?:25)?[0-9A-F]{2})+/gi;

/** @internal Exported for tests. */
export function redactBabyPublicIds(text: string) {
  return text.replaceAll(BABY_PUBLIC_ID_IN_PATH, "$1:publicId");
}

/**
 * Baby names in addresses, and personal data (email addresses, push
 * endpoints, password-reset links), cut out of what is sent to Sentry:
 * errors and traces, the server's logs and the backend's logs forwarded
 * from Convex.
 */
export function redactSecrets(text: string) {
  return redactPersonalData(redactBabyPublicIds(text));
}
