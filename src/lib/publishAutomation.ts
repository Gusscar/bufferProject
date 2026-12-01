import { list, put } from "@vercel/blob";
import { createPost } from "@/lib/buffer";
import { appendBrandTail, normalizeBrand } from "@/lib/brandRules";
import { computeBestTimeSlots } from "@/lib/bestTime";
import { parseCsvFeed, parseRssFeed } from "@/lib/feeds";
import { generateText } from "@/lib/llm";
import { getBrand } from "@/lib/brand";
import {
  DEFAULT_PUBLISH_AUTOMATION,
  getPublishAutomation,
  getStore,
  setPublishAutomation,
} from "@/lib/store";
import type { FeedItem, Post, PublishAutomation } from "@/types";

const PATH = "config/publish-automation.json";

function blobConfigured(): boolean {
  return Boolean(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);
}

export async function loadPublishAutomation(): Promise<PublishAutomation> {
  if (blobConfigured()) {
    try {
      const { blobs } = await list({ prefix: PATH, limit: 1 });
      const blob = blobs.find((b) => b.pathname === PATH);
      if (blob) {
        const res = await fetch(blob.url, { cache: "no-store" });
        if (res.ok) {
          const json = (await res.json()) as Partial<PublishAutomation>;
          const merged = setPublishAutomation({
            ...DEFAULT_PUBLISH_AUTOMATION,
            ...json,
            evergreen: {
              ...DEFAULT_PUBLISH_AUTOMATION.evergreen,
              ...(json.evergreen ?? {}),
            },
          });
          return merged;
        }
      }
    } catch {
      /* fallback memoria */
    }
  }
  return getPublishAutomation();
}

export async function savePublishAutomation(
  partial: Partial<PublishAutomation> & { evergreen?: Partial<PublishAutomation["evergreen"]> },
): Promise<PublishAutomation> {
  const next = setPublishAutomation(partial);
  if (blobConfigured()) {
    await put(PATH, JSON.stringify(next), {
      access: "public",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
    });
  }
  return next;
}

export async function previewFeed(opts: {
  rssUrl?: string;
  sheetsCsvUrl?: string;
  limit?: number;
}): Promise<FeedItem[]> {
  const limit = Math.min(Math.max(opts.limit ?? 5, 1), 20);
  const items: FeedItem[] = [];
  if (opts.rssUrl?.trim()) {
    items.push(...(await parseRssFeed(opts.rssUrl.trim(), limit)));
  }
  if (opts.sheetsCsvUrl?.trim()) {
    items.push(...(await parseCsvFeed(opts.sheetsCsvUrl.trim(), limit)));
  }
  return items.slice(0, limit);
}

export async function importFeedToBuffer(opts: {
  items: FeedItem[];
  channelIds: string[];
  mode?: "addToQueue" | "customScheduled";
  applyBrand?: boolean;
  useBestTime?: boolean;
  postsForTiming?: Post[];
}): Promise<{ created: number; errors: string[] }> {
  const brand = normalizeBrand(await getBrand());
  const slots = opts.useBestTime
    ? computeBestTimeSlots(opts.postsForTiming ?? [], { top: 7 })
    : [];
  let slotIdx = 0;
  let created = 0;
  const errors: string[] = [];

  for (const item of opts.items) {
    let text = item.text;
    if (opts.applyBrand !== false) {
      text = appendBrandTail(text, brand, { maxLen: 2200 });
    }
    for (const channelId of opts.channelIds) {
      try {
        const mode = opts.mode ?? "addToQueue";
        const dueAt =
          mode === "customScheduled" && slots.length
            ? slots[slotIdx % slots.length]!.nextDueAt
            : undefined;
        if (mode === "customScheduled") slotIdx += 1;
        await createPost({
          channelId,
          text,
          mode,
          schedulingType: "automatic",
          dueAt,
          assets: item.imageUrl ? [{ image: { url: item.imageUrl } }] : undefined,
        });
        created += 1;
      } catch (e) {
        errors.push(
          `${item.title} → ${channelId}: ${e instanceof Error ? e.message : "error"}`,
        );
      }
    }
  }
  return { created, errors };
}

