import type { Doc } from "@marvetta/backend/convex/_generated/dataModel";
import type { OfferingInput } from "@marvetta/backend/convex/offerings";
import type { LocalizedText, OfferingKind } from "@marvetta/backend/convex/validators";
import { OFFERING_LEVELS } from "@marvetta/backend/src/studioOptions";
import type { OfferingLevel } from "@marvetta/backend/src/studioOptions";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@workspace/ui/components/tabs";
import { Textarea } from "@workspace/ui/components/textarea";
import { cn } from "cn";
import { XIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useFormState, useWatch } from "react-hook-form";
import type { Control } from "react-hook-form";
import { z } from "zod";

import { Form, SubmitButton, useZodForm } from "@/components/Form";
import {
  currencySymbol,
  inputToOre,
  levelLabel,
  oreToInput,
  weekdayName,
} from "@/components/manage/offerings/offering-text";
import type { Side } from "@/lib/studio-languages";
import { m } from "@/paraglide/messages";

/** What the editor's fields hold: text as typed, numbers as strings. */
type OfferingFormValues = {
  capacity: string;
  description: { en: string; sv: string };
  durationMinutes: string;
  level: OfferingLevel;
  price: string;
  startLocal: string;
  summary: { en: string; sv: string };
  /** A tag being typed, not yet a chip; saving adds it. */
  tagDraft: string;
  tags: Array<string>;
  title: { en: string; sv: string };
  weekday: string;
};

const NEW_DEFAULTS = {
  class: { capacity: "12", durationMinutes: "60" },
  course: { capacity: "10", durationMinutes: "60" },
  pt: { capacity: "1", durationMinutes: "60" },
} satisfies Record<OfferingKind, Pick<OfferingFormValues, "capacity" | "durationMinutes">>;

/** The editor's starting values: an existing offering's, or sensible ones for a new kind. */
export function offeringFormDefaults(opts: {
  kind: OfferingKind;
  offering: Doc<"offerings"> | null;
}): OfferingFormValues {
  const offering = opts.offering;
  if (!offering) {
    return {
      ...NEW_DEFAULTS[opts.kind],
      description: { en: "", sv: "" },
      level: "allLevels",
      price: "",
      startLocal: "18:00",
      summary: { en: "", sv: "" },
      tagDraft: "",
      tags: [],
      title: { en: "", sv: "" },
      weekday: "1",
    };
  }
  return {
    capacity: String(offering.capacity),
    description: { ...offering.description },
    durationMinutes: String(offering.durationMinutes),
    level: offering.level,
    price: oreToInput(offering.priceOre),
    startLocal: offering.weekly?.startLocal ?? "18:00",
    summary: { ...offering.summary },
    tagDraft: "",
    tags: [...offering.tags],
    title: { ...offering.title },
    weekday: String(offering.weekly?.weekday ?? 1),
  };
}

function wholeNumber(opts: { max: number; message: string; min: number }) {
  return z
    .string()
    .trim()
    .refine((value) => {
      const number = Number(value);
      return /^\d+$/.test(value) && number >= opts.min && number <= opts.max;
    }, opts.message);
}

const textSchema = z.object({ en: z.string(), sv: z.string() });

