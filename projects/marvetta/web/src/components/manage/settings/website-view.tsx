import type { FunctionArgs } from "convex/server";
import type { api } from "@marvetta/backend/convex/_generated/api";
import { Button } from "@workspace/ui/components/button";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import { Input } from "@workspace/ui/components/input";
import { cn } from "cn";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";
import type { ReactNode } from "react";
import { get, useFieldArray, useFormState, useWatch } from "react-hook-form";
import type { Control, FieldPathByValue } from "react-hook-form";
import { z } from "zod";

import { Form, FormGuardProvider, useFormGuard, useZodForm } from "@/components/Form";
import { BilingualField, SaveBar, SettingsSection } from "@/components/manage/settings/settings-ui";
import type { StudioSettings } from "@/components/manage/settings/settings-ui";
import { localized } from "@/lib/format";
import { contentSides } from "@/lib/studio-languages";
import type { Side } from "@/lib/studio-languages";
import { m } from "@/paraglide/messages";

export type PageContent = FunctionArgs<typeof api.studios.updatePage>["page"];

/**
 * What the page shows at most (the backend enforces the same).
 *
 * @internal exported for tests
 */
export const MAX_HIGHLIGHTS = 8;
const MAX_FAQ = 20;
const MAX_TESTIMONIALS = 12;

function text(max: number) {
  return z.string().trim().max(max, m.settings_validation_too_long());
}

function optionalText(max: number) {
  return z.object({ en: text(max), sv: text(max) });
}

/** Text that must be written in at least one of the studio's languages. */
function requiredText(opts: { max: number; sides: ReadonlyArray<Side> }) {
  return optionalText(opts.max).superRefine((value, context) => {
    if (!opts.sides.some((side) => value[side])) {
      context.addIssue({
        code: "custom",
        message:
          opts.sides.length > 1
            ? m.settings_validation_one_language()
            : m.settings_validation_required(),
        path: opts.sides.slice(0, 1),
      });
    }
  });
}

function websiteSchema(sides: ReadonlyArray<Side>) {
  return z.object({
    bio: optionalText(3000),
    faq: z
      .array(
        z.object({
          answer: requiredText({ max: 1500, sides }),
          question: requiredText({ max: 200, sides }),
        }),
      )
      .max(MAX_FAQ),
    highlights: z
      .array(z.object({ body: optionalText(400), title: requiredText({ max: 80, sides }) }))
      .max(MAX_HIGHLIGHTS),
    testimonials: z
      .array(
        z.object({
          context: optionalText(80),
          name: text(80).min(1, m.settings_validation_name()),
          quote: requiredText({ max: 600, sides }),
        }),
      )
      .max(MAX_TESTIMONIALS),
  });
}

type WebsiteValues = z.input<ReturnType<typeof websiteSchema>>;

const EMPTY = { en: "", sv: "" } as const satisfies PageContent["bio"];

type Sides = {
  en: FieldPathByValue<WebsiteValues, string>;
  sv: FieldPathByValue<WebsiteValues, string>;
};

/** The two sides of each bilingual field, by list item. */
const paths = {
  faq: (index: number) => `faq.${index}` as const,
  faqAnswer: (index: number) =>
    ({ en: `faq.${index}.answer.en`, sv: `faq.${index}.answer.sv` }) as const,
  faqQuestion: (index: number) =>
    ({ en: `faq.${index}.question.en`, sv: `faq.${index}.question.sv` }) as const,
  highlight: (index: number) => `highlights.${index}` as const,
  highlightBody: (index: number) =>
    ({ en: `highlights.${index}.body.en`, sv: `highlights.${index}.body.sv` }) as const,
  highlightTitle: (index: number) =>
    ({ en: `highlights.${index}.title.en`, sv: `highlights.${index}.title.sv` }) as const,
  testimonial: (index: number) => `testimonials.${index}` as const,
  testimonialContext: (index: number) =>
    ({ en: `testimonials.${index}.context.en`, sv: `testimonials.${index}.context.sv` }) as const,
  testimonialName: (index: number) => `testimonials.${index}.name` as const,
  testimonialQuote: (index: number) =>
    ({ en: `testimonials.${index}.quote.en`, sv: `testimonials.${index}.quote.sv` }) as const,
} satisfies Record<
  string,
  (index: number) => Sides | FieldPathByValue<WebsiteValues, string> | ItemName
