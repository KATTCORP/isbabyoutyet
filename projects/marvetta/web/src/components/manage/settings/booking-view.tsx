import { AlertDialogContent } from "@workspace/ui-patterns/overlays";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@workspace/ui/components/alert-dialog";
import { Button } from "@workspace/ui/components/button";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import { Input } from "@workspace/ui/components/input";
import { Spinner } from "@workspace/ui/components/spinner";
import { cn } from "cn";
import { CirclePauseIcon, CirclePlayIcon, EyeIcon, EyeOffIcon } from "lucide-react";
import { useWatch } from "react-hook-form";
import { z } from "zod";

import { Form, FormGuardProvider, useFormGuard, useZodForm } from "@/components/Form";
import { SaveBar, SettingsSection, settingsInput } from "@/components/manage/settings/settings-ui";
import type { SettingsInput, StudioSettings } from "@/components/manage/settings/settings-ui";
import { m } from "@/paraglide/messages";

const MAX_WINDOW_HOURS = 14 * 24;
const PRESETS = [0, 12, 24, 48];

function windowSchema() {
  return z.object({
    hours: z
      .string()
      .trim()
      .regex(/^\d+$/, m.settings_window_invalid())
      .transform(Number)
      .refine((hours) => hours <= MAX_WINDOW_HOURS, m.settings_window_invalid()),
  });
}

function windowSummary(typed: string): string {
  const hours = Number(typed);
  if (!/^\d+$/.test(typed.trim()) || hours > MAX_WINDOW_HOURS) {
    return m.settings_window_invalid();
  }
  return hours === 0 ? m.settings_window_summary_zero() : m.settings_window_summary({ hours });
}

/**
 * Settings → Booking: whether the public page is live while Marvetta is in
 * early access, how late clients may cancel themselves, and pausing booking
 * (the page stays up) or opening it again.
 *
 * @internal
 */
