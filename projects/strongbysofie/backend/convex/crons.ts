import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// "Senaste API-anrop" keeps 90 days of calls (`MCP_AUDIT_RETENTION_DAYS`).
crons.daily("prune MCP audit log", { hourUTC: 3, minuteUTC: 15 }, internal.mcp.pruneAuditLog, {});

// A flush that failed leaves its marks waiting for the next write; this picks them up.
crons.interval("resume CDN purges", { minutes: 10 }, internal.cdnPurge.resume, {});

// The Resend component keeps every email it saw until told otherwise;
// `bookingEmails` is what admin reads, so its copies can go.
crons.daily(
  "prune the Resend component's emails",
  { hourUTC: 3, minuteUTC: 45 },
  internal.resendComponent.pruneOldEmails,
  {},
);

// The machines' history behind "Avancerat → Aktivitet" is kept 13 months.
crons.daily(
  "prune the state machines' history",
  { hourUTC: 4, minuteUTC: 0 },
  internal.machines.pruneOldHistory,
  {},
);

// A booking email's written content outlives Resend's idempotency window by an hour;
// webhook events no email claimed wait 48 hours.
crons.daily(
  "prune booking emails' contents and parked webhook events",
  { hourUTC: 4, minuteUTC: 15 },
  internal.emailDeliveries.pruneTransient,
  {},
);

export default crons;
