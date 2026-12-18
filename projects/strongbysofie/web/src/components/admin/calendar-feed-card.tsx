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
import { Button, buttonVariants } from "@workspace/ui/components/button";
import { Input } from "@workspace/ui/components/input";
import { Spinner } from "@workspace/ui/components/spinner";
import { useRef, useTransition } from "react";
import type { ComponentProps } from "react";
import { toast } from "sonner";

import type { AdminCalendarLinks } from "@/lib/admin-calendar";
import { m } from "@/paraglide/messages";

/** Each calendar app and how to subscribe in it. */
const HOW_TO = [
  { body: m.admin_calendar_howto_iphone, title: m.admin_calendar_howto_iphone_title },
  { body: m.admin_calendar_howto_google, title: m.admin_calendar_howto_google_title },
  { body: m.admin_calendar_howto_mac, title: m.admin_calendar_howto_mac_title },
  { body: m.admin_calendar_howto_outlook, title: m.admin_calendar_howto_outlook_title },
] as const satisfies ReadonlyArray<{ body: () => string; title: () => string }>;

/** A press that makes a new address, and whether it is on its way. */
type Rotate = { rotate: () => void; rotating: boolean };

/** What a new address is made with, and what to do once it is. */
type RotateOptions = {
  onRotate: () => Promise<void>;
  /** Called after a new address is made, e.g. to close the confirmation. */
  onRotated: () => void;
  success: () => string;
};

/** A new address (the first, or one replacing the old), with a toast either way. */
function useRotate(opts: RotateOptions): Rotate {
  const [rotating, startRotate] = useTransition();
  const rotate = () => {
    startRotate(async () => {
      await opts.onRotate().then(
        () => {
          toast.success(opts.success());
          opts.onRotated();
        },
        () => {
          toast.error(m.admin_calendar_failed());
        },
      );
    });
  };
  return { rotate, rotating };
}

/** What the dialog can be told imperatively, e.g. `close()`. */
type DialogActions = NonNullable<
  NonNullable<ComponentProps<typeof AlertDialog>["actionsRef"]>["current"]
>;

/**
 * "Byt länk": asks first, since every calendar on the old address stops
 * getting classes. The confirmation stays open (busy) until the new address
 * is made, then closes, so a second press can't replace it again.
 */
function RotateButton(props: { onRotate: () => Promise<void> }) {
  const dialog = useRef<DialogActions>(null);
  const { rotate, rotating } = useRotate({
    onRotate: props.onRotate,
    onRotated: () => {
      dialog.current?.close();
    },
    success: m.admin_calendar_rotated,
  });
  return (
    <AlertDialog actionsRef={dialog}>
      <AlertDialogTrigger render={<Button size="sm" type="button" variant="outline" />}>
        {m.admin_calendar_rotate()}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{m.admin_calendar_rotate_title()}</AlertDialogTitle>
          <AlertDialogDescription>{m.admin_calendar_rotate_body()}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{m.admin_calendar_rotate_cancel()}</AlertDialogCancel>
          <AlertDialogAction
            aria-busy={rotating}
            disabled={rotating}
            onClick={rotate}
            variant="destructive"
          >
            {rotating ? <Spinner className="size-4" /> : null}
            {m.admin_calendar_rotate()}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function CreateButton(props: { onRotate: () => Promise<void> }) {
  const { rotate, rotating } = useRotate({
    onRotate: props.onRotate,
    onRotated: () => {},
    success: m.admin_calendar_created,
  });
  return (
    <Button aria-busy={rotating} disabled={rotating} onClick={rotate} type="button">
      {rotating ? <Spinner className="size-4" /> : null}
      {m.admin_calendar_create()}
    </Button>
  );
}

/** The address, ways to open it, and how to subscribe in each calendar app. */
function FeedLinks(props: { links: AdminCalendarLinks; onRotate: () => Promise<void> }) {
  const links = props.links;
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          aria-label={m.admin_calendar_link_label()}
          className="h-11 min-w-0 flex-1 font-mono text-sm"
          onFocus={(event) => {
            event.currentTarget.select();
          }}
          readOnly
          value={links.https}
        />
        <Button
          className="h-11"
          onClick={() => {
            void navigator.clipboard.writeText(links.https).then(
              () => {
                toast.success(m.admin_calendar_copied());
              },
              () => {
                toast.error(m.admin_calendar_copy_failed());
              },
            );
          }}
          type="button"
        >
          {m.admin_calendar_copy()}
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <a className={buttonVariants({ variant: "outline" })} href={links.webcal}>
          {m.admin_calendar_open()}
        </a>
        <a
          className={buttonVariants({ variant: "outline" })}
          href={links.google}
          rel="noreferrer"
          target="_blank"
        >
          {m.admin_calendar_open_google()}
        </a>
      </div>
      <p className="text-sm text-muted-foreground">{m.admin_calendar_secret()}</p>
      <div className="space-y-3">
        <h3 className="font-semibold">{m.admin_calendar_howto_title()}</h3>
        <p className="text-sm">{m.admin_calendar_subscribe()}</p>
        <dl className="space-y-3 text-sm">
          {HOW_TO.map((app) => (
            <div key={app.title()}>
              <dt className="font-semibold">{app.title()}</dt>
              <dd className="text-muted-foreground">{app.body()}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm" role="note">
          {m.admin_calendar_refresh()}
        </p>
      </div>
      <RotateButton onRotate={props.onRotate} />
    </>
  );
}

/**
 * "Kalender" at `/admin/settings`: the address of Sofie's calendar of every
 * class (`/calendar/admin/<token>.ics`), or a button to make it.
 */
export function CalendarFeedCard(props: {
  /** `null` until an admin has made the address. */
  links: AdminCalendarLinks | null;
  /** Makes a new address, replacing the old one. */
  onRotate: () => Promise<void>;
}) {
  return (
    <section
      className="max-w-2xl space-y-4 rounded-lg border border-border p-4 sm:p-6"
      data-calendar-feed=""
      id="kalender"
    >
      <h2 className="font-display text-2xl uppercase">{m.admin_calendar_title()}</h2>
      <p className="text-muted-foreground">{m.admin_calendar_intro()}</p>
      {props.links === null ? (
        <>
          <p>{m.admin_calendar_none()}</p>
          <CreateButton onRotate={props.onRotate} />
        </>
      ) : (
        <FeedLinks links={props.links} onRotate={props.onRotate} />
      )}
    </section>
  );
}
