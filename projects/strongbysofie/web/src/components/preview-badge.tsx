import { Asset, HeadContent, useRouter, useTags } from "@tanstack/react-router";
import type { RouterManagedTag } from "@tanstack/react-router";

import { m } from "@/paraglide/messages";

/**
 * What a Vercel preview build was built from (`branch · abc1234`, or `""`),
 * `undefined` on every other build. See `src/lib/preview-deployment.ts`.
 */
type PreviewDeployment = { readonly deployment: string | undefined };

/**
 * The route-managed head tags, with the tab title prefixed by `[Förhandsversion]`
 * on a preview so its tabs stand apart from the live site's, and every page
 * of a preview kept out of search results: the live preview has a domain of
 * its own, which Vercel's automatic `noindex` for previews doesn't cover.
 * Anywhere else it is the router's own `HeadContent`.
 */
export function PreviewHeadContent(props: PreviewDeployment) {
  if (props.deployment === undefined) {
    return <HeadContent />;
  }
  return <PrefixedHeadContent />;
}

const NO_INDEX_TAG: RouterManagedTag = {
  attrs: { content: "noindex, nofollow", name: "robots" },
  tag: "meta",
};

/**
 * `HeadContent`'s own rendering, with the deepest route's title prefixed and a
 * `noindex` added.
 */
function PrefixedHeadContent() {
  const tags = useTags();
  const nonce = useRouter().options.ssr?.nonce;
  return [...tags, NO_INDEX_TAG].map((tag) => {
    const shown: RouterManagedTag =
      tag.tag === "title" ? { ...tag, children: `[${m.preview_badge()}] ${tag.children}` } : tag;
    return <Asset {...shown} key={`tsr-meta-${JSON.stringify(shown)}`} nonce={nonce} />;
  });
}

/**
 * A small blush tab on the left edge, halfway down, on every page of a
 * preview: clear of the header, the booking bar and toasts. It lets clicks
 * through and is left out of print. It is plain text last in the body, so a
 * screen reader reaches it after the page instead of announcing it first.
 * Turned to read bottom to top, so its classes name the sides before the
 * turn: `border-r-0` and the `pr` safe-area inset are the screen edge.
 */
export function PreviewBadge(props: PreviewDeployment) {
  if (props.deployment === undefined) {
    return null;
  }
  return (
    <p className="pointer-events-none fixed top-1/2 left-0 z-50 flex max-h-[60dvh] -translate-y-1/2 rotate-180 items-center gap-1.5 overflow-hidden rounded-l-sm border border-r-0 border-ink bg-primary py-2.5 pr-[max(0.25rem,env(safe-area-inset-left))] pl-1 text-[0.625rem] leading-none font-semibold tracking-[0.16em] whitespace-nowrap text-primary-foreground uppercase shadow-[-0.1875rem_-0.1875rem_0_var(--color-ink)] [writing-mode:vertical-rl] print:hidden">
      {m.preview_badge()}
      {props.deployment === "" ? null : (
        <>
          {/* Keeps the words apart for screen readers and copying; `gap` spaces them on screen. */}{" "}
          <span className="truncate font-medium tracking-normal normal-case opacity-75">
            {props.deployment}
          </span>
        </>
      )}
    </p>
  );
}
