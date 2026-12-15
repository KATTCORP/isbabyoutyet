import { createFileRoute } from "@tanstack/react-router";

import { LocaleSwitcher } from "@/components/locale-switcher";
import { DESIGNS } from "@/lib/designs";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/designs/")({
  component: DesignsIndex,
  head: () => ({ meta: [{ title: `${m.designs_title()} · ${m.app_name()}` }] }),
});

type DesignSlug = (typeof DESIGNS)[number]["slug"];

const titles = {
  bloom: m.designs_index_bloom_title,
  editorial: m.designs_index_editorial_title,
  hej: m.designs_index_hej_title,
  kinetic: m.designs_index_kinetic_title,
  nest: m.designs_index_nest_title,
  poster: m.designs_index_poster_title,
  wraps: m.designs_index_wraps_title,
  zine: m.designs_index_zine_title,
} as const satisfies Record<DesignSlug, () => string>;

const pitches = {
  bloom: m.designs_index_bloom_pitch,
  editorial: m.designs_index_editorial_pitch,
  hej: m.designs_index_hej_pitch,
  kinetic: m.designs_index_kinetic_pitch,
  nest: m.designs_index_nest_pitch,
  poster: m.designs_index_poster_pitch,
  wraps: m.designs_index_wraps_pitch,
  zine: m.designs_index_zine_pitch,
} as const satisfies Record<DesignSlug, () => string>;

/** The gallery Sofie picks from: light and neutral, so each design's own colours do the talking. */
function DesignsIndex() {
  // Subscribing to the context locale re-renders the page on an in-place
  // language switch, even when the URL is unchanged.
  Route.useRouteContext({ select: (context) => context.locale });

  return (
    <div className="min-h-dvh bg-[#fbf5ec] text-[#2b1230]">
      <main className="mx-auto max-w-5xl px-5 pt-6 pb-20 sm:px-8">
        <div className="flex items-center justify-between gap-4">
          <p className="font-display text-2xl uppercase">{m.app_name()}</p>
          <LocaleSwitcher />
        </div>

        <h1 className="mt-14 font-display text-[clamp(3.5rem,13vw,8rem)] leading-[0.85] uppercase">
          {m.designs_title()}
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed sm:text-xl">
          {m.designs_index_intro()}
        </p>

        <ol className="mt-12 grid gap-5 sm:grid-cols-2">
          {DESIGNS.map((design, index) => (
            <li key={design.slug}>
              <a
                aria-label={m.designs_index_open({ design: titles[design.slug]() })}
                className="group flex h-full flex-col overflow-hidden rounded-3xl border-2 border-[#2b1230] bg-white transition-[translate,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-[0_6px_0_#2b1230] focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-[#b3134b] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                href={`/designs/${design.slug}`}
              >
                <span aria-hidden className="flex h-16">
                  {design.swatches.map((color) => (
                    <span className="flex-1" key={color} style={{ backgroundColor: color }} />
                  ))}
                </span>
                <span className="flex flex-1 flex-col gap-3 p-6">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="font-display text-5xl text-[#b3134b]">{index + 1}</span>
                    <span
                      className={
                        design.isNew
                          ? "rounded-full bg-[#b3134b] px-3 py-1 text-sm font-semibold text-white"
                          : "rounded-full border border-[#2b1230]/40 px-3 py-1 text-sm font-medium"
                      }
                    >
                      {design.isNew ? m.designs_index_tag_new() : m.designs_index_tag_updated()}
                    </span>
                  </span>
                  <span className="font-display text-4xl leading-none uppercase group-hover:underline">
                    {titles[design.slug]()}
                  </span>
                  <span className="text-[1.05rem] leading-relaxed">{pitches[design.slug]()}</span>
                </span>
              </a>
            </li>
          ))}
        </ol>

        <p className="mt-10 text-sm text-[#2b1230]/70">{m.placeholder_photos_note()}</p>
      </main>
    </div>
  );
}
