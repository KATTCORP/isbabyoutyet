import { api } from "@marvetta/backend/convex/_generated/api";
import { createFileRoute, useNavigate, useRouter } from "@tanstack/react-router";
import { ConvexHttpClient } from "convex/browser";
import { useTransition } from "react";
import { z } from "zod";

import { ComingSoonView } from "@/components/coming-soon";
import { setLocaleInPlace } from "@/lib/paraglide-setup";
import { lenient } from "@/lib/search-params";
import { contactEmail } from "@/lib/site";
import { WAITLIST_STATUSES, postWaitlist, waitlistPostResponse } from "@/lib/waitlist-form";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";
import { Route as rootRoute } from "@/routes/__root";

export const Route = createFileRoute("/")({
  validateSearch: z.object({ waitlist: lenient(z.enum(WAITLIST_STATUSES)) }),
  // The one page search engines may index; the root marks every other one `noindex`.
  head: () => ({ meta: [{ content: m.robots_index(), name: "robots" }] }),
  server: {
    handlers: {
      // The waitlist form posts here (`lib/waitlist-form.ts`).
      POST: async (ctx) =>
        await waitlistPostResponse(ctx.request, {
          join: async (args) =>
            await new ConvexHttpClient(import.meta.env.VITE_CONVEX_URL).mutation(
              api.waitlist.join,
              args,
            ),
          locale: getLocale(),
        }),
    },
  },
  component: HomePage,
});

function HomePage() {
  // Subscribing to the context locale re-renders the page on an in-place
  // language switch, even though the URL is unchanged.
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  const status = Route.useSearch({ select: (search) => search.waitlist ?? null });
  // Gated visitors would only get a 404 behind the sign-in link.
  const coachSignIn = rootRoute.useLoaderData({
    select: (data) => !data.launch?.gated || data.launch.unlocked,
  });
  const router = useRouter();
  const navigate = useNavigate();
  const [pending, startTransition] = useTransition();

  return (
    <ComingSoonView
      coachSignIn={coachSignIn}
      contactEmail={contactEmail}
      locale={locale}
      onLocaleChange={(next) => {
        // Invalidating re-runs the root `beforeLoad`, which pushes the new
        // locale through route context (and so `<html lang>` and the head).
        void setLocaleInPlace(next).then(() => router.invalidate());
      }}
      waitlist={{
        onSubmit: (form) => {
          startTransition(async () => {
            const next = await postWaitlist(form, async (init) => await fetch("/", init));
            await navigate({
              hash: "waitlist",
              replace: true,
              resetScroll: false,
              search: { waitlist: next },
              to: "/",
            });
          });
        },
        pending,
        status,
      }}
    />
  );
}
