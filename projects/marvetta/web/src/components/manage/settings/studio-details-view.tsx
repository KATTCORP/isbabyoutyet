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
import { Switch } from "@workspace/ui/components/switch";
import { Checkbox } from "@workspace/ui/components/checkbox";
import { CURRENCIES } from "@marvetta/backend/src/studioOptions";
import { SUPPORTED_LOCALES } from "@marvetta/backend/src/i18n";
import type { SupportedLocale } from "@marvetta/backend/src/i18n";
import { TriangleAlertIcon } from "lucide-react";
import { useWatch } from "react-hook-form";
import type { Control, FieldPath } from "react-hook-form";
import { z } from "zod";

import { Form, FormGuardProvider, useFormGuard, useZodForm } from "@/components/Form";
import {
  BilingualField,
  SaveBar,
  SettingsSection,
  settingsInput,
} from "@/components/manage/settings/settings-ui";
import type { SettingsInput, StudioSettings } from "@/components/manage/settings/settings-ui";
import { currencyLabel } from "@/lib/format";
import { contentSides } from "@/lib/studio-languages";
import { m } from "@/paraglide/messages";

/** Zones offered in the picker; the studio's own is added when it isn't one. */
const TIME_ZONES = [
  "Europe/Stockholm",
  "Europe/Oslo",
  "Europe/Copenhagen",
  "Europe/Helsinki",
  "Europe/Tallinn",
  "Europe/Riga",
  "Europe/London",
  "Europe/Dublin",
  "Europe/Lisbon",
  "Europe/Amsterdam",
  "Europe/Brussels",
  "Europe/Berlin",
  "Europe/Zurich",
  "Europe/Vienna",
  "Europe/Warsaw",
  "Europe/Prague",
  "Europe/Paris",
  "Europe/Madrid",
  "Europe/Rome",
  "Europe/Athens",
];

/** "Europe/Stockholm" → "Stockholm". */
function zoneCity(timeZone: string): string {
  return (timeZone.split("/").at(-1) ?? timeZone).replaceAll("_", " ");
}

function textMax(max: number) {
  return z.string().trim().max(max, m.settings_validation_too_long());
}

function bilingual(max: number) {
  return z.object({ en: textMax(max), sv: textMax(max) });
}

function detailsSchema() {
  return z
    .object({
      about: bilingual(1500),
      contact: z.object({
        email: z
          .string()
          .trim()
          .refine(
            (value) => value === "" || z.email().safeParse(value).success,
            m.validation_email_invalid(),
          ),
        instagram: textMax(60),
        phone: textMax(40),
      }),
      currency: z.enum(CURRENCIES),
      defaultLocale: z.enum(SUPPORTED_LOCALES),
      hasLocation: z.boolean(),
      languages: z.array(z.enum(SUPPORTED_LOCALES)).min(1, m.settings_languages_required()),
      location: z.object({
        city: textMax(80),
        directions: bilingual(600),
        postcode: textMax(20),
        street: textMax(120),
        venueName: textMax(80),
      }),
      name: z
        .string()
        .trim()
        .min(1, m.validation_studio_name_required())
        .max(80, m.validation_studio_name_long()),
      tagline: bilingual(140),
      timeZone: z.string().min(1),
    })
    .superRefine((values, context) => {
      if (!values.hasLocation) {
        return;
      }
      if (!values.location.street) {
        context.addIssue({
          code: "custom",
          message: m.settings_validation_street(),
          path: ["location", "street"],
        });
      }
      if (!values.location.city) {
        context.addIssue({
          code: "custom",
          message: m.settings_validation_city(),
          path: ["location", "city"],
        });
      }
    });
}

type DetailsValues = z.input<ReturnType<typeof detailsSchema>>;
type DetailsOutput = z.output<ReturnType<typeof detailsSchema>>;

function detailsDefaults(settings: StudioSettings): DetailsValues {
  const studio = settings.studio;
  const location = studio.location;
  return {
    about: studio.about,
    contact: {
      email: studio.contact.email ?? "",
      instagram: studio.contact.instagram ?? "",
      phone: studio.contact.phone ?? "",
    },
    currency: studio.currency,
    defaultLocale: studio.defaultLocale,
    hasLocation: location !== null,
    languages: [...studio.languages],
    location: location ?? {
      city: "",
      directions: { en: "", sv: "" },
      postcode: "",
      street: "",
      venueName: "",
    },
    name: studio.name,
    tagline: studio.tagline,
    timeZone: studio.timeZone,
  };
}

/** The two sides of each bilingual field. */
const FIELDS = {
  about: { en: "about.en", sv: "about.sv" },
  directions: { en: "location.directions.en", sv: "location.directions.sv" },
  tagline: { en: "tagline.en", sv: "tagline.sv" },
} as const satisfies Record<string, { en: FieldPath<DetailsValues>; sv: FieldPath<DetailsValues> }>;

