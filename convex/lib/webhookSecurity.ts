const encoder = new TextEncoder();
const MAX_CLOCK_SKEW_SECONDS = 300;

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function fromHex(value: string): Uint8Array | null {
  if (!/^[a-f0-9]{64}$/i.test(value)) return null;
  const bytes = new Uint8Array(32);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(value.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

function constantTimeEqual(left: Uint8Array, right: Uint8Array): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left[index] ^ right[index];
  }
  return difference === 0;
}

export function webhookMessage(timestamp: string, eventId: string, rawBody: string): string {
  return `${timestamp}.${eventId}.${rawBody}`;
}

export async function signWebhook(
  secret: string,
  timestamp: string,
  eventId: string,
  rawBody: string,
): Promise<string> {
  if (secret.length < 32) throw new Error("Webhook signing secret must be at least 32 characters");
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(webhookMessage(timestamp, eventId, rawBody)),
  );
  return `sha256=${toHex(new Uint8Array(signature))}`;
}

export async function verifyWebhook(
  secret: string,
  timestamp: string | null,
  eventId: string | null,
  signature: string | null,
  rawBody: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<boolean> {
  if (!secret || secret.length < 32 || !timestamp || !eventId || !signature) return false;
  if (!/^\d{10}$/.test(timestamp) || !/^[A-Za-z0-9:_-]{8,128}$/.test(eventId)) return false;
  const timestampSeconds = Number(timestamp);
  if (!Number.isSafeInteger(timestampSeconds) ||
      Math.abs(nowSeconds - timestampSeconds) > MAX_CLOCK_SKEW_SECONDS) return false;
  const supplied = signature.startsWith("sha256=") ? fromHex(signature.slice(7)) : null;
  if (!supplied) return false;
  const expected = fromHex((await signWebhook(secret, timestamp, eventId, rawBody)).slice(7));
  return expected !== null && constantTimeEqual(expected, supplied);
}
