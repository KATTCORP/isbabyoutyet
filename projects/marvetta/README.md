# Marvetta

Booking pages for independent coaches: a coach launches a branded studio page
in minutes, and their clients book classes, courses and personal training and
pay with Swish or card in under 30 seconds. Operated by KATTCORP AB
([hello@marvetta.com](mailto:hello@marvetta.com)).

For now [marvetta.com](https://marvetta.com) is a coming-soon page. It is
web-only, and everything lives in [`web/`](web/README.md). Run
`pnpm dev-marvetta` from the repo root to serve it at
[localhost:3003](http://localhost:3003).

## Deploy (Vercel)

The app has its own Vercel project. [`web/vercel.json`](web/vercel.json) sets
the framework, install, build and ignore commands. In the dashboard, set Root
Directory to `projects/marvetta/web`, turn on "include source files outside
Root Directory", and leave the output directory empty. The app runs without
env vars. To report errors, set `VITE_SENTRY_DSN` (Sentry project
`personal-marvetta`) and `SENTRY_AUTH_TOKEN` so production builds upload
source maps. See [`packages/sentry`](../../packages/sentry/README.md).
