/** Where a coach lands after signing in or up. */
export const SIGNED_IN_HOME = "/studio";

/**
 * The page to return to after login, from the `?redirect=` the auth guard
 * sets. Only a same-origin path counts (`/studio`, not `//evil.example` or
 * `https://…`), so the login page can't be used as an open redirect.
 */
export function loginRedirectTarget(redirect: string | undefined) {
  if (redirect === undefined || !redirect.startsWith("/") || redirect.startsWith("//")) {
    return SIGNED_IN_HOME;
  }
  if (redirect.includes("\\") || redirect.startsWith("/auth/")) {
    return SIGNED_IN_HOME;
  }
  return redirect;
}