>;

const BIO = { en: "bio.en", sv: "bio.sv" } as const satisfies Sides;

/**
 * Settings → Website: the page's longer content in both languages: the
 * coach's story, what to expect, questions and answers, and testimonials,
 * each list ordered by hand.
 *
 * @internal
 */
export function WebsiteView(props: {
  onSave: (page: PageContent) => Promise<void>;
  settings: StudioSettings;
}) {
  const guard = useFormGuard(null);
  const sides = contentSides(props.settings.studio);
  const form = useZodForm({
    defaultValues: props.settings.page,
    schema: websiteSchema(sides),
  });

  return (
    <FormGuardProvider guard={guard}>
      <Form
        form={form}
        handleSubmit={async (values) => {
          await props.onSave(values);
          form.reset(form.getValues());
        }}
      >
        <SettingsSection description={m.settings_bio_description()} title={m.settings_bio_title()}>
          {sides.length > 1 ? (
            <p className="-mt-1 text-xs text-muted-foreground">{m.settings_bilingual_hint()}</p>
          ) : null}
          <BilingualField
            control={form.control}
            label={m.settings_bio_label()}
            multiline
            names={BIO}
            sides={sides}
          />
        </SettingsSection>
        <HighlightsEditor control={form.control} sides={sides} />
        <FaqEditor control={form.control} sides={sides} />
        <TestimonialsEditor control={form.control} sides={sides} />
        <SaveBar label={m.settings_save()} />
      </Form>
    </FormGuardProvider>
  );
}

/**
 * One item of a list, folded to a line: its number and title (what the
 * page shows first), opening to its fields. New items start open; one
 * with a mistake opens itself when the form is checked. Moving and
 * removing sit beside the fold, so they work with it closed.
 */
function ItemCard(props: {
  children: ReactNode;
  count: number;
  /** Whether the item was empty when the list loaded or it was added. */
  fresh: boolean;
  index: number;
  /** Whether a field inside has an error. */
  invalid: boolean;
  label: string;
  onMove: (to: number) => void;
  onRemove: () => void;
  /** The item's title as written so far, or "" while it has none. */
  title: string;
}) {
  return (
    <li
      className={cn(
        "relative rounded-xl border bg-background/60",
        props.invalid ? "border-destructive/60" : "border-border/70",
      )}
    >
      <details
        className="group"
        open={props.fresh}
        // A mistake inside opens the item, so the message shows; the coach
        // folds it again themselves.
        ref={(node) => {
          if (node && props.invalid) {
            node.open = true;
          }
        }}
      >
        <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl py-3 pr-32 pl-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
          <ChevronRightIcon
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
          />
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-studio-soft text-xs font-semibold text-studio-ink tabular-nums">
            {props.index + 1}
          </span>
          <span className="flex min-w-0 flex-col">
            <span
              className={cn(
                "truncate text-sm font-medium",
                props.title ? null : "text-muted-foreground italic",
              )}
            >
              {props.title || m.settings_item_untitled()}
            </span>
            <span className="sr-only">{props.label}</span>
          </span>
          {props.invalid ? (
            <CircleAlertIcon
              aria-label={m.settings_item_has_errors()}
              className="size-4 shrink-0 text-destructive"
              role="img"
            />
          ) : null}
        </summary>
        <div className="flex flex-col gap-4 border-t border-border/60 px-4 pt-4 pb-4">
          {props.children}
        </div>
      </details>
      <span className="absolute top-2 right-2 flex gap-0.5">
        <Button
          aria-label={m.settings_item_move_up({ item: props.label })}
          disabled={props.index === 0}
          onClick={() => {
            props.onMove(props.index - 1);
          }}
          size="icon-sm"
          type="button"
          variant="ghost"
        >
          <ArrowUpIcon />
        </Button>
        <Button
          aria-label={m.settings_item_move_down({ item: props.label })}
          disabled={props.index === props.count - 1}
          onClick={() => {
            props.onMove(props.index + 1);
          }}
          size="icon-sm"
          type="button"
          variant="ghost"
        >
          <ArrowDownIcon />
        </Button>
        <Button
          aria-label={m.settings_item_remove({ item: props.label })}
          onClick={props.onRemove}
          size="icon-sm"
          type="button"
          variant="ghost"
        >
          <Trash2Icon />
        </Button>
      </span>
    </li>
  );
}

