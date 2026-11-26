import { getBrand } from "@/lib/brand";
import { generateText } from "@/lib/llm";
import {
  getMetaConfig,
  listConversationMessages,
  listConversations,
  listMediaComments,
  listRecentMedia,
  replyToComment,
  sendDm,
} from "@/lib/meta";
import {
  findInboxByExternal,
  getInboxAutomation,
  updateInboxMessage,
  upsertInboxMessage,
} from "@/lib/store";
import type { InboxMessage } from "@/types";

function newId(): string {
  return crypto.randomUUID();
}

export async function syncCommentsFromMeta(limitMedia = 10): Promise<number> {
  const media = await listRecentMedia(limitMedia);
  let added = 0;
  for (const m of media) {
    const comments = await listMediaComments(m.id);
    for (const c of comments) {
      if (!c.id || !c.text) continue;
      if (!findInboxByExternal("comment", c.id)) {
        upsertInboxMessage({
          id: newId(),
          kind: "comment",
          externalId: c.id,
          threadId: m.id,
          mediaId: m.id,
          parentCommentId: c.parent_id ?? null,
          fromId: c.from?.id || c.username || "unknown",
          fromUsername: c.from?.username || c.username || null,
          text: c.text,
          createdAt: c.timestamp || new Date().toISOString(),
          permalink: m.permalink ?? null,
          status: "open",
          direction: "inbound",
        });
        added += 1;
      }

      for (const r of c.replies?.data ?? []) {
        if (!r.id || !r.text) continue;
        if (findInboxByExternal("comment", r.id)) continue;
        upsertInboxMessage({
          id: newId(),
          kind: "comment",
          externalId: r.id,
          threadId: m.id,
          mediaId: m.id,
          parentCommentId: c.id,
          fromId: r.from?.id || r.username || "unknown",
          fromUsername: r.from?.username || r.username || null,
          text: r.text,
          createdAt: r.timestamp || new Date().toISOString(),
          permalink: m.permalink ?? null,
          status: "open",
          direction: "inbound",
        });
        added += 1;
      }
    }
  }
  return added;
}

export async function syncDmsFromMeta(limitConversations = 15): Promise<number> {
  const cfg = getMetaConfig();
  const conversations = await listConversations(limitConversations);
  let added = 0;
  for (const conv of conversations) {
    const messages = await listConversationMessages(conv.id);
    for (const msg of messages) {
      if (!msg.id) continue;
      if (findInboxByExternal("dm", msg.id)) continue;
      const text = (msg.message || "").trim();
      if (!text) continue;
      const fromId = msg.from?.id || "unknown";
      const isOutbound = Boolean(cfg.igUserId && fromId === cfg.igUserId);
      upsertInboxMessage({
        id: newId(),
        kind: "dm",
        externalId: msg.id,
        threadId: conv.id,
        fromId,
        fromUsername: msg.from?.username || null,
        text,
        createdAt: msg.created_time || new Date().toISOString(),
        status: isOutbound ? "replied" : "open",
        direction: isOutbound ? "outbound" : "inbound",
      });
      added += 1;
    }
  }
  return added;
}

