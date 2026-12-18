/**
 * Whether forms offer the test-address picker (`TestAddressPicker`): the
 * same builds that show the preview badge (`preview-deployment.ts`, a
 * Vercel preview) and `vite dev`. Both send email through the backend's
 * fake sender, so a test address reaches nobody. Never a production build.
 */
export const showTestAddresses =
  import.meta.env.DEV || import.meta.env.VITE_PREVIEW_DEPLOYMENT !== undefined;
