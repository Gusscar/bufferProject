import type {
  AppStore,
  BrandProfile,
  InboxAutomation,
  InboxMessage,
  KpiSnapshot,
  MetaConnection,
  PublishAutomation,
  SkinId,
} from "@/types";

declare global {
  var __appStore: AppStore | undefined;
}

export const DEFAULT_BRAND: BrandProfile = {
  name: "Niños de la Luz Venezuela",
  mission: "",
  tone: "",
  audience: "",
  visualStyle: "",
  hashtags: "#NiñosDeLaLuz #Venezuela #Solidaridad",
  cta: "¿Nos ayudas a seguir iluminando vidas? Comparte o escribe en comentarios.",
};

export const DEFAULT_PUBLISH_AUTOMATION: PublishAutomation = {
  rssUrl: "",
  sheetsCsvUrl: "",
  defaultChannelIds: [],
  importLimit: 5,
  evergreen: {
    enabled: false,
    intervalWeeks: 4,
    minReactions: 10,
    channelIds: [],
    lastRunAt: null,
    republishedIds: [],
  },
};

export const DEFAULT_META: MetaConnection = {
  accessToken: undefined,
  igUserId: undefined,
  igUsername: undefined,
  graphHost: "graph.instagram.com",
  apiVersion: "v22.0",
};

export const DEFAULT_INBOX_AUTOMATION: InboxAutomation = {
  commentsEnabled: false,
  messagesEnabled: false,
  discloseBot: true,
  maxChars: 280,
};

const defaults = (): AppStore => ({
  bufferApiKey: undefined,
  pollinationsApiKey: undefined,
  pollinationsModel: "flux",
  llmModel: "openai",
  imageSeed: Math.floor(Math.random() * 1_000_000),
  snapshots: [],
  bufferCache: {},
  brand: DEFAULT_BRAND,
  skinId: "ninos-de-la-luz" as SkinId,
  meta: { ...DEFAULT_META },
  inboxAutomation: { ...DEFAULT_INBOX_AUTOMATION },
  inbox: [],
  publishAutomation: { ...DEFAULT_PUBLISH_AUTOMATION, evergreen: { ...DEFAULT_PUBLISH_AUTOMATION.evergreen } },
});

export function getStore(): AppStore {
  if (!globalThis.__appStore) {
    globalThis.__appStore = defaults();
  } else {
    // Hot reload / store antiguo sin campos de inbox
    const s = globalThis.__appStore;
    if (!s.meta) s.meta = { ...DEFAULT_META };
    if (!s.inboxAutomation) s.inboxAutomation = { ...DEFAULT_INBOX_AUTOMATION };
    if (!Array.isArray(s.inbox)) s.inbox = [];
    if (!s.skinId) s.skinId = "ninos-de-la-luz";
    if (!s.publishAutomation) {
      s.publishAutomation = {
        ...DEFAULT_PUBLISH_AUTOMATION,
        evergreen: { ...DEFAULT_PUBLISH_AUTOMATION.evergreen },
      };
    }
    if (s.brand && s.brand.cta === undefined) s.brand.cta = "";
  }
  return globalThis.__appStore;
}

export function getPublishAutomation(): PublishAutomation {
  const s = getStore().publishAutomation;
  return {
    ...DEFAULT_PUBLISH_AUTOMATION,
    ...s,
    evergreen: {
      ...DEFAULT_PUBLISH_AUTOMATION.evergreen,
      ...(s?.evergreen ?? {}),
      republishedIds: [...(s?.evergreen?.republishedIds ?? [])],
    },
  };
}

export function setPublishAutomation(
  partial: Partial<PublishAutomation> & { evergreen?: Partial<PublishAutomation["evergreen"]> },
): PublishAutomation {
  const current = getPublishAutomation();
  const next: PublishAutomation = {
    ...current,
    ...partial,
    evergreen: {
      ...current.evergreen,
      ...(partial.evergreen ?? {}),
      republishedIds:
        partial.evergreen?.republishedIds ?? current.evergreen.republishedIds,
    },
  };
  getStore().publishAutomation = next;
  return next;
}

export function getBufferApiKey(): string | undefined {
  return process.env.BUFFER_API_KEY || getStore().bufferApiKey;
}

export function setBufferApiKey(key: string): void {
  getStore().bufferApiKey = key;
}

export function getPollinationsApiKey(): string | undefined {
  return process.env.POLLINATIONS_API_KEY || getStore().pollinationsApiKey;
}

export function setPollinationsApiKey(key: string): void {
  getStore().pollinationsApiKey = key;
}

export function getPublicBaseUrl(): string | undefined {
  const url = process.env.NEXT_PUBLIC_SITE_URL || process.env.SITE_URL;
  return url ? url.replace(/\/+$/, "") : undefined;
}

/* ---------- KPI snapshots ---------- */

export function listSnapshots(): KpiSnapshot[] {
  return [...getStore().snapshots].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
}

export function addSnapshot(input: Omit<KpiSnapshot, "id">): KpiSnapshot {
  const snapshot: KpiSnapshot = {
    ...input,
    id: crypto.randomUUID(),
  };
  const store = getStore();
  store.snapshots = [...store.snapshots, snapshot];
  return snapshot;
}

export function deleteSnapshot(id: string): boolean {
  const store = getStore();
  const before = store.snapshots.length;
  store.snapshots = store.snapshots.filter((s) => s.id !== id);
  return store.snapshots.length !== before;
}

/* ---------- Tiny TTL cache for Buffer reads ---------- */

export function cacheGet<T>(key: string): T | undefined {
  const hit = getStore().bufferCache[key];
  if (hit && Date.now() - hit.ts < 60_000) return hit.value as T;
  if (hit) delete getStore().bufferCache[key];
  return undefined;
}

export function cacheSet<T>(key: string, value: T): void {
  getStore().bufferCache[key] = { ts: Date.now(), value };
}

/* ---------- Instagram inbox ---------- */

export function getInboxAutomation(): InboxAutomation {
  return { ...DEFAULT_INBOX_AUTOMATION, ...getStore().inboxAutomation };
}

export function setInboxAutomation(partial: Partial<InboxAutomation>): InboxAutomation {
  const next = { ...getInboxAutomation(), ...partial };
  getStore().inboxAutomation = next;
  return next;
}

export function listInbox(): InboxMessage[] {
  return [...getStore().inbox].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function upsertInboxMessage(item: InboxMessage): InboxMessage {
  const store = getStore();
  const idx = store.inbox.findIndex(
    (m) => m.kind === item.kind && m.externalId === item.externalId,
  );
  if (idx >= 0) {
    store.inbox[idx] = { ...store.inbox[idx], ...item };
    return store.inbox[idx];
  }
  store.inbox = [item, ...store.inbox].slice(0, 500);
  return item;
}

export function updateInboxMessage(
  id: string,
  patch: Partial<InboxMessage>,
): InboxMessage | null {
  const store = getStore();
  const idx = store.inbox.findIndex((m) => m.id === id);
  if (idx < 0) return null;
  store.inbox[idx] = { ...store.inbox[idx], ...patch };
  return store.inbox[idx];
}

export function findInboxByExternal(
  kind: InboxMessage["kind"],
  externalId: string,
): InboxMessage | undefined {
  return getStore().inbox.find((m) => m.kind === kind && m.externalId === externalId);
}