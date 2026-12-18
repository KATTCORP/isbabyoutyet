import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// "Senaste API-anrop" keeps 90 days of calls (`MCP_AUDIT_RETENTION_DAYS`).
crons.daily("prune MCP audit log", { hourUTC: 3, minuteUTC: 15 }, internal.mcp.pruneAuditLog, {});

// A flush that failed leaves its marks waiting for the next write; this picks them up.
crons.interval("resume CDN purges", { minutes: 10 }, internal.cdnPurge.resume, {});

export default crons;
