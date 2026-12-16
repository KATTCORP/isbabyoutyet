import { ACCENT_KEYS, THEME_KEYS } from "@marvetta/backend/src/studioOptions";
import type { AccentKey, ThemeKey } from "@marvetta/backend/src/studioOptions";
import { FormField } from "@workspace/ui/components/form";
import { cn } from "cn";
import { CheckIcon } from "lucide-react";
import { useWatch } from "react-hook-form";
import { z } from "zod";

import { Form, FormGuardProvider, useFormGuard, useZodForm } from "@/components/Form";
import {
  accentKey,
  SaveBar,
  SettingsCard,
  settingsInput,
  themeKey,
} from "@/components/manage/settings/settings-ui";
import type { SettingsInput, StudioSettings } from "@/components/manage/settings/settings-ui";
import { StudioPreviewCard } from "@/components/manage/studio-preview";
import { localized } from "@/lib/format";
import { m } from "@/paraglide/messages";

const themes = {
  bold: { description: m.theme_bold_description, name: m.theme_bold },
  classic: { description: m.theme_classic_description, name: m.theme_classic },
  editorial: { description: m.theme_editorial_description, name: m.theme_editorial },
  midnight: { description: m.theme_midnight_description, name: m.theme_midnight },
  nordic: { description: m.theme_nordic_description, name: m.theme_nordic },
  soft: { description: m.theme_soft_description, name: m.theme_soft },
} satisfies Record<ThemeKey, { description: () => string; name: () => string }>;

const accents = {
  clay: m.accent_clay,
  coral: m.accent_coral,
  forest: m.accent_forest,
  ink: m.accent_ink,
  ocean: m.accent_ocean,
  ochre: m.accent_ochre,
  plum: m.accent_plum,
  rose: m.accent_rose,
  teal: m.accent_teal,
} satisfies Record<AccentKey, () => string>;

const lookSchema = z.object({ accent: z.enum(ACCENT_KEYS), theme: z.enum(THEME_KEYS) });

/**
 * Settings → Look: the page style and colour, with a preview that follows
 * the picks before they're saved.
 *
 * @internal
 */
export function LookView(props: {
  onSave: (settings: SettingsInput) => Promise<void>;
  settings: StudioSettings;
}) {
  const studio = props.settings.studio;
  const guard = useFormGuard(null);
  const form = useZodForm({
    defaultValues: { accent: accentKey(studio.accent), theme: themeKey(studio.theme) },
    schema: lookSchema,
  });
  const accent = useWatch({ control: form.control, name: "accent" });
  const theme = useWatch({ control: form.control, name: "theme" });

  return (
    <FormGuardProvider guard={guard}>
      <Form
        form={form}
        handleSubmit={async (values) => {
          await props.onSave({ ...settingsInput(studio), ...values });
          form.reset(values);
        }}
      >
        <div className="grid gap-x-8 lg:grid-cols-[minmax(0,1fr)_19rem]">
          <div className="min-w-0">
            <SettingsCard
              description={m.settings_look_theme_description()}
              title={m.settings_look_theme_title()}
            >
              <FormField
                control={form.control}
                name="theme"
                render={(field) => (
                  <div
                    aria-label={m.settings_look_theme_title()}
                    className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
                    role="radiogroup"
                  >
                    {THEME_KEYS.map((key) => {
                      const selected = field.field.value === key;
                      return (
                        <button
                          aria-checked={selected}
                          className={cn(
                            "group flex items-center gap-3 rounded-xl border p-2.5 pr-3 text-left transition-all",
                            selected
                              ? "border-foreground bg-background shadow-sm ring-1 ring-foreground"
                              : "border-border hover:border-foreground/30",
                          )}
                          data-accent={accent}
                          key={key}
                          onClick={() => {
                            field.field.onChange(key);
                          }}
                          role="radio"
                          type="button"
                        >
                          <span
                            aria-hidden="true"
                            className="flex h-12 w-14 shrink-0 flex-col justify-between overflow-hidden rounded-(--preview-radius) border border-black/5 p-1.5"
                            data-studio-theme={key}
                          >
                            <span className="preview-heading text-sm leading-none">
                              {m.settings_look_sample()}
                            </span>
                            <span className="h-1.5 w-7 rounded-full bg-(--studio-accent)" />
                          </span>
                          <span className="flex min-w-0 flex-col gap-0.5">
                            <span className="text-sm font-semibold">{themes[key].name()}</span>
                            <span className="text-xs leading-snug text-muted-foreground">
                              {themes[key].description()}
                            </span>
                          </span>
                          {selected ? <CheckIcon className="ml-auto size-4 shrink-0" /> : null}
                        </button>
                      );
                    })}
                  </div>
                )}
              />
            </SettingsCard>
            <SettingsCard
              description={m.settings_look_accent_description()}
              title={m.settings_look_accent_title()}
            >
              <FormField
                control={form.control}
                name="accent"
                render={(field) => (
                  <div
                    aria-label={m.settings_look_accent_title()}
                    className="flex flex-wrap gap-3"
                    role="radiogroup"
                  >
                    {ACCENT_KEYS.map((key) => {
                      const selected = field.field.value === key;
                      return (
                        <button
                          aria-checked={selected}
                          aria-label={accents[key]()}
                          className="group flex flex-col items-center gap-1.5"
                          data-accent={key}
                          key={key}
                          onClick={() => {
                            field.field.onChange(key);
                          }}
                          role="radio"
                          title={accents[key]()}
                          type="button"
                        >
                          <span
                            className={cn(
                              "flex size-10 items-center justify-center rounded-full bg-studio text-studio-contrast ring-offset-2 ring-offset-card transition-all",
                              selected ? "ring-2 ring-studio" : "group-hover:scale-105",
                            )}
                          >
                            {selected ? <CheckIcon className="size-4" /> : null}
                          </span>
                          <span
                            className={cn(
                              "text-xs",
                              selected ? "font-semibold" : "text-muted-foreground",
                            )}
                          >
                            {accents[key]()}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              />
            </SettingsCard>
          </div>
          <aside className="order-first pb-8 lg:order-none lg:pb-0">
            <div className="flex flex-col gap-3 lg:sticky lg:top-8">
              <p className="text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                {m.settings_look_preview()}
              </p>
              <StudioPreviewCard
                accent={accent}
                name={studio.name}
                tagline={localized(studio.tagline)}
                theme={theme}
              />
              <p className="text-xs text-muted-foreground">{m.settings_look_preview_note()}</p>
            </div>
          </aside>
        </div>
        <SaveBar label={m.settings_save()} />
      </Form>
    </FormGuardProvider>
  );
}
