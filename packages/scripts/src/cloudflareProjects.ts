type ProjectDirectories = Readonly<Record<string, string>>;

/**
 * The projects `.github/workflows/cloudflare.yml` deploys, by the name of their
 * Worker, with the directory of their `alchemy.run.ts`. To add one, add a line.
 */
export const CLOUDFLARE_PROJECTS = {
  isbabyoutyet: "projects/isbabyoutyet",
  marvetta: "projects/marvetta",
  "sous-vide-guide": "projects/sous-vide-guide",
} as const satisfies ProjectDirectories;

export type CloudflareProject = keyof typeof CLOUDFLARE_PROJECTS;

/** The account's name on `workers.dev`. */
const ACCOUNT_SUBDOMAIN = "kattcorp";

/** The `workers.dev` address of a Worker, or of its preview for a pull request. */
export function workersDevUrl(project: CloudflareProject, pr: number | string | null) {
  const host = pr === null ? project : `pr-${pr}-${project}`;
  return `https://${host}.${ACCOUNT_SUBDOMAIN}.workers.dev`;
}
