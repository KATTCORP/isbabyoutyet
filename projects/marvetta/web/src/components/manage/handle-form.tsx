import type { FunctionReturnType } from "convex/server";
import type { api } from "@marvetta/backend/convex/_generated/api";
import { HANDLE_MAX_LENGTH } from "@marvetta/backend/src/handles";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { Spinner } from "@workspace/ui/components/spinner";
import { cn } from "cn";
import { CircleCheckIcon, CircleAlertIcon } from "lucide-react";
import { useWatch } from "react-hook-form";
import { z } from "zod";

import { Form, SubmitButton, useZodForm } from "@/components/Form";
import { siteHost, studioPageAddress } from "@/lib/site";
import { m } from "@/paraglide/messages";

export type HandleCheck = FunctionReturnType<typeof api.studios.checkHandle>;
type HandleProblem = Extract<HandleCheck, { available: false }>["problem"];

const problems = {
  characters: m.handle_problem_characters,
  hyphens: m.handle_problem_hyphens,
  length: m.handle_problem_length,
  placeholder: m.handle_problem_placeholder,
  reserved: m.handle_problem_reserved,
  taken: m.handle_problem_taken,
} satisfies Record<HandleProblem, () => string>;

/** What the backend compares: trimmed and lowercased. */
function normalizeHandle(value: string): string {
  return value.trim().toLowerCase();
}

const handleSchema = z.object({ handle: z.string() });

export type HandleFormProps = {
  /** The availability of `checkedHandle`, from the route's loader. */
  check: HandleCheck;
  /** The handle `check` is for (the URL's `?handle=`). */
  checkedHandle: string;
  /** The studio's handle now, or null before one is claimed. */
  current: string | null;
  /** The coach typed: put it in the URL so the loader checks it. */
  onChange: (handle: string) => void;
  onSubmit: (handle: string) => Promise<void>;
  submitLabel: string;
};

/**
 * A handle field with a live availability line: the route keeps the typed
 * handle in its URL and its loader asks `studios.checkHandle`, so the line
 * shows the backend's answer for exactly what is in the box. Submitting
 * claims it (or renames the studio to it).
 *
 * @internal
 */
export function HandleForm(props: HandleFormProps) {
  const form = useZodForm({
    defaultValues: { handle: props.checkedHandle || (props.current ?? "") },
    schema: handleSchema,
  });
  const typed = useWatch({ control: form.control, name: "handle" });
  const normalized = normalizeHandle(typed);
  const pending = normalized !== normalizeHandle(props.checkedHandle);
  const unchanged = normalized === props.current;
  const available = !pending && !unchanged && props.check.available;

  return (
    <Form
      form={form}
      handleSubmit={async (values) => {
        await props.onSubmit(normalizeHandle(values.handle));
      }}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${form.id}-handle`}>{m.handle_label()}</Label>
        <div className="flex items-center overflow-hidden rounded-lg border border-input bg-background focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/30">
          <span className="border-r border-input bg-muted/60 px-3 py-2 text-sm text-muted-foreground select-none">
            {siteHost}/
          </span>
          <Input
            autoCapitalize="none"
            autoComplete="off"
            className="border-0 shadow-none focus-visible:ring-0"
            id={`${form.id}-handle`}
            maxLength={HANDLE_MAX_LENGTH + 5}
            spellCheck={false}
            {...form.register("handle", {
              onChange: (event) => {
                props.onChange(normalizeHandle(event.target.value));
              },
            })}
          />
        </div>
        <p
          aria-live="polite"
          className={cn(
            "flex min-h-5 items-center gap-1.5 text-sm",
            available ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground",
            !pending && !unchanged && !props.check.available && normalized && "text-destructive",
          )}
        >
          <HandleStatus
            check={props.check}
            normalized={normalized}
            pending={pending}
            unchanged={unchanged}
          />
        </p>
      </div>
      <SubmitButton className="mt-4" disabled={!available}>
        {props.submitLabel}
      </SubmitButton>
    </Form>
  );
}

function HandleStatus(props: {
  check: HandleCheck;
  normalized: string;
  pending: boolean;
  unchanged: boolean;
}) {
  if (!props.normalized) {
    return <>{m.handle_hint()}</>;
  }
  if (props.unchanged) {
    return <>{m.handle_current()}</>;
  }
  if (props.pending) {
    return (
      <>
        <Spinner className="size-3.5" />
        {m.handle_checking()}
      </>
    );
  }
  if (props.check.available) {
    return (
      <>
        <CircleCheckIcon className="size-4" />
        {m.handle_available({ address: studioPageAddress(props.check.handle) })}
      </>
    );
  }
  return (
    <>
      <CircleAlertIcon className="size-4" />
      {problems[props.check.problem]()}
    </>
  );
}
