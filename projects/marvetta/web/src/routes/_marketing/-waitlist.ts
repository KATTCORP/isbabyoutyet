/**
 * The waitlist form's wiring, shared by the pages that show it (`/` and
 * `/invite`): its server POST handler, and the props the start-list section
 * takes in the browser.
 */
import { api } from "@marvetta/backend/convex/_generated/api";
import type { WaitlistRole } from "@marvetta/backend/src/waitlist";
import { useNavigate } from "@tanstack/react-router";
import { ConvexHttpClient } from "convex/browser";
import { useTransition } from "react";

import type { WaitlistFormProps } from "@/components/waitlist";
import { postWaitlist, waitlistPostResponse } from "@/lib/waitlist-form";
import type { WaitlistPath, WaitlistStatus } from "@/lib/waitlist-form";
import { getLocale } from "@/paraglide/runtime";

/** `server.handlers.POST` for a page with the form: joins on Convex from the server. */
export function waitlistPostHandler(path: WaitlistPath) {
  return async (ctx: { request: Request }) =>
    await waitlistPostResponse(ctx.request, {
      join: async (args) =>
        await new ConvexHttpClient(import.meta.env.VITE_CONVEX_URL).mutation(
          api.waitlist.join,
          args,
        ),
      locale: getLocale(),
      path,
    });
}

/**
 * The start list's props on `path`: once hydrated, a submit posts the form
 * with `fetch` and puts the outcome in `?waitlist=` without a reload.
 */
export function useWaitlistForm(opts: {
  defaultRole: WaitlistRole;
  path: WaitlistPath;
  status: WaitlistStatus | null;
}): WaitlistFormProps {
  const navigate = useNavigate();
  const [pending, startTransition] = useTransition();
  return {
    action: opts.path,
    defaultRole: opts.defaultRole,
    onSubmit: (form) => {
      startTransition(async () => {
        const next = await postWaitlist(form, async (init) => await fetch(opts.path, init));
        await navigate({
          hash: "waitlist",
          replace: true,
          resetScroll: false,
          search: { waitlist: next },
          to: opts.path,
        });
      });
    },
    pending,
    status: opts.status,
  };
}
