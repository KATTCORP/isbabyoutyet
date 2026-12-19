/**
 * The demo admin login, shared by the Convex seed (`seed:seedDemoAdmin`) and
 * the web login form, which fills it in when `VITE_HAS_DEMO_LOGIN` is on.
 *
 * Local development and Vercel previews only, never production. Keep the
 * "Demo login" section of `projects/strongbysofie/README.md` in sync.
 */
type DemoLogin = {
  email: string;
  name: string;
  password: string;
};

export const DEMO_ADMIN = {
  email: "test@example.com",
  name: "Demo Admin",
  // Not a secret, just not a breached common password, so Chrome doesn't warn
  // every time the login form fills it in.
  password: "sofie-demo-Kx7m2Q",
} as const satisfies DemoLogin;
