import { getStore } from "@/lib/store";
import type { MetaConnection } from "@/types";

export const META_DEFAULT_VERSION = "v22.0";
export const META_DEFAULT_HOST = "graph.instagram.com" as const;

export class MetaError extends Error {
  status?: number;
  code?: string;
  constructor(message: string, status?: number, code?: string) {
    super(message);
    this.name = "MetaError";
    this.status = status;
    this.code = code;
  }
}

export class MetaNotConfigured extends MetaError {
  constructor() {
    super(
      "Instagram/Meta no está configurado. Añade META_ACCESS_TOKEN y META_IG_USER_ID en .env.local o en Ajustes.",
      401,
    );
    this.name = "MetaNotConfigured";
  }
}

export function getMetaConfig(): MetaConnection {
  const store = getStore();
  const host =
    (process.env.META_GRAPH_HOST as MetaConnection["graphHost"] | undefined) ||
    store.meta.graphHost ||
    META_DEFAULT_HOST;
  return {
    accessToken: process.env.META_ACCESS_TOKEN || store.meta.accessToken,
    igUserId: process.env.META_IG_USER_ID || store.meta.igUserId,
    igUsername: store.meta.igUsername,
    graphHost: host === "graph.facebook.com" ? "graph.facebook.com" : "graph.instagram.com",
    apiVersion: process.env.META_API_VERSION || store.meta.apiVersion || META_DEFAULT_VERSION,
  };
}

export function isMetaConfigured(): boolean {
  const c = getMetaConfig();
  return Boolean(c.accessToken && c.igUserId);
}

export function setMetaConnection(partial: Partial<MetaConnection>): MetaConnection {
  const store = getStore();
  store.meta = { ...store.meta, ...partial };
  return store.meta;
}

function baseUrl(cfg = getMetaConfig()): string {
  return `https://${cfg.graphHost}/${cfg.apiVersion}`;
}

async function metaFetch<T>(
  path: string,
  opts: {
    method?: "GET" | "POST" | "DELETE";
    query?: Record<string, string | undefined>;
    body?: Record<string, unknown>;
  } = {},
): Promise<T> {
  const cfg = getMetaConfig();
  if (!cfg.accessToken) throw new MetaNotConfigured();

  const method = opts.method ?? "GET";
  const url = new URL(`${baseUrl(cfg)}${path.startsWith("/") ? path : `/${path}`}`);
  for (const [k, v] of Object.entries(opts.query ?? {})) {
    if (v !== undefined && v !== "") url.searchParams.set(k, v);
  }
  // Muchos endpoints de Graph aceptan el token en query; Bearer como respaldo.
  url.searchParams.set("access_token", cfg.accessToken);

  const res = await fetch(url.toString(), {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${cfg.accessToken}`,
    },
    body: method === "GET" ? undefined : JSON.stringify(opts.body ?? {}),
    cache: "no-store",
  });

  let json: {
    error?: { message?: string; code?: number; error_subcode?: number; type?: string };
  } & T;
  try {
    json = (await res.json()) as typeof json;
  } catch {
    throw new MetaError(`Meta respondió con un formato inesperado (HTTP ${res.status}).`, res.status);
  }

  if (!res.ok || json.error) {
    const msg = json.error?.message || `Meta devolvió HTTP ${res.status}`;
    throw new MetaError(msg, res.status, String(json.error?.code ?? ""));
  }
  return json;
}

export interface IgMedia {
  id: string;
  caption?: string;
  media_type?: string;
  media_product_type?: string;
  permalink?: string;
  timestamp?: string;
  thumbnail_url?: string;
  comments_count?: number;
}

export interface IgComment {
  id: string;
  text?: string;
  username?: string;
  timestamp?: string;
  hidden?: boolean;
  from?: { id?: string; username?: string };
  parent_id?: string;
  replies?: { data?: IgComment[] };
}

export interface IgConversation {
  id: string;
  updated_time?: string;
  participants?: { data?: Array<{ id: string; username?: string }> };
}

export interface IgDmMessage {
  id: string;
  message?: string;
  created_time?: string;
  from?: { id: string; username?: string };
}

export async function getIgProfile(): Promise<{ id: string; username?: string }> {
  const cfg = getMetaConfig();
  if (!cfg.igUserId) throw new MetaNotConfigured();
  return metaFetch(`/${cfg.igUserId}`, {
    query: { fields: "id,username" },
  });
}

export async function listRecentMedia(limit = 12): Promise<IgMedia[]> {
  const cfg = getMetaConfig();
  if (!cfg.igUserId) throw new MetaNotConfigured();
  const json = await metaFetch<{ data?: IgMedia[] }>(`/${cfg.igUserId}/media`, {
    query: {
      fields: "id,caption,media_type,media_product_type,permalink,timestamp,thumbnail_url,comments_count",
      limit: String(Math.min(limit, 25)),
    },
  });
  return json.data ?? [];
}

export async function listMediaComments(mediaId: string, limit = 50): Promise<IgComment[]> {
  const json = await metaFetch<{ data?: IgComment[] }>(`/${mediaId}/comments`, {
    query: {
      fields: "id,text,username,timestamp,from,parent_id,replies{id,text,username,timestamp,from}",
      limit: String(Math.min(limit, 100)),
    },
  });
  return json.data ?? [];
}

export async function replyToComment(commentId: string, message: string): Promise<{ id: string }> {
  return metaFetch(`/${commentId}/replies`, {
    method: "POST",
    body: { message },
  });
}

export async function sendDm(recipientId: string, text: string): Promise<{ message_id?: string; recipient_id?: string }> {
  const cfg = getMetaConfig();
  if (!cfg.igUserId) throw new MetaNotConfigured();
  return metaFetch(`/${cfg.igUserId}/messages`, {
    method: "POST",
    body: {
      recipient: { id: recipientId },
      message: { text },
    },
  });
}

export async function listConversations(limit = 20): Promise<IgConversation[]> {
  const cfg = getMetaConfig();
  if (!cfg.igUserId) throw new MetaNotConfigured();
  try {
    const json = await metaFetch<{ data?: IgConversation[] }>(`/${cfg.igUserId}/conversations`, {
      query: {
        platform: "instagram",
        fields: "id,updated_time,participants",
        limit: String(Math.min(limit, 50)),
      },
    });
    return json.data ?? [];
  } catch {
    return [];
  }
}

export async function listConversationMessages(
  conversationId: string,
  limit = 30,
): Promise<IgDmMessage[]> {
  const json = await metaFetch<{ data?: IgDmMessage[] }>(`/${conversationId}/messages`, {
    query: {
      fields: "id,message,created_time,from",
      limit: String(Math.min(limit, 50)),
    },
  });
  return json.data ?? [];
}

export async function subscribeAppWebhooks(
  fields = "comments,messages,messaging_postbacks,messaging_seen",
): Promise<{ success?: boolean }> {
  return metaFetch(`/me/subscribed_apps`, {
    method: "POST",
    query: { subscribed_fields: fields },
    body: {},
  });
}

export function getWebhookVerifyToken(): string | undefined {
  return process.env.META_WEBHOOK_VERIFY_TOKEN;
}

export function getMetaAppSecret(): string | undefined {
  return process.env.META_APP_SECRET;
}
