import type { FeedItem } from "@/types";

const BLOCKED_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0", "::1"]);

function assertSafeUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("URL inválida.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Solo se permiten URLs http(s).");
  }
  if (BLOCKED_HOSTS.has(url.hostname)) {
    throw new Error("No se permiten hosts locales.");
  }
  return url;
}

async function fetchText(url: string): Promise<string> {
  const safe = assertSafeUrl(url);
  const res = await fetch(safe.toString(), {
    cache: "no-store",
    signal: AbortSignal.timeout(25_000),
    headers: { Accept: "application/rss+xml, application/xml, text/xml, text/csv, */*" },
  });
  if (!res.ok) throw new Error(`No se pudo leer la fuente (HTTP ${res.status}).`);
  return res.text();
}

function decodeXml(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tag(block: string, name: string): string {
  const re = new RegExp(`<${name}[^>]*>([\\s\\S]*?)<\\/${name}>`, "i");
  const m = block.match(re);
  return m ? decodeXml(m[1]!) : "";
}

function attr(block: string, name: string, attrName: string): string {
  const re = new RegExp(`<${name}[^>]*\\s${attrName}=["']([^"']+)["'][^>]*/?>`, "i");
  const m = block.match(re);
  return m?.[1] ?? "";
}

export async function parseRssFeed(url: string, limit = 10): Promise<FeedItem[]> {
  const xml = await fetchText(url);
  const items = [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)].slice(0, limit);
  const entries =
    items.length > 0
      ? items
      : [...xml.matchAll(/<entry[\s>][\s\S]*?<\/entry>/gi)].slice(0, limit);

  return entries.map((match, i) => {
    const block = match[0]!;
    const title = tag(block, "title") || "Sin título";
    const description =
      tag(block, "description") ||
      tag(block, "summary") ||
      tag(block, "content") ||
      tag(block, "content:encoded");
    const link =
      tag(block, "link") ||
      attr(block, "link", "href") ||
      null;
    const image =
      attr(block, "enclosure", "url") ||
      attr(block, "media:content", "url") ||
      attr(block, "media:thumbnail", "url") ||
      null;
    const publishedAt =
      tag(block, "pubDate") ||
      tag(block, "published") ||
      tag(block, "updated") ||
      null;
    const guid = tag(block, "guid") || tag(block, "id") || link || `${url}#${i}`;
    const text = [title, description].filter(Boolean).join("\n\n").slice(0, 2200);
    return {
      id: guid,
      title,
      text,
      link,
      imageUrl: image,
      publishedAt,
      source: "rss" as const,
    };
  });
}

/** CSV simple: text,link,image (cabecera opcional). Compatible con Sheets “Publicar en la web” → CSV. */
export async function parseCsvFeed(url: string, limit = 10): Promise<FeedItem[]> {
  const raw = await fetchText(url);
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const parseRow = (line: string): string[] => {
    const cols: string[] = [];
    let cur = "";
    let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]!;
      if (ch === '"') {
        if (inQ && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else inQ = !inQ;
      } else if (ch === "," && !inQ) {
        cols.push(cur.trim());
        cur = "";
      } else cur += ch;
    }
    cols.push(cur.trim());
    return cols;
  };

  const rows = lines.map(parseRow);
  const header = rows[0]!.map((h) => h.toLowerCase());
  const hasHeader =
    header.includes("text") ||
    header.includes("texto") ||
    header.includes("title") ||
    header.includes("titulo") ||
    header.includes("link");

  const start = hasHeader ? 1 : 0;
  const idx = (names: string[]) => {
    for (const n of names) {
      const i = header.indexOf(n);
      if (i >= 0) return i;
    }
    return -1;
  };

  const textIdx = hasHeader ? idx(["text", "texto", "title", "titulo", "body", "contenido"]) : 0;
  const linkIdx = hasHeader ? idx(["link", "url", "enlace"]) : 1;
  const imageIdx = hasHeader ? idx(["image", "imagen", "imageurl", "img"]) : 2;

  const items: FeedItem[] = [];
  for (let i = start; i < rows.length && items.length < limit; i++) {
    const row = rows[i]!;
    const text = (textIdx >= 0 ? row[textIdx] : row[0])?.trim() ?? "";
    if (!text) continue;
    const link = (linkIdx >= 0 ? row[linkIdx] : "") || null;
    const imageUrl = (imageIdx >= 0 ? row[imageIdx] : "") || null;
    const title = text.split(/\n/)[0]!.slice(0, 80);
    items.push({
      id: `${url}#${i}-${text.slice(0, 24)}`,
      title,
      text: link ? `${text}\n\n${link}` : text,
      link,
      imageUrl,
      publishedAt: null,
      source: "sheets",
    });
  }
  return items;
}
