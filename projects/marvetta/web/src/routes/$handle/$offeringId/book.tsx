import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute, getRouteApi, useNavigate } from "@tanstack/react-router";
import { convexQuery } from "@workspace/convex-query";
import { api } from "@marvetta/backend/convex/_generated/api";
import type { PublicSession } from "@marvetta/backend/convex/publicDto";
import type { BookingCustomer } from "@marvetta/backend/convex/validators";
import { useMutation } from "convex/react";
import { use } from "react";
import { z } from "zod";

import { BOOKING_PROBLEMS, BookingDialogView } from "@/components/site/booking-dialog";
import type { BookingTarget } from "@/components/site/booking-dialog";
import { minuteNow } from "@/lib/now";
import { lenient } from "@/lib/search-params";
import { useRouteOverlay } from "@/lib/overlay-nav";
import { studioErrorCode } from "@/lib/studio-errors";
import { found, useStudioSite } from "@/lib/studio-page";
import { m } from "@/paraglide/messages";

/**
 * The booking step's URL state: which session (none for a course), and
 * after submitting, the queue place or the refusal to explain. Bad values
 * are dropped instead of failing the page.
 */
const searchSchema = z.object({
  place: lenient(z.coerce.number().int().positive()),
  problem: lenient(z.enum(BOOKING_PROBLEMS)),
  session: lenient(z.string().min(1)),
});

const offeringRoute = getRouteApi("/$handle/$offeringId");

/**
 * Book a session (`?session=`) or the whole course, over the offering's
 * page: name, email and consent, then on to the booking link. A full one
 * joins the waiting list and stays here to show the place.
 */
export const Route = createFileRoute("/$handle/$offeringId/book")({
  validateSearch: searchSchema,
  loaderDeps: (opts) => ({ session: opts.search.session ?? null }),
  loader: async (opts) => {
    const sessionId = opts.deps.session;
    const now = minuteNow();
    if (sessionId === null) {
      return { now, session: null };
    }
    const [handles] = await load(opts.context.queryClient, {
      session: swr(convexQuery(api.publicStudio.session), { now, sessionId }),
    });
    return { now, session: handles.session };
  },
  component: BookPage,
});

function BookPage() {
  const data = Route.useLoaderData();
  return data.session ? (
    <PickedSession handle={data.session} now={data.now} />
  ) : (
    <BookStep now={data.now} picked={null} />
  );
}

type SessionHandle = NonNullable<ReturnType<typeof Route.useLoaderData>["session"]>;

/** Reads the picked session (live, so a seat taken meanwhile shows) before the step. */
function PickedSession(props: { handle: SessionHandle; now: number }) {
  const [sessionThenable] = useQuery(convexQuery(api.publicStudio.session), props.handle);
  return <BookStep now={props.now} picked={use(sessionThenable)?.session ?? null} />;
}

function BookStep(props: { now: number; picked: PublicSession | null }) {
  const params = Route.useParams();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const site = useStudioSite();
  const offeringData = offeringRoute.useLoaderData();
  const [offeringThenable] = useQuery(
    convexQuery(api.publicStudio.offering),
    offeringData.offering,
  );
  const detail = found(use(offeringThenable));
  const overlay = useRouteOverlay({
    close: { params, search: {}, to: "/$handle/$offeringId" },
  });
  const bookSession = useMutation(api.booking.bookSession);
  const bookCourse = useMutation(api.booking.bookCourse);
  const joinWaitlist = useMutation(api.booking.joinWaitlist);
  const locale = site.locale;
  const offering = detail.offering;
  const target: BookingTarget | null =
    detail.course && offering.kind === "course"
      ? { course: detail.course, kind: "course", sessions: detail.sessions }
      : props.picked?.offeringId === offering._id
        ? { kind: "session", session: props.picked }
        : null;

  return (
    <BookingDialogView
      locale={locale}
      now={props.now}
      offering={offering}
      onSubmit={async (submitted) => {
        const chosen = submitted.target;
        const customer: BookingCustomer = { ...submitted.details, locale };
        const waitlist =
          chosen.kind === "course"
            ? chosen.course.availability === "full"
            : chosen.session.availability === "full";
        try {
          if (waitlist) {
            const queued = await joinWaitlist({
              customer,
              offeringId: offering._id,
              sessionId: chosen.kind === "session" ? chosen.session._id : null,
            });
            await navigate({
              replace: true,
              resetScroll: false,
              search: (previous) => ({ ...previous, place: queued.place, problem: undefined }),
              to: ".",
            });
            return;
          }
          const booked =
            chosen.kind === "course"
              ? await bookCourse({ customer, offeringId: offering._id })
              : await bookSession({ customer, sessionId: chosen.session._id });
          await navigate({
            params: { handle: params.handle, token: booked.token },
            search: { new: true },
            to: "/$handle/booking/$token",
          });
        } catch (error) {
          const problem = BOOKING_PROBLEMS.find((code) => code === studioErrorCode(error));
          if (!problem) {
            throw new Error(m.form_submit_failed({}, { locale }), { cause: error });
          }
          await navigate({
            replace: true,
            resetScroll: false,
            search: (previous) => ({ ...previous, problem }),
            to: ".",
          });
        }
      }}
      overlay={overlay}
      place={search.place ?? null}
      problem={search.problem ?? null}
      studio={site.page.studio}
      target={target}
    />
  );
}
