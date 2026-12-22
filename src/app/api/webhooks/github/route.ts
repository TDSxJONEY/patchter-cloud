/**
 * GitHub App webhook intake.
 *
 * Order matters: read the RAW body -> verify signature -> then parse. Any
 * unverified payload is rejected with 401 and never touched. Verified
 * deliveries go straight into durable processing (job row = idempotency gate).
 */

import { requireEnv } from "@/lib/env";
import { processWebhookEvent } from "@/lib/webhooks";
import {
  DELIVERY_HEADER,
  EVENT_HEADER,
  SIGNATURE_HEADER,
  verifyWebhookSignature,
} from "@/lib/github/webhook";

export async function POST(request: Request): Promise<Response> {
  const rawBody = await request.text();
  const signature = request.headers.get(SIGNATURE_HEADER);

  if (!verifyWebhookSignature(rawBody, signature, requireEnv("GITHUB_WEBHOOK_SECRET"))) {
    return Response.json({ error: "invalid signature" }, { status: 401 });
  }

  const event = request.headers.get(EVENT_HEADER) ?? "unknown";
  const deliveryId = request.headers.get(DELIVERY_HEADER) ?? "unknown";

  // Parsing happens only after verification.
  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return Response.json({ error: "invalid JSON body" }, { status: 400 });
  }

  try {
    const outcome = await processWebhookEvent(event, payload, deliveryId);
    return Response.json({ ok: true, event, deliveryId, ...outcome });
  } catch (error) {
    // A processing failure must still not make GitHub redeliver forever:
    // log loudly, ack with 500 semantics via detail, and let the sweeper retry.
    console.error(`[webhook] ${event} ${deliveryId} failed:`, error);
    return Response.json(
      { ok: false, event, deliveryId, error: "webhook processing failed" },
      { status: 500 },
    );
  }
}