export function BookingView(props: {
  changingLive: boolean;
  changingState: boolean;
  onSave: (settings: SettingsInput) => Promise<void>;
  onSetBookingState: (state: "open" | "paused") => void;
  onSetLive: (live: boolean) => void;
  settings: StudioSettings;
}) {
  const studio = props.settings.studio;
  const paused = studio.bookingState === "paused";
  const guard = useFormGuard(null);
  const form = useZodForm({
    defaultValues: { hours: String(studio.cancellationWindowHours) },
    schema: windowSchema(),
  });
  const typed = useWatch({ control: form.control, name: "hours" });

  return (
    <div className="flex flex-col">
      <SettingsSection description={m.settings_live_description()} title={m.settings_live_title()}>
        <div
          className={cn(
            "flex flex-col gap-4 rounded-xl px-5 py-4 sm:flex-row sm:items-center sm:justify-between",
            studio.live ? "bg-studio-soft text-studio-ink" : "bg-muted/60",
          )}
        >
          <div className="flex items-start gap-3">
            {studio.live ? (
              <EyeIcon className="mt-0.5 size-5 shrink-0" />
            ) : (
              <EyeOffIcon className="mt-0.5 size-5 shrink-0 opacity-70" />
            )}
            <div className="flex flex-col gap-0.5">
              <p className="font-semibold">
                {studio.live ? m.settings_live_on() : m.settings_live_off()}
              </p>
              <p className="text-sm opacity-80">
                {studio.live ? m.settings_live_on_body() : m.settings_live_off_body()}
              </p>
            </div>
          </div>
          <Button
            aria-busy={props.changingLive}
            className="shrink-0 self-start sm:self-auto"
            disabled={props.changingLive}
            onClick={() => {
              props.onSetLive(!studio.live);
            }}
            type="button"
            variant={studio.live ? "outline" : "default"}
          >
            {props.changingLive ? <Spinner className="size-4" /> : null}
            {studio.live ? m.settings_live_hide() : m.settings_live_make_live()}
          </Button>
        </div>
      </SettingsSection>

      <SettingsSection
        description={m.settings_booking_description()}
        title={m.settings_booking_title()}
      >
        <div
          className={cn(
            "flex flex-col gap-4 rounded-xl px-5 py-4 sm:flex-row sm:items-center sm:justify-between",
            paused
              ? "bg-amber-50 text-amber-950 dark:bg-amber-500/10 dark:text-amber-100"
              : "bg-studio-soft text-studio-ink",
          )}
        >
          <div className="flex items-start gap-3">
            {paused ? (
              <CirclePauseIcon className="mt-0.5 size-5 shrink-0 text-amber-600" />
            ) : (
              <CirclePlayIcon className="mt-0.5 size-5 shrink-0" />
            )}
            <div className="flex flex-col gap-0.5">
              <p className="font-semibold">
                {paused ? m.settings_booking_paused() : m.settings_booking_open()}
              </p>
              <p className="text-sm opacity-80">
                {paused ? m.settings_booking_paused_body() : m.settings_booking_open_body()}
              </p>
            </div>
          </div>
          {paused ? (
            <Button
              aria-busy={props.changingState}
              className="shrink-0 self-start sm:self-auto"
              disabled={props.changingState}
              onClick={() => {
                props.onSetBookingState("open");
              }}
              type="button"
            >
              {props.changingState ? <Spinner className="size-4" /> : null}
              {m.settings_booking_resume()}
            </Button>
          ) : (
            <AlertDialog>
              <AlertDialogTrigger
                render={
                  <Button
                    aria-busy={props.changingState}
                    className="shrink-0 self-start bg-background/70 sm:self-auto"
                    disabled={props.changingState}
                    type="button"
                    variant="outline"
                  />
                }
              >
                {props.changingState ? <Spinner className="size-4" /> : null}
                {m.settings_booking_pause()}
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{m.settings_booking_pause_confirm_title()}</AlertDialogTitle>
                  <AlertDialogDescription>
                    {m.settings_booking_pause_confirm_body()}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{m.settings_booking_cancel()}</AlertDialogCancel>
                  {/* A close button, so the dialog shuts as the pause starts. */}
                  <AlertDialogCancel
                    onClick={() => {
                      props.onSetBookingState("paused");
                    }}
                    variant="default"
                  >
                    {m.settings_booking_pause()}
                  </AlertDialogCancel>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </SettingsSection>

      <FormGuardProvider guard={guard}>
        <Form
          form={form}
          handleSubmit={async (values) => {
            await props.onSave({ ...settingsInput(studio), cancellationWindowHours: values.hours });
            form.reset({ hours: String(values.hours) });
          }}
        >
          <SettingsSection
            description={m.settings_window_description()}
            title={m.settings_window_title()}
          >
            <FormField
              control={form.control}
              name="hours"
              render={(field) => (
                <FormItem>
                  <FormLabel>{m.settings_window_label()}</FormLabel>
                  <div className="flex flex-wrap items-center gap-2">
                    <FormControl>
                      <Input className="w-24 tabular-nums" inputMode="numeric" {...field.field} />
                    </FormControl>
                    <div className="flex flex-wrap gap-1.5">
                      {PRESETS.map((hours) => (
                        <Button
                          aria-pressed={typed.trim() === String(hours)}
                          className="aria-pressed:border-studio aria-pressed:bg-studio-soft aria-pressed:text-studio-ink"
                          key={hours}
                          onClick={() => {
                            form.setValue("hours", String(hours), {
                              shouldDirty: true,
                              shouldValidate: true,
                            });
                          }}
                          size="sm"
                          type="button"
                          variant="outline"
                        >
                          {m.settings_window_hours({ hours })}
                        </Button>
                      ))}
                    </div>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />
            <p className="rounded-xl bg-muted/50 px-4 py-3 text-sm">{windowSummary(typed)}</p>
          </SettingsSection>
          <SaveBar label={m.settings_save()} />
        </Form>
      </FormGuardProvider>
    </div>
  );
}
