import { Link } from "@tanstack/react-router";

import { brandMarks } from "@/components/brands/marks";
import { BRAND_KEYS, brands } from "@/lib/brands";
import type { BrandKey } from "@/lib/brands";
import { m } from "@/paraglide/messages";

type BrandPickerProps = {
  brand: BrandKey;
  /** `BRAND_PICKER`: false in production, where the picker never shows. */
  enabled: boolean;
};

/**
 * A floating switch between the brand directions, for previews. It stays out
 * of each brand's look (system font, neutral glass) so it reads as tooling.
 * Each option links to `?brand=<key>`; the root route saves the choice in a
 * cookie.
 */
export function BrandPicker(props: BrandPickerProps) {
  if (!props.enabled) {
    return null;
  }
  const CurrentMark = brandMarks[props.brand];
  return (
    <details className="group fixed right-3 bottom-3 z-50 w-[min(22rem,calc(100vw-1.5rem))] rounded-2xl border border-white/10 bg-neutral-950/90 font-[system-ui,sans-serif] text-neutral-100 shadow-2xl backdrop-blur-md">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-3 py-2.5 text-sm [&::-webkit-details-marker]:hidden">
        <CurrentMark className="size-6 shrink-0 rounded-md" />
        <span className="min-w-0 flex-1">
          <span className="block text-[0.65rem] tracking-[0.15em] text-neutral-400 uppercase">
            {m.brand_picker_label()}
          </span>
          <span className="block font-medium">
            {m.brand_picker_current({ name: brands[props.brand].name() })}
          </span>
        </span>
        <svg
          aria-hidden
          className="size-4 shrink-0 text-neutral-400 transition-transform group-open:rotate-180"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 16 16"
        >
          <path d="m4 10 4-4 4 4" />
        </svg>
      </summary>
      <nav aria-label={m.brand_picker_label()} className="border-t border-white/10 p-1.5">
        <ul className="grid gap-0.5">
          {BRAND_KEYS.map((key) => {
            const Mark = brandMarks[key];
            const brand = brands[key];
            return (
              <li key={key}>
                <Link
                  aria-current={key === props.brand ? "true" : undefined}
                  className="flex items-start gap-3 rounded-xl px-2.5 py-2 hover:bg-white/10 aria-[current=true]:bg-white/15"
                  resetScroll={false}
                  search={{ brand: key }}
                  to="/"
                >
                  <Mark className="mt-0.5 size-6 shrink-0 rounded-md" />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{brand.name()}</span>
                    <span className="block text-xs/snug text-neutral-400">{brand.rationale()}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="px-2.5 pt-2 pb-1 text-[0.7rem] text-neutral-500">{m.brand_picker_hint()}</p>
      </nav>
    </details>
  );
}
