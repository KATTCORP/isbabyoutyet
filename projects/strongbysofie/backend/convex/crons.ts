import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// "Senaste API-anrop" keeps 90 days of calls (`MCP_AUDIT_RETENTION_DAYS`).
crons.daily("prune MCP audit log", { hourUTC: 3, minuteUTC: 15 }, internal.mcp.pruneAuditLog, {});

// Booking emails whose scheduled attempt died without a word are tried again
// (`emailDeliveries.resumeStalled`).
crons.interval(
  "resume stalled booking emails",
  { minutes: 15 },
  internal.emailDeliveries.resumeStalled,
  {},
);

// The Resend component keeps every email it saw until told otherwise;
// `emailDeliveries` is what admin reads, so its copies can go.
crons.daily(
  "prune the Resend component's emails",
  { hourUTC: 3, minuteUTC: 45 },
  internal.resendComponent.pruneOldEmails,
  {},
);

export default crons;
