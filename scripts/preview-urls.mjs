#!/usr/bin/env node
// Prints each Vercel project's preview URL for a branch, so PR links can be
// written before the deploys finish. A project only has the URL once it builds.
// Usage: pnpm preview-urls [branch]
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";

const projects = {
  isbabyoutyet: "projects/isbabyoutyet/web",
  "sous-vide-guide": "projects/sous-vide-guide/web",
  marvetta: "projects/marvetta/web",
  strongbysofie: "projects/strongbysofie/web",
};
const suffix = "-alex-katts-projects";

const branch =
  process.argv[2] ?? execSync("git branch --show-current", { encoding: "utf8" }).trim();
const slug = branch
  .toLowerCase()
  .replaceAll(".", "")
  .replace(/[^a-z0-9]+/g, "-");

for (const [project, dir] of Object.entries(projects)) {
  let label = `${project}-git-${slug}`;
  // A hostname label is at most 63 characters, including the suffix.
  if (label.length > 63 - suffix.length) {
    const hash = createHash("sha256")
      .update(`git-${branch}${project}`)
      .digest("hex")
      .slice(0, 6);
    label = `${label.slice(0, 36).replace(/-+$/, "")}-${hash}`;
  }
  console.log(`${project} (${dir}): https://${label}${suffix}.vercel.app`);
}
