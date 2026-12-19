import type { Doc, Id } from "@marvetta/backend/convex/_generated/dataModel";
import type { OfferingInput } from "@marvetta/backend/convex/offerings";
import type { OfferingKind } from "@marvetta/backend/convex/validators";
import { AlertDialogContent, SheetContent } from "@workspace/ui-patterns/overlays";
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
import { Sheet, SheetDescription, SheetHeader, SheetTitle } from "@workspace/ui/components/sheet";
import { Spinner } from "@workspace/ui/components/spinner";
import { ArchiveIcon, EyeIcon, Undo2Icon } from "lucide-react";
import type { ReactNode } from "react";

import { FormGuardProvider } from "@/components/Form";
import { OfferingForm, offeringFormDefaults } from "@/components/manage/offerings/offering-form";
import { OfferingSessions } from "@/components/manage/offerings/offering-sessions";
import type { NewSession } from "@/components/manage/offerings/offering-sessions";
import { OfferingStatusPill } from "@/components/manage/offerings/offerings-view";
import { KindBadge, kindLabel } from "@/components/manage/ui";
import { localized } from "@/lib/format";
import type { OverlayControl } from "@/lib/overlay-nav";
import type { Side } from "@/lib/studio-languages";
import { m } from "@/paraglide/messages";

/** The studio facts the editor needs. */
export type EditorStudio = {
  currency: string;
  /** The languages the studio writes in, its main one first (its tab comes first). */
  sides: ReadonlyArray<Side>;
  timeZone: string;
};

/** The wide panel both editors open in, over the offerings list. */
function EditorSheet(props: {
  children: ReactNode;
  description: ReactNode;
  overlay: OverlayControl;
  title: ReactNode;
  top: ReactNode;
}) {
  return (
    <Sheet {...props.overlay.rootProps}>
      <SheetContent
        className="w-full gap-0 overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-2xl"
        closeLabel={m.close()}
      >
        <SheetHeader className="gap-2 border-b border-border/70 px-6 pt-6 pb-5">
          {props.top}
          <SheetTitle className="font-display text-[1.7rem] leading-tight font-semibold tracking-tight">
            {props.title}
          </SheetTitle>
          <SheetDescription>{props.description}</SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-8 px-6 pt-6 pb-10">
          <FormGuardProvider guard={props.overlay.guard}>{props.children}</FormGuardProvider>
        </div>
      </SheetContent>
    </Sheet>
  );
}

const newTitles = {
  class: m.offerings_new_class,
  course: m.offerings_new_course,
  pt: m.offerings_new_pt,
} satisfies Record<OfferingKind, () => string>;

const newDescriptions = {
  class: m.offering_new_class_description,
  course: m.offering_new_course_description,
  pt: m.offering_new_pt_description,
} satisfies Record<OfferingKind, () => string>;

/**
 * A new offering of one kind: the details form, saved as a draft.
 *
 * @internal
 */
export function NewOfferingView(props: {
  kind: OfferingKind;
  onCreate: (input: OfferingInput) => Promise<void>;
  overlay: OverlayControl;
  studio: EditorStudio;
}) {
  return (
    <EditorSheet
      description={newDescriptions[props.kind]()}
      overlay={props.overlay}
      title={newTitles[props.kind]()}
      top={<KindBadge kind={props.kind} />}
    >
      <OfferingForm
        currency={props.studio.currency}
        defaults={offeringFormDefaults({ kind: props.kind, offering: null })}
        kind={props.kind}
        onSubmit={props.onCreate}
        sides={props.studio.sides}
        submitLabel={m.offering_create_draft()}
      />
    </EditorSheet>
  );
}

