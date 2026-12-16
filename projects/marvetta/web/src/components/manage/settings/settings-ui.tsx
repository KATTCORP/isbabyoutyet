/**
 * Building blocks shared by the settings pages: a titled section beside its
 * card, a field in the studio's languages, the save bar, and the settings
 * object `studios.updateSettings` takes as a whole.
 */
import { currentTheme } from "@marvetta/backend/src/studioOptions";
import type { FunctionArgs, FunctionReturnType } from "convex/server";
import type { api } from "@marvetta/backend/convex/_generated/api";
import type { Doc } from "@marvetta/backend/convex/_generated/dataModel";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import { Input } from "@workspace/ui/components/input";
import { Textarea } from "@workspace/ui/components/textarea";
import { cn } from "cn";
import type { ReactNode } from "react";
import type { Control, FieldPathByValue, FieldValues } from "react-hook-form";
import { useFormState } from "react-hook-form";

import { SubmitButton } from "@/components/Form";
import type { Side } from "@/lib/studio-languages";
import { m } from "@/paraglide/messages";

export type StudioSettings = FunctionReturnType<typeof api.studios.settings>;
export type SettingsInput = FunctionArgs<typeof api.studios.updateSettings>["settings"];

/** Everything `updateSettings` saves, as the studio has it now. */
export function settingsInput(studio: Doc<"studios">): SettingsInput {
  return {
    about: studio.about,
    accent: studio.accent,
    cancellationWindowHours: studio.cancellationWindowHours,
    contact: studio.contact,
    currency: studio.currency,
    defaultLocale: studio.defaultLocale,
    languages: studio.languages,
    location: studio.location,
    name: studio.name,
    tagline: studio.tagline,
    theme: currentTheme(studio.theme),
    timeZone: studio.timeZone,
  };
}

/** A settings block: what it is on the left, its fields in a card on the right. */
export function SettingsSection(props: {
  children: ReactNode;
  description: ReactNode;
  title: ReactNode;
}) {
  return (
    <section className="rise-in grid gap-4 border-t border-border/70 py-8 first:border-t-0 first:pt-2 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] md:gap-10">
      <div className="flex flex-col gap-1">
        <h2 className="text-[0.98rem] font-semibold tracking-tight">{props.title}</h2>
        <p className="text-sm text-muted-foreground">{props.description}</p>
      </div>
      <div className="flex min-w-0 flex-col gap-5 rounded-2xl border border-border/70 bg-card p-5 shadow-[0_1px_2px_rgb(0_0_0/0.03)] sm:p-6">
        {props.children}
      </div>
    </section>
  );
}

/** A settings block with its title above its card, for wide pickers beside a preview. */
export function SettingsCard(props: {
  children: ReactNode;
  description: ReactNode;
  title: ReactNode;
}) {
  return (
    <section className="rise-in flex flex-col gap-3 pb-8">
      <div className="flex flex-col gap-1">
        <h2 className="text-[0.98rem] font-semibold tracking-tight">{props.title}</h2>
        <p className="text-sm text-muted-foreground">{props.description}</p>
      </div>
      <div className="flex min-w-0 flex-col gap-5 rounded-2xl border border-border/70 bg-card p-5 shadow-[0_1px_2px_rgb(0_0_0/0.03)] sm:p-6">
        {props.children}
      </div>
    </section>
  );
}

/**
 * The bottom bar of a settings form: the save button, and once something
 * changed, a note that floats at the bottom of the screen (above the phone's
 * tab bar) until it's saved.
 */
export function SaveBar(props: { label: string }) {
  const state = useFormState();
  return (
    <div
      className={cn(
        "z-20 mt-2 flex items-center justify-end gap-4 rounded-2xl border px-4 py-3 transition-[background-color,box-shadow,border-color] duration-300",
        state.isDirty
          ? "sticky bottom-20 border-border/70 bg-background/90 shadow-[0_10px_30px_-18px_rgb(0_0_0/0.35)] backdrop-blur-md lg:bottom-4"
          : "border-transparent",
      )}
    >
      <span
        aria-live="polite"
        className={cn(
          "mr-auto flex items-center gap-2 text-sm text-muted-foreground transition-opacity",
          state.isDirty ? "opacity-100" : "opacity-0",
        )}
      >
        <span className="size-1.5 rounded-full bg-studio" />
        {m.settings_unsaved()}
      </span>
      <SubmitButton disabled={!state.isDirty}>{props.label}</SubmitButton>
    </div>
  );
}

const languages = {
  en: { label: m.settings_language_en, other: m.settings_language_sv, tag: "EN" },
  sv: { label: m.settings_language_sv, other: m.settings_language_en, tag: "SV" },
} as const satisfies Record<Side, { label: () => string; other: () => string; tag: string }>;

/**
 * Coach-written text in the studio's languages. With both, the sides sit
 * next to each other (stacked on a phone), each tagged with its language,
 * and an empty side says it falls back to the other, which is what the page
 * does. With one language it's a plain field; the other side's text stays
 * stored, untouched.
 */
export function BilingualField<Values extends FieldValues>(props: {
  control: Control<Values>;
  label: string;
  multiline: boolean;
  names: { en: FieldPathByValue<Values, string>; sv: FieldPathByValue<Values, string> };
  /** The studio's languages, main one first. */
  sides: ReadonlyArray<Side>;
}) {
  const single = props.sides.length === 1;
  const fields = props.sides.map((side) => {
    const language = languages[side];
    const fallback = single ? undefined : m.settings_falls_back({ language: language.other() });
    return (
      <FormField
        control={props.control}
        key={side}
        name={props.names[side]}
        render={(field) => (
          <FormItem className="relative">
            <FormLabel className={single ? undefined : "sr-only"}>
              {single
                ? props.label
                : m.settings_in_language({ field: props.label, language: language.label() })}
            </FormLabel>
            {single ? null : (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-2 right-2 z-10 rounded bg-muted px-1.5 py-0.5 text-[0.62rem] font-semibold tracking-wider text-muted-foreground"
              >
                {language.tag}
              </span>
            )}
            <FormControl>
              {props.multiline ? (
                <Textarea
                  className={cn("min-h-28", single ? null : "pr-10")}
                  lang={side}
                  placeholder={fallback}
                  {...field.field}
                />
              ) : (
                <Input
                  className={single ? undefined : "pr-10"}
                  lang={side}
                  placeholder={fallback}
                  {...field.field}
                />
              )}
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    );
  });
  if (single) {
    return fields;
  }
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">{props.label}</legend>
      <div className="grid gap-3 sm:grid-cols-2">{fields}</div>
    </fieldset>
  );
}
