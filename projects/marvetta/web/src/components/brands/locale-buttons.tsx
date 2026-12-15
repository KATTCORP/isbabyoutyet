import { m } from "@/paraglide/messages";
import { locales } from "@/paraglide/runtime";
import type { Locale } from "@/paraglide/runtime";

const localeLabels = {
  "en-GB": () => m.locale_en_gb(),
  sv: () => m.locale_sv(),
} satisfies Record<Locale, () => string>;

type LocaleButtonsProps = {
  /** Styles each button; style the current one with `aria-pressed:`. */
  buttonClassName: string;
  className: string;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
};

/** The language switch, unstyled so each brand can dress it. */
export function LocaleButtons(props: LocaleButtonsProps) {
  return (
    <nav aria-label={m.language()} className={props.className}>
      {locales.map((locale) => (
        <button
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
          {localeLabels[locale]()}
        </button>
      ))}
    </nav>
  );
}
