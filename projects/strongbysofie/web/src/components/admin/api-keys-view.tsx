import type { api } from "@strongbysofie/backend/convex/_generated/api";
import type { Id } from "@strongbysofie/backend/convex/_generated/dataModel";
import { MCP_TOKEN_NAME_MAX, mcpTokenState } from "@strongbysofie/backend/src/mcpTokens";
import type {
  McpCallOutcome,
  McpTokenLifetime,
  McpTokenState,
} from "@strongbysofie/backend/src/mcpTokens";
import { Link } from "@tanstack/react-router";
import { AlertDialogContent } from "@workspace/ui-patterns/overlays";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@workspace/ui/components/alert-dialog";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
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
import { Spinner } from "@workspace/ui/components/spinner";
import type { FunctionReturnType } from "convex/server";
import type { ComponentProps } from "react";
import { useTransition } from "react";
import { useFormState, useWatch } from "react-hook-form";
import type { Control } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { EmptyState, PageHeader, TEXT_LINK } from "@/components/admin/admin-ui";
import { Form, SubmitButton, useStandardForm } from "@workspace/ui-patterns/form";
import { momentLabel } from "@/lib/admin-bookings";
import { mcpTokenProblem } from "@/lib/admin-errors";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** An admin's key as `mcpTokens.list` answers it: never the key itself. */
export type ApiKey = NonNullable<FunctionReturnType<typeof api.mcpTokens.list>>[number];

/** One call a key made, as `mcpTokens.recentCalls` answers it. */
export type ApiCall = NonNullable<FunctionReturnType<typeof api.mcpTokens.recentCalls>>[number];

/**
 * What `mcpTokens.create` answers: the key, this once.
 *
 * @internal Exported for tests.
 */
export type CreatedApiKey = FunctionReturnType<typeof api.mcpTokens.create>;

/** What the page can do with keys. */
export type ApiKeyActions = {
  onCreate: (input: { lifetimeDays: McpTokenLifetime; name: string }) => Promise<CreatedApiKey>;
  onRevoke: (id: Id<"mcpTokens">) => Promise<void>;
};

/** The lifetimes offered, as the select holds them; 90 days unless changed. */
const LIFETIMES = {
  "30": { days: 30, label: m.admin_api_lifetime_30 },
  "365": { days: 365, label: m.admin_api_lifetime_365 },
  "90": { days: 90, label: m.admin_api_lifetime_90 },
  never: { days: null, label: m.admin_api_lifetime_never },
} as const satisfies Record<string, { days: McpTokenLifetime; label: () => string }>;

type LifetimeChoice = keyof typeof LIFETIMES;

const LIFETIME_CHOICES = [
  "30",
  "90",
  "365",
  "never",
] as const satisfies ReadonlyArray<LifetimeChoice>;

/** The form's values. `revealed` is the key just made: shown until "Klar", never stored. */
type CreateKeyValues = {
  lifetime: LifetimeChoice;
  name: string;
  revealed: string;
};

/** What a valid form makes: what `mcpTokens.create` takes. */
type CreateKeyInput = Parameters<ApiKeyActions["onCreate"]>[0];

type CreateKeyControl = Control<CreateKeyValues, unknown, CreateKeyInput>;

function createKeySchema(): z.ZodType<CreateKeyInput, CreateKeyValues> {
  return z
    .object({
      lifetime: z.enum(LIFETIME_CHOICES),
      name: z
        .string()
        .trim()
        .min(1, m.admin_api_name_invalid())
        .max(MCP_TOKEN_NAME_MAX, m.admin_api_name_invalid()),
      revealed: z.string(),
    })
    .transform((values): CreateKeyInput => ({
      lifetimeDays: LIFETIMES[values.lifetime].days,
      name: values.name,
    }));
}

/**
 * The command that connects Claude Code to this server with `token`.
 *
 * @internal Exported for tests.
 */
export function claudeCodeCommand(opts: { endpoint: string; token: string }) {
  return `claude mcp add --transport http strongbysofie ${opts.endpoint} --header "Authorization: Bearer ${opts.token}"`;
}

function CommandBlock(props: { command: string }) {
  return (
    <pre className="overflow-x-auto rounded-md border border-border bg-background p-3 text-xs whitespace-pre-wrap break-all">
      <code>{props.command}</code>
    </pre>
  );
}

