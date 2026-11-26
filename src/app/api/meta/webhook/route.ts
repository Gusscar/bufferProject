import { createHmac, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { ingestCommentEvent, ingestDmEvent, maybeAutoReply } from "@/lib/inbox";
import { getMetaAppSecret, getWebhookVerifyToken } from "@/lib/meta";

export const dynamic = "force-dynamic";

/** Meta webhook verification (hub.challenge). */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");
  const expected = getWebhookVerifyToken();

  if (mode === "subscribe" && expected && token === expected && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }
  return NextResponse.json({ error: "Verificación de webhook fallida." }, { status: 403 });
}

function verifySignature(rawBody: string, signatureHeader: string | null): boolean {
  const secret = getMetaAppSecret();
  if (!secret) return true; // sin secreto configurado, aceptar (dev)
  if (!signatureHeader?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const received = signatureHeader.slice("sha256=".length);
  try {
    return timingSafeEqual(Buffer.from(expected), Buffer.from(received));
  } catch {
    return false;
  }
}

type WebhookBody = {
  object?: string;
  entry?: Array<{
    id?: string;
    time?: number;
    changes?: Array<{
      field?: string;
      value?: {
        id?: string;
        text?: string;
        from?: { id?: string; username?: string };
        media?: { id?: string; media_product_type?: string };
        parent_id?: string;
      };
    }>;
    messaging?: Array<{
      sender?: { id?: string };
      recipient?: { id?: string };
      timestamp?: number;
      message?: {
        mid?: string;
        text?: string;
        is_echo?: boolean;
      };
    }>;
  }>;
};

export async function POST(request: Request) {
  const raw = await request.text();
  const signature = request.headers.get("x-hub-signature-256");
  if (!verifySignature(raw, signature)) {
    return NextResponse.json({ error: "Firma inválida." }, { status: 401 });
  }

  let body: WebhookBody;
  try {
    body = JSON.parse(raw) as WebhookBody;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  // Responder 200 rápido; procesar de forma síncrona pero breve (serverless).
  const tasks: Promise<unknown>[] = [];

  for (const entry of body.entry ?? []) {
    for (const change of entry.changes ?? []) {
      if (change.field === "comments" || change.field === "live_comments") {
        const item = ingestCommentEvent(change.value ?? {});
        if (item) tasks.push(maybeAutoReply(item));
      }
    }

    for (const event of entry.messaging ?? []) {
      const msg = event.message;
      if (!msg?.mid || !event.sender?.id || !event.recipient?.id) continue;
      const item = ingestDmEvent({
        mid: msg.mid,
        text: msg.text,
        senderId: event.sender.id,
        recipientId: event.recipient.id,
        timestamp: event.timestamp,
        isEcho: Boolean(msg.is_echo),
      });
      if (item) tasks.push(maybeAutoReply(item));
    }
  }

  await Promise.allSettled(tasks);
  return NextResponse.json({ ok: true });
}
