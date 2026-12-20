import type { FormDraftCookies } from "@workspace/ui-patterns/form";
import { documentSession } from "@workspace/ui-patterns/session";

/**
 * The browser's side of the app's draft cookies, for `AppFormProvider` in
 * jsdom (no Start compiler there to pick the side of `formDraftCookies`):
 * drafts go to `document.cookie`; no page was rendered by a server.
 */
export const browserFormDrafts: FormDraftCookies = {
  readOnServer: () => false,
  session: documentSession,
};
