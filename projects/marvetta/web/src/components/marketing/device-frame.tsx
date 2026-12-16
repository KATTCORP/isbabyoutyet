import { cn } from "cn";
import { LockIcon } from "lucide-react";
import type { ReactNode } from "react";

/**
 * A browser window around real components: a picture of the product, so
 * it is one image to assistive tech (`label`; what's inside is hidden from
 * it) and inert (nothing inside can be focused or clicked). On wide screens the content is laid out at
 * the frame's width ÷ `--mk-zoom` and zoomed to fit (set it in
 * `canvasClassName`, e.g. `[--mk-zoom:0.5]`); on phones it fills the frame.
 */
export function BrowserFrame(props: {
  address: string;
  canvasClassName: string;
  children: ReactNode;
  className: string;
  label: string;
}) {
  return (
    <figure
      aria-label={props.label}
      className={cn("mk-device mk-browser m-0 flex flex-col", props.className)}
      role="img"
    >
      <div aria-hidden="true" className="mk-browser-bar flex items-center gap-3 px-4 py-2.5">
        <span className="flex gap-1.5">
          <span className="size-2.5 rounded-full bg-mk-blush" />
          <span className="size-2.5 rounded-full bg-mk-sun" />
          <span className="size-2.5 rounded-full bg-mk-success/60" />
        </span>
        <span className="mx-auto flex max-w-[70%] min-w-0 items-center gap-1.5 truncate rounded-full bg-mk-paper-raised px-3 py-1 text-[0.7rem] text-mk-ink-muted">
          <LockIcon className="size-2.5 shrink-0" />
          <span className="truncate">{props.address}</span>
        </span>
        <span className="w-10" />
      </div>
      <div aria-hidden="true" className="relative min-h-0 flex-1 overflow-hidden" inert>
        <div className={cn("mk-browser-canvas", props.canvasClassName)}>{props.children}</div>
      </div>
    </figure>
  );
}

/** A phone around real components; like {@link BrowserFrame}, one inert image. */
export function PhoneFrame(props: { children: ReactNode; className: string; label: string }) {
  return (
    <figure
      aria-label={props.label}
      className={cn("mk-device mk-phone m-0 flex flex-col", props.className)}
      role="img"
    >
      <div aria-hidden="true" className="relative min-h-0 flex-1 overflow-hidden pt-8" inert>
        {props.children}
      </div>
    </figure>
  );
}
