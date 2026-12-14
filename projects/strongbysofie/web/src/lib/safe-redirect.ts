/** Where someone lands after signing in or up. Non-admins see a friendly "not an admin" there. */
export const SIGNED_IN_HOME = "/admin";

/**
 * The page to return to after login, from the `?redirect=` the auth guard
 * sets. Only a same-origin path counts (`/admin`, not `//evil.example` or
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
