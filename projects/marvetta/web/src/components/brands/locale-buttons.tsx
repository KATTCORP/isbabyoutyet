import { m } from "@/paraglide/messages";
import { locales } from "@/paraglide/runtime";
import type { Locale } from "@/paraglide/runtime";

type LocaleLabel = {
  long: () => string;
  short: () => string;
};

const localeLabels = {
  "en-GB": { long: () => m.locale_en_gb(), short: () => m.locale_en_gb_short() },
  sv: { long: () => m.locale_sv(), short: () => m.locale_sv_short() },
} as const satisfies Record<Locale, LocaleLabel>;

type LocaleButtonsProps = {
  /** Styles each button; style the current one with `aria-pressed:`. */
  buttonClassName: string;
  className: string;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
};

/**
 * The language switch, unstyled so each brand can dress it. Phones see
 * `EN` / `SV` so the header fits; the accessible name is always the full one.
 */
export function LocaleButtons(props: LocaleButtonsProps) {
  return (
    <nav aria-label={m.language()} className={props.className}>
      {locales.map((locale) => (
        <button
          aria-label={localeLabels[locale].long()}
          aria-pressed={locale === props.locale}
          className={props.buttonClassName}
          key={locale}
          lang={locale}
          onClick={() => {
            if (locale !== props.locale) {
              props.onLocaleChange(locale);
            }
          }}
          type="button"
        >
          <span aria-hidden className="sm:hidden">
            {localeLabels[locale].short()}
          </span>
          <span aria-hidden className="hidden sm:inline">
            {localeLabels[locale].long()}
          </span>
        </button>
      ))}
    </nav>
  );
}
