/**
 * The demo admin, shared by the Convex seed (`seed:seedDemoAdmin`) and the
 * web login form, which fills it in when `VITE_HAS_DEMO_LOGIN` is on. Its
 * password is random: `deploy:vercel` makes one per preview deploy, and
 * `pnpm seed` one per local checkout (`scripts/seedDemoAdmin.ts`). The web
 * build gets it as `VITE_DEMO_PASSWORD`, the seed as its argument.
 *
 * Local development and Vercel previews only, never production. Keep the
 * "Demo login" section of `projects/strongbysofie/README.md` in sync.
 */
type DemoLogin = {
  email: string;
  name: string;
};

export const DEMO_ADMIN = {
  email: "test@example.com",
  name: "Demo Admin",
} as const satisfies DemoLogin;
