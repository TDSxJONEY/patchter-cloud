/**
 * GitHub App webhook intake.
 *
 * Order matters: read the RAW body -> verify signature -> then parse. Any
 * unverified payload is rejected with 401 and never touched. Verified
 * deliveries are acknowledged immediately (GitHub times out after 10s) —
 * durable handling (dedupe + dispatch) lands in Phase 2.
 */

import { requireEnv } from "@/lib/env";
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
  let payload: unknown = null;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return Response.json({ error: "invalid JSON body" }, { status: 400 });
  }

  const summary = summarize(event, payload as Record<string, unknown>);
  // intake visibility until the jobs pipeline lands in Phase 2
  console.log(`[webhook] ${event} delivery=${deliveryId} ${summary}`);

  return Response.json({
    ok: true,
    event,
    deliveryId,
    action: (payload as Record<string, unknown>).action ?? null,
  });
}

function summarize(event: string, payload: Record<string, unknown>): string {
  const repo = (payload.repository as Record<string, unknown> | undefined)?.full_name;
  const pr = payload.pull_request as Record<string, unknown> | undefined;
  const action = payload.action;
  const parts = [String(action ?? event)];
  if (repo) parts.push(`repo=${repo}`);
  if (pr?.number !== undefined) parts.push(`pr=${pr.number}`);
  if (event === "installation" && payload.installation) {
    const inst = payload.installation as Record<string, unknown>;
    parts.push(`installation=${inst.id}`);
  }
  return parts.join(" ");
}