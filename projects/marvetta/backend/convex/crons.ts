import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Weekly classes are expanded ~12 weeks ahead; this tops them up as time
// passes (seeded previews and the demo studio included) and closes the
// waiting lists of sessions that have started.
crons.interval("expand weekly classes", { hours: 6 }, internal.sessionGeneration.expandAll, {
  cursor: null,
});

export default crons;
