import { createFileRoute } from "@tanstack/react-router";

import { LocaleSwitcher } from "@/components/locale-switcher";
import { DESIGN_SLUGS } from "@/lib/designs";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/designs/")({
  component: DesignsIndex,
  head: () => ({ meta: [{ title: `${m.designs_title()} · ${m.app_name()}` }] }),
});

function DesignsIndex() {
  Route.useRouteContext({ select: (context) => context.locale });
  return (
    <main className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
      <div className="flex items-center justify-between gap-4">
        <p className="font-display text-2xl uppercase">{m.app_name()}</p>
        <LocaleSwitcher />
      </div>
      <h1 className="mt-12 font-display text-6xl uppercase sm:text-8xl">{m.designs_title()}</h1>
      <p className="mt-4 max-w-xl text-lg text-muted-foreground">{m.designs_intro()}</p>
      <ol className="mt-12 grid gap-4 sm:grid-cols-2">
        {DESIGN_SLUGS.map((slug, index) => (
          <li key={slug}>
            <a
              className="group flex items-baseline gap-4 rounded-lg border border-border p-6 transition-colors hover:border-primary hover:bg-card"
              href={`/designs/${slug}`}
            >
              <span className="font-display text-5xl text-primary">{index + 1}</span>
              <span className="font-display text-3xl uppercase group-hover:underline">{slug}</span>
            </a>
          </li>
        ))}
      </ol>
    </main>
  );
}
