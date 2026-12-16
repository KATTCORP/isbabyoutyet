import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Weekly classes are expanded ~12 weeks ahead; this tops them up as time
// passes (seeded previews and the demo studio included) and closes the
// waiting lists of sessions that have started.
crons.interval("expand weekly classes", { hours: 6 }, internal.sessionGeneration.expandAll, {
  cursor: null,
});

// The demo studios go back to their seed at about 04:00 Stockholm time,
// skipping any a visitor used in the last hour. Crons run in UTC, so this
// runs hourly and `nightly` acts only in that local hour, summer and winter.
crons.hourly("reset demo studios", { minuteUTC: 5 }, internal.demoReset.nightly, {});

export default crons;
