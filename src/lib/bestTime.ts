import type { BestTimeSlot, DayOfWeek, Post, PostMetric } from "@/types";

const DAYS: DayOfWeek[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

function metricValue(metrics: PostMetric[] | null | undefined, type: string): number {
  return metrics?.find((m) => m.type === type)?.value ?? 0;
}

function engagementScore(post: Post): number {
  const reactions = metricValue(post.metrics, "reactions") || metricValue(post.metrics, "likes");
  const comments = metricValue(post.metrics, "comments");
  const shares = metricValue(post.metrics, "shares") + metricValue(post.metrics, "reposts");
  const impressions = metricValue(post.metrics, "impressions") || metricValue(post.metrics, "reach");
  const rate = metricValue(post.metrics, "engagementRate");
  // Score ponderado; si hay engagementRate, úsalo como refuerzo
  return reactions * 1 + comments * 2 + shares * 1.5 + (rate || 0) * 0.5 + Math.log10((impressions || 0) + 1);
}

function nextOccurrence(day: DayOfWeek, hour: number, from = new Date()): Date {
  const targetDow = DAYS.indexOf(day);
  const d = new Date(from);
  d.setSeconds(0, 0);
  d.setMinutes(0);
  d.setHours(hour);
  // JS getDay: 0=Sun … 6=Sat — matches DAYS index
  let delta = (targetDow - d.getDay() + 7) % 7;
  if (delta === 0 && d <= from) delta = 7;
  d.setDate(d.getDate() + delta);
  if (d <= from) d.setDate(d.getDate() + 7);
  return d;
}

/**
 * Agrupa posts enviados por (día, hora) y rankea slots por engagement medio.
 */
export function computeBestTimeSlots(
  posts: Post[],
  opts: { top?: number; minSamples?: number } = {},
): BestTimeSlot[] {
  const top = opts.top ?? 5;
  const minSamples = opts.minSamples ?? 1;
  const buckets = new Map<string, { day: DayOfWeek; hour: number; total: number; n: number }>();

  for (const post of posts) {
    if (post.status !== "sent") continue;
    const when = post.sentAt || post.dueAt;
    if (!when) continue;
    const d = new Date(when);
    if (Number.isNaN(d.getTime())) continue;
    const day = DAYS[d.getDay()]!;
    const hour = d.getHours();
    const key = `${day}-${hour}`;
    const score = engagementScore(post);
    const prev = buckets.get(key) ?? { day, hour, total: 0, n: 0 };
    prev.total += score;
    prev.n += 1;
    buckets.set(key, prev);
  }

  const slots: BestTimeSlot[] = [...buckets.values()]
    .filter((b) => b.n >= minSamples)
    .map((b) => ({
      day: b.day,
      hour: b.hour,
      score: b.total / b.n,
      sampleSize: b.n,
      nextDueAt: nextOccurrence(b.day, b.hour).toISOString(),
    }))
    .sort((a, b) => b.score - a.score || b.sampleSize - a.sampleSize)
    .slice(0, top);

  // Si no hay historial, sugiere mañana 10:00 local
  if (slots.length === 0) {
    const fallback = new Date();
    fallback.setDate(fallback.getDate() + 1);
    fallback.setHours(10, 0, 0, 0);
    return [
      {
        day: DAYS[fallback.getDay()]!,
        hour: 10,
        score: 0,
        sampleSize: 0,
        nextDueAt: fallback.toISOString(),
      },
    ];
  }

  return slots;
}

export function toLocalDatetimeInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
