/**
 * Marks a Vercel preview build, so a preview can't be mistaken for the live
 * site: `vite.config.ts` defines `import.meta.env.VITE_PREVIEW_DEPLOYMENT`
 * from what Vercel sets during the build, and the root route shows the
 * `PreviewBadge` and prefixes the tab title while it is set.
 *
 * Decided at build time, the same way as `VITE_HAS_DEMO_LOGIN`: a production
 * build (Vercel rebuilds a preview it promotes) and `vite dev` get
 * `undefined`, so the badge's code is not even in their bundles and no
 * CDN-cached production page can carry it. Always defined, so a stray
 * `VITE_PREVIEW_DEPLOYMENT` in the environment can't turn it on.
 *
 * No `@/` imports: `vite.config.ts` loads this module.
 */

/** The `define` entry for `import.meta.env.VITE_PREVIEW_DEPLOYMENT`. */
type PreviewDeploymentDefine = {
  readonly "import.meta.env.VITE_PREVIEW_DEPLOYMENT": string;
};

/**
 * On a Vercel preview build, what it was built from: `branch · abc1234`,
 * either part alone when only that one is known, or `""` when neither is.
 * `undefined` on every other build.
 *
 * @internal Consumed by `vite.config.ts`, which `knip --production` does not trace.
 */
export function previewDeploymentDefine(
  env: Record<string, string | undefined>,
): PreviewDeploymentDefine {
  if (env.VERCEL_ENV !== "preview") {
    return { "import.meta.env.VITE_PREVIEW_DEPLOYMENT": "undefined" };
  }
  const source = [env.VERCEL_GIT_COMMIT_REF, env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7)]
    .filter((part) => part !== undefined && part !== "")
    .join(" · ");
  return { "import.meta.env.VITE_PREVIEW_DEPLOYMENT": JSON.stringify(source) };
}
