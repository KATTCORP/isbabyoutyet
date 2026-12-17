import type { Id } from "@strongbysofie/backend/convex/_generated/dataModel";
import type { CourseVenue } from "@strongbysofie/backend/src/courses";
import { Link } from "@tanstack/react-router";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@workspace/ui/components/alert-dialog";
import { Badge } from "@workspace/ui/components/badge";
import { Button, buttonVariants } from "@workspace/ui/components/button";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import { Input } from "@workspace/ui/components/input";
import { Spinner } from "@workspace/ui/components/spinner";
import { useTransition } from "react";
import type { Control } from "react-hook-form";
import { useFormState } from "react-hook-form";
import { z } from "zod";

import { EmptyState, PageHeader } from "@/components/admin/admin-ui";
import { Form, SubmitButton, useZodForm } from "@/components/Form";
import { venueProblems } from "@/lib/admin-errors";
import {
  VENUE_PROBLEM_FIELDS,
  venueDeleteBlocker,
  venueFormIssues,
  venueFormValues,
} from "@/lib/venues";
import type { AdminVenue, VenueFormValues } from "@/lib/venues";
import { m } from "@/paraglide/messages";

/** Deletes a venue after a confirmation; busy until the delete settles. */
function DeleteVenueButton(props: { name: string; onDelete: () => Promise<void> }) {
  const [deleting, startDelete] = useTransition();
  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button size="sm" type="button" variant="destructive" />}>
        {m.admin_venues_delete()}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{m.admin_venues_delete_title({ name: props.name })}</AlertDialogTitle>
          <AlertDialogDescription>{m.admin_venues_delete_description()}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{m.admin_venues_delete_keep()}</AlertDialogCancel>
          <AlertDialogAction
            aria-busy={deleting}
            disabled={deleting}
            onClick={() => {
              startDelete(async () => {
                await props.onDelete();
              });
            }}
            variant="destructive"
          >
            {deleting ? <Spinner className="size-4" /> : null}
            {m.admin_delete_confirm()}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Makes a venue the one new courses get; busy until it settles. */
function MakeDefaultButton(props: { onMakeDefault: () => Promise<void> }) {
  const [saving, startSave] = useTransition();
  return (
    <Button
      aria-busy={saving}
      disabled={saving}
      onClick={() => {
        startSave(async () => {
          await props.onMakeDefault();
        });
      }}
      size="sm"
      type="button"
      variant="secondary"
    >
      {saving ? <Spinner className="size-4" /> : null}
      {m.admin_venues_make_default()}
    </Button>
  );
}

/** What a venue row can do: the handlers the route wires to Convex. */
export type VenueActions = {
  onDelete: (id: Id<"venues">) => Promise<void>;
  onMakeDefault: (id: Id<"venues">) => Promise<void>;
};

function VenueCard(props: { actions: VenueActions; venue: AdminVenue }) {
  const venue = props.venue;
  const blocker = venueDeleteBlocker(venue);
  return (
    <li className="space-y-3 rounded-lg border border-border p-4 sm:p-5" data-venue={venue._id}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="flex flex-wrap items-center gap-2 text-lg font-semibold">
            {venue.name}
            {venue.isDefault ? <Badge>{m.admin_venues_default()}</Badge> : null}
          </h2>
          <p>{m.admin_course_venue_address_line({ address: venue.address, city: venue.city })}</p>
          <p className="text-sm text-muted-foreground">
            {m.admin_venues_courses({ count: venue.courses })}
            {venue.isDefault ? ` · ${m.admin_venues_default_hint()}` : null}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            className={buttonVariants({ size: "sm", variant: "outline" })}
            params={{ venueId: venue._id }}
            to="/admin/venues/$venueId"
          >
            {m.admin_venues_edit()}
          </Link>
          {venue.isDefault ? null : (
            <MakeDefaultButton
              onMakeDefault={async () => {
                await props.actions.onMakeDefault(venue._id);
              }}
            />
          )}
          {blocker === null ? (
            <DeleteVenueButton
              name={venue.name}
              onDelete={async () => {
                await props.actions.onDelete(venue._id);
              }}
            />
          ) : null}
        </div>
      </div>
      {blocker === null || venue.isDefault ? null : (
        <p className="text-sm text-muted-foreground" data-delete-blocked="">
          {blocker}
        </p>
      )}
    </li>
  );
}

/**
 * "Platser": every venue, the default first, with how many courses are at
 * each. A venue is edited on its own page; one with courses, or the
 * default, can't be deleted, and the card says why instead of offering it.
 *
 * @internal Exported for tests.
 */
