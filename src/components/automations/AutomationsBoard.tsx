"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChannelAvatar } from "@/components/ChannelAvatar";
import { NeuButton, NeuSpinner } from "@/components/neu/NeuButton";
import { NeuCard } from "@/components/neu/NeuCard";
import { NeuInput } from "@/components/neu/NeuInput";
import { NeuSelect } from "@/components/neu/NeuSelect";
import {
  IconAlert,
  IconCheck,
  IconClock,
  IconExternal,
  IconLink,
  IconRefresh,
  IconSparkles,
} from "@/components/icons";
import { cn, dayName, SERVICE_LABEL } from "@/lib/format";
import type {
  BestTimeSlot,
  Channel,
  FeedItem,
  PublishAutomation,
} from "@/types";

export function AutomationsBoard({
  organizationId,
  channels,
  initialConfig,
}: {
  organizationId: string;
  channels: Channel[];
  initialConfig: PublishAutomation;
}) {
  const [config, setConfig] = useState(initialConfig);
  const [saving, setSaving] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [runningEg, setRunningEg] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [items, setItems] = useState<FeedItem[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [slots, setSlots] = useState<BestTimeSlot[]>([]);
  const [importMode, setImportMode] = useState<"addToQueue" | "customScheduled">("addToQueue");
  const [useBestTime, setUseBestTime] = useState(true);
  const [applyBrand, setApplyBrand] = useState(true);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const channelById = useMemo(() => new Map(channels.map((c) => [c.id, c])), [channels]);

  const call = useCallback(async (body: Record<string, unknown>) => {
    const res = await fetch("/api/automations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error ?? "Error en automatizaciones");
    return json;
  }, []);

  async function save() {
    setSaving(true);
    setMessage(null);
    try {
      const json = await call({ op: "saveConfig", config });
      setConfig(json.config);
      setMessage({ kind: "ok", text: "Configuración de automatizaciones guardada." });
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : "Error al guardar." });
    } finally {
      setSaving(false);
    }
  }

  async function preview() {
    setPreviewing(true);
    setMessage(null);
    try {
      await call({ op: "saveConfig", config });
      const json = await call({
        op: "previewFeed",
        rssUrl: config.rssUrl,
        sheetsCsvUrl: config.sheetsCsvUrl,
        limit: config.importLimit,
      });
      const list = (json.items ?? []) as FeedItem[];
      setItems(list);
      setSelected(new Set(list.map((i) => i.id)));
      if (!list.length) {
        setMessage({ kind: "error", text: "No se encontraron ítems en RSS/CSV." });
      }
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : "Error al previsualizar." });
    } finally {
      setPreviewing(false);
    }
  }

  async function importSelected() {
    const chosen = items.filter((i) => selected.has(i.id));
    if (!chosen.length) {
      setMessage({ kind: "error", text: "Selecciona al menos un ítem." });
      return;
    }
    if (!config.defaultChannelIds.length) {
      setMessage({ kind: "error", text: "Elige canales destino en la configuración." });
      return;
    }
    setImporting(true);
    setMessage(null);
    try {
      const json = await call({
        op: "importFeed",
        items: chosen,
        channelIds: config.defaultChannelIds,
        mode: importMode,
        applyBrand,
        useBestTime: importMode === "customScheduled" && useBestTime,
        organizationId,
      });
      const errN = (json.errors as string[] | undefined)?.length ?? 0;
      setMessage({
        kind: errN && !json.created ? "error" : "ok",
        text: `Importados ${json.created} borradores/cola.${errN ? ` ${errN} errores.` : ""}`,
      });
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : "Error al importar." });
    } finally {
      setImporting(false);
    }
  }

  async function loadSlots() {
    setLoadingSlots(true);
    try {
      const json = await call({
        op: "bestSlots",
        organizationId,
        channelIds: config.defaultChannelIds.length ? config.defaultChannelIds : undefined,
      });
      setSlots(json.slots ?? []);
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : "Error al calcular horarios." });
    } finally {
      setLoadingSlots(false);
    }
  }

  async function runEvergreen(force = true) {
    setRunningEg(true);
    setMessage(null);
    try {
      await call({ op: "saveConfig", config });
      const json = await call({ op: "runEvergreen", organizationId, force });
      if (json.skipped && !json.republished) {
        setMessage({ kind: "ok", text: json.skipped });
      } else {
        setMessage({
          kind: "ok",
          text: `Evergreen: ${json.republished} republicado(s). ${(json.details as string[])?.join(" · ") ?? ""}`,
        });
      }
      const cfg = await call({ op: "getConfig" });
      if (cfg.config) setConfig(cfg.config);
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : "Error evergreen." });
    } finally {
      setRunningEg(false);
    }
  }

  useEffect(() => {
    void loadSlots();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function toggleChannel(id: string) {
    setConfig((c) => {
      const has = c.defaultChannelIds.includes(id);
      return {
        ...c,
        defaultChannelIds: has
          ? c.defaultChannelIds.filter((x) => x !== id)
          : [...c.defaultChannelIds, id],
      };
    });
  }

  function toggleEgChannel(id: string) {
    setConfig((c) => {
      const ids = c.evergreen.channelIds;
      const has = ids.includes(id);
      return {
        ...c,
        evergreen: {
          ...c.evergreen,
          channelIds: has ? ids.filter((x) => x !== id) : [...ids, id],
        },
      };
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {message && (
        <p
          className={cn(
            "neu-raised-sm flex items-center gap-2 px-4 py-3 text-sm font-medium",
            message.kind === "error" ? "!bg-danger/10 text-danger" : "!bg-teal-soft text-teal",
          )}
        >
          {message.kind === "ok" ? <IconCheck width={16} height={16} /> : <IconAlert width={16} height={16} />}
          {message.text}
        </p>
      )}

      <section className="neu-raised p-5">
        <h1 className="text-xl font-extrabold tracking-tight">Automatizaciones de publicación</h1>
        <p className="mt-1 text-sm text-muted">
          Cola RSS/Sheets → Buffer, mejor horario, evergreen y reglas de marca (hashtags/CTA).
        </p>
      </section>

      {/* Canales destino */}
      <NeuCard className="flex flex-col gap-4">
        <h2 className="text-sm font-bold">Canales destino (import / evergreen)</h2>
        <div className="flex flex-wrap gap-2">
          {channels.map((c) => {
            const selectedCh = config.defaultChannelIds.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => toggleChannel(c.id)}
                className={cn(
                  "neu-raised-sm flex items-center gap-2 px-3 py-2 text-sm font-semibold",
                  selectedCh ? "ring-2 ring-accent" : "text-muted",
                )}
              >
                <ChannelAvatar id={c.id} src={c.avatar} size={24} className="h-6 w-6 rounded-md object-cover" />
                {SERVICE_LABEL[c.service]} · {c.displayName || c.name}
              </button>
            );
          })}
        </div>
        <div className="flex justify-end">
          <NeuButton variant="primary" size="sm" disabled={saving} onClick={() => void save()}>
            {saving ? <NeuSpinner className="h-4 w-4" /> : null}
            Guardar config
          </NeuButton>
        </div>
      </NeuCard>

      {/* RSS / Sheets */}
      <NeuCard className="flex flex-col gap-4">
        <h2 className="flex items-center gap-2 text-sm font-bold">
          <IconLink className="text-accent" /> Cola desde RSS / Google Sheets
        </h2>
        <p className="text-xs text-muted">
          RSS público, o Sheet → Archivo → Compartir → Publicar en la web → CSV. Columnas:{" "}
          <code>text</code>, <code>link</code>, <code>image</code>.
        </p>
        <NeuInput
          label="URL RSS"
          placeholder="https://ejemplo.com/feed.xml"
          value={config.rssUrl}
          onChange={(e) => setConfig({ ...config, rssUrl: e.target.value })}
        />
        <NeuInput
          label="URL CSV (Sheets publicado)"
          placeholder="https://docs.google.com/spreadsheets/d/…/export?format=csv"
          value={config.sheetsCsvUrl}
          onChange={(e) => setConfig({ ...config, sheetsCsvUrl: e.target.value })}
        />
        <div className="grid gap-3 sm:grid-cols-3">
          <NeuInput
            label="Máx. ítems"
            type="number"
            min={1}
            max={20}
            value={String(config.importLimit)}
            onChange={(e) =>
              setConfig({
                ...config,
                importLimit: Math.min(20, Math.max(1, Number(e.target.value) || 5)),
              })
            }
          />
          <NeuSelect
            label="Modo al importar"
            value={importMode}
            onChange={(e) => setImportMode(e.target.value as typeof importMode)}
          >
            <option value="addToQueue">Añadir a la cola Buffer</option>
            <option value="customScheduled">Programar (mejor horario)</option>
          </NeuSelect>
          <div className="flex flex-col justify-end gap-2 text-xs">
            <label className="flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={applyBrand}
                onChange={(e) => setApplyBrand(e.target.checked)}
              />
              Aplicar hashtags / CTA de marca
            </label>
            <label className="flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={useBestTime}
                onChange={(e) => setUseBestTime(e.target.checked)}
                disabled={importMode !== "customScheduled"}
              />
              Usar mejor horario
            </label>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <NeuButton variant="ghost" disabled={previewing} onClick={() => void preview()}>
            {previewing ? <NeuSpinner className="h-4 w-4" /> : <IconRefresh className="h-4 w-4" />}
            Previsualizar
          </NeuButton>
          <NeuButton
            variant="primary"
            disabled={importing || !items.length}
            onClick={() => void importSelected()}
          >
            {importing ? <NeuSpinner className="h-4 w-4" /> : <IconSparkles className="h-4 w-4" />}
            Importar seleccionados
          </NeuButton>
        </div>

        {items.length > 0 && (
          <ul className="flex flex-col gap-2">
            {items.map((item) => (
              <li key={item.id}>
                <label className="neu-pressed-sm flex cursor-pointer gap-3 p-3 text-sm">
                  <input
                    type="checkbox"
                    checked={selected.has(item.id)}
                    onChange={(e) => {
                      setSelected((prev) => {
                        const next = new Set(prev);
                        if (e.target.checked) next.add(item.id);
                        else next.delete(item.id);
                        return next;
                      });
                    }}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{item.title}</span>
                    <span className="mt-0.5 line-clamp-2 block text-xs text-muted">{item.text}</span>
                    <span className="mt-1 inline-block text-[10px] uppercase tracking-wide text-accent">
                      {item.source}
                      {item.link ? " · con enlace" : ""}
                    </span>
                  </span>
                  {item.link && (
                    <a
                      href={item.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 text-muted hover:text-accent"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <IconExternal className="h-4 w-4" />
                    </a>
                  )}
                </label>
              </li>
            ))}
          </ul>
        )}
      </NeuCard>

      {/* Mejor horario */}
      <NeuCard className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <IconClock className="text-accent" /> Mejor horario (histórico)
          </h2>
          <NeuButton variant="ghost" size="sm" disabled={loadingSlots} onClick={() => void loadSlots()}>
            {loadingSlots ? <NeuSpinner className="h-4 w-4" /> : <IconRefresh className="h-4 w-4" />}
            Recalcular
          </NeuButton>
        </div>
        <p className="text-xs text-muted">
          Calculado con posts enviados y sus métricas (reacciones, comentarios, etc.). También disponible
          en el composer al programar.
        </p>
        {slots.length === 0 ? (
          <p className="text-sm text-muted">Aún no hay datos suficientes.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {slots.map((s) => (
              <div key={`${s.day}-${s.hour}`} className="neu-pressed-sm px-3 py-2 text-sm">
                <p className="font-bold">
                  {dayName(s.day)} · {String(s.hour).padStart(2, "0")}:00
                </p>
                <p className="text-xs text-muted">
                  Score {Math.round(s.score)} · {s.sampleSize} post(s)
                </p>
              </div>
            ))}
          </div>
        )}
      </NeuCard>

      {/* Evergreen */}
      <NeuCard className="flex flex-col gap-4">
        <h2 className="text-sm font-bold">Evergreen — republicar posts top</h2>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            checked={config.evergreen.enabled}
            onChange={(e) =>
              setConfig({
                ...config,
                evergreen: { ...config.evergreen, enabled: e.target.checked },
              })
            }
          />
          Activar evergreen
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <NeuInput
            label="Cada N semanas"
            type="number"
            min={1}
            max={52}
            value={String(config.evergreen.intervalWeeks)}
            onChange={(e) =>
              setConfig({
                ...config,
                evergreen: {
                  ...config.evergreen,
                  intervalWeeks: Math.min(52, Math.max(1, Number(e.target.value) || 4)),
                },
              })
            }
          />
          <NeuInput
            label="Mín. reacciones (+ comentarios×2)"
            type="number"
            min={0}
            value={String(config.evergreen.minReactions)}
            onChange={(e) =>
              setConfig({
                ...config,
                evergreen: {
                  ...config.evergreen,
                  minReactions: Math.max(0, Number(e.target.value) || 0),
                },
              })
            }
          />
        </div>
        <p className="text-xs text-muted">Canales evergreen (vacío = usa canales destino):</p>
        <div className="flex flex-wrap gap-2">
          {channels.map((c) => {
            const on = config.evergreen.channelIds.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => toggleEgChannel(c.id)}
                className={cn(
                  "neu-chip px-3 py-1.5 text-xs font-semibold",
                  on ? "text-accent" : "text-muted",
                )}
              >
                {SERVICE_LABEL[c.service]} · {c.displayName || c.name}
              </button>
            );
          })}
        </div>
        {config.evergreen.lastRunAt && (
          <p className="text-xs text-muted">
            Última corrida: {new Date(config.evergreen.lastRunAt).toLocaleString("es")}
            {" · "}
            {config.evergreen.republishedIds.length} post(s) ya reciclados
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <NeuButton variant="ghost" size="sm" onClick={() => void save()} disabled={saving}>
            Guardar evergreen
          </NeuButton>
          <NeuButton
            variant="primary"
            size="sm"
            disabled={runningEg}
            onClick={() => void runEvergreen(true)}
          >
            {runningEg ? <NeuSpinner className="h-4 w-4" /> : <IconSparkles className="h-4 w-4" />}
            Ejecutar ahora
          </NeuButton>
        </div>
      </NeuCard>

      <NeuCard className="text-xs leading-5 text-muted">
        Hashtags y CTA por marca se editan en <strong className="text-foreground">Ajustes → Branding</strong>{" "}
        (cada skin trae defaults). En el composer puedes generar 2–3 variantes de copy y aplicar
        hashtags/CTA con un clic.
        {config.defaultChannelIds[0] && channelById.get(config.defaultChannelIds[0])
          ? ` Canal principal: ${channelById.get(config.defaultChannelIds[0])?.displayName}.`
          : ""}
      </NeuCard>
    </div>
  );
}
