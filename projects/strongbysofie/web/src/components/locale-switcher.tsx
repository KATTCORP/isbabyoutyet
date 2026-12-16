import "@/lib/paraglide-setup";
import { useNavigate } from "@tanstack/react-router";

import { setLocaleInPlace } from "@/lib/paraglide-setup";
import { useLocale } from "@/lib/use-locale";
import { m } from "@/paraglide/messages";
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
  const next = otherLocale[useLocale()];
  const navigate = useNavigate();

  return (
    <Button
      aria-label={m.switch_language_to({ language: localeLabels[next]() })}
      className="h-10 touch-manipulation px-3 font-semibold tracking-wide uppercase sm:h-9"
      lang={next}
      onClick={() => {
        // `setLocaleInPlace` re-renders every `useLocale` reader at once;
        // navigating to the same URL then runs the loaders and `head` again.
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