function offeringSchema(opts: { kind: OfferingKind; sides: ReadonlyArray<Side> }) {
  const kind = opts.kind;
  return z
    .object({
      capacity: wholeNumber({ max: 500, message: m.offering_validation_capacity(), min: 1 }),
      description: textSchema,
      durationMinutes: wholeNumber({ max: 600, message: m.offering_validation_duration(), min: 5 }),
      level: z.enum(OFFERING_LEVELS),
      price: z.string().refine((value) => {
        const ore = inputToOre(value);
        return ore !== null && ore <= 10_000_000;
      }, m.offering_validation_price()),
      startLocal: z.string(),
      summary: textSchema,
      tagDraft: z.string(),
      tags: z.array(z.string()),
      // In one of the studio's languages: text on a hidden side doesn't count.
      title: textSchema.refine(
        (title) => opts.sides.some((side) => title[side].trim()),
        m.offering_validation_title(),
      ),
      weekday: z.string(),
    })
    .refine((values) => kind !== "class" || /^([01]\d|2[0-3]):[0-5]\d$/.test(values.startLocal), {
      message: m.offering_validation_time(),
      path: ["startLocal"],
    })
    .transform((values): OfferingInput => ({
      capacity: Number(values.capacity),
      description: trimText(values.description),
      durationMinutes: Number(values.durationMinutes),
      level: values.level,
      priceOre: inputToOre(values.price) ?? 0,
      summary: trimText(values.summary),
      tags: withTag({ tag: values.tagDraft, tags: values.tags }),
      title: trimText(values.title),
      weekly:
        kind === "class"
          ? { startLocal: values.startLocal, weekday: Number(values.weekday) }
          : null,
    }));
}

/** What the backend accepts: up to 10 tags of up to 30 characters. */
const MAX_TAGS = 10;
const MAX_TAG_LENGTH = 30;

/**
 * `tags` with what was typed added: split on commas (so a pasted list
 * works), each trimmed with inner spaces kept single, and left out when
 * blank, already there (in any letter case) or over the limit.
 *
 * @internal exported for tests
 */
export function withTag(opts: { tag: string; tags: ReadonlyArray<string> }): Array<string> {
  const out = [...opts.tags];
  for (const part of opts.tag.split(",")) {
    const tag = part.trim().replaceAll(/\s+/g, " ").slice(0, MAX_TAG_LENGTH);
    const known = out.some((other) => other.toLowerCase() === tag.toLowerCase());
    if (tag && !known && out.length < MAX_TAGS) {
      out.push(tag);
    }
  }
  return out;
}

function trimText(text: LocalizedText): LocalizedText {
  return { en: text.en.trim(), sv: text.sv.trim() };
}

type OfferingFormProps = {
  currency: string;
  defaults: OfferingFormValues;
  kind: OfferingKind;
  onSubmit: (input: OfferingInput) => Promise<void>;
  /** The languages the studio writes in, its main one first (its tab comes first). */
  sides: ReadonlyArray<Side>;
  submitLabel: string;
};

/**
 * The offering's details: both languages in tabs (each marked while its
 * title is empty), price in the studio's currency, size and length,
 * level, tags, and for a class the weekly day and time.
 *
 * @internal
 */
