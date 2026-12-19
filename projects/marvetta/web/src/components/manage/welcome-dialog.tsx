import type { FunctionReturnType } from "convex/server";
import type { api } from "@marvetta/backend/convex/_generated/api";
import { DialogContent } from "@workspace/ui-patterns/overlays";
import { Button } from "@workspace/ui/components/button";
import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog";
import { PartyPopperIcon } from "lucide-react";

import { FormGuardProvider } from "@/components/Form";
import { HandleForm } from "@/components/manage/handle-form";
import type { HandleCheck } from "@/components/manage/handle-form";
import type { OverlayControl } from "@/lib/overlay-nav";
import { studioPageAddress } from "@/lib/site";
import { m } from "@/paraglide/messages";

type Settings = FunctionReturnType<typeof api.studios.settings>;

/**
 * Onboarding's last step, over the new studio's overview: it's live, and
 * here's the address to claim.
 *
 * @internal
 */
export function WelcomeDialogView(props: {
  check: HandleCheck;
  checkedHandle: string;
  onHandleChange: (handle: string) => void;
  onSubmit: (handle: string) => Promise<void>;
  overlay: OverlayControl;
  settings: Settings;
}) {
  return (
    <Dialog {...props.overlay.rootProps}>
      <DialogContent
        className="gap-6 p-6 sm:max-w-lg"
        closeLabel={m.close()}
        data-accent={props.settings.studio.accent}
      >
        <DialogHeader className="gap-3">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-studio-soft text-studio-ink">
            <PartyPopperIcon className="size-5" />
          </span>
          <DialogTitle className="font-display text-2xl font-semibold">
            {m.welcome_title({ name: props.settings.studio.name })}
          </DialogTitle>
          <DialogDescription className="text-[0.95rem]">
            {m.welcome_body({ address: studioPageAddress(props.settings.slug) })}
          </DialogDescription>
        </DialogHeader>
        <FormGuardProvider guard={props.overlay.guard}>
          <HandleForm
            check={props.check}
            checkedHandle={props.checkedHandle}
            current={props.settings.studio.handle}
            onChange={props.onHandleChange}
            onSubmit={props.onSubmit}
            submitLabel={m.welcome_claim()}
          />
        </FormGuardProvider>
        <div className="-mt-2 flex items-center justify-between gap-3 border-t border-border/70 pt-4">
          <p className="text-xs text-muted-foreground">{m.welcome_later_hint()}</p>
          <Button onClick={props.overlay.close} type="button" variant="ghost">
            {m.welcome_later()}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