export function VenuesView(props: { actions: VenueActions; venues: ReadonlyArray<AdminVenue> }) {
  const newVenue = (
    <Link className={buttonVariants({})} to="/admin/venues/new">
      {m.admin_venues_new()}
    </Link>
  );
  return (
    <section className="space-y-6">
      <PageHeader
        actions={props.venues.length === 0 ? null : newVenue}
        intro={m.admin_venues_intro()}
        title={m.admin_venues_title()}
      />
      {props.venues.length === 0 ? (
        <EmptyState body={m.admin_venues_empty_body()} title={m.admin_venues_empty_title()}>
          {newVenue}
        </EmptyState>
      ) : (
        <ul className="space-y-3">
          {props.venues.map((venue) => (
            <VenueCard actions={props.actions} key={venue._id} venue={venue} />
          ))}
        </ul>
      )}
    </section>
  );
}

type VenueFormControl = Control<VenueFormValues, unknown, CourseVenue>;

/** The backend's own rules (`venueProblems`), each on its input. */
function venueFormSchema(): z.ZodType<CourseVenue, VenueFormValues> {
  return z.custom<VenueFormValues>().transform((values, ctx): CourseVenue => {
    const issues = venueFormIssues(values);
    for (const issue of issues) {
      ctx.addIssue({ code: "custom", message: issue.message, path: [issue.field] });
    }
    return issues.length > 0 ? z.NEVER : values;
  });
}

function VenueTextField(props: {
  autoComplete: string;
  control: VenueFormControl;
  label: string;
  name: keyof VenueFormValues;
}) {
  return (
    <FormField
      control={props.control}
      name={props.name}
      render={(field) => (
        <FormItem>
          <FormLabel>{props.label}</FormLabel>
          <FormControl>
            <Input
              autoComplete={props.autoComplete}
              className="h-11 text-base md:text-base"
              {...field.field}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

function SaveProblem(props: { control: VenueFormControl }) {
  const formState = useFormState({ control: props.control });
  const message = formState.errors.root?.message;
  if (!message) {
    return null;
  }
  return (
    <p
      className="rounded-lg border border-destructive/60 bg-destructive/10 p-4 text-sm"
      role="alert"
    >
      {message}
    </p>
  );
}

/**
 * Add or edit a venue: its name, street address and city. Editing one says
 * how many courses follow the change. What the backend still refuses lands
 * on the input it is about.
 *
 * @internal Exported for tests.
 */
export function VenueFormView(props: {
  /** How many live courses are at it: every one follows an edit. `0` for a new venue. */
  courseCount: number;
  onSave: (venue: CourseVenue) => Promise<void>;
  submitLabel: string;
  title: string;
  /** The venue to edit, or `null` for a new one. */
  venue: CourseVenue | null;
}) {
  const form = useZodForm({
    defaultValues: venueFormValues(props.venue),
    schema: venueFormSchema(),
  });
  const control = form.control;
  return (
    <section className="max-w-2xl space-y-6">
      <PageHeader actions={null} intro={null} title={props.title} />
      {props.courseCount > 0 ? (
        <p className="rounded-lg border border-primary/60 bg-primary/10 p-4" role="note">
          {m.admin_venue_edit_courses({ count: props.courseCount })}
        </p>
      ) : null}
      <Form
        form={form}
        handleSubmit={async (venue) => {
          await props.onSave(venue).catch((error) => {
            const problems = error instanceof Error ? venueProblems(error) : null;
            if (problems === null) {
              form.setError("root", { message: m.admin_venue_save_failed(), type: "server" });
              return;
            }
            for (const [index, problem] of problems.entries()) {
              const where = VENUE_PROBLEM_FIELDS[problem];
              form.setError(
                where.field,
                { message: where.message(), type: "server" },
                { shouldFocus: index === 0 },
              );
            }
          });
        }}
      >
        <div className="space-y-5">
          <VenueTextField
            autoComplete="organization"
            control={control}
            label={m.admin_course_venue_name()}
            name="name"
          />
          <VenueTextField
            autoComplete="street-address"
            control={control}
            label={m.admin_course_venue_address()}
            name="address"
          />
          <VenueTextField
            autoComplete="address-level2"
            control={control}
            label={m.admin_course_venue_city()}
            name="city"
          />
          <SaveProblem control={control} />
          <div className="flex flex-wrap items-center gap-3">
            <SubmitButton className="h-12 px-8 text-base" size="lg">
              {props.submitLabel}
            </SubmitButton>
            <Link
              className={buttonVariants({ className: "h-12", size: "lg", variant: "ghost" })}
              to="/admin/venues"
            >
              {m.admin_cancel()}
            </Link>
          </div>
        </div>
      </Form>
    </section>
  );
}
