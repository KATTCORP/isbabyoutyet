<!--
Write plainly, as Orwell would:
- Use short, common words. Cut any word you can.
- Prefer active voice. Avoid jargon and stock phrases.
- Use bullet points, not paragraphs.
Keep it under 200 words, not counting code blocks, links, Stack and Schema changes. Put detail in code comments, commit messages or READMEs.
Link every PR you mention in full: `[#123](https://github.com/KATTCORP/isbabyoutyet/pull/123)`, never a bare `#123`.
Keep `Co-authored-by:` lines and AI disclosures. Drop thank-you notes and review history.
-->

<!--
Stack: only for stacked PRs; otherwise delete this comment and write no Stack section (not "n/a").
Put `## Stack` first. The first PR gets a two-column table (PR | Description) of the whole stack; later PRs get a short list linking the first PR and the PR they build on (see the create-stacked-prs skill). Title suffix is (n/N). Current row: bold + 👉 in the PR column, e.g. `**👉 [#123](https://github.com/KATTCORP/isbabyoutyet/pull/123) 1/N**`.
If merge batches differ, split into ### subheadings (one table per batch) and put when to merge in the heading.
-->

## Why

<!--
The problem, in a line or two.
Then each closing keyword on its own bullet, never several issues on one line:
- Closes #123
-->

## What

<!--
Up to five bullets on what changes and how, not a file-by-file list.
If an API, a Convex function or an MCP tool changes shape, show it in a short code block: before and after, or a usage example.
-->

## Links

<!--
One bullet per page this changes, linking this PR's preview, never the live site: `[Project › Page](<preview URL>/<path>): what changed`.
Run `pnpm preview-urls` on the branch (or `pnpm preview-urls <branch>`) and use the line for the project you changed. Vercel's URL comes from the branch name, so you can write it before anything builds. Cloudflare's has the PR number: open the PR, run it again, and edit the link in.
Write the links when you open the PR, not "pending" or "to follow". Previews seed demo data; say which test login to use if the page needs one.
For an email, link its template file in this PR's diff.
Write "None" if no page changes.
-->

## Alternatives considered

<!-- One line each: another way to solve this, and why it lost. Write "None" if there was only one sensible way. -->

## Schema changes

<!--
Write "None" if no Convex schema or migration changed. Otherwise a bullet each:
- Schema: tables, fields, indexes; additive or breaking
- Migrations: what runs, backfill first or after
- Follow-ups: the PR that tightens validators or drops old fields
If this continues schema work from an earlier PR, link it and say what this slice does.
-->

## Screenshots / video

<!--
For a visible UI change: the fewest screenshots of the final preview that show it. Before and after only if the final state alone doesn't make the change clear.
For an interaction, animation or multi-step flow: also a short video of it working.
No failed runs, setup steps or personal data.
Otherwise: `None — <reason>`. Don't open a browser just to fill this.
-->

## Testing

<!-- The regression check: the test that fails without this change, in one line. Or how you checked it by hand. Don't list every test you ran; CI shows that. -->

## AI model

<!-- The AI model that wrote or helped with this change, with its effort level if it has one: "Claude Opus 5.5 High". Write "None" if you used none. -->
