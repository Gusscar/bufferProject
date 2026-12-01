"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { NeuButton, NeuSpinner } from "@/components/neu/NeuButton";
import { NeuInput } from "@/components/neu/NeuInput";
import { NeuSelect } from "@/components/neu/NeuSelect";
import { NeuTextarea } from "@/components/neu/NeuTextarea";
import { NeuCard } from "@/components/neu/NeuCard";
import { IMAGE_SIZES } from "@/lib/pollinations";
import {
  appendCta,
  appendHashtags,
  brandTextContext,
  normalizeBrand,
} from "@/lib/brandRules";
import { cn, SERVICE_LABEL } from "@/lib/format";
import { ChannelAvatar } from "@/components/ChannelAvatar";
import {
  IconAlert,
  IconCheck,
  IconClock,
  IconEdit,
  IconImage,
  IconLink,
  IconRefresh,
  IconSparkles,
  IconUpload,
} from "@/components/icons";
import type { BrandProfile, Channel } from "@/types";
import type { ComposerInit } from "@/components/posts/PostsBoard";

function ModeToggle<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ id: T; label: string; icon?: ReactNode }>;
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChange(o.id)}
          className={cn(
            "neu-chip flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold",
            o.id === value
              ? "!shadow-[inset_3px_3px_7px_var(--shadow-dark),inset_-3px_-3px_7px_var(--shadow-light)] text-accent"
              : "text-muted",
          )}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}

const CHAR_LIMITS: Record<string, number> = {
  twitter: 280,
  threads: 500,
  bluesky: 300,
  linkedin: 3000,
  instagram: 2200,
  tiktok: 2200,
  mastodon: 500,
  facebook: 63_206,
  pinterest: 500,
};

const MODES: Record<string, string> = {
  addToQueue: "Añadir a la cola",
  customScheduled: "Programar fecha y hora",
  shareNow: "Publicar ahora",
};

const INSTAGRAM_TYPES: Record<string, string> = {
  post: "Publicación",
  story: "Historia",
  reel: "Reel",
};

const IMAGE_STYLES: Array<{ id: string; label: string; suffix: string }> = [
  { id: "none", label: "Sin estilo", suffix: "" },
  { id: "photo", label: "Fotográfico", suffix: "professional photography, realistic, high detail" },
  { id: "3d", label: "Render 3D", suffix: "3D render, octane render, studio lighting" },
  { id: "watercolor", label: "Acuarela", suffix: "watercolor painting, soft brush strokes" },
  { id: "minimal", label: "Minimalista", suffix: "minimalist flat design, clean background" },
  { id: "illustration", label: "Ilustración", suffix: "digital illustration, vector art style" },
];

