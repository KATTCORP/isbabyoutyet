import { Link } from "@tanstack/react-router";
import type { Id } from "@marvetta/backend/convex/_generated/dataModel";
import { slugifyHandle } from "@marvetta/backend/src/handles";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import { Input } from "@workspace/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@workspace/ui/components/native-select";
import { cn } from "cn";
import { ArrowLeftIcon, ArrowRightIcon } from "lucide-react";
import type { FunctionArgs } from "convex/server";
import type { api } from "@marvetta/backend/convex/_generated/api";
import { SUPPORTED_LOCALES } from "@marvetta/backend/src/i18n";
import type { SupportedLocale } from "@marvetta/backend/src/i18n";
import { CURRENCIES, DEFAULT_THEME } from "@marvetta/backend/src/studioOptions";
import type { Currency } from "@marvetta/backend/src/studioOptions";
import { Checkbox } from "@workspace/ui/components/checkbox";
import { useWatch } from "react-hook-form";
import { z } from "zod";

import { Form, SubmitButton, useZodForm } from "@/components/Form";
import { StudioPreviewCard } from "@/components/manage/studio-preview";
import { currencyLabel } from "@/lib/format";
import { siteHost, studioPageAddress } from "@/lib/site";
import { m } from "@/paraglide/messages";

/** Zones offered first; the coach's own is added when it isn't one of them. */
const COMMON_TIME_ZONES = [
  "Europe/Stockholm",
  "Europe/Oslo",
  "Europe/Copenhagen",
  "Europe/Helsinki",
  "Europe/London",
  "Europe/Dublin",
  "Europe/Berlin",
  "Europe/Amsterdam",
  "Europe/Paris",
  "Europe/Madrid",
];

/** "Europe/Stockholm" → "Stockholm". */
function zoneCity(timeZone: string): string {
  return (timeZone.split("/").at(-1) ?? timeZone).replaceAll("_", " ");
}

/** The currency a studio on each clock most likely charges in. */
const ZONE_CURRENCIES = new Map<string, Currency>([
  ["Europe/Copenhagen", "DKK"],
  ["Europe/London", "GBP"],
  ["Europe/Oslo", "NOK"],
  ["Europe/Stockholm", "SEK"],
  ["Europe/Warsaw", "PLN"],
  ["Europe/Zurich", "CHF"],
]);

/**
 * The currency to suggest for a time zone: the country's own, the euro
 * elsewhere in Europe, US dollars in America, kronor otherwise.
 *
 * @internal exported for tests
 */
export function currencyForZone(timeZone: string): Currency {
  const own = ZONE_CURRENCIES.get(timeZone);
  if (own) {
    return own;
  }
  if (timeZone.startsWith("Europe/")) {
    return "EUR";
  }
  return timeZone.startsWith("America/") ? "USD" : "SEK";
}

function newStudioSchema() {
  return z
    .object({
      /** Write the page in the other language too. */
      bothLanguages: z.boolean(),
      currency: z.enum(CURRENCIES),
      defaultLocale: z.enum(SUPPORTED_LOCALES),
      name: z
        .string()
        .trim()
        .min(1, m.validation_studio_name_required())
        .max(80, m.validation_studio_name_long()),
      timeZone: z.string().min(1),
    })
    .transform((values): NewStudio => ({
      currency: values.currency,
      defaultLocale: values.defaultLocale,
      languages: values.bothLanguages
        ? [values.defaultLocale, otherLocale(values.defaultLocale)]
        : [values.defaultLocale],
      name: values.name,
      timeZone: values.timeZone,
    }));
}

function otherLocale(locale: SupportedLocale): SupportedLocale {
  return locale === "sv" ? "en-GB" : "sv";
}

/** What `studios.create` takes. */
export type NewStudio = FunctionArgs<typeof api.studios.create>;

/**
 * Onboarding for a coach without a studio: its name, the language they
 * write in first, its clock and currency, beside a live preview of the
 * page and the address we'll suggest next.
 *
 * @internal
 */
