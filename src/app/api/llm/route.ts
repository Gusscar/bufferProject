import { NextResponse } from "next/server";
import {
  generateText,
  getLlmModel,
  LlmError,
  LlmNotConfigured,
} from "@/lib/llm";

const MAX_PROMPT = 3000;
const MAX_TOKENS = 2000;

type Body = { system?: string; user: string; maxChars?: number; variants?: number };

function parseVariants(raw: string, count: number): string[] {
  const trimmed = raw.trim();
  try {
    const jsonStart = trimmed.indexOf("[");
    const jsonEnd = trimmed.lastIndexOf("]");
    if (jsonStart >= 0 && jsonEnd > jsonStart) {
      const parsed = JSON.parse(trimmed.slice(jsonStart, jsonEnd + 1)) as unknown;
      if (Array.isArray(parsed)) {
        return parsed
          .map((x) => (typeof x === "string" ? x.trim() : ""))
          .filter(Boolean)
          .slice(0, count);
      }
    }
  } catch {
    /* fallback split */
  }
  return trimmed
    .split(/\n{2,}|(?:^|\n)\s*(?:\d+[\).:-]|Variante\s*\d+)\s*/i)
    .map((s) => s.trim())
    .filter((s) => s.length > 20)
    .slice(0, count);
}

export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "JSON inválido en el cuerpo." }, { status: 400 });
  }

  const user = (body.user ?? "").trim();
  if (!user) {
    return NextResponse.json({ error: "Falta el texto de la consulta." }, { status: 400 });
  }
  if (user.length > MAX_PROMPT) {
    return NextResponse.json(
      { error: `El prompt no puede superar ${MAX_PROMPT} caracteres.` },
      { status: 400 },
    );
  }

  const maxChars = Math.min(Number(body.maxChars) || 0, 8000);
  const variantCount = Math.min(Math.max(Number(body.variants) || 0, 0), 5);
  const maxTokens = maxChars > 0 ? Math.max(64, Math.round(maxChars * 1.3)) : MAX_TOKENS;

  try {
    if (variantCount >= 2) {
      const system = [
        body.system ?? "",
        `Genera exactamente ${variantCount} variantes distintas del copy en español.`,
        "Devuelve SOLO un JSON array de strings (sin markdown ni explicación).",
        maxChars ? `Cada variante ≤ ${maxChars} caracteres.` : "",
      ]
        .filter(Boolean)
        .join("\n");
      const raw = await generateText(system, user, {
        maxTokens: Math.min(maxTokens * variantCount, MAX_TOKENS),
        temperature: 0.9,
      });
      const variants = parseVariants(raw, variantCount);
      if (variants.length < 2) {
        return NextResponse.json(
          { error: "La IA no devolvió suficientes variantes. Intenta de nuevo." },
          { status: 502 },
        );
      }
      return NextResponse.json({
        variants: variants.map((v) => (maxChars ? v.slice(0, maxChars) : v)),
        text: variants[0],
        model: getLlmModel(),
      });
    }

    const text = await generateText(body.system ?? "", user, {
      maxTokens: Math.min(maxTokens, MAX_TOKENS),
      temperature: 0.8,
    });
    return NextResponse.json({ text, model: getLlmModel() });
  } catch (err) {
    if (err instanceof LlmNotConfigured || (err instanceof LlmError && err.status === 401)) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    const message = err instanceof Error ? err.message : "Error inesperado.";
    const status =
      err instanceof LlmError && err.status && !Number.isNaN(err.status)
        ? err.status
        : 502;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function GET() {
  return NextResponse.json({ model: getLlmModel() });
}