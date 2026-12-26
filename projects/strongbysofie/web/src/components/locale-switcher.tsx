import { Link, useHydrated } from "@tanstack/react-router";
import { buttonVariants } from "@workspace/ui/components/button";
import { cn } from "@workspace/ui/lib/utils";

import { storeLocaleChoice } from "@/lib/paraglide-setup";
import { useLocale } from "@/lib/use-locale";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

const otherLocale = {
  en: "sv",
  sv: "en",
} as const satisfies Record<Locale, Locale>;

const localeLabels = {
  en: () => m.locale_en(),
  sv: () => m.locale_sv(),
} satisfies Record<Locale, () => string>;

/**
 * Two languages, so one link to this page in the other: the same address
 * with `?lang=`, which decides the language wherever it is opened (a new
 * tab, a crawler, without JavaScript). Swedish is named too: the bare
 * address would follow a cookie that says English.
 *
 * Pressed, the page stays as it is, a half-filled form included, and only
 * its words change (`useFollowAddressLocale`). So nothing is lost for a
 * form's unsaved-changes prompt to ask about (`ignoreBlocker`). It is also
 * the visitor's choice, kept in the cookie for their next visit.
 */
export function LocaleSwitcher() {
  const next = otherLocale[useLocale()];
  const hydrated = useHydrated();

  return (
    <Link
      aria-label={m.switch_language_to({ language: localeLabels[next]() })}
      className={cn(
        buttonVariants({ size: "sm", variant: "ghost" }),
        "h-10 touch-manipulation px-3 font-semibold tracking-wide uppercase sm:h-9",
      )}
      // The server never sees the address's hash, so its HTML has none.
      hash={hydrated ? true : undefined}
      hashScrollIntoView={false}
      hrefLang={next}
      ignoreBlocker
      lang={next}
      onClick={(event) => {
        // Opened in another tab or window, this page keeps its language.
        if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
          storeLocaleChoice(next);
        }
      }}
      // It is the page you are on.
      preload={false}
      replace
      resetScroll={false}
      search={(previous) => ({ ...previous, lang: next })}
      to="."
    >
      {next}
    </Link>
  );
}