async function copyToClipboard(text: string) {
  await navigator.clipboard.writeText(text).then(
    () => {
      toast.success(m.admin_api_copied());
    },
    () => {
      toast.error(m.admin_api_copy_failed());
    },
  );
}

/** The key just made, shown once, with how to connect Claude Code with it. */
function RevealedKey(props: { control: CreateKeyControl; endpoint: string; onDone: () => void }) {
  const token = useWatch({ control: props.control, name: "revealed" });
  if (token === "") {
    return null;
  }
  return (
    <div
      className="space-y-4 rounded-lg border border-primary/60 bg-primary/10 p-4"
      data-revealed-key=""
      role="status"
    >
      <h3 className="font-display text-2xl uppercase">{m.admin_api_new_title()}</h3>
      <p>{m.admin_api_new_body()}</p>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          aria-label={m.admin_api_new_token_label()}
          className="h-11 min-w-0 flex-1 font-mono text-sm"
          onFocus={(event) => {
            event.currentTarget.select();
          }}
          readOnly
          value={token}
        />
        <Button
          className="h-11"
          onClick={() => {
            void copyToClipboard(token);
          }}
          type="button"
        >
          {m.admin_api_copy()}
        </Button>
      </div>
      <div className="space-y-2">
        <p className="font-semibold">{m.admin_api_command_title()}</p>
        <p className="text-sm text-muted-foreground">{m.admin_api_command_body()}</p>
        <CommandBlock command={claudeCodeCommand({ endpoint: props.endpoint, token })} />
      </div>
      <Button onClick={props.onDone} type="button" variant="outline">
        {m.admin_api_done()}
      </Button>
    </div>
  );
}

function CreateProblem(props: { control: CreateKeyControl }) {
  const formState = useFormState({ control: props.control });
  const message = formState.errors.root?.message;
  if (!message) {
    return null;
  }
  return (
    <p
      className="rounded-lg border border-destructive/60 bg-destructive/10 p-3 text-sm"
      role="alert"
    >
      {message}
    </p>
  );
}

