import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.interval(
  "recover stale n8n deliveries",
  { minutes: 5 },
  internal.automation.requeueStaleDeliveries,
  {},
);

crons.daily(
  "clean expired n8n integration receipts",
  { hourUTC: 3, minuteUTC: 0 },
  internal.automation.cleanupExpiredReceipts,
  {},
);

export default crons;
