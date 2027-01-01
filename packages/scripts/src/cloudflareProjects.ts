type ProjectDirectories = Readonly<Record<string, string>>;

/**
 * The projects `.github/workflows/cloudflare.yml` deploys, by the name of their
 * Worker, with the directory of their `alchemy.run.ts`. To add one, add a line
 * here and its site below.
 */
export const CLOUDFLARE_PROJECTS = {
  marvetta: "projects/marvetta",
  "sous-vide-guide": "projects/sous-vide-guide",
} as const satisfies ProjectDirectories;

export type CloudflareProject = keyof typeof CLOUDFLARE_PROJECTS;

/** Their live sites, for the pull request's comment; `icon` is an image at least 16px wide. */
export const PRODUCTION_SITES = {
  marvetta: { icon: null, url: "https://marvetta.com" },
  "sous-vide-guide": {
    icon: "https://sous-vide.katt.dev/favicon-32x32.png",
    url: "https://sous-vide.katt.dev",
  },
} as const satisfies Record<CloudflareProject, { icon: string | null; url: string }>;

/** The account's name on `workers.dev`. */
const ACCOUNT_SUBDOMAIN = "kattcorp";

/** The `workers.dev` address of a Worker, or of its preview for a pull request. */
export function workersDevUrl(project: CloudflareProject, pr: number | string | null) {
  const host = pr === null ? project : `pr-${pr}-${project}`;
  return `https://${host}.${ACCOUNT_SUBDOMAIN}.workers.dev`;
}
