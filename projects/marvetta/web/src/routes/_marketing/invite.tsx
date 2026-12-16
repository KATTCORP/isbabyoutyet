import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { InviteView } from "@/components/marketing/invite-view";
import { marketingHead, pageTitle } from "@/lib/marketing-seo";
import { lenient } from "@/lib/search-params";
import { WAITLIST_STATUSES } from "@/lib/waitlist-form";
import { m } from "@/paraglide/messages";
import { useWaitlistForm, waitlistPostHandler } from "@/routes/_marketing/-waitlist";

/** Coaches ask for an invite by joining the waitlist in the coach lane; the form posts here. */
export const Route = createFileRoute("/_marketing/invite")({
  validateSearch: z.object({ waitlist: lenient(z.enum(WAITLIST_STATUSES)) }),
  head: (ctx) =>
    marketingHead({
      description: m.mk_invite_lead(),
      locale: ctx.match.context.locale,
      path: "/invite",
      title: pageTitle(m.mk_cta_invite()),
    }),
  server: {
    handlers: {
      POST: waitlistPostHandler("/invite"),
    },
  },
  component: InvitePage,
});

function InvitePage() {
  const status = Route.useSearch({ select: (search) => search.waitlist ?? null });
  const waitlist = useWaitlistForm({ defaultRole: "coach", path: "/invite", status });
  return <InviteView waitlist={waitlist} />;
}
