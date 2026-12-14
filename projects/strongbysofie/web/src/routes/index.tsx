import { createFileRoute } from "@tanstack/react-router";

import { SiteHeader } from "@/components/site-header";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/")({
  component: HomePage,
});

function HomePage() {
  // Subscribing to the context locale re-renders the page on an in-place
  // language switch, even when the URL is unchanged.
  Route.useRouteContext({ select: (context) => context.locale });

  return (
    <>
      <SiteHeader />
      <main>
        <section className="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-6xl flex-col justify-center px-4 py-20 sm:px-6">
          <p className="text-sm font-semibold tracking-[0.2em] text-accent uppercase">
            {m.hero_kicker()}
          </p>
          <h1 className="mt-4 font-display text-[clamp(3.5rem,12vw,9rem)] leading-[0.85] uppercase">
            {m.hero_title()}
          </h1>
          <p className="mt-6 max-w-xl text-lg text-muted-foreground">{m.hero_body()}</p>
        </section>
      </main>
    </>
  );
}