/** Whether any field under `name` (one list item) has an error. */
function useItemInvalid(opts: { control: Control<WebsiteValues>; name: ItemName }): boolean {
  const state = useFormState({ control: opts.control, name: opts.name });
  return get(state.errors, opts.name) !== undefined;
}

type ItemName = `faq.${number}` | `highlights.${number}` | `testimonials.${number}`;

/** A list's items, its empty state, and the add button (gone once it's full). */
function ItemList(props: {
  addLabel: string;
  children: ReactNode;
  count: number;
  max: number;
  onAdd: () => void;
}) {
  return (
    <>
      {props.count === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
          {m.settings_list_empty()}
        </p>
      ) : (
        <ol className="flex flex-col gap-3">{props.children}</ol>
      )}
      {props.count < props.max ? (
        <Button className="self-start" onClick={props.onAdd} type="button" variant="outline">
          <PlusIcon />
          {props.addLabel}
        </Button>
      ) : (
        <p className="text-sm text-muted-foreground">{m.settings_list_full()}</p>
      )}
    </>
  );
}

function HighlightsEditor(props: { control: Control<WebsiteValues>; sides: ReadonlyArray<Side> }) {
  const list = useFieldArray({ control: props.control, name: "highlights" });
  const items = useWatch({ control: props.control, name: "highlights" });
  return (
    <SettingsSection
      description={m.settings_highlights_description({ max: MAX_HIGHLIGHTS })}
      title={m.settings_highlights_title()}
    >
      <ItemList
        addLabel={m.settings_highlight_add()}
        count={list.fields.length}
        max={MAX_HIGHLIGHTS}
        onAdd={() => {
          list.append({ body: EMPTY, title: EMPTY });
        }}
      >
        {list.fields.map((item, index) => (
          <WatchedItem
            control={props.control}
            count={list.fields.length}
            fresh={isBlank(item.title)}
            index={index}
            key={item.id}
            label={m.settings_highlight_item({ number: index + 1 })}
            name={paths.highlight(index)}
            onMove={(to) => {
              list.move(index, to);
            }}
            onRemove={() => {
              list.remove(index);
            }}
            title={localized(items[index]?.title ?? EMPTY)}
          >
            <BilingualField
              control={props.control}
              label={m.settings_highlight_title_label()}
              multiline={false}
              names={paths.highlightTitle(index)}
              sides={props.sides}
            />
            <BilingualField
              control={props.control}
              label={m.settings_highlight_body_label()}
              multiline
              names={paths.highlightBody(index)}
              sides={props.sides}
            />
          </WatchedItem>
        ))}
      </ItemList>
    </SettingsSection>
  );
}

