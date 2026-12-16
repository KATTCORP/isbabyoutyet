import { Link } from "@tanstack/react-router";

import { m } from "@/paraglide/messages";

/**
 * An address with no studio behind it (`marvetta.com/nobody`), or a page
 * inside a studio that doesn't exist: said plainly, in Marvetta's own
 * look, since there is no studio to borrow one from.
 *
 * @internal
 */
export function StudioNotFoundView(props: { body: string; title: string }) {
  return (
    <main className="mx-auto flex min-h-[70dvh] max-w-xl flex-col items-start justify-center gap-5 px-6 py-16">
      <span className="font-display text-[7rem] leading-none font-semibold text-primary/15 select-none">
        {"404"}
      </span>
      <h1 className="font-display text-4xl font-semibold tracking-tight">{props.title}</h1>
      <p className="text-lg text-muted-foreground">{props.body}</p>
      <Link
        className="mt-2 inline-flex h-11 items-center rounded-full bg-primary px-6 font-semibold text-primary-foreground transition-opacity hover:opacity-90"
        to="/"
      >
        {m.site_not_found_home()}
      </Link>
    </main>
  );
}
