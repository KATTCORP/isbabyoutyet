import { Button } from "@workspace/ui/components/button";
import { Spinner } from "@workspace/ui/components/spinner";

import { m } from "@/paraglide/messages";

/**
 * The signed-in coach's studio, for now a stub: who is signed in and a way
 * out. Studio setup arrives in milestone 2.
 */
export function StudioView(props: {
  email: string;
  name: string;
  onSignOut: () => void;
  signingOut: boolean;
}) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-5 sm:px-8">
      <header className="flex h-16 items-center justify-between gap-4 sm:h-20">
        <span className="flex items-center gap-2.5">
          <img alt="" className="size-8 rounded-lg" height={32} src="/favicon.svg" width={32} />
          <span className="font-display text-2xl font-semibold tracking-tight">{m.app_name()}</span>
        </span>
        <Button
          aria-busy={props.signingOut}
          disabled={props.signingOut}
          onClick={props.onSignOut}
          type="button"
          variant="outline"
        >
          {props.signingOut ? <Spinner className="size-4" /> : null}
          {m.sign_out_button()}
        </Button>
      </header>
      <main className="flex flex-1 flex-col gap-3 py-12">
        <h1 className="font-display text-4xl font-semibold tracking-tight">{m.studio_title()}</h1>
        <p className="text-lg">{m.studio_signed_in_as({ name: props.name })}</p>
        <p className="text-sm text-muted-foreground">{props.email}</p>
        <p className="mt-6 text-muted-foreground">{m.studio_next_step()}</p>
      </main>
    </div>
  );
}
