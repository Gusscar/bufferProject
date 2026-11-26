import { NextResponse } from "next/server";
import {
  generateAutoReply,
  replyInboxItem,
  syncCommentsFromMeta,
  syncDmsFromMeta,
} from "@/lib/inbox";
import {
  getIgProfile,
  getMetaConfig,
  isMetaConfigured,
  MetaError,
  MetaNotConfigured,
  setMetaConnection,
  subscribeAppWebhooks,
} from "@/lib/meta";
import {
  getInboxAutomation,
  getPublicBaseUrl,
  getStore,
  listInbox,
  setInboxAutomation,
  updateInboxMessage,
} from "@/lib/store";
import type { InboxAutomation, InboxMessage, MetaConnection } from "@/types";

export const dynamic = "force-dynamic";

type Body =
  | { op: "status" }
  | {
      op: "setConnection";
      accessToken: string;
      igUserId: string;
      graphHost?: MetaConnection["graphHost"];
      apiVersion?: string;
    }
  | { op: "setAutomation"; automation: Partial<InboxAutomation> }
  | { op: "sync"; comments?: boolean; dms?: boolean }
  | { op: "list"; kind?: InboxMessage["kind"] | "all"; status?: InboxMessage["status"] | "all" }
  | { op: "reply"; id: string; text: string }
  | { op: "draftReply"; id: string }
  | { op: "autoReply"; id: string }
  | { op: "ignore"; id: string }
  | { op: "subscribeWebhooks" }
  | { op: "testConnection" };

function statusPayload() {
  const cfg = getMetaConfig();
  const configured = isMetaConfigured();
  const base = getPublicBaseUrl();
  return {
    configured,
    igUserId: cfg.igUserId ? `${cfg.igUserId.slice(0, 4)}…` : null,
    igUsername: cfg.igUsername ?? null,
    graphHost: cfg.graphHost,
    apiVersion: cfg.apiVersion,
    hasToken: Boolean(cfg.accessToken),
    tokenFromEnv: Boolean(process.env.META_ACCESS_TOKEN),
    webhookUrl: base ? `${base}/api/meta/webhook` : null,
    webhookVerifyConfigured: Boolean(process.env.META_WEBHOOK_VERIFY_TOKEN),
    automation: getInboxAutomation(),
    inboxCount: getStore().inbox.length,
    openCount: getStore().inbox.filter((i) => i.status === "open" && i.direction === "inbound")
      .length,
  };
}

export async function GET() {
  return NextResponse.json(statusPayload());
}

export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "JSON inválido en el cuerpo." }, { status: 400 });
  }

  try {
    switch (body.op) {
      case "status":
        return NextResponse.json(statusPayload());

      case "setConnection": {
        const accessToken = body.accessToken.trim();
        const igUserId = body.igUserId.trim();
        if (!accessToken || !igUserId) {
          return NextResponse.json(
            { error: "Faltan accessToken o igUserId." },
            { status: 400 },
          );
        }
        setMetaConnection({
          accessToken,
          igUserId,
          ...(body.graphHost ? { graphHost: body.graphHost } : {}),
          ...(body.apiVersion ? { apiVersion: body.apiVersion } : {}),
        });
        try {
          const profile = await getIgProfile();
          setMetaConnection({ igUsername: profile.username });
        } catch {
          /* token puede ser válido aunque el perfil falle temporalmente */
        }
        return NextResponse.json({ ok: true, ...statusPayload() });
      }

      case "setAutomation": {
        const automation = setInboxAutomation(body.automation);
        return NextResponse.json({ ok: true, automation });
      }

      case "testConnection": {
        if (!isMetaConfigured()) throw new MetaNotConfigured();
        const profile = await getIgProfile();
        setMetaConnection({ igUsername: profile.username, igUserId: profile.id });
        return NextResponse.json({ ok: true, profile, ...statusPayload() });
      }

      case "subscribeWebhooks": {
        if (!isMetaConfigured()) throw new MetaNotConfigured();
        const result = await subscribeAppWebhooks();
        return NextResponse.json({ ok: true, result });
      }

      case "sync": {
        if (!isMetaConfigured()) throw new MetaNotConfigured();
        const doComments = body.comments !== false;
        const doDms = body.dms !== false;
        const commentsAdded = doComments ? await syncCommentsFromMeta() : 0;
        const dmsAdded = doDms ? await syncDmsFromMeta() : 0;
        return NextResponse.json({
          ok: true,
          commentsAdded,
          dmsAdded,
          items: listInbox(),
        });
      }

      case "list": {
        let items = listInbox();
        if (body.kind && body.kind !== "all") {
          items = items.filter((i) => i.kind === body.kind);
        }
        if (body.status && body.status !== "all") {
          items = items.filter((i) => i.status === body.status);
        }
        return NextResponse.json({ items, ...statusPayload() });
      }

      case "reply": {
        if (!isMetaConfigured()) throw new MetaNotConfigured();
        const item = listInbox().find((i) => i.id === body.id);
        if (!item) {
          return NextResponse.json({ error: "Mensaje no encontrado." }, { status: 404 });
        }
        const updated = await replyInboxItem(item, body.text);
        return NextResponse.json({ ok: true, item: updated });
      }

      case "draftReply": {
        const item = listInbox().find((i) => i.id === body.id);
        if (!item) {
          return NextResponse.json({ error: "Mensaje no encontrado." }, { status: 404 });
        }
        const draft = await generateAutoReply(item);
        return NextResponse.json({ ok: true, draft });
      }

      case "autoReply": {
        if (!isMetaConfigured()) throw new MetaNotConfigured();
        const item = listInbox().find((i) => i.id === body.id);
        if (!item) {
          return NextResponse.json({ error: "Mensaje no encontrado." }, { status: 404 });
        }
        // Forzar intento aunque automation esté off (acción manual "responder con IA")
        const draft = await generateAutoReply(item);
        const updated = await replyInboxItem(item, draft, { auto: true });
        return NextResponse.json({ ok: true, item: updated });
      }

      case "ignore": {
        const updated = updateInboxMessage(body.id, { status: "ignored" });
        if (!updated) {
          return NextResponse.json({ error: "Mensaje no encontrado." }, { status: 404 });
        }
        return NextResponse.json({ ok: true, item: updated });
      }

      default:
        return NextResponse.json({ error: "Operación no soportada." }, { status: 400 });
    }
  } catch (err) {
    if (err instanceof MetaNotConfigured || (err instanceof MetaError && err.status === 401)) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    const message = err instanceof Error ? err.message : "Error inesperado.";
    const status = err instanceof MetaError && err.status ? err.status : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