export function OfferingForm(props: OfferingFormProps) {
  const form = useZodForm({
    defaultValues: props.defaults,
    schema: offeringSchema({ kind: props.kind, sides: props.sides }),
  });
  const sides = props.sides;

  return (
    <Form form={form} handleSubmit={props.onSubmit}>
      <div className="flex flex-col gap-7">
        <FormSection title={m.offering_section_text()}>
          {sides.length > 1 ? (
            <>
              <Tabs className="flex-col gap-3" defaultValue={sides[0]}>
                <TabsList className="h-9">
                  {sides.map((side) => (
                    <TabsTrigger className="px-3" key={side} value={side}>
                      {side === "sv" ? m.locale_sv() : m.locale_en_gb()}
                      <EmptySideDot control={form.control} side={side} />
                    </TabsTrigger>
                  ))}
                </TabsList>
                <TitleError control={form.control} />
                {sides.map((side) => (
                  <TabsContent
                    className="flex flex-col gap-4 pt-2"
                    keepMounted
                    key={side}
                    value={side}
                  >
                    <TextFields control={form.control} side={side} />
                  </TabsContent>
                ))}
              </Tabs>
              <p className="text-xs text-muted-foreground">{m.offering_languages_hint()}</p>
            </>
          ) : (
            // One language: just the fields, no tabs.
            <div className="flex flex-col gap-4">
              <TitleError control={form.control} />
              {sides.map((side) => (
                <TextFields control={form.control} key={side} side={side} />
              ))}
            </div>
          )}
        </FormSection>

        <FormSection title={m.offering_section_booking()}>
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField
              control={form.control}
              name="price"
              render={(field) => (
                <FormItem>
                  <FormLabel>
                    {props.kind === "course"
                      ? m.offering_price_course_label()
                      : m.offering_price_session_label()}
                  </FormLabel>
                  <div className="relative">
                    <FormControl>
                      <Input className="pr-10 tabular-nums" inputMode="decimal" {...field.field} />
                    </FormControl>
                    <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">
                      {currencySymbol(props.currency)}
                    </span>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="capacity"
              render={(field) => (
                <FormItem>
                  <FormLabel>{m.offering_capacity_label()}</FormLabel>
                  <FormControl>
                    <Input className="tabular-nums" inputMode="numeric" {...field.field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="durationMinutes"
              render={(field) => (
                <FormItem>
                  <FormLabel>{m.offering_duration_label()}</FormLabel>
                  <FormControl>
                    <Input className="tabular-nums" inputMode="numeric" {...field.field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="level"
              render={(field) => (
                <FormItem>
                  <FormLabel>{m.offering_level_label()}</FormLabel>
                  <FormControl>
                    <NativeSelect className="w-full [&_select]:h-9" {...field.field}>
                      {OFFERING_LEVELS.map((level) => (
                        <NativeSelectOption key={level} value={level}>
                          {levelLabel(level)}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </FormControl>
                </FormItem>
              )}
            />
            <TagsField control={form.control} />
          </div>
        </FormSection>

        {props.kind === "class" ? (
          <FormSection title={m.offering_section_weekly()}>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="weekday"
                render={(field) => (
                  <FormItem>
                    <FormLabel>{m.offering_weekday_label()}</FormLabel>
                    <FormControl>
                      <NativeSelect className="w-full [&_select]:h-9" {...field.field}>
                        {[1, 2, 3, 4, 5, 6, 7].map((weekday) => (
                          <NativeSelectOption key={weekday} value={String(weekday)}>
                            {weekdayName(weekday)}
                          </NativeSelectOption>
                        ))}
                      </NativeSelect>
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="startLocal"
                render={(field) => (
                  <FormItem>
                    <FormLabel>{m.offering_start_label()}</FormLabel>
                    <FormControl>
                      <Input className="tabular-nums" type="time" {...field.field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <p className="text-xs text-muted-foreground">{m.offering_weekly_hint()}</p>
          </FormSection>
        ) : null}

        <div className="sticky bottom-0 -mx-6 flex justify-end border-t border-border/70 bg-popover/95 px-6 py-3 backdrop-blur">
          <SubmitButton size="lg">{props.submitLabel}</SubmitButton>
        </div>
      </div>
    </Form>
  );
}

/** One language's title, summary and description. */
function TextFields(props: {
  control: Control<OfferingFormValues, unknown, OfferingInput>;
  side: Side;
}) {
  return (
    <>
      <FormField
        control={props.control}
        name={`title.${props.side}`}
        render={(field) => (
          <FormItem>
            <FormLabel>{m.offering_title_label()}</FormLabel>
            <FormControl>
              <Input
                className="h-10 text-base font-medium"
                lang={props.side === "sv" ? "sv" : "en"}
                placeholder={
                  props.side === "sv"
                    ? m.offering_title_placeholder_sv()
                    : m.offering_title_placeholder_en()
                }
                {...field.field}
              />
            </FormControl>
          </FormItem>
        )}
      />
      <FormField
        control={props.control}
        name={`summary.${props.side}`}
        render={(field) => (
          <FormItem>
            <FormLabel>{m.offering_summary_label()}</FormLabel>
            <FormControl>
              <Input lang={props.side === "sv" ? "sv" : "en"} {...field.field} />
            </FormControl>
            <FormDescription>{m.offering_summary_hint()}</FormDescription>
          </FormItem>
        )}
      />
      <FormField
        control={props.control}
        name={`description.${props.side}`}
        render={(field) => (
          <FormItem>
            <FormLabel>{m.offering_description_label()}</FormLabel>
            <FormControl>
              <Textarea
                className="min-h-28"
                lang={props.side === "sv" ? "sv" : "en"}
                {...field.field}
              />
            </FormControl>
          </FormItem>
        )}
      />
    </>
  );
}

/** "Give it a title": shown above the tabs, since the field may be on the other one. */
function TitleError(props: { control: Control<OfferingFormValues, unknown, OfferingInput> }) {
  const titleError = useFormState({ control: props.control, name: "title" }).errors.title;
  return titleError?.message ? (
    <p className="text-sm text-destructive" role="alert">
      {titleError.message}
    </p>
  ) : null;
}

/** A dot on a language tab while that side's title is still empty. */
function EmptySideDot(props: {
  control: Control<OfferingFormValues, unknown, OfferingInput>;
  side: Side;
}) {
  const title = useWatch({ control: props.control, name: `title.${props.side}` });
  if (title.trim()) {
    return null;
  }
  return (
    <span
      aria-label={m.offering_side_empty()}
      className="size-1.5 rounded-full bg-amber-500"
      role="img"
    />
  );
}

/** A titled group of fields in the editor. */
export function FormSection(props: { children: ReactNode; title: string }) {
  return (
    <section className={cn("flex flex-col gap-3")}>
      <h3 className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
        {props.title}
      </h3>
      {props.children}
    </section>
  );
}

/**
 * Tags as chips: type one and press Enter (or a comma) to add it, × or
 * Backspace in the empty field to take one off. They're for the coach's
 * own sorting; clients don't see them.
 */
function TagsField(props: { control: Control<OfferingFormValues, unknown, OfferingInput> }) {
  const tags = useWatch({ control: props.control, name: "tags" });
  const full = tags.length >= MAX_TAGS;
  return (
    <FormField
      control={props.control}
      name="tags"
      render={(tagsField) => (
        <FormItem className="sm:col-span-2">
          <FormLabel>{m.offering_tags_label()}</FormLabel>
          <div className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-lg border border-input bg-transparent px-2 py-1.5 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50">
            {tags.length > 0 ? (
              <ul aria-label={m.offering_tags_label()} className="contents">
                {tags.map((tag) => (
                  <li
                    className="inline-flex items-center gap-1 rounded-full bg-studio-soft py-0.5 pr-1 pl-2.5 text-xs font-medium text-studio-ink"
                    key={tag}
                  >
                    {tag}
                    <button
                      aria-label={m.offering_tag_remove({ tag })}
                      className="flex size-4 items-center justify-center rounded-full outline-none hover:bg-studio/20 focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={() => {
                        tagsField.field.onChange(tags.filter((other) => other !== tag));
                      }}
                      type="button"
                    >
                      <XIcon aria-hidden="true" className="size-3" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <FormField
              control={props.control}
              name="tagDraft"
              render={(draftField) => (
                <FormControl>
                  <input
                    {...draftField.field}
                    className="h-6 min-w-28 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed"
                    disabled={full}
                    enterKeyHint="done"
                    onKeyDown={(event) => {
                      const draft = draftField.field.value;
                      if (event.key === "Enter" || event.key === ",") {
                        event.preventDefault();
                        tagsField.field.onChange(withTag({ tag: draft, tags }));
                        draftField.field.onChange("");
                      } else if (event.key === "Backspace" && draft === "" && tags.length > 0) {
                        tagsField.field.onChange(tags.slice(0, -1));
                      }
                    }}
                    placeholder={
                      full ? m.offering_tags_full({ max: MAX_TAGS }) : m.offering_tags_placeholder()
                    }
                  />
                </FormControl>
              )}
            />
          </div>
          <FormDescription>{m.offering_tags_hint()}</FormDescription>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
