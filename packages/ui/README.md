# UI

`@workspace/ui`: shadcn/ui components, exactly as the shadcn CLI installs them
(style `base-nova`, lucide icons; see [`components.json`](components.json)).
Import each by its subpath, e.g. `@workspace/ui/components/button`.

**Vanilla only.** Don't edit these files: they get reinstalled with the CLI, which
overwrites them.

```sh
cd packages/ui
pnpm dlx shadcn@latest add <name>                     # add a component
pnpm dlx shadcn@latest add <names…> --overwrite -y    # reinstall components
pnpm format                                           # oxfmt + oxlint --fix
```

(`add --all` also adds every registry item the repo doesn't use yet, with
their dependencies.)

After a reinstall, `git diff` should show only formatting. Anything else is a
local edit: move it to ui-patterns.

The repo's own UI goes in [`ui-patterns`](../ui-patterns/README.md): components
that wrap or compose these, such as `ModeToggle` and the overlay parts with
nested backdrops and translated close labels.

The only edits that stay here are the ones shadcn expects: the theme tokens and
`@source` paths in [`src/styles/globals.css`](src/styles/globals.css).