export function PostComposer({
  channels,
  init,
  onDone,
}: {
  channels: Channel[];
  init?: ComposerInit;
  onDone: () => Promise<void>;
}) {
  const isEdit = Boolean(init?.postId);

  const [channelIds, setChannelIds] = useState<string[]>(
    init?.channelId ? [init.channelId] : [],
  );
  const [text, setText] = useState(init?.text ?? "");
  const [mode, setMode] = useState(init?.mode ?? "addToQueue");
  const [dueAt, setDueAt] = useState(
    init?.dueAt ? toLocalInput(init.dueAt) : tomorrowOneHour(),
  );
  const [imageUrl, setImageUrl] = useState(init?.imageUrl ?? "");
  const [instagramType, setInstagramType] = useState<"post" | "story" | "reel">("post");
  const [textMode, setTextMode] = useState<"manual" | "ai">("manual");
  const [imageMode, setImageMode] = useState<"ai" | "upload" | "url">("ai");
  const [prompt, setPrompt] = useState("");
  const [imageStyle, setImageStyle] = useState("none");
  const [aiPrompt, setAiPrompt] = useState("");
  const [sizeIdx, setSizeIdx] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [generatingText, setGeneratingText] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [brand, setBrand] = useState<BrandProfile | null>(null);
  const [brandingEnabled, setBrandingEnabled] = useState(true);
  const [variants, setVariants] = useState<string[]>([]);
  const [wantVariants, setWantVariants] = useState(true);
  const [suggestingTime, setSuggestingTime] = useState(false);
  const [bestTimeHint, setBestTimeHint] = useState<string | null>(null);
  const counterRef = useRef(0);

  useEffect(() => {
    fetch("/api/store")
      .then((res) => res.json())
      .then((json) => {
        if (json?.brand) setBrand(normalizeBrand(json.brand));
      })
      .catch(() => {
        /* el switch simplemente queda sin efecto si no hay branding configurado */
      });
  }, []);

  const hasBrandContext = Boolean(
    brand &&
      (brand.mission ||
        brand.tone ||
        brand.audience ||
        brand.visualStyle ||
        brand.hashtags ||
        brand.cta),
  );

  const selectedChannels = useMemo(
    () => channels.filter((c) => channelIds.includes(c.id)),
    [channels, channelIds],
  );
  const hasInstagram = selectedChannels.some((c) => c.service === "instagram");
  const charLimit = useMemo(() => {
    if (!selectedChannels.length) return CHANNEL_LIMIT(undefined);
    return Math.min(...selectedChannels.map((c) => CHANNEL_LIMIT(c.service)));
  }, [selectedChannels]);

  function toggleChannel(id: string) {
    if (isEdit) return;
    setChannelIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      const ch = channels.find((c) => c.id === id);
      if (ch?.service === "instagram" && !prev.includes(id)) {
        applyRecommendedSize("instagram", instagramType);
      }
      return next;
    });
  }

  // Tamaño de imagen recomendado según el tipo de contenido de Instagram
  // (el usuario puede cambiarlo a mano con los chips de tamaño).
  function applyRecommendedSize(service: string | undefined, igType: "post" | "story" | "reel") {
    if (service !== "instagram") return;
    const wantFullscreen = igType === "story" || igType === "reel";
    const index = IMAGE_SIZES.findIndex((s) =>
      wantFullscreen ? s.height === 1920 : s.width === 1080 && s.height === 1080,
    );
    if (index >= 0) setSizeIdx(index);
  }

  async function uploadImageFile(file: File) {
    setUploading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "No se pudo subir la imagen.");
      setImageUrl(json.url);
      setOk("Imagen subida correctamente.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error subiendo la imagen.");
    } finally {
      setUploading(false);
    }
  }

  async function generateImage() {
    const p = prompt.trim();
    if (!p) {
      setError("Escribe un prompt en español o inglés para la imagen.");
      return;
    }
    setGenerating(true);
    setError(null);
    const attempt = counterRef.current + 1;
    counterRef.current = attempt;
    try {
      const size = IMAGE_SIZES[sizeIdx];
      const styleSuffix = IMAGE_STYLES.find((s) => s.id === imageStyle)?.suffix;
      const brandSuffix = brandingEnabled && brand?.visualStyle.trim() ? brand.visualStyle.trim() : "";
      const finalPrompt = [p, styleSuffix, brandSuffix].filter(Boolean).join(", ");
      const res = await fetch("/api/image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: finalPrompt,
          width: size.width,
          height: size.height,
          seed: randomSeed(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "No se pudo generar la imagen.");
      setImageUrl(json.url);
      setOk("Imagen generada. Puedes recargarla si no te convence.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error generando la imagen.");
    } finally {
      setGenerating(false);
    }
  }

  async function generateTextForPost() {
    const p = aiPrompt.trim();
    if (!p) {
      setError("Escribe qué quieres publicar (tema, tono, gancho…).");
      return;
    }
    setGeneratingText(true);
    setError(null);
    setVariants([]);
    try {
      const baseSystem =
        "Eres un copywriter experto en redes sociales. Redacta la publicación completa solicitada por el usuario en español, con un tono cercano y profesional. No añadas hashtags repetidos ni emojis en exceso, no uses comillas, y devuelve únicamente el texto de la publicación.";
      const system =
        brandingEnabled && brand ? `${baseSystem}\n\n${brandTextContext(brand)}` : baseSystem;
      const res = await fetch("/api/llm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system,
          user: `${p}\n\nRedes: ${
            selectedChannels.length
              ? selectedChannels.map((c) => SERVICE_LABEL[c.service] ?? c.service).join(", ")
              : "genérica"
          }. Máximo ${charLimit} caracteres (límite del canal más corto).`,
          maxChars: charLimit,
          ...(wantVariants ? { variants: 3 } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "No se pudo generar el texto.");
      if (Array.isArray(json.variants) && json.variants.length > 1) {
        setVariants(json.variants.map((v: string) => String(v).slice(0, charLimit)));
        setText(String(json.variants[0]).slice(0, charLimit));
        setOk("3 variantes listas. Elige una o edítala.");
      } else {
        setText(String(json.text).slice(0, charLimit));
        setOk("Texto generado con IA. Revísalo y edítalo si lo necesitas.");
      }
      setTextMode("manual");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error generando el texto.");
    } finally {
      setGeneratingText(false);
    }
  }

  async function suggestBestTime() {
    if (!channelIds.length) {
      setError("Selecciona un canal para sugerir horario.");
      return;
    }
    setSuggestingTime(true);
    setError(null);
    try {
      const accountRes = await fetch("/api/buffer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "getAccount" }),
      });
      const accountJson = await accountRes.json();
      if (!accountRes.ok) throw new Error(accountJson.error ?? "No se pudo leer la cuenta.");
      const organizationId = accountJson.account?.organizations?.[0]?.id;
      if (!organizationId) throw new Error("Sin organización Buffer.");
      const res = await fetch("/api/automations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          op: "bestSlots",
          organizationId,
          channelIds,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "No se pudo calcular el horario.");
      if (json.suggestedLocal) {
        setDueAt(json.suggestedLocal);
        setMode("customScheduled");
        const top = json.slots?.[0];
        setBestTimeHint(
          top
            ? `Slot top: ${top.day} ${String(top.hour).padStart(2, "0")}:00 (n=${top.sampleSize})`
            : "Horario sugerido aplicado.",
        );
        setOk("Fecha/hora rellenada con el mejor slot histórico.");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error sugiriendo horario.");
    } finally {
      setSuggestingTime(false);
    }
  }

  function buildPayload(channelId: string, service?: string | null): Record<string, unknown> {
    const payload: Record<string, unknown> = {
      channelId,
      text,
      mode,
      schedulingType: "automatic",
    };

    if (imageUrl) {
      payload.assets = [{ image: { url: imageUrl } }];
      if (!init?.postId && mode === "customScheduled" && imageUrl && !text.trim()) {
        payload.text = undefined;
      }
    }
    if (mode === "customScheduled" && dueAt) {
      payload.dueAt = new Date(dueAt).toISOString();
    }
    if (mode !== "customScheduled") payload.dueAt = undefined;
    if (isEdit) payload.text = text || "";

    if (service === "instagram") {
      payload.metadata = {
        instagram: { type: instagramType, shouldShareToFeed: true },
      };
    }
    return payload;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!channelIds.length) {
      setError("Selecciona al menos un canal para publicar.");
      return;
    }
    if (!text.trim() && !imageUrl) {
      setError("Escribe un texto o añade una imagen.");
      return;
    }
    if (mode === "customScheduled" && !dueAt) {
      setError("Indica la fecha y hora para programar.");
      return;
    }
    setBusy(true);
    setError(null);
    setOk(null);
    try {
      if (isEdit) {
        const channelId = channelIds[0];
        const ch = channels.find((c) => c.id === channelId);
        const res = await fetch("/api/buffer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            op: "editPost",
            id: init?.postId,
            input: buildPayload(channelId, ch?.service),
          }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error ?? "La operación falló en Buffer.");
        await onDone();
        return;
      }

      const results = await Promise.allSettled(
        selectedChannels.map(async (ch) => {
          const res = await fetch("/api/buffer", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              op: "createPost",
              input: buildPayload(ch.id, ch.service),
            }),
          });
          const json = (await res.json().catch(() => ({}))) as { error?: string };
          if (!res.ok) {
            throw new Error(
              `${SERVICE_LABEL[ch.service] ?? ch.service}: ${json.error ?? "falló"}`,
            );
          }
          return ch;
        }),
      );

      const okChannels = results.filter((r) => r.status === "fulfilled");
      const failed = results.filter((r) => r.status === "rejected") as PromiseRejectedResult[];

      if (!okChannels.length) {
        throw new Error(
          failed.map((f) => (f.reason instanceof Error ? f.reason.message : "Error")).join(" · "),
        );
      }

      if (failed.length) {
        setOk(
          `Publicado en ${okChannels.length} canal(es). Fallaron: ${failed
            .map((f) => (f.reason instanceof Error ? f.reason.message : "error"))
            .join(" · ")}`,
        );
        await onDone();
        return;
      }

      setOk(
        selectedChannels.length > 1
          ? `Misma publicación enviada a ${selectedChannels.length} canales.`
          : "Publicación creada en Buffer.",
      );
      await onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error inesperado.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      {error && (
        <p className="flex items-center gap-2 rounded-xl bg-danger/10 px-3 py-2 text-sm font-medium text-danger">
          <IconAlert width={16} height={16} /> {error}
        </p>
      )}
      {ok && (
        <p className="flex items-center gap-2 rounded-xl bg-teal-soft px-3 py-2 text-sm font-medium text-teal">
          <IconCheck width={16} height={16} /> {ok}
        </p>
      )}

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <span className="text-sm font-semibold text-muted">
            {isEdit ? "Canal" : "Canales"}
            {!isEdit && (
              <span className="ml-2 font-normal text-muted">
                {channelIds.length
                  ? `${channelIds.length} seleccionado${channelIds.length > 1 ? "s" : ""}`
                  : "elige uno o varios"}
              </span>
            )}
          </span>
          {!isEdit && channels.length > 1 && (
            <button
              type="button"
              className="text-xs font-semibold text-accent underline underline-offset-2"
              onClick={() => {
                if (channelIds.length === channels.length) setChannelIds([]);
                else {
                  setChannelIds(channels.map((c) => c.id));
                  if (channels.some((c) => c.service === "instagram")) {
                    applyRecommendedSize("instagram", instagramType);
                  }
                }
              }}
            >
              {channelIds.length === channels.length ? "Quitar todos" : "Seleccionar todos"}
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {channels.map((c) => {
            const selected = channelIds.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                disabled={isEdit}
                onClick={() => toggleChannel(c.id)}
                className={cn(
                  "neu-raised-sm flex items-center gap-2 px-3 py-2 text-left text-sm font-semibold transition-all",
                  selected
                    ? "ring-2 ring-accent text-foreground"
                    : "text-muted hover:text-foreground",
                  isEdit && "opacity-80",
                )}
                aria-pressed={selected}
              >
                <ChannelAvatar
                  id={c.id}
                  src={c.avatar}
                  size={28}
                  className="neu-pressed-sm h-7 w-7 rounded-lg object-cover"
                />
                <span className="leading-tight">
                  <span className="block text-xs font-bold uppercase tracking-wide text-muted">
                    {SERVICE_LABEL[c.service] ?? c.service}
                  </span>
                  <span className="block max-w-[140px] truncate text-sm">
                    {c.displayName || c.name}
                  </span>
                </span>
                {selected && <IconCheck width={14} height={14} className="text-accent" />}
              </button>
            );
          })}
        </div>
      </div>

      <NeuSelect
        label="Cuándo"
        value={mode}
        onChange={(e) => setMode(e.target.value)}
        className="sm:max-w-xs"
      >
        {(Object.keys(MODES) as Array<keyof typeof MODES>).map((m) => (
          <option key={m} value={m}>
            {MODES[m]}
          </option>
        ))}
      </NeuSelect>

      <label className="neu-raised-sm flex cursor-pointer items-center justify-between gap-3 px-4 py-3">
        <span>
          <span className="flex items-center gap-2 text-sm font-semibold">
            <IconSparkles className="h-4 w-4 text-accent" />
            Usar branding {brand?.name ? `de ${brand.name}` : "de la fundación"} en la IA
          </span>
          <span className="mt-0.5 block text-xs text-muted">
            {hasBrandContext
              ? "Aplica la misión, tono y estilo visual configurados en Ajustes al generar texto o imagen."
              : "No has configurado el branding en Ajustes todavía; aunque lo actives, la IA generará contenido genérico."}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <span
            className={cn(
              "neu-pressed-sm flex h-6 w-11 items-center rounded-full px-0.5",
              brandingEnabled ? "justify-end" : "justify-start",
            )}
          >
            <span
              className={cn("h-5 w-5 rounded-full", brandingEnabled ? "bg-accent" : "bg-muted")}
            />
          </span>
          <input
            type="checkbox"
            className="sr-only"
            checked={brandingEnabled}
            onChange={(e) => setBrandingEnabled(e.target.checked)}
          />
        </span>
      </label>

      {hasInstagram && (
        <NeuSelect
          label="Tipo de publicación en Instagram"
          value={instagramType}
          onChange={(e) => {
            const value = e.target.value as "post" | "story" | "reel";
            setInstagramType(value);
            applyRecommendedSize("instagram", value);
          }}
          className="sm:max-w-xs"
        >
          {(Object.keys(INSTAGRAM_TYPES) as Array<keyof typeof INSTAGRAM_TYPES>).map((t) => (
            <option key={t} value={t}>
              {INSTAGRAM_TYPES[t]}
            </option>
          ))}
        </NeuSelect>
      )}

      <div className="flex flex-wrap items-end gap-3">
        {mode === "customScheduled" && (
          <NeuInput
            type="datetime-local"
            label="Fecha y hora de publicación"
            value={dueAt}
            onChange={(e) => setDueAt(e.target.value)}
            className="sm:max-w-xs"
          />
        )}
        <NeuButton
          type="button"
          variant="ghost"
          size="sm"
          disabled={suggestingTime}
          onClick={() => void suggestBestTime()}
        >
          {suggestingTime ? (
            <NeuSpinner className="h-4 w-4" />
          ) : (
            <IconClock className="h-4 w-4" />
          )}
          Mejor horario
        </NeuButton>
        {bestTimeHint && <span className="text-xs text-muted">{bestTimeHint}</span>}
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold text-muted">
            {isEdit ? "Texto" : "Texto del post"}
          </span>
          <ModeToggle
            value={textMode}
            onChange={setTextMode}
            options={[
              { id: "manual", label: "Escribir", icon: <IconEdit className="h-3.5 w-3.5" /> },
              { id: "ai", label: "Generar con IA", icon: <IconSparkles className="h-3.5 w-3.5" /> },
            ]}
          />
        </div>

        {textMode === "manual" ? (
          <>
            <NeuTextarea
              placeholder="Escribe el contenido…"
              value={text}
              max={charLimit}
              count={text.length}
              onChange={(e) => setText(e.target.value)}
            />
            {variants.length > 1 && (
              <div className="flex flex-col gap-2">
                <p className="text-xs font-semibold text-muted">Variantes generadas</p>
                <div className="grid gap-2 sm:grid-cols-3">
                  {variants.map((v, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setText(v.slice(0, charLimit))}
                      className={cn(
                        "neu-raised-sm p-3 text-left text-xs leading-5",
                        text === v ? "ring-2 ring-accent" : "text-muted hover:text-foreground",
                      )}
                    >
                      <span className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-accent">
                        Opción {i + 1}
                      </span>
                      <span className="line-clamp-5">{v}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {brand && (brand.hashtags || brand.cta) && (
              <div className="flex flex-wrap gap-2">
                {brand.hashtags.trim() && (
                  <NeuButton
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => setText(appendHashtags(text, brand, charLimit))}
                  >
                    + Hashtags
                  </NeuButton>
                )}
                {brand.cta.trim() && (
                  <NeuButton
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => setText(appendCta(text, brand, charLimit))}
                  >
                    + CTA
                  </NeuButton>
                )}
              </div>
            )}
          </>
        ) : (
          <NeuCard className="flex flex-col gap-4">
            <div className="flex flex-col gap-3 sm:flex-row">
              <textarea
                className="neu-input min-h-16 flex-1 resize-y px-4 py-3 text-sm"
                placeholder="Describe el tema, tono y gancho, p. ej. «publicación sobre los beneficios del café, tono casual, con una pregunta al final»"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
              />
              <div className="flex flex-col justify-end gap-2">
                <label className="flex items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={wantVariants}
                    onChange={(e) => setWantVariants(e.target.checked)}
                  />
                  3 variantes
                </label>
                <NeuButton
                  variant="primary"
                  type="button"
                  disabled={generatingText || !aiPrompt.trim()}
                  onClick={() => void generateTextForPost()}
                >
                  {generatingText ? (
                    <>
                      <NeuSpinner className="h-4 w-4" /> Generando…
                    </>
                  ) : (
                    <>
                      <IconSparkles className="h-4 w-4" /> Generar texto
                    </>
                  )}
                </NeuButton>
              </div>
            </div>
            <p className="text-xs text-muted">
              Usa Pollinations (proveedor configurable en Ajustes). El texto se limita a{" "}
              {charLimit} caracteres
              {selectedChannels.length > 1 ? " (el canal con límite más corto)" : " según el canal"}
              . Con variantes activas recibirás 3 opciones para elegir.
            </p>
          </NeuCard>
        )}
      </div>

      {/* Image */}
      <NeuCard className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-2 text-sm font-bold">
            <IconImage className="text-accent" /> Imagen
          </p>
          {imageUrl && (
            <NeuButton
              variant="ghost"
              size="xs"
              onClick={() => {
                setImageUrl("");
                setPrompt("");
              }}
            >
              Quitar imagen
            </NeuButton>
          )}
        </div>

        {imageUrl ? (
          <div className="flex flex-col items-center gap-3 sm:flex-row">
            <img
              src={imageUrl}
              alt="Imagen del post"
              className="neu-pressed-sm h-44 w-44 shrink-0 rounded-2xl object-cover"
            />
            <div className="flex w-full flex-col gap-2">
              {prompt.trim() && (
                <NeuButton
                  variant="ghost"
                  size="sm"
                  type="button"
                  disabled={generating}
                  onClick={generateImage}
                >
                  {generating ? (
                    <>
                      <NeuSpinner className="h-4 w-4" /> Generando…
                    </>
                  ) : (
                    <>
                      <IconRefresh className="h-4 w-4" /> Regenerar con IA
                    </>
                  )}
                </NeuButton>
              )}
              <label className="block">
                <span className="mb-2 flex items-center gap-2 text-sm font-semibold text-muted">
                  <IconLink className="h-4 w-4" /> O cambia la URL
                </span>
                <input
                  className="neu-input px-4 py-2.5 text-sm"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://…/imagen.jpg"
                />
              </label>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <ModeToggle
              value={imageMode}
              onChange={setImageMode}
              options={[
                { id: "ai", label: "Generar con IA", icon: <IconSparkles className="h-3.5 w-3.5" /> },
                { id: "upload", label: "Subir archivo", icon: <IconUpload className="h-3.5 w-3.5" /> },
                { id: "url", label: "Pegar URL", icon: <IconLink className="h-3.5 w-3.5" /> },
              ]}
            />

            {imageMode === "ai" && (
              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-3 sm:flex-row">
                  <textarea
                    className="neu-input min-h-20 flex-1 resize-y px-4 py-3 text-sm"
                    placeholder="Describe la imagen, p. ej. «minimalist 3D render of a coffee cup on pastel background»"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                  />
                  <div className="flex flex-col justify-end gap-2">
                    <NeuButton
                      variant="primary"
                      type="button"
                      disabled={generating || !prompt.trim()}
                      onClick={generateImage}
                    >
                      {generating ? (
                        <>
                          <NeuSpinner className="h-4 w-4" /> Generando…
                        </>
                      ) : (
                        <>
                          <IconSparkles className="h-4 w-4" /> Generar
                        </>
                      )}
                    </NeuButton>
                  </div>
                </div>
                <div>
                  <span className="mb-1.5 block text-xs font-semibold text-muted">
                    Tamaño
                    {hasInstagram && (
                      <> · recomendado para {INSTAGRAM_TYPES[instagramType].toLowerCase()}</>
                    )}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {IMAGE_SIZES.map((s, i) => (
                      <button
                        key={s.label}
                        type="button"
                        onClick={() => setSizeIdx(i)}
                        className={cn(
                          "neu-chip px-3 py-1.5 text-xs font-semibold",
                          i === sizeIdx ? "!shadow-[inset_3px_3px_7px_var(--shadow-dark),inset_-3px_-3px_7px_var(--shadow-light)] text-accent" : "text-muted",
                        )}
                        title={s.hint}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="mb-1.5 block text-xs font-semibold text-muted">Estilo</span>
                  <div className="flex flex-wrap gap-2">
                    {IMAGE_STYLES.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setImageStyle(s.id)}
                        className={cn(
                          "neu-chip px-3 py-1.5 text-xs font-semibold",
                          s.id === imageStyle ? "!shadow-[inset_3px_3px_7px_var(--shadow-dark),inset_-3px_-3px_7px_var(--shadow-light)] text-accent" : "text-muted",
                        )}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {imageMode === "upload" && (
              <label className="block cursor-pointer">
                <span className="mb-2 flex items-center gap-2 text-sm font-semibold text-muted">
                  <IconUpload className="h-4 w-4" /> Elige una imagen desde tu equipo
                </span>
                <span className="neu-btn w-full !justify-center px-4 py-2.5 text-sm">
                  {uploading ? (
                    <>
                      <NeuSpinner className="h-4 w-4" /> Subiendo…
                    </>
                  ) : (
                    "Elegir archivo"
                  )}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  disabled={uploading}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void uploadImageFile(file);
                    e.target.value = "";
                  }}
                />
              </label>
            )}

            {imageMode === "url" && (
              <label className="block">
                <span className="mb-2 flex items-center gap-2 text-sm font-semibold text-muted">
                  <IconLink className="h-4 w-4" /> URL de la imagen
                </span>
                <input
                  className="neu-input px-4 py-2.5 text-sm"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://…/imagen.jpg"
                />
              </label>
            )}
          </div>
        )}
      </NeuCard>

      <div className="flex items-center justify-end gap-3">
        <NeuButton variant="ghost" type="button" onClick={() => onDone()}>
          Cancelar
        </NeuButton>
        <NeuButton
          variant="primary"
          type="submit"
          loading={busy}
          disabled={generating || generatingText || uploading || (!isEdit && !channelIds.length)}
        >
          {busy
            ? channelIds.length > 1
              ? `Publicando en ${channelIds.length}…`
              : "Guardando…"
            : isEdit
              ? "Guardar cambios"
              : channelIds.length > 1
                ? `Crear en ${channelIds.length} canales`
                : "Crear publicación"}
        </NeuButton>
      </div>
    </form>
  );
}

function CHANNEL_LIMIT(service?: string): number {
  if (!service) return 2200;
  return CHAR_LIMITS[service] ?? 2200;
}

function toLocalInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// Venezuela ha usado UTC-4 sin horario de verano desde 2016.
const CARACAS_UTC_OFFSET_HOURS = 4;

function tomorrowOneHour(): string {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Caracas",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  // 10:00 hora de Caracas == 10:00 + 4h en UTC (sin cambio de día, sin horario de verano).
  const tomorrowAt10Caracas = new Date(
    Date.UTC(get("year"), get("month") - 1, get("day") + 1, 10 + CARACAS_UTC_OFFSET_HOURS, 0, 0),
  );
  return toLocalInput(tomorrowAt10Caracas.toISOString());
}

function randomSeed(): number {
  return Math.floor(Math.random() * 1_000_000);
}