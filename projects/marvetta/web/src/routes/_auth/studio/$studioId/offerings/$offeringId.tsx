import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { convexQuery } from "@workspace/convex-query";
import { api } from "@marvetta/backend/convex/_generated/api";
import type { Id } from "@marvetta/backend/convex/_generated/dataModel";
import { useMutation } from "convex/react";
import { use, useTransition } from "react";
import { toast } from "sonner";

import { editorStudio } from "@/components/manage/offerings/editor-studio";
import { EditOfferingView } from "@/components/manage/offerings/offering-editor";
import { isConvexId } from "@/lib/ids";
import { minuteNow } from "@/lib/now";
import { useRouteOverlay } from "@/lib/overlay-nav";
import { studioErrorCode, withStudioErrors } from "@/lib/studio-errors";
import { m } from "@/paraglide/messages";

/** What every mutation on this offering takes. */
type OfferingIds = { offeringId: Id<"offerings">; studioId: Id<"studios"> };

/** A query error's backend code: `load` rejects with the Convex error as its cause. */
function loadErrorCode(cause: unknown) {
  return studioErrorCode(cause) ?? studioErrorCode(Object(cause).cause);
}

/** One offering's editor over the list: status, details and dated sessions. */
export const Route = createFileRoute("/_auth/studio/$studioId/offerings/$offeringId")({
  params: {
    parse: (params) => {
      if (!isConvexId<"offerings">(params.offeringId)) {
        throw notFound();
      }
      return { offeringId: params.offeringId };
    },
    stringify: (params) => ({ offeringId: params.offeringId }),
  },
  loader: async (opts) => {
    const studioId = opts.params.studioId;
    const now = minuteNow();
    try {
      const [handles] = await load(opts.context.queryClient, {
        offering: swr(convexQuery(api.offerings.get), {
          now,
          offeringId: opts.params.offeringId,
          studioId,
        }),
        settings: swr(convexQuery(api.studios.settings), { studioId }),
      });
      return { ...handles, now };
    } catch (error) {
      // Not one of this studio's offerings (a stale or foreign link): back to the list.
      if (loadErrorCode(error) === "NOT_FOUND") {
        throw redirect({
          params: { studioId },
          replace: true,
          to: "/studio/$studioId/offerings",
        });
      }
      throw error;
    }
  },
  component: EditOfferingPage,
});

function EditOfferingPage() {
  const data = Route.useLoaderData();
  const params = Route.useParams();
  const search = Route.useSearch();
  const overlay = useRouteOverlay({
    close: { params: { studioId: params.studioId }, search, to: "/studio/$studioId/offerings" },
  });
  const [offeringThenable] = useQuery(convexQuery(api.offerings.get), data.offering);
  const [settingsThenable] = useQuery(convexQuery(api.studios.settings), data.settings);
  const detail = use(offeringThenable);
  const studio = use(settingsThenable).studio;
  const ids: OfferingIds = {
    offeringId: params.offeringId,
    studioId: params.studioId,
  };

  const update = useMutation(api.offerings.update);
  const publish = useMutation(api.offerings.publish);
  const withdraw = useMutation(api.offerings.withdraw);
  const addSessions = useMutation(api.offerings.addSessions);
  const removeSession = useMutation(api.offerings.removeSession);
  const [publishing, startPublishing] = useTransition();
  const [removing, startRemoving] = useTransition();

  /** Runs `run` in `start`'s transition, toasting `done` or the failure. */
  const act = (start: typeof startPublishing, run: () => Promise<string>) => {
    start(async () => {
      await withStudioErrors(run)
        .then((done) => {
          toast.success(done);
        })
        .catch((error) => {
          toast.error(error.message);
        });
    });
  };

  return (
    <EditOfferingView
      // A fresh form per offering, when one editor's link opens another.
      key={params.offeringId}
      now={data.now}
      offering={detail.offering}
      onAddSessions={async (sessions) => {
        await withStudioErrors(() =>
          addSessions({
            ...ids,
            sessions: sessions.map((session) => ({ ...session, location: null })),
          }),
        );
        toast.success(m.offering_sessions_added({ count: sessions.length }));
      }}
      onPublish={() => {
        act(startPublishing, async () => {
          await publish(ids);
          return m.offering_published();
        });
      }}
      onRemoveSession={(sessionId) => {
        act(startRemoving, async () => {
          await removeSession({ sessionId, studioId: params.studioId });
          return m.offering_session_removed();
        });
      }}
      onSave={async (input) => {
        await withStudioErrors(() => update({ ...ids, offering: input }));
        toast.success(m.offering_saved());
      }}
      onWithdraw={(status) => {
        act(startPublishing, async () => {
          await withdraw({ ...ids, status });
          return status === "archived" ? m.offering_archived() : m.offering_withdrawn();
        });
      }}
      overlay={overlay}
      publishing={publishing}
      removing={removing}
      sessions={detail.sessions}
      studio={editorStudio(studio)}
    />
  );
}
