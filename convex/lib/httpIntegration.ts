import { verifyWebhook } from "./webhookSecurity";

export type AcknowledgementPayload = {
  eventId: string;
  attempt: number;
  outcome: "sent" | "failed";
  detail?: string;
};

export async function authenticateN8nRequest(
  headers: Headers,
  rawBody: string,
  secret: string,
) {
  return verifyWebhook(
    secret,
    headers.get("x-lendloop-timestamp"),
    headers.get("x-lendloop-event-id"),
    headers.get("x-lendloop-signature"),
    rawBody,
  );
}

export function parseOverdueBatchRequest(rawBody: string, headerEventId: string | null) {
  if (rawBody.length > 4_096 || !headerEventId ||
      !/^overdue-batch-\d{4}-\d{2}-\d{2}$/.test(headerEventId)) return null;
  const date = headerEventId.slice("overdue-batch-".length);
  const parsedDate = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) return null;
  try {
    const body: unknown = JSON.parse(rawBody);
    if (!body || typeof body !== "object" || Array.isArray(body)) return null;
    return { batchId: headerEventId };
  } catch {
    return null;
  }
}

export function parseAcknowledgementRequest(
  rawBody: string,
  headerEventId: string | null,
): AcknowledgementPayload | null {
  if (rawBody.length > 4_096 || !headerEventId) return null;
  try {
    const body = JSON.parse(rawBody) as Partial<AcknowledgementPayload>;
    if (
      body.eventId !== headerEventId ||
      !Number.isSafeInteger(body.attempt) ||
      (body.attempt ?? -1) < 0 ||
      (body.outcome !== "sent" && body.outcome !== "failed") ||
      (body.detail !== undefined && (typeof body.detail !== "string" || !/^[a-z0-9-]{1,80}$/.test(body.detail)))
    ) return null;
    return {
      eventId: body.eventId,
      attempt: body.attempt!,
      outcome: body.outcome,
      detail: body.detail,
    };
  } catch {
    return null;
  }
}
