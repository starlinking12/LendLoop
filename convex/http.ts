import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import {
  authenticateN8nRequest,
  parseAcknowledgementRequest,
  parseOverdueBatchRequest,
} from "./lib/httpIntegration";

const http = httpRouter();

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

async function isAuthenticated(request: Request, rawBody: string) {
  return authenticateN8nRequest(
    request.headers,
    rawBody,
    process.env.N8N_TO_CONVEX_HMAC_SECRET ?? "",
  );
}

http.route({
  path: "/n8n/overdue",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const rawBody = await request.text();
    if (rawBody.length > 4_096) return json({ error: "Request too large" }, 413);
    if (!(await isAuthenticated(request, rawBody))) return json({ error: "Unauthorized" }, 401);
    const batch = parseOverdueBatchRequest(rawBody, request.headers.get("x-lendloop-event-id"));
    if (!batch) return json({ error: "Invalid batch request" }, 400);

    try {
      const result = await ctx.runMutation(internal.automation.claimOverdueBatch, {
        batchId: batch.batchId,
        today: new Date().toISOString().slice(0, 10),
      });
      return json(result);
    } catch {
      return json({ error: "Unable to prepare overdue reminders" }, 500);
    }
  }),
});

http.route({
  path: "/n8n/ack",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const rawBody = await request.text();
    if (rawBody.length > 4_096) return json({ error: "Request too large" }, 413);
    if (!(await isAuthenticated(request, rawBody))) return json({ error: "Unauthorized" }, 401);
    const headerEventId = request.headers.get("x-lendloop-event-id");
    const acknowledgement = parseAcknowledgementRequest(rawBody, headerEventId);
    if (!acknowledgement) return json({ error: "Invalid acknowledgement" }, 400);

    try {
      const result = await ctx.runMutation(internal.automation.acknowledge, {
        eventId: acknowledgement.eventId as Id<"automationEvents">,
        attempt: acknowledgement.attempt,
        outcome: acknowledgement.outcome,
        detail: acknowledgement.detail,
        receiptEventId: `${acknowledgement.eventId}:${acknowledgement.attempt}`,
      });
      return json(result);
    } catch {
      return json({ error: "Unable to record acknowledgement" }, 400);
    }
  }),
});

export default http;
