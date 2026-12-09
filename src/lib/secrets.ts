import { list, put } from "@vercel/blob";
import {
  getBufferApiKey,
  getPollinationsApiKey,
  getStore,
  setBufferApiKey,
  setPollinationsApiKey,
} from "@/lib/store";

const BUFFER_KEY_PATH = "config/buffer-api-key.json";
const POLLINATIONS_KEY_PATH = "config/pollinations-api-key.json";

/** Limpia lo que el usuario pega (Bearer duplicado, espacios, saltos). */
export function sanitizeBufferApiKey(raw: string): string {
  return raw
    .replace(/^\uFEFF/, "")
    .trim()
    .replace(/^Bearer\s+/i, "")
    .replace(/\s+/g, "")
    .trim();
}

function blobConfigured(): boolean {
  return Boolean(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);
}

async function readSecret(path: string): Promise<string | undefined> {
  if (!blobConfigured()) return undefined;
  try {
    const { blobs } = await list({ prefix: path, limit: 1 });
    const blob = blobs.find((b) => b.pathname === path);
    if (!blob) return undefined;
    const res = await fetch(blob.url, { cache: "no-store" });
    if (!res.ok) return undefined;
    const json = (await res.json()) as { key?: string };
    const key = typeof json.key === "string" ? json.key.trim() : "";
    return key || undefined;
  } catch {
    return undefined;
  }
}

async function writeSecret(path: string, key: string): Promise<void> {
  if (!blobConfigured()) return;
  await put(path, JSON.stringify({ key }), {
    access: "public",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
  });
}

let hydratePromise: Promise<void> | null = null;

/** Carga claves guardadas en Blob hacia el store en memoria (Vercel serverless). */
export async function ensureSecretsHydrated(): Promise<void> {
  if (!blobConfigured()) return;
  if (hydratePromise) return hydratePromise;

  hydratePromise = (async () => {
    const store = getStore();
    if (!process.env.BUFFER_API_KEY && !store.bufferApiKey) {
      const key = await readSecret(BUFFER_KEY_PATH);
      if (key) setBufferApiKey(key);
    }
    if (!process.env.POLLINATIONS_API_KEY && !store.pollinationsApiKey) {
      const key = await readSecret(POLLINATIONS_KEY_PATH);
      if (key) setPollinationsApiKey(key);
    }
  })().catch(() => {
    hydratePromise = null;
  });

  return hydratePromise;
}

export async function resolveBufferApiKey(): Promise<string | undefined> {
  if (process.env.BUFFER_API_KEY) {
    const fromEnv = sanitizeBufferApiKey(process.env.BUFFER_API_KEY);
    return fromEnv || undefined;
  }
  await ensureSecretsHydrated();
  const fromStore = getBufferApiKey();
  return fromStore ? sanitizeBufferApiKey(fromStore) || undefined : undefined;
}

export async function resolvePollinationsApiKey(): Promise<string | undefined> {
  if (process.env.POLLINATIONS_API_KEY) return process.env.POLLINATIONS_API_KEY;
  await ensureSecretsHydrated();
  return getPollinationsApiKey();
}

export async function persistBufferApiKey(key: string): Promise<void> {
  const trimmed = sanitizeBufferApiKey(key);
  if (!trimmed) throw new Error("La API key no puede estar vacía.");
  setBufferApiKey(trimmed);
  await writeSecret(BUFFER_KEY_PATH, trimmed);
}

export async function persistPollinationsApiKey(key: string): Promise<void> {
  const trimmed = key.trim();
  if (!trimmed) throw new Error("La API key no puede estar vacía.");
  setPollinationsApiKey(trimmed);
  await writeSecret(POLLINATIONS_KEY_PATH, trimmed);
}

export async function isBufferConfigured(): Promise<boolean> {
  return Boolean(await resolveBufferApiKey());
}
