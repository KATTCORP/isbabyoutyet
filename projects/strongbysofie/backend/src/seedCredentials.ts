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
  password: "password",
} as const satisfies DemoLogin;