export function OnboardingView(props: {
  /** The coach's first studio, to go back to; null for a first studio. */
  backTo: { name: string; studioId: Id<"studios"> } | null;
  coachName: string;
  locale: "en-GB" | "sv";
  onCreate: (values: NewStudio) => Promise<void>;
  timeZone: string;
}) {
  const form = useZodForm({
    defaultValues: {
      bothLanguages: false,
      currency: currencyForZone(props.timeZone),
      defaultLocale: props.locale,
      name: "",
      timeZone: props.timeZone,
    },
    schema: newStudioSchema(),
  });
  const name = useWatch({ control: form.control, name: "name" });
  const mainLanguage = useWatch({ control: form.control, name: "defaultLocale" });
  const suggested = slugifyHandle(name);
  const zones = COMMON_TIME_ZONES.includes(props.timeZone)
    ? COMMON_TIME_ZONES
    : [props.timeZone, ...COMMON_TIME_ZONES];
  const firstName = props.coachName.trim().split(/\s+/)[0] ?? "";

  return (
    <main className="manage-surface min-h-dvh" data-accent="clay">
      <div className="mx-auto grid min-h-dvh w-full max-w-6xl gap-10 px-5 py-8 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:items-center lg:gap-16">
        <div className="flex flex-col gap-8">
          <div className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-2.5">
              <img alt="" className="size-8 rounded-lg" height={32} src="/favicon.svg" width={32} />
              <span className="font-display text-xl font-semibold tracking-tight">
                {m.app_name()}
              </span>
            </span>
            {props.backTo ? (
              <Link
                className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
                params={{ studioId: props.backTo.studioId }}
                to="/studio/$studioId"
              >
                <ArrowLeftIcon className="size-4" />
                {m.onboarding_back({ name: props.backTo.name })}
              </Link>
            ) : null}
          </div>

          <div className="rise-in flex flex-col gap-3">
            <ol className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              <li className="flex items-center gap-2 text-foreground">
                <span className="flex size-5 items-center justify-center rounded-full bg-foreground text-[0.65rem] text-background">
                  1
                </span>
                {m.onboarding_step_studio()}
              </li>
              <li aria-hidden="true" className="h-px w-6 bg-border" />
              <li className="flex items-center gap-2">
                <span className="flex size-5 items-center justify-center rounded-full border border-border text-[0.65rem]">
                  2
                </span>
                {m.onboarding_step_address()}
              </li>
            </ol>
            <h1 className="font-display text-[2.4rem] leading-[1.05] font-semibold tracking-tight text-balance sm:text-[3rem]">
              {props.backTo
                ? m.onboarding_title_another()
                : m.onboarding_title({ name: firstName })}
            </h1>
            <p className="max-w-lg text-[1.05rem] text-muted-foreground">{m.onboarding_intro()}</p>
          </div>

          <Form form={form} handleSubmit={props.onCreate}>
            <div className="rise-in flex max-w-lg flex-col gap-6">
              <FormField
                control={form.control}
                name="name"
                render={(field) => (
                  <FormItem>
                    <FormLabel>{m.onboarding_name_label()}</FormLabel>
                    <FormControl>
                      <Input
                        autoComplete="organization"
                        className="h-11 text-base"
                        placeholder={m.onboarding_name_placeholder()}
                        {...field.field}
                      />
                    </FormControl>
                    <FormDescription>
                      {suggested
                        ? m.onboarding_name_suggestion({ address: studioPageAddress(suggested) })
                        : m.onboarding_name_hint()}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="defaultLocale"
                render={(field) => (
                  <FormItem>
                    <FormLabel>{m.onboarding_language_label()}</FormLabel>
                    <div className="grid grid-cols-2 gap-2" role="radiogroup">
                      {(["sv", "en-GB"] as const).map((locale) => (
                        <button
                          aria-checked={field.field.value === locale}
                          className={cn(
                            "flex flex-col items-start gap-0.5 rounded-xl border px-4 py-3 text-left transition-colors",
                            field.field.value === locale
                              ? "border-foreground bg-card shadow-sm"
                              : "border-border hover:border-foreground/30",
                          )}
                          key={locale}
                          onClick={() => {
                            field.field.onChange(locale);
                          }}
                          role="radio"
                          type="button"
                        >
                          <span className="text-sm font-semibold">
                            {locale === "sv" ? m.locale_sv() : m.locale_en_gb()}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {locale === "sv"
                              ? m.onboarding_language_sv_hint()
                              : m.onboarding_language_en_hint()}
                          </span>
                        </button>
                      ))}
                    </div>
                    <FormDescription>{m.onboarding_language_description()}</FormDescription>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="bothLanguages"
                render={(field) => (
                  <FormItem className="-mt-2 flex flex-row items-start gap-3">
                    <FormControl>
                      <Checkbox
                        checked={field.field.value}
                        className="mt-0.5"
                        onCheckedChange={(checked) => {
                          field.field.onChange(checked);
                        }}
                      />
                    </FormControl>
                    <div className="flex flex-col gap-0.5">
                      <FormLabel className="font-normal">
                        {mainLanguage === "sv"
                          ? m.onboarding_also_english()
                          : m.onboarding_also_swedish()}
                      </FormLabel>
                      <FormDescription>{m.onboarding_also_hint()}</FormDescription>
                    </div>
                  </FormItem>
                )}
              />

              <div className="grid gap-6 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="timeZone"
                  render={(field) => (
                    <FormItem>
                      <FormLabel>{m.onboarding_time_zone_label()}</FormLabel>
                      <FormControl>
                        <NativeSelect className="w-full [&_select]:h-10" {...field.field}>
                          {zones.map((zone) => (
                            <NativeSelectOption key={zone} value={zone}>
                              {zoneCity(zone)}
                            </NativeSelectOption>
                          ))}
                        </NativeSelect>
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="currency"
                  render={(field) => (
                    <FormItem>
                      <FormLabel>{m.onboarding_currency_label()}</FormLabel>
                      <FormControl>
                        <NativeSelect className="w-full [&_select]:h-10" {...field.field}>
                          {CURRENCIES.map((currency) => (
                            <NativeSelectOption key={currency} value={currency}>
                              {currencyLabel(currency)}
                            </NativeSelectOption>
                          ))}
                        </NativeSelect>
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>

              <SubmitButton className="h-11 self-start px-5 text-base" size="lg">
                {m.onboarding_create()}
                <ArrowRightIcon />
              </SubmitButton>
            </div>
          </Form>
        </div>

        <aside className="rise-in hidden flex-col gap-4 lg:flex">
          <div className="overflow-hidden rounded-[1.25rem] border border-border/70 bg-card shadow-[0_40px_90px_-45px_rgb(60_20_40/0.45)]">
            <div className="flex items-center gap-3 border-b border-border/70 bg-muted/50 px-4 py-3">
              <span aria-hidden="true" className="flex gap-1.5">
                <span className="size-2.5 rounded-full bg-foreground/15" />
                <span className="size-2.5 rounded-full bg-foreground/15" />
                <span className="size-2.5 rounded-full bg-foreground/15" />
              </span>
              <span className="flex-1 truncate rounded-md bg-background px-3 py-1 text-center text-xs text-muted-foreground">
                {siteHost}/
                <span className="font-semibold text-foreground">
                  {suggested || m.onboarding_preview_address()}
                </span>
              </span>
            </div>
            <div className="p-6">
              <p className="mb-4 text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                {m.onboarding_preview_label()}
              </p>
              <StudioPreviewCard
                accent="clay"
                compact={false}
                name={name.trim() || m.onboarding_name_placeholder()}
                tagline={m.onboarding_preview_tagline()}
                theme={DEFAULT_THEME}
              />
              <p className="mt-4 text-sm text-muted-foreground">{m.onboarding_preview_note()}</p>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
