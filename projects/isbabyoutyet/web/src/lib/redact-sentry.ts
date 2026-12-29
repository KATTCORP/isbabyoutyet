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
 * Text someone wrote, in a query: a preview's baby and messages
 * (`/preview?name=…`, `/og/preview?…`; `previewSearchSchema`), and the words
 * on a card in the font requests for it (`text=…`, then `kit=…`, which stands
 * for its letters; `og-image.tsx`). In a URL-encoded link too, once or
 * twice, and first in a query without its `?` (a span's `url.query`), which
 * is a text without spaces.
 */
const PERSONAL_QUERY =
  /((?:^(?=\S+$)|[?&#;]|%(?:25)?(?:3F|26|23))(?:name|text|kit|babyBornMessage|hospitalMessage|laborStartedMessage|publicDueDateText)(?:=|%(?:25)?3D))[^&#\s"\\]+/gi;

/** @internal Exported for tests. */
export function redactPersonalQuery(text: string) {
  return text.replaceAll(PERSONAL_QUERY, "$1[text]");
}

/**
 * A visitor's address as the Worker signs it for Convex (`x-client-ip`,
 * `clientIp.ts` in the backend): with the signature, anyone could use it.
 */
const SIGNED_CLIENT_IP = /(?<![0-9a-f.:])[0-9a-f.:]{2,45} [0-9a-f]{64}(?![0-9a-f])/gi;

/**
 * Signed addresses, baby names in addresses, the text in previews and cards, and personal data
 * (email addresses, push endpoints, password-reset links), cut out of what is
 * sent to Sentry: errors and traces, the server's logs and the backend's logs
 * forwarded from Convex.
 */
export function redactSecrets(text: string) {
  const unsigned = text.replaceAll(SIGNED_CLIENT_IP, "[client-ip]");
  return redactPersonalData(redactPersonalQuery(redactBabyPublicIds(unsigned)));
}