/** The form's values as the settings object, keeping what this page doesn't edit. */
function toSettings(opts: { settings: StudioSettings; values: DetailsOutput }): SettingsInput {
  const values = opts.values;
  return {
    ...settingsInput(opts.settings.studio),
    about: values.about,
    contact: {
      email: values.contact.email || null,
      instagram: values.contact.instagram.replace(/^@/, "") || null,
      phone: values.contact.phone || null,
    },
    currency: values.currency,
    defaultLocale: values.defaultLocale,
    // In a fixed order, so saving the same choice twice changes nothing.
    languages: SUPPORTED_LOCALES.filter((locale) => values.languages.includes(locale)),
    location: values.hasLocation ? values.location : null,
    name: values.name,
    tagline: values.tagline,
    timeZone: values.timeZone,
  };
}

/**
 * Settings → Studio: the name, language and clock, tagline and about in
 * both languages, where sessions happen and how to get in touch.
 *
 * @internal
 */
export function StudioDetailsView(props: {
  onSave: (settings: SettingsInput) => Promise<void>;
  settings: StudioSettings;
}) {
  const guard = useFormGuard(null);
  const form = useZodForm({
    defaultValues: detailsDefaults(props.settings),
    schema: detailsSchema(),
  });
  const hasLocation = useWatch({ control: form.control, name: "hasLocation" });
  const languages = useWatch({ control: form.control, name: "languages" });
  const defaultLocale = useWatch({ control: form.control, name: "defaultLocale" });
  // The fields below follow the languages picked here, before saving.
  const sides = contentSides({
    defaultLocale,
    languages: languages.length > 0 ? languages : [defaultLocale],
  });
  const currentZone = props.settings.studio.timeZone;
  const zones = TIME_ZONES.includes(currentZone) ? TIME_ZONES : [currentZone, ...TIME_ZONES];

  return (
    <FormGuardProvider guard={guard}>
      <Form
        form={form}
        handleSubmit={async (values) => {
          await props.onSave(toSettings({ settings: props.settings, values }));
          form.reset(form.getValues());
        }}
      >
        <SettingsSection
          description={m.settings_identity_description()}
          title={m.settings_identity_title()}
        >
          <FormField
            control={form.control}
            name="name"
            render={(field) => (
              <FormItem>
                <FormLabel>{m.settings_name_label()}</FormLabel>
                <FormControl>
                  <Input autoComplete="organization" {...field.field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <LanguagesField control={form.control} languages={languages} />
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="timeZone"
              render={(field) => (
                <FormItem>
                  <FormLabel>{m.settings_time_zone_label()}</FormLabel>
                  <FormControl>
                    <NativeSelect className="w-full" {...field.field}>
                      {zones.map((zone) => (
                        <NativeSelectOption key={zone} value={zone}>
                          {zoneCity(zone)}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </FormControl>
                  <FormDescription>{m.settings_time_zone_description()}</FormDescription>
                </FormItem>
              )}
            />
            <CurrencyField control={form.control} saved={props.settings.studio.currency} />
          </div>
        </SettingsSection>

        <SettingsSection
          description={m.settings_story_description()}
          title={m.settings_story_title()}
        >
          {sides.length > 1 ? (
            <p className="-mt-1 text-xs text-muted-foreground">{m.settings_bilingual_hint()}</p>
          ) : null}
          <BilingualField
            control={form.control}
            label={m.settings_tagline_label()}
            multiline={false}
            names={FIELDS.tagline}
            sides={sides}
          />
          <BilingualField
            control={form.control}
            label={m.settings_about_label()}
            multiline
            names={FIELDS.about}
            sides={sides}
          />
        </SettingsSection>

        <SettingsSection
          description={m.settings_location_description()}
          title={m.settings_location_title()}
        >
          <FormField
            control={form.control}
            name="hasLocation"
            render={(field) => (
              <FormItem className="flex flex-row items-center justify-between gap-4">
                <FormLabel>{m.settings_has_location()}</FormLabel>
                <FormControl>
                  <Switch
                    checked={field.field.value}
                    onCheckedChange={(checked) => {
                      field.field.onChange(checked);
                    }}
                  />
                </FormControl>
              </FormItem>
            )}
          />
          {hasLocation ? (
            <>
              <div className="grid gap-5 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="location.venueName"
                  render={(field) => (
                    <FormItem>
                      <FormLabel>{m.settings_venue_label()}</FormLabel>
                      <FormControl>
                        <Input {...field.field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="location.street"
                  render={(field) => (
                    <FormItem>
                      <FormLabel>{m.settings_street_label()}</FormLabel>
                      <FormControl>
                        <Input autoComplete="street-address" {...field.field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="location.postcode"
                  render={(field) => (
                    <FormItem>
                      <FormLabel>{m.settings_postcode_label()}</FormLabel>
                      <FormControl>
                        <Input autoComplete="postal-code" {...field.field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="location.city"
                  render={(field) => (
                    <FormItem>
                      <FormLabel>{m.settings_city_label()}</FormLabel>
                      <FormControl>
                        <Input autoComplete="address-level2" {...field.field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <BilingualField
                control={form.control}
                label={m.settings_directions_label()}
                multiline
                names={FIELDS.directions}
                sides={sides}
              />
            </>
          ) : (
            <p className="text-sm text-muted-foreground">{m.settings_no_location()}</p>
          )}
        </SettingsSection>

        <SettingsSection
          description={m.settings_contact_description()}
          title={m.settings_contact_title()}
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="contact.email"
              render={(field) => (
                <FormItem>
                  <FormLabel>{m.settings_email_label()}</FormLabel>
                  <FormControl>
                    <Input autoComplete="email" type="email" {...field.field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="contact.phone"
              render={(field) => (
                <FormItem>
                  <FormLabel>{m.settings_phone_label()}</FormLabel>
                  <FormControl>
                    <Input autoComplete="tel" type="tel" {...field.field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="contact.instagram"
              render={(field) => (
                <FormItem>
                  <FormLabel>{m.settings_instagram_label()}</FormLabel>
                  <div className="flex items-center overflow-hidden rounded-lg border border-input focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/30">
                    <span className="pl-2.5 text-sm text-muted-foreground select-none">@</span>
                    <FormControl>
                      <Input
                        autoCapitalize="none"
                        className="border-0 pl-1 shadow-none focus-visible:ring-0"
                        {...field.field}
                      />
                    </FormControl>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </SettingsSection>

        <SaveBar label={m.settings_save()} />
      </Form>
    </FormGuardProvider>
  );
}

/**
 * Which languages the page is written in (one or both) and, with both, the
 * one it opens in. Turning a language off hides its text; it stays saved.
 */
function LanguagesField(props: {
  control: Control<DetailsValues, unknown, DetailsOutput>;
  languages: ReadonlyArray<SupportedLocale>;
}) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <FormField
        control={props.control}
        name="languages"
        render={(field) => (
          <FormItem>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-sm font-medium">{m.settings_languages_label()}</legend>
              {SUPPORTED_LOCALES.map((locale) => (
                <label className="flex items-center gap-2.5 text-sm" key={locale}>
                  <Checkbox
                    checked={field.field.value.includes(locale)}
                    onCheckedChange={(checked) => {
                      const next = checked
                        ? [...field.field.value, locale]
                        : field.field.value.filter((other) => other !== locale);
                      field.field.onChange(next);
                    }}
                  />
                  {locale === "sv" ? m.locale_sv() : m.locale_en_gb()}
                </label>
              ))}
            </fieldset>
            <FormDescription>{m.settings_languages_description()}</FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
      {props.languages.length > 1 ? (
        <FormField
          control={props.control}
          name="defaultLocale"
          render={(field) => (
            <FormItem>
              <FormLabel>{m.settings_locale_label()}</FormLabel>
              <FormControl>
                <NativeSelect className="w-full" {...field.field}>
                  <NativeSelectOption value="sv">{m.locale_sv()}</NativeSelectOption>
                  <NativeSelectOption value="en-GB">{m.locale_en_gb()}</NativeSelectOption>
                </NativeSelect>
              </FormControl>
              <FormDescription>{m.settings_locale_description()}</FormDescription>
            </FormItem>
          )}
        />
      ) : null}
    </div>
  );
}

/**
 * The currency prices are in. Changing it converts nothing, and says so
 * before it's saved.
 */
function CurrencyField(props: {
  control: Control<DetailsValues, unknown, DetailsOutput>;
  saved: string;
}) {
  const currency = useWatch({ control: props.control, name: "currency" });
  return (
    <FormField
      control={props.control}
      name="currency"
      render={(field) => (
        <FormItem>
          <FormLabel>{m.settings_currency_label()}</FormLabel>
          <FormControl>
            <NativeSelect className="w-full" {...field.field}>
              {CURRENCIES.map((option) => (
                <NativeSelectOption key={option} value={option}>
                  {currencyLabel(option)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </FormControl>
          {currency === props.saved ? (
            <FormDescription>{m.settings_currency_description()}</FormDescription>
          ) : (
            <p
              className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-200"
              role="status"
            >
              <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
              {m.settings_currency_warning({ from: props.saved, to: currency })}
            </p>
          )}
        </FormItem>
      )}
    />
  );
}
