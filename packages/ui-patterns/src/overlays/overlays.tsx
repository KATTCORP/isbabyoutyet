import { AlertDialog as AlertDialogPrimitive } from "@base-ui/react/alert-dialog";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { AlertDialogOverlay, AlertDialogPortal } from "@workspace/ui/components/alert-dialog";
import { Button } from "@workspace/ui/components/button";
import { DialogClose, DialogOverlay, DialogPortal } from "@workspace/ui/components/dialog";
import { SheetClose, SheetContent as ShadcnSheetContent } from "@workspace/ui/components/sheet";
import { cn } from "cn";
import { XIcon } from "lucide-react";
import type { ComponentProps } from "react";

/*
 * Base UI skips a nested dialog's backdrop unless `forceRender` is set, so a
 * dialog (or discard prompt) opened from inside another left the parent
 * clickable. shadcn's `DialogContent` / `AlertDialogContent` render their
 * overlay with no props, so these rebuild them from shadcn's parts with a
 * forced backdrop. The popup classes are shadcn's; `overlays.test.tsx` fails
 * when a shadcn reinstall changes them, so copy the new ones here.
 */

/**
 * shadcn's `DialogContent`, with a backdrop that still renders when nested
 * and a close button named in the page's language (`closeLabel`).
 */
export function DialogContent({
  children,
  className,
  closeLabel = "Close",
  showCloseButton = true,
  ...props
}: DialogPrimitive.Popup.Props & {
  /** The close button's accessible name, in the page's language. */
  closeLabel?: string;
  showCloseButton?: boolean;
}) {
  return (
    <DialogPortal>
      <DialogOverlay forceRender />
      <DialogPrimitive.Popup
        className={cn(
          "fixed top-1/2 left-1/2 z-50 grid w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 gap-4 rounded-xl bg-popover p-4 text-sm text-popover-foreground ring-1 ring-foreground/10 duration-100 outline-none sm:max-w-sm data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
          className,
        )}
        data-slot="dialog-content"
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogClose
            render={<Button className="absolute top-2 right-2" size="icon-sm" variant="ghost" />}
          >
            <XIcon />
            <span className="sr-only">{closeLabel}</span>
          </DialogClose>
        )}
      </DialogPrimitive.Popup>
    </DialogPortal>
  );
}

/** shadcn's `AlertDialogContent`, with a backdrop that still renders when nested. */
export function AlertDialogContent({
  className,
  size = "default",
  ...props
}: AlertDialogPrimitive.Popup.Props & {
  size?: "default" | "sm";
}) {
  return (
    <AlertDialogPortal>
      <AlertDialogOverlay forceRender />
      <AlertDialogPrimitive.Popup
        className={cn(
          "group/alert-dialog-content fixed top-1/2 left-1/2 z-50 grid w-full -translate-x-1/2 -translate-y-1/2 gap-4 rounded-xl bg-popover p-4 text-popover-foreground ring-1 ring-foreground/10 duration-100 outline-none data-[size=default]:max-w-xs data-[size=sm]:max-w-xs data-[size=default]:sm:max-w-sm data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
          className,
        )}
        data-size={size}
        data-slot="alert-dialog-content"
        {...props}
      />
    </AlertDialogPortal>
  );
}

/**
 * shadcn's `SheetContent`, with its close button named in the page's
 * language (`closeLabel`).
 */
export function SheetContent({
  children,
  closeLabel,
  showCloseButton = true,
  ...props
}: ComponentProps<typeof ShadcnSheetContent> & {
  /** The close button's accessible name, in the page's language. */
  closeLabel: string;
}) {
  return (
    <ShadcnSheetContent showCloseButton={false} {...props}>
      {children}
      {showCloseButton && (
        <SheetClose
          render={<Button className="absolute top-3 right-3" size="icon-sm" variant="ghost" />}
        >
          <XIcon />
          <span className="sr-only">{closeLabel}</span>
        </SheetClose>
      )}
    </ShadcnSheetContent>
  );
}

/**
 * Closes the popover it is in. shadcn's registry dropped `PopoverClose`; this
 * is Base UI's `Popover.Close` with shadcn's `data-slot`.
 */
export function PopoverClose(props: PopoverPrimitive.Close.Props) {
  return <PopoverPrimitive.Close data-slot="popover-close" {...props} />;
}