type EditOfferingViewProps = {
  now: number;
  offering: Doc<"offerings">;
  onAddSessions: (sessions: Array<NewSession>) => Promise<void>;
  onPublish: () => void;
  onRemoveSession: (sessionId: Id<"sessions">) => void;
  onSave: (input: OfferingInput) => Promise<void>;
  onWithdraw: (status: "draft" | "archived") => void;
  overlay: OverlayControl;
  /** Publish or withdraw is on its way. */
  publishing: boolean;
  removing: boolean;
  sessions: Array<Doc<"sessions">>;
  studio: EditorStudio;
};

const statusHints = {
  archived: m.offering_hint_archived,
  draft: m.offering_hint_draft,
  published: m.offering_hint_published,
} satisfies Record<Doc<"offerings">["status"], () => string>;

/**
 * One offering: its status and what can change it, the details form, and
 * its dated sessions.
 *
 * @internal
 */
export function EditOfferingView(props: EditOfferingViewProps) {
  const offering = props.offering;
  const title = localized(offering.title);
  return (
    <EditorSheet
      description={statusHints[offering.status]()}
      overlay={props.overlay}
      title={title || kindLabel(offering.kind)}
      top={
        <span className="flex items-center gap-3">
          <KindBadge kind={offering.kind} />
          <OfferingStatusPill status={offering.status} />
        </span>
      }
    >
      <StatusActions
        hasSessions={props.sessions.length > 0}
        offering={offering}
        onPublish={props.onPublish}
        onWithdraw={props.onWithdraw}
        publishing={props.publishing}
      />
      <OfferingForm
        currency={props.studio.currency}
        defaults={offeringFormDefaults({ kind: offering.kind, offering })}
        kind={offering.kind}
        onSubmit={props.onSave}
        sides={props.studio.sides}
        submitLabel={m.offering_save()}
      />
      <OfferingSessions
        kind={offering.kind}
        now={props.now}
        onAdd={props.onAddSessions}
        onRemove={props.onRemoveSession}
        removing={props.removing}
        sessions={props.sessions}
        timeZone={props.studio.timeZone}
      />
    </EditorSheet>
  );
}

function StatusActions(props: {
  hasSessions: boolean;
  offering: Doc<"offerings">;
  onPublish: () => void;
  onWithdraw: (status: "draft" | "archived") => void;
  publishing: boolean;
}) {
  const status = props.offering.status;
  const needsDates = props.offering.kind === "course" && !props.hasSessions;
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border/70 bg-muted/40 p-4">
      <div className="flex flex-wrap items-center gap-2">
        {status === "published" ? null : (
          <Button
            aria-busy={props.publishing}
            className="bg-studio text-studio-contrast hover:bg-studio/90"
            disabled={props.publishing || needsDates}
            onClick={props.onPublish}
            type="button"
          >
            {props.publishing ? <Spinner className="size-4" /> : <EyeIcon />}
            {status === "archived" ? m.offering_publish_again() : m.offering_publish()}
          </Button>
        )}
        {status === "draft" ? null : (
          <Button
            disabled={props.publishing}
            onClick={() => {
              props.onWithdraw("draft");
            }}
            type="button"
            variant="outline"
          >
            <Undo2Icon />
            {m.offering_to_draft()}
          </Button>
        )}
        {status === "archived" ? null : (
          <AlertDialog>
            <AlertDialogTrigger
              render={<Button disabled={props.publishing} type="button" variant="ghost" />}
            >
              <ArchiveIcon />
              {m.offering_archive()}
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{m.offering_archive_title()}</AlertDialogTitle>
                <AlertDialogDescription>{m.offering_archive_body()}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{m.offering_archive_keep()}</AlertDialogCancel>
                {/* A close button, so confirming also closes the dialog. */}
                <AlertDialogCancel
                  onClick={() => {
                    props.onWithdraw("archived");
                  }}
                  variant="destructive"
                >
                  {m.offering_archive_confirm()}
                </AlertDialogCancel>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>
      {needsDates && status !== "published" ? (
        <p className="text-sm text-muted-foreground">{m.offering_publish_needs_dates()}</p>
      ) : null}
    </div>
  );
}
