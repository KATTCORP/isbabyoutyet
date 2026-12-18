/** One session day's calendar button on the page, as the browser wires it up. */
export type CalendarPopover = {
  readonly button: HTMLButtonElement;
  /** Every link's `href`, in order: Google Kalender, then the `.ics` file. */
  readonly hrefs: ReadonlyArray<string>;
  /** Every link's text, in the same order. */
  readonly labels: ReadonlyArray<string>;
  readonly popover: HTMLElement;
};

/**
 * Each `[data-add-to-calendar]` in `root`, checked to be a native popover:
 * a button that opens (`popovertarget`) and controls (`aria-controls`) an
 * element with `popover="auto"`, which holds the links.
 */
export function calendarPopovers(root: ParentNode): ReadonlyArray<CalendarPopover> {
  return Array.from(root.querySelectorAll("[data-add-to-calendar]"), (wrapper) => {
    const button = wrapper.querySelector("button");
    const id = button?.getAttribute("popovertarget") ?? "";
    const popover = document.getElementById(id);
    if (!button || id === "" || !popover || button.getAttribute("aria-controls") !== id) {
      throw new Error("expected a button that opens and controls its popover");
    }
    if (popover.getAttribute("popover") !== "auto" || !wrapper.contains(popover)) {
      throw new Error("expected an auto popover beside its button");
    }
    const links = Array.from(popover.querySelectorAll("a"));
    return {
      button,
      hrefs: links.map((link) => link.getAttribute("href") ?? ""),
      labels: links.map((link) => link.textContent ?? ""),
      popover,
    };
  });
}