export async function generateAutoReply(item: InboxMessage): Promise<string> {
  const brand = await getBrand();
  const automation = getInboxAutomation();
  const kindLabel = item.kind === "comment" ? "comentario público" : "mensaje directo";

  const system = [
    `Eres el asistente de respuesta de "${brand.name || "la organización"}" en Instagram.`,
    brand.mission ? `Misión: ${brand.mission}` : "",
    brand.tone ? `Tono: ${brand.tone}` : "Tono: cercano, claro y respetuoso.",
    brand.audience ? `Audiencia: ${brand.audience}` : "",
    "Responde en español.",
    `Máximo ${automation.maxChars} caracteres.`,
    "No inventes datos, promesas ni enlaces que no conozcas.",
    "No uses hashtags ni emojis en exceso.",
    item.kind === "dm" && automation.discloseBot
      ? "Si aplica, puedes mencionar brevemente que es una respuesta asistida."
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const user = [
    `Tipo: ${kindLabel}`,
    item.fromUsername ? `De: @${item.fromUsername}` : `De: ${item.fromId}`,
    `Texto recibido:\n"""${item.text}"""`,
    "Escribe solo el texto de la respuesta, sin comillas ni prefijos.",
  ].join("\n");

  const text = await generateText(system, user, {
    maxTokens: Math.max(64, Math.round(automation.maxChars * 1.2)),
    temperature: 0.6,
  });
  return text.slice(0, automation.maxChars);
}

export async function replyInboxItem(
  item: InboxMessage,
  text: string,
  opts: { auto?: boolean } = {},
): Promise<InboxMessage> {
  const message = text.trim();
  if (!message) throw new Error("El mensaje de respuesta está vacío.");

  if (item.kind === "comment") {
    await replyToComment(item.externalId, message);
  } else {
    await sendDm(item.fromId, message);
  }

  const updated = updateInboxMessage(item.id, {
    status: opts.auto ? "auto_replied" : "replied",
    replyText: message,
    repliedAt: new Date().toISOString(),
    autoReplied: Boolean(opts.auto),
  });
  return updated ?? item;
}

export async function maybeAutoReply(item: InboxMessage): Promise<InboxMessage | null> {
  if (item.direction !== "inbound") return null;
  if (item.status !== "open") return null;

  const automation = getInboxAutomation();
  const enabled =
    (item.kind === "comment" && automation.commentsEnabled) ||
    (item.kind === "dm" && automation.messagesEnabled);
  if (!enabled) return null;

  const cfg = getMetaConfig();
  if (cfg.igUserId && item.fromId === cfg.igUserId) return null;
  if (cfg.igUsername && item.fromUsername === cfg.igUsername) return null;

  try {
    let reply = await generateAutoReply(item);
    if (item.kind === "dm" && automation.discloseBot && !/bot|automat|asistid/i.test(reply)) {
      reply = `${reply}\n\n(Respuesta asistida)`;
    }
    return await replyInboxItem(item, reply, { auto: true });
  } catch {
    return null;
  }
}

export function ingestCommentEvent(value: {
  id?: string;
  text?: string;
  from?: { id?: string; username?: string };
  media?: { id?: string };
  parent_id?: string;
}): InboxMessage | null {
  if (!value.id || !value.text) return null;
  const existing = findInboxByExternal("comment", value.id);
  if (existing) return existing;

  return upsertInboxMessage({
    id: newId(),
    kind: "comment",
    externalId: value.id,
    threadId: value.media?.id || value.id,
    mediaId: value.media?.id ?? null,
    parentCommentId: value.parent_id ?? null,
    fromId: value.from?.id || "unknown",
    fromUsername: value.from?.username || null,
    text: value.text,
    createdAt: new Date().toISOString(),
    status: "open",
    direction: "inbound",
  });
}

export function ingestDmEvent(payload: {
  mid?: string;
  text?: string;
  senderId: string;
  recipientId: string;
  timestamp?: number;
  isEcho?: boolean;
}): InboxMessage | null {
  if (!payload.mid || !payload.text?.trim()) return null;
  const existing = findInboxByExternal("dm", payload.mid);
  if (existing) return existing;

  const cfg = getMetaConfig();
  const isOutbound = Boolean(
    payload.isEcho || (cfg.igUserId && payload.senderId === cfg.igUserId),
  );

  return upsertInboxMessage({
    id: newId(),
    kind: "dm",
    externalId: payload.mid,
    threadId: isOutbound ? payload.recipientId : payload.senderId,
    fromId: payload.senderId,
    fromUsername: null,
    text: payload.text.trim(),
    createdAt: payload.timestamp
      ? new Date(payload.timestamp).toISOString()
      : new Date().toISOString(),
    status: isOutbound ? "replied" : "open",
    direction: isOutbound ? "outbound" : "inbound",
  });
}
