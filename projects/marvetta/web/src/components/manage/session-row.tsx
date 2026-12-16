import { Link } from "@tanstack/react-router";
import type { Id } from "@marvetta/backend/convex/_generated/dataModel";
import { spotsLeft } from "@marvetta/backend/src/bookingRules";
import { cn } from "cn";
import { ChevronRightIcon, UsersRoundIcon } from "lucide-react";

import { FillBar, KindBadge } from "@/components/manage/ui";
import { formatTime, localized } from "@/lib/format";
import { weekSearch } from "@/lib/schedule-search";
import { m } from "@/paraglide/messages";
import type { ScheduleRow } from "@marvetta/backend/convex/schedule";

/**
 * One session in a list: its time, what it is, how full, and whether
 * people are queueing. Opens the session panel over the schedule's week.
 */
export function SessionRow(props: { row: ScheduleRow; studioId: Id<"studios"> }) {
  const session = props.row.session;
  const cancelled = session.status === "cancelled";
  const full = !cancelled && spotsLeft(session) === 0;
  return (
    <Link
      className={cn(
        "group grid grid-cols-[3.6rem_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-5 py-3.5 transition-colors hover:bg-muted/50",
        cancelled && "opacity-60",
      )}
      params={{ sessionId: session._id, studioId: props.studioId }}
      search={weekSearch(session.localDate)}
      to="/studio/$studioId/schedule/$sessionId"
    >
      <span className="font-display text-lg leading-none font-semibold tabular-nums">
        {formatTime({ at: session.startsAt, timeZone: session.timeZone })}
      </span>
      <span className="flex min-w-0 flex-col gap-1">
        <span className={cn("truncate font-medium", cancelled && "line-through")}>
          {localized(props.row.offering.title)}
        </span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <KindBadge kind={props.row.offering.kind} />
          {cancelled ? (
            <span className="text-xs font-medium text-destructive">{m.session_cancelled()}</span>
          ) : null}
          {session.waitlistCount > 0 ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-studio-ink">
              <UsersRoundIcon className="size-3" />
              {m.session_waiting({ count: session.waitlistCount })}
            </span>
          ) : null}
        </span>
      </span>
      <span className="flex items-center gap-3">
        {cancelled ? null : (
          <span className="hidden w-28 flex-col items-end gap-1.5 sm:flex">
            <span className="text-xs text-muted-foreground tabular-nums">
              {full ? (
                <span className="font-semibold text-studio-ink">{m.session_full()}</span>
              ) : (
                m.fill_count({ booked: session.bookedCount, capacity: session.capacity })
              )}
            </span>
            <FillBar booked={session.bookedCount} capacity={session.capacity} className="w-full" />
          </span>
        )}
        {cancelled ? null : (
          <span className="text-xs font-medium text-muted-foreground tabular-nums sm:hidden">
            {m.fill_count({ booked: session.bookedCount, capacity: session.capacity })}
          </span>
        )}
        <ChevronRightIcon className="size-4 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}