function postReactionScore(post: Post): number {
  const m = post.metrics ?? [];
  const reactions = m.find((x) => x.type === "reactions" || x.type === "likes")?.value ?? 0;
  const comments = m.find((x) => x.type === "comments")?.value ?? 0;
  return reactions + comments * 2;
}

export async function runEvergreen(opts: {
  organizationId: string;
  posts: Post[];
  force?: boolean;
}): Promise<{ republished: number; skipped: string; details: string[] }> {
  const cfg = await loadPublishAutomation();
  const eg = cfg.evergreen;
  if (!eg.enabled && !opts.force) {
    return { republished: 0, skipped: "Evergreen desactivado.", details: [] };
  }

  if (eg.lastRunAt && !opts.force) {
    const last = new Date(eg.lastRunAt).getTime();
    const waitMs = eg.intervalWeeks * 7 * 24 * 60 * 60 * 1000;
    if (Date.now() - last < waitMs) {
      return {
        republished: 0,
        skipped: `Próxima corrida tras ${eg.intervalWeeks} semana(s) desde la última.`,
        details: [],
      };
    }
  }

  const channelFilter = new Set(eg.channelIds.length ? eg.channelIds : cfg.defaultChannelIds);
  const already = new Set(eg.republishedIds);
  const brand = normalizeBrand(await getBrand());
  const candidates = opts.posts
    .filter((p) => p.status === "sent" && p.text?.trim())
    .filter((p) => !channelFilter.size || channelFilter.has(p.channelId))
    .filter((p) => !already.has(p.id))
    .filter((p) => postReactionScore(p) >= eg.minReactions)
    .sort((a, b) => postReactionScore(b) - postReactionScore(a))
    .slice(0, 3);

  if (candidates.length === 0) {
    return {
      republished: 0,
      skipped: "No hay posts top que cumplan el umbral o ya fueron republicados.",
      details: [],
    };
  }

  const slots = computeBestTimeSlots(opts.posts, { top: 5 });
  const details: string[] = [];
  const newIds = [...eg.republishedIds];
  let republished = 0;

  for (let i = 0; i < candidates.length; i++) {
    const post = candidates[i]!;
    const channelId =
      (eg.channelIds[0] || cfg.defaultChannelIds[0] || post.channelId);
    let text = post.text || "";
    try {
      text = await generateText(
        "Reescribe una publicación evergreen para redes sociales en español. Conserva el mensaje, moderniza el gancho, no inventes datos. Devuelve solo el texto.",
        `Original:\n${text.slice(0, 1500)}\n\n${brand.name ? `Marca: ${brand.name}` : ""}`,
        { maxTokens: 800, temperature: 0.7 },
      );
      text = appendBrandTail(text, brand, { maxLen: 2200 });
    } catch {
      text = appendBrandTail(text, brand, { maxLen: 2200 });
    }

    try {
      await createPost({
        channelId,
        text,
        mode: "customScheduled",
        schedulingType: "automatic",
        dueAt: slots[i % slots.length]?.nextDueAt,
        assets: post.assets?.[0]?.source
          ? [{ image: { url: post.assets[0].source } }]
          : undefined,
      });
      newIds.push(post.id);
      republished += 1;
      details.push(`Republicado: ${post.id.slice(0, 8)}… → canal ${channelId}`);
    } catch (e) {
      details.push(
        `Error ${post.id.slice(0, 8)}…: ${e instanceof Error ? e.message : "fallo"}`,
      );
    }
  }

  await savePublishAutomation({
    evergreen: {
      ...eg,
      lastRunAt: new Date().toISOString(),
      republishedIds: newIds.slice(-200),
    },
  });

  // touch store for serverless same-instance
  getStore().publishAutomation = getPublishAutomation();

  return { republished, skipped: "", details };
}
