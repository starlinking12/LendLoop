import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { verifyWebhook } from "./lib/webhookSecurity";

const http = httpRouter();

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

async function authenticateN8n(request: Request, rawBody: string) {
  const secret = process.env.N8N_TO_CONVEX_HMAC_SECRET;
  const timestamp = request.headers.get("x-lendloop-timestamp");
  const eventId = request.headers.get("x-lendloop-event-id");
  const signature = request.headers.get("x-lendloop-signature");
  return verifyWebhook(secret ?? "", timestamp, eventId, signature, rawBody);
}

http.route({
  path: "/n8n/overdue",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const rawBody = await request.text();
    if (rawBody.length > 4_096) return json({ error: "Request too large" }, 413);
    if (!(await authenticateN8n(request, rawBody))) return json({ error: "Unauthorized" }, 401);

    const batchId = request.headers.get("x-lendloop-event-id");
    if (!batchId?.startsWith("overdue-batch-")) return json({ error: "Invalid batch identifier" }, 400);
    try {
      const result = await ctx.runMutation(internal.automation.claimOverdueBatch, {
        batchId,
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
    if (!(await authenticateN8n(request, rawBody))) return json({ error: "Unauthorized" }, 401);

    const headerEventId = request.headers.get("x-lendloop-event-id");
    try {
      const body = JSON.parse(rawBody) as {
        eventId?: string;
        attempt?: number;
        outcome?: string;
        detail?: string;
      };
      if (
        !headerEventId ||
        body.eventId !== headerEventId ||
        !Number.isSafeInteger(body.attempt) || (body.attempt ?? -1) < 0 ||
        !["sent", "failed"].includes(body.outcome ?? "") ||
        (body.detail !== undefined && !/^[a-z0-9-]{1,80}$/.test(body.detail))
      ) {
        return json({ error: "Invalid acknowledgement" }, 400);
      }

      const result = await ctx.runMutation(internal.automation.acknowledge, {
        eventId: body.eventId as Id<"automationEvents">,
        attempt: body.attempt!,
        outcome: body.outcome as "sent" | "failed",
        detail: body.detail,
        receiptEventId: `${headerEventId}:${body.attempt}`,
      });
      return json(result);
    } catch {
      return json({ error: "Unable to record acknowledgement" }, 400);
    }
  }),
});

export default http;
