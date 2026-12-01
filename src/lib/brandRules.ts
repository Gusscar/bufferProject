import type { BrandProfile } from "@/types";

/** Asegura campos nuevos en perfiles viejos. */
export function normalizeBrand(brand: Partial<BrandProfile> | null | undefined): BrandProfile {
  return {
    name: brand?.name ?? "",
    mission: brand?.mission ?? "",
    tone: brand?.tone ?? "",
    audience: brand?.audience ?? "",
    visualStyle: brand?.visualStyle ?? "",
    hashtags: brand?.hashtags ?? "",
    cta: brand?.cta ?? "",
  };
}

export function brandTextContext(brand: BrandProfile): string {
  const b = normalizeBrand(brand);
  const lines: string[] = [`Escribes en nombre de "${b.name || "la marca"}".`];
  if (b.mission.trim()) lines.push(`Misión: ${b.mission.trim()}`);
  if (b.tone.trim()) lines.push(`Tono de voz: ${b.tone.trim()}`);
  if (b.audience.trim()) lines.push(`Público objetivo: ${b.audience.trim()}`);
  if (b.hashtags.trim()) {
    lines.push(`Hashtags de marca (úsalos solo si encajan): ${b.hashtags.trim()}`);
  }
  if (b.cta.trim()) lines.push(`CTA preferido: ${b.cta.trim()}`);
  lines.push("Mantén coherencia con esta identidad de marca en el texto generado.");
  return lines.join("\n");
}

function alreadyHas(text: string, snippet: string): boolean {
  return text.toLowerCase().includes(snippet.trim().toLowerCase());
}

/** Añade hashtags de marca al final si aún no están. */
export function appendHashtags(text: string, brand: BrandProfile, maxLen?: number): string {
  const tags = normalizeBrand(brand).hashtags.trim();
  if (!tags) return text;
  if (alreadyHas(text, tags.split(/\s+/)[0] ?? tags)) return text;
  const next = `${text.trim()}\n\n${tags}`.trim();
  return maxLen && next.length > maxLen ? text.slice(0, maxLen) : next.slice(0, maxLen ?? next.length);
}

/** Añade CTA de marca al final si aún no está. */
export function appendCta(text: string, brand: BrandProfile, maxLen?: number): string {
  const cta = normalizeBrand(brand).cta.trim();
  if (!cta) return text;
  if (alreadyHas(text, cta.slice(0, Math.min(24, cta.length)))) return text;
  const next = `${text.trim()}\n\n${cta}`.trim();
  return maxLen && next.length > maxLen ? text.slice(0, maxLen) : next.slice(0, maxLen ?? next.length);
}

export function appendBrandTail(
  text: string,
  brand: BrandProfile,
  opts: { hashtags?: boolean; cta?: boolean; maxLen?: number } = {},
): string {
  let out = text;
  if (opts.cta !== false) out = appendCta(out, brand, opts.maxLen);
  if (opts.hashtags !== false) out = appendHashtags(out, brand, opts.maxLen);
  return out;
}
