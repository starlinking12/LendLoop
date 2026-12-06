import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.daily(
  "clean expired n8n integration receipts",
  { hourUTC: 3, minuteUTC: 0 },
  internal.automation.cleanupExpiredReceipts,
  {},
);

export default crons;