/** "Skapa en nyckel": a name and how long it lasts; the key is then shown once. */
function CreateKeyForm(props: { endpoint: string; onCreate: ApiKeyActions["onCreate"] }) {
  const form = useStandardForm({
    defaultValues: { lifetime: "90", name: "", revealed: "" },
    schema: createKeySchema(),
    unsaved: "lose",
  });
  return (
    <section className="space-y-4 rounded-lg border border-border p-4 sm:p-6" data-create-key="">
      <h2 className="font-display text-2xl uppercase">{m.admin_api_create_title()}</h2>
      <Form
        confirm={null}
        form={form}
        handleSubmit={async (input) => {
          await props.onCreate(input).then(
            (created) => {
              form.reset({ lifetime: "90", name: "", revealed: created.token });
            },
            (error) => {
              const problem = mcpTokenProblem(error);
              if (problem === "NAME_INVALID") {
                form.setError("name", { message: m.admin_api_name_invalid(), type: problem });
                return;
              }
              form.setError("root", {
                message:
                  problem === "TOO_MANY_TOKENS"
                    ? m.admin_api_too_many()
                    : m.admin_api_create_failed(),
                type: problem ?? "unknown",
              });
            },
          );
        }}
      >
        <div className="grid gap-4 sm:grid-cols-[2fr_1fr_auto] sm:items-start">
          <FormField
            control={form.control}
            name="name"
            render={(field) => (
              <FormItem>
                <FormLabel>{m.admin_api_name()}</FormLabel>
                <FormControl>
                  <Input
                    autoComplete="off"
                    className="h-11 text-base md:text-base"
                    {...field.field}
                  />
                </FormControl>
                <FormDescription>{m.admin_api_name_hint()}</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="lifetime"
            render={(field) => (
              <FormItem>
                <FormLabel>{m.admin_api_lifetime()}</FormLabel>
                <FormControl>
                  <NativeSelect
                    className="w-full [&_select]:h-11 [&_select]:text-base"
                    {...field.field}
                  >
                    {LIFETIME_CHOICES.map((choice) => (
                      <NativeSelectOption key={choice} value={choice}>
                        {LIFETIMES[choice].label()}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <SubmitButton className="h-11 sm:mt-6">{m.admin_api_create()}</SubmitButton>
        </div>
        <div className="mt-3 empty:hidden">
          <CreateProblem control={form.control} />
        </div>
      </Form>
      <RevealedKey
        control={form.control}
        endpoint={props.endpoint}
        onDone={() => {
          form.setValue("revealed", "");
        }}
      />
    </section>
  );
}

/** How to connect, with this deployment's address (local and previews only). */
function ConnectGuide(props: { endpoint: string }) {
  return (
    <section
      className="space-y-3 rounded-lg border border-dashed border-border p-4 sm:p-6"
      data-connect-guide=""
    >
      <h2 className="font-display text-2xl uppercase">{m.admin_api_connect_title()}</h2>
      <p className="text-muted-foreground">{m.admin_api_connect_body()}</p>
      <CommandBlock
        command={claudeCodeCommand({
          endpoint: props.endpoint,
          token: m.admin_api_connect_placeholder(),
        })}
      />
    </section>
  );
}

const stateVariants = {
  active: "default",
  expired: "outline",
  revoked: "outline",
} as const satisfies Record<McpTokenState, ComponentProps<typeof Badge>["variant"]>;

const stateLabels = {
  active: m.admin_api_state_active,
  expired: m.admin_api_state_expired,
  revoked: m.admin_api_state_revoked,
} as const satisfies Record<McpTokenState, () => string>;

function RevokeButton(props: { apiKey: ApiKey; onRevoke: ApiKeyActions["onRevoke"] }) {
  const [revoking, startRevoke] = useTransition();
  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button size="sm" type="button" variant="outline" />}>
        {m.admin_api_revoke()}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {m.admin_api_revoke_title({ name: props.apiKey.name })}
          </AlertDialogTitle>
          <AlertDialogDescription>{m.admin_api_revoke_description()}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{m.admin_api_revoke_keep()}</AlertDialogCancel>
          <AlertDialogAction
            aria-busy={revoking}
            disabled={revoking}
            onClick={() => {
              startRevoke(async () => {
                await props.onRevoke(props.apiKey.id).then(
                  () => {
                    toast.success(m.admin_api_revoked());
                  },
                  () => {
                    toast.error(m.admin_api_revoke_failed());
                  },
                );
              });
            }}
            variant="destructive"
          >
            {revoking ? <Spinner className="size-4" /> : null}
            {m.admin_api_revoke_confirm()}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** When a key stops (or stopped) working, as one line. */
function expiryLine(opts: { apiKey: ApiKey; locale: Locale; state: McpTokenState }) {
  const apiKey = opts.apiKey;
  if (apiKey.revokedAt !== null) {
    return m.admin_api_revoked_on({ when: momentLabel(apiKey.revokedAt, opts.locale) });
  }
  if (apiKey.expiresAt === null) {
    return m.admin_api_never_expires();
  }
  const when = momentLabel(apiKey.expiresAt, opts.locale);
  return opts.state === "expired"
    ? m.admin_api_expired_on({ when })
    : m.admin_api_expires({ when });
}

function ApiKeyItem(props: {
  actions: ApiKeyActions;
  apiKey: ApiKey;
  locale: Locale;
  now: number;
}) {
  const apiKey = props.apiKey;
  const state = mcpTokenState({ now: props.now, token: apiKey });
  return (
    <li
      className="flex flex-wrap items-start justify-between gap-3 p-4"
      data-api-key={apiKey.prefix}
    >
      <div className="min-w-0 space-y-1">
        <p className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{apiKey.name}</span>
          <Badge variant={stateVariants[state]}>{stateLabels[state]()}</Badge>
        </p>
        <p className="font-mono text-sm text-muted-foreground">{`${apiKey.prefix}…`}</p>
        <p className="text-sm text-muted-foreground">
          <span className="whitespace-nowrap">
            {m.admin_api_created({ when: momentLabel(apiKey.createdAt, props.locale) })}
          </span>
          {" · "}
          <span className="whitespace-nowrap">
            {apiKey.lastUsedAt === null
              ? m.admin_api_never_used()
              : m.admin_api_last_used({ when: momentLabel(apiKey.lastUsedAt, props.locale) })}
          </span>
          {" · "}
          <span className="whitespace-nowrap">
            {expiryLine({ apiKey, locale: props.locale, state })}
          </span>
        </p>
      </div>
      {state === "active" ? (
        <RevokeButton apiKey={apiKey} onRevoke={props.actions.onRevoke} />
      ) : null}
    </li>
  );
}

const outcomeVariants = {
  invalid_arguments: "destructive",
  not_found: "outline",
  ok: "secondary",
  rejected: "destructive",
} as const satisfies Record<McpCallOutcome, ComponentProps<typeof Badge>["variant"]>;

const outcomeLabels = {
  invalid_arguments: m.admin_api_call_outcome_invalid_arguments,
  not_found: m.admin_api_call_outcome_not_found,
  ok: m.admin_api_call_outcome_ok,
  rejected: m.admin_api_call_outcome_rejected,
} as const satisfies Record<McpCallOutcome, () => string>;

function CallCourses(props: { call: ApiCall }) {
  const call = props.call;
  if (call.courseCount === 0) {
    return null;
  }
  const more = call.courseCount - call.courses.length;
  return (
    <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
      {call.courses.map((course) =>
        course.title === null ? (
          <span className="text-muted-foreground" key={course.id}>
            {m.admin_api_call_deleted_course()}
          </span>
        ) : (
          <Link
            className={TEXT_LINK}
            key={course.id}
            params={{ courseId: course.id }}
            to="/admin/courses/$courseId"
          >
            {course.title}
          </Link>
        ),
      )}
      {more > 0 ? (
        <span className="text-muted-foreground">
          {m.admin_api_call_more_courses({ count: more })}
        </span>
      ) : null}
    </p>
  );
}

function CallItem(props: { call: ApiCall; locale: Locale }) {
  const call = props.call;
  return (
    <li className="space-y-1 p-4" data-api-call={call.tool}>
      <p className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-sm font-semibold">{call.tool}</span>
        <Badge variant={outcomeVariants[call.outcome]}>{outcomeLabels[call.outcome]()}</Badge>
        <span className="text-sm whitespace-nowrap text-muted-foreground">
          {momentLabel(call.at, props.locale)}
        </span>
        <span className="text-sm text-muted-foreground">
          {m.admin_api_call_token({ name: call.token.name })}
        </span>
      </p>
      <CallCourses call={call} />
      {call.problems.length > 0 ? (
        <p className="font-mono text-xs text-muted-foreground">{call.problems.join(", ")}</p>
      ) : null}
    </li>
  );
}

/**
 * "API-nycklar": an admin's personal access tokens for the MCP server
 * (`/api/mcp`), which let an AI agent manage the courses as them. Make one
 * (shown once, with the command that connects Claude Code), see when each
 * was used and when it expires, revoke one, and read what the keys did
 * ("Senaste API-anrop").
 *
 * @internal Exported for tests.
 */
export function ApiKeysView(props: {
  actions: ApiKeyActions;
  calls: ReadonlyArray<ApiCall>;
  /** Show how to connect, with this deployment's address: local and previews (`hasDemoLogin`). */
  connectGuide: boolean;
  /** This deployment's MCP server, e.g. `https://strongbysofie.se/api/mcp`. */
  endpoint: string;
  keys: ReadonlyArray<ApiKey>;
  locale: Locale;
  /** When the page was drawn (ms), to tell which keys have expired. */
  now: number;
}) {
  return (
    <section className="max-w-3xl space-y-8">
      <PageHeader actions={null} intro={m.admin_api_intro()} title={m.admin_api_title()} />
      <p className="text-sm">
        <span className="font-semibold">{m.admin_api_endpoint()}</span>{" "}
        <code className="break-all">{props.endpoint}</code>
      </p>
      {props.connectGuide ? <ConnectGuide endpoint={props.endpoint} /> : null}
      <CreateKeyForm endpoint={props.endpoint} onCreate={props.actions.onCreate} />
      <section className="space-y-3">
        <h2 className="font-display text-2xl uppercase">{m.admin_api_tokens_title()}</h2>
        {props.keys.length === 0 ? (
          <EmptyState
            body={m.admin_api_tokens_empty_body()}
            title={m.admin_api_tokens_empty_title()}
          >
            {null}
          </EmptyState>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border">
            {props.keys.map((apiKey) => (
              <ApiKeyItem
                actions={props.actions}
                apiKey={apiKey}
                key={apiKey.id}
                locale={props.locale}
                now={props.now}
              />
            ))}
          </ul>
        )}
      </section>
      <section className="space-y-3" data-api-calls="">
        <h2 className="font-display text-2xl uppercase">{m.admin_api_calls_title()}</h2>
        <p className="text-muted-foreground">{m.admin_api_calls_intro()}</p>
        {props.calls.length === 0 ? (
          <p className="text-muted-foreground">{m.admin_api_calls_empty()}</p>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border">
            {props.calls.map((call) => (
              <CallItem call={call} key={call.id} locale={props.locale} />
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}
