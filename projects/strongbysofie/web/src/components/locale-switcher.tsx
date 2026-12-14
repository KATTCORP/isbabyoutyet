import "@/lib/paraglide-setup";
import { useNavigate } from "@tanstack/react-router";

import { setLocaleInPlace } from "@/lib/paraglide-setup";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";
import type { Locale } from "@/paraglide/runtime";
import { Button } from "@workspace/ui/components/button";

const otherLocale = {
  en: "sv",
  sv: "en",
} as const satisfies Record<Locale, Locale>;

const localeLabels = {
  en: () => m.locale_en(),
  sv: () => m.locale_sv(),
} satisfies Record<Locale, () => string>;

/** Two languages, so one button flips between them. */
export function LocaleSwitcher() {
  const next = otherLocale[getLocale()];
  const navigate = useNavigate();

  return (
    <Button
      aria-label={m.switch_language_to({ language: localeLabels[next]() })}
      className="h-10 touch-manipulation px-3 font-semibold tracking-wide uppercase sm:h-9"
      lang={next}
      onClick={() => {
        // Even when the URL is unchanged, navigating re-runs the root
        // `beforeLoad`, which pushes the new locale through route context.
        void setLocaleInPlace(next).then(() =>
          navigate({ replace: true, resetScroll: false, to: "." }),
        );
      }}
      size="sm"
      type="button"
      variant="ghost"
    >
      {next}
    </Button>
  );
}