function FaqEditor(props: { control: Control<WebsiteValues>; sides: ReadonlyArray<Side> }) {
  const list = useFieldArray({ control: props.control, name: "faq" });
  const items = useWatch({ control: props.control, name: "faq" });
  return (
    <SettingsSection
      description={m.settings_faq_description({ max: MAX_FAQ })}
      title={m.settings_faq_title()}
    >
      <ItemList
        addLabel={m.settings_faq_add()}
        count={list.fields.length}
        max={MAX_FAQ}
        onAdd={() => {
          list.append({ answer: EMPTY, question: EMPTY });
        }}
      >
        {list.fields.map((item, index) => (
          <WatchedItem
            control={props.control}
            count={list.fields.length}
            fresh={isBlank(item.question)}
            index={index}
            key={item.id}
            label={m.settings_faq_item({ number: index + 1 })}
            name={paths.faq(index)}
            onMove={(to) => {
              list.move(index, to);
            }}
            onRemove={() => {
              list.remove(index);
            }}
            title={localized(items[index]?.question ?? EMPTY)}
          >
            <BilingualField
              control={props.control}
              label={m.settings_faq_question_label()}
              multiline={false}
              names={paths.faqQuestion(index)}
              sides={props.sides}
            />
            <BilingualField
              control={props.control}
              label={m.settings_faq_answer_label()}
              multiline
              names={paths.faqAnswer(index)}
              sides={props.sides}
            />
          </WatchedItem>
        ))}
      </ItemList>
    </SettingsSection>
  );
}

function TestimonialsEditor(props: {
  control: Control<WebsiteValues>;
  sides: ReadonlyArray<Side>;
}) {
  const list = useFieldArray({ control: props.control, name: "testimonials" });
  const items = useWatch({ control: props.control, name: "testimonials" });
  return (
    <SettingsSection
      description={m.settings_testimonials_description({ max: MAX_TESTIMONIALS })}
      title={m.settings_testimonials_title()}
    >
      <ItemList
        addLabel={m.settings_testimonial_add()}
        count={list.fields.length}
        max={MAX_TESTIMONIALS}
        onAdd={() => {
          list.append({ context: EMPTY, name: "", quote: EMPTY });
        }}
      >
        {list.fields.map((item, index) => (
          <WatchedItem
            control={props.control}
            count={list.fields.length}
            fresh={item.name.trim() === "" && isBlank(item.quote)}
            index={index}
            key={item.id}
            label={m.settings_testimonial_item({ number: index + 1 })}
            name={paths.testimonial(index)}
            onMove={(to) => {
              list.move(index, to);
            }}
            onRemove={() => {
              list.remove(index);
            }}
            title={items[index]?.name ?? ""}
          >
            <FormField
              control={props.control}
              name={paths.testimonialName(index)}
              render={(field) => (
                <FormItem>
                  <FormLabel>{m.settings_testimonial_name_label()}</FormLabel>
                  <FormControl>
                    <Input {...field.field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <BilingualField
              control={props.control}
              label={m.settings_testimonial_quote_label()}
              multiline
              names={paths.testimonialQuote(index)}
              sides={props.sides}
            />
            <BilingualField
              control={props.control}
              label={m.settings_testimonial_context_label()}
              multiline={false}
              names={paths.testimonialContext(index)}
              sides={props.sides}
            />
          </WatchedItem>
        ))}
      </ItemList>
    </SettingsSection>
  );
}

function isBlank(written: { en: string; sv: string }): boolean {
  return written.en.trim() === "" && written.sv.trim() === "";
}

/** An {@link ItemCard} that opens itself when a field inside has a mistake. */
function WatchedItem(
  props: Omit<Parameters<typeof ItemCard>[0], "invalid"> & {
    control: Control<WebsiteValues>;
    name: ItemName;
  },
) {
  const invalid = useItemInvalid({ control: props.control, name: props.name });
  return (
    <ItemCard
      count={props.count}
      fresh={props.fresh}
      index={props.index}
      invalid={invalid}
      label={props.label}
      onMove={props.onMove}
      onRemove={props.onRemove}
      title={props.title.trim()}
    >
      {props.children}
    </ItemCard>
  );
}
