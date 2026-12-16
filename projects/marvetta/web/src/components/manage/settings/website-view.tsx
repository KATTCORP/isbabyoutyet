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
import { ArrowDownIcon, ArrowUpIcon, PlusIcon, Trash2Icon } from "lucide-react";
import type { ReactNode } from "react";
import { useFieldArray } from "react-hook-form";
import type { Control, FieldPathByValue } from "react-hook-form";
import { z } from "zod";

import { Form, FormGuardProvider, useFormGuard, useZodForm } from "@/components/Form";
import { BilingualField, SaveBar, SettingsSection } from "@/components/manage/settings/settings-ui";
import type { StudioSettings } from "@/components/manage/settings/settings-ui";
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

/** Text that must be written in at least one of the languages. */
function requiredText(max: number) {
  return optionalText(max).superRefine((value, context) => {
    if (!value.en && !value.sv) {
      context.addIssue({
        code: "custom",
        message: m.settings_validation_one_language(),
        path: ["en"],
      });
    }
  });
}

function websiteSchema() {
  return z.object({
    bio: optionalText(3000),
    faq: z
      .array(z.object({ answer: requiredText(1500), question: requiredText(200) }))
      .max(MAX_FAQ),
    highlights: z
      .array(z.object({ body: optionalText(400), title: requiredText(80) }))
      .max(MAX_HIGHLIGHTS),
    testimonials: z
      .array(
        z.object({
          context: optionalText(80),
          name: text(80).min(1, m.settings_validation_name()),
          quote: requiredText(600),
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
  faqAnswer: (index: number) =>
    ({ en: `faq.${index}.answer.en`, sv: `faq.${index}.answer.sv` }) as const,
  faqQuestion: (index: number) =>
    ({ en: `faq.${index}.question.en`, sv: `faq.${index}.question.sv` }) as const,
  highlightBody: (index: number) =>
    ({ en: `highlights.${index}.body.en`, sv: `highlights.${index}.body.sv` }) as const,
  highlightTitle: (index: number) =>
    ({ en: `highlights.${index}.title.en`, sv: `highlights.${index}.title.sv` }) as const,
  testimonialContext: (index: number) =>
    ({ en: `testimonials.${index}.context.en`, sv: `testimonials.${index}.context.sv` }) as const,
  testimonialName: (index: number) => `testimonials.${index}.name` as const,
  testimonialQuote: (index: number) =>
    ({ en: `testimonials.${index}.quote.en`, sv: `testimonials.${index}.quote.sv` }) as const,
} satisfies Record<string, (index: number) => Sides | FieldPathByValue<WebsiteValues, string>>;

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
  const form = useZodForm({
    defaultValues: props.settings.page,
    schema: websiteSchema(),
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
          <p className="-mt-1 text-xs text-muted-foreground">{m.settings_bilingual_hint()}</p>
          <BilingualField
            control={form.control}
            label={m.settings_bio_label()}
            multiline
            names={BIO}
          />
        </SettingsSection>
        <HighlightsEditor control={form.control} />
        <FaqEditor control={form.control} />
        <TestimonialsEditor control={form.control} />
        <SaveBar label={m.settings_save()} />
      </Form>
    </FormGuardProvider>
  );
}

/** One item of a list, with its number and the controls to move or remove it. */
function ItemCard(props: {
  children: ReactNode;
  count: number;
  index: number;
  label: string;
  onMove: (to: number) => void;
  onRemove: () => void;
}) {
  return (
    <li className="flex flex-col gap-4 rounded-xl border border-border/70 bg-background/60 p-4">
      <div className="flex items-center gap-2">
        <span className="flex size-6 items-center justify-center rounded-full bg-studio-soft text-xs font-semibold text-studio-ink tabular-nums">
          {props.index + 1}
        </span>
        <span className="text-sm font-medium">{props.label}</span>
        <span className="ml-auto flex gap-0.5">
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
      </div>
      {props.children}
    </li>
  );
}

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

function HighlightsEditor(props: { control: Control<WebsiteValues> }) {
  const list = useFieldArray({ control: props.control, name: "highlights" });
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
          <ItemCard
            count={list.fields.length}
            index={index}
            key={item.id}
            label={m.settings_highlight_item({ number: index + 1 })}
            onMove={(to) => {
              list.move(index, to);
            }}
            onRemove={() => {
              list.remove(index);
            }}
          >
            <BilingualField
              control={props.control}
              label={m.settings_highlight_title_label()}
              multiline={false}
              names={paths.highlightTitle(index)}
            />
            <BilingualField
              control={props.control}
              label={m.settings_highlight_body_label()}
              multiline
              names={paths.highlightBody(index)}
            />
          </ItemCard>
        ))}
      </ItemList>
    </SettingsSection>
  );
}

function FaqEditor(props: { control: Control<WebsiteValues> }) {
  const list = useFieldArray({ control: props.control, name: "faq" });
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
          <ItemCard
            count={list.fields.length}
            index={index}
            key={item.id}
            label={m.settings_faq_item({ number: index + 1 })}
            onMove={(to) => {
              list.move(index, to);
            }}
            onRemove={() => {
              list.remove(index);
            }}
          >
            <BilingualField
              control={props.control}
              label={m.settings_faq_question_label()}
              multiline={false}
              names={paths.faqQuestion(index)}
            />
            <BilingualField
              control={props.control}
              label={m.settings_faq_answer_label()}
              multiline
              names={paths.faqAnswer(index)}
            />
          </ItemCard>
        ))}
      </ItemList>
    </SettingsSection>
  );
}

function TestimonialsEditor(props: { control: Control<WebsiteValues> }) {
  const list = useFieldArray({ control: props.control, name: "testimonials" });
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
          <ItemCard
            count={list.fields.length}
            index={index}
            key={item.id}
            label={m.settings_testimonial_item({ number: index + 1 })}
            onMove={(to) => {
              list.move(index, to);
            }}
            onRemove={() => {
              list.remove(index);
            }}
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
            />
            <BilingualField
              control={props.control}
              label={m.settings_testimonial_context_label()}
              multiline={false}
              names={paths.testimonialContext(index)}
            />
          </ItemCard>
        ))}
      </ItemList>
    </SettingsSection>
  );
}
