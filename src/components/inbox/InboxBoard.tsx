"use client";

import { useCallback, useMemo, useState } from "react";
import { NeuButton } from "@/components/neu/NeuButton";
import { NeuCard } from "@/components/neu/NeuCard";
import { NeuTextarea } from "@/components/neu/NeuTextarea";
import { IconAlert, IconChat, IconCheck, IconSparkles } from "@/components/icons";
import { cn, formatDate, relativeTime } from "@/lib/format";
import type { InboxAutomation, InboxMessage } from "@/types";

type FilterKind = "all" | "comment" | "dm";
type FilterStatus = "all" | "open" | "replied" | "auto_replied" | "ignored";

const STATUS_LABEL: Record<InboxMessage["status"], string> = {
  open: "Abierto",
  replied: "Respondido",
  auto_replied: "Auto",
  ignored: "Ignorado",
};

export function InboxBoard({
  initialItems,
  initialAutomation,
  configured,
  igUsername,
  webhookUrl,
}: {
  initialItems: InboxMessage[];
  initialAutomation: InboxAutomation;
  configured: boolean;
  igUsername?: string | null;
  webhookUrl?: string | null;
}) {
  const [items, setItems] = useState(initialItems);
  const [automation, setAutomation] = useState(initialAutomation);
  const [kind, setKind] = useState<FilterKind>("all");
  const [status, setStatus] = useState<FilterStatus>("open");
  const [selectedId, setSelectedId] = useState<string | null>(initialItems[0]?.id ?? null);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const selected = useMemo(
    () => items.find((i) => i.id === selectedId) ?? null,
    [items, selectedId],
  );

  const filtered = useMemo(() => {
    return items.filter((i) => {
      if (i.direction !== "inbound" && status === "open") return false;
      if (kind !== "all" && i.kind !== kind) return false;
      if (status !== "all" && i.status !== status) return false;
      return true;
    });
  }, [items, kind, status]);

  const call = useCallback(async (body: Record<string, unknown>) => {
    const res = await fetch("/api/meta", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => ({}))) as {
      error?: string;
      items?: InboxMessage[];
      item?: InboxMessage;
      draft?: string;
      automation?: InboxAutomation;
      commentsAdded?: number;
      dmsAdded?: number;
    };
    if (!res.ok) throw new Error(json.error || "Error de API.");
    return json;
  }, []);

  async function sync() {
    setBusy("sync");
    setMessage(null);
    try {
      const json = await call({ op: "sync", comments: true, dms: true });
      if (json.items) {
        setItems(json.items);
        if (!selectedId && json.items[0]) setSelectedId(json.items[0].id);
      }
      setMessage({
        kind: "ok",
        text: `Sincronizado: +${json.commentsAdded ?? 0} comentarios, +${json.dmsAdded ?? 0} DMs.`,
      });
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : "Error al sincronizar." });
    } finally {
      setBusy(null);
    }
  }

  async function refreshList() {
    const json = await call({ op: "list", kind: "all", status: "all" });
    if (json.items) setItems(json.items);
  }

  async function sendReply() {
    if (!selected || !reply.trim()) return;
    setBusy("reply");
    setMessage(null);
    try {
      const json = await call({ op: "reply", id: selected.id, text: reply });
      if (json.item) {
        setItems((prev) => prev.map((i) => (i.id === json.item!.id ? json.item! : i)));
      }
      setReply("");
      setMessage({ kind: "ok", text: "Respuesta enviada." });
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : "No se pudo responder." });
    } finally {
      setBusy(null);
    }
  }

  async function draftAi() {
    if (!selected) return;
    setBusy("draft");
    setMessage(null);
    try {
      const json = await call({ op: "draftReply", id: selected.id });
      if (json.draft) setReply(json.draft);
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : "No se pudo generar borrador." });
    } finally {
      setBusy(null);
    }
  }

  async function sendAi() {
    if (!selected) return;
    setBusy("ai");
    setMessage(null);
    try {
      const json = await call({ op: "autoReply", id: selected.id });
      if (json.item) {
        setItems((prev) => prev.map((i) => (i.id === json.item!.id ? json.item! : i)));
        setReply("");
      }
      setMessage({ kind: "ok", text: "Respuesta con IA enviada." });
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : "Falló el auto-reply." });
    } finally {
      setBusy(null);
    }
  }

  async function ignoreItem() {
    if (!selected) return;
    setBusy("ignore");
    try {
      const json = await call({ op: "ignore", id: selected.id });
      if (json.item) {
        setItems((prev) => prev.map((i) => (i.id === json.item!.id ? json.item! : i)));
      }
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : "No se pudo ignorar." });
    } finally {
      setBusy(null);
    }
  }

  async function toggleAutomation(key: keyof InboxAutomation, value: boolean | number) {
    setBusy("auto");
    try {
      const json = await call({ op: "setAutomation", automation: { [key]: value } });
      if (json.automation) setAutomation(json.automation);
      await refreshList();
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : "No se pudo guardar." });
    } finally {
      setBusy(null);
    }
  }

  if (!configured) {
    return (
      <NeuCard className="flex max-w-2xl flex-col gap-3">
        <div className="flex items-center gap-3">
          <span className="neu-pressed-sm flex h-11 w-11 items-center justify-center bg-accent/15 text-accent">
            <IconChat />
          </span>
          <h1 className="text-xl font-extrabold">Inbox de Instagram</h1>
        </div>
        <p className="text-sm leading-6 text-muted">
          Conecta Meta/Instagram en <strong>Ajustes</strong> (token + IG User ID) para listar
          comentarios, responder DMs y activar auto-reply con IA.
        </p>
      </NeuCard>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="neu-raised flex flex-col gap-4 p-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight">Inbox</h1>
          <p className="mt-1 text-sm text-muted">
            Comentarios y mensajes de Instagram
            {igUsername ? (
              <>
                {" "}
                · <span className="font-semibold text-foreground">@{igUsername}</span>
              </>
            ) : null}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <NeuButton variant="primary" loading={busy === "sync"} onClick={() => void sync()}>
            Sincronizar
          </NeuButton>
        </div>
      </section>

      {message && (
        <p
          className={cn(
            "neu-raised-sm flex items-center gap-2 px-4 py-3 text-sm font-medium",
            message.kind === "error" ? "!bg-danger/10 text-danger" : "!bg-teal-soft text-teal",
          )}
        >
          {message.kind === "error" ? <IconAlert width={16} height={16} /> : <IconCheck width={16} height={16} />}
          {message.text}
        </p>
      )}

      <NeuCard className="flex flex-col gap-3">
        <h2 className="text-sm font-bold">Automatización</h2>
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={automation.commentsEnabled}
              onChange={(e) => void toggleAutomation("commentsEnabled", e.target.checked)}
              disabled={busy === "auto"}
            />
            Auto-reply comentarios
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={automation.messagesEnabled}
              onChange={(e) => void toggleAutomation("messagesEnabled", e.target.checked)}
              disabled={busy === "auto"}
            />
            Auto-reply DMs
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={automation.discloseBot}
              onChange={(e) => void toggleAutomation("discloseBot", e.target.checked)}
              disabled={busy === "auto"}
            />
            Avisar que es asistido (DMs)
          </label>
        </div>
        {webhookUrl ? (
          <p className="text-xs text-muted">
            Webhook: <code className="rounded bg-black/5 px-1.5 py-0.5">{webhookUrl}</code>
          </p>
        ) : (
          <p className="text-xs text-warning">
            Define NEXT_PUBLIC_SITE_URL (URL pública) para registrar el webhook en Meta.
          </p>
        )}
      </NeuCard>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[340px_1fr]">
        <NeuCard className="flex max-h-[70vh] flex-col gap-3 overflow-hidden !p-0">
          <div className="flex flex-wrap gap-2 border-b border-black/5 p-3">
            {(["all", "comment", "dm"] as FilterKind[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-semibold",
                  kind === k ? "bg-accent text-white" : "bg-black/5 text-muted",
                )}
              >
                {k === "all" ? "Todos" : k === "comment" ? "Comentarios" : "DMs"}
              </button>
            ))}
            <select
              className="ml-auto rounded-lg bg-black/5 px-2 py-1.5 text-xs font-semibold"
              value={status}
              onChange={(e) => setStatus(e.target.value as FilterStatus)}
            >
              <option value="open">Abiertos</option>
              <option value="all">Cualquier estado</option>
              <option value="replied">Respondidos</option>
              <option value="auto_replied">Auto</option>
              <option value="ignored">Ignorados</option>
            </select>
          </div>
          <ul className="flex-1 overflow-y-auto">
            {filtered.length === 0 && (
              <li className="p-4 text-sm text-muted">No hay elementos con este filtro.</li>
            )}
            {filtered.map((item) => {
              const active = item.id === selectedId;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(item.id);
                      setReply(item.replyText || "");
                    }}
                    className={cn(
                      "flex w-full flex-col gap-1 border-b border-black/5 px-4 py-3 text-left transition-colors",
                      active ? "bg-accent/10" : "hover:bg-black/[0.03]",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wide text-muted">
                        {item.kind === "comment" ? "Comentario" : "DM"}
                      </span>
                      <span className="text-[10px] font-semibold text-muted">
                        {STATUS_LABEL[item.status]}
                      </span>
                    </div>
                    <p className="truncate text-sm font-semibold">
                      {item.fromUsername ? `@${item.fromUsername}` : item.fromId}
                    </p>
                    <p className="line-clamp-2 text-xs text-muted">{item.text}</p>
                    <p className="text-[10px] text-muted">{relativeTime(item.createdAt)}</p>
                  </button>
                </li>
              );
            })}
          </ul>
        </NeuCard>

        <NeuCard className="flex min-h-[420px] flex-col gap-4">
          {!selected ? (
            <p className="text-sm text-muted">Selecciona un mensaje o comentario.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-muted">
                    {selected.kind === "comment" ? "Comentario" : "Mensaje directo"}
                  </p>
                  <h2 className="text-lg font-bold">
                    {selected.fromUsername ? `@${selected.fromUsername}` : selected.fromId}
                  </h2>
                  <p className="text-xs text-muted">{formatDate(selected.createdAt)}</p>
                </div>
                <span
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-bold",
                    selected.status === "open"
                      ? "bg-warning/15 text-warning"
                      : "bg-teal-soft text-teal",
                  )}
                >
                  {STATUS_LABEL[selected.status]}
                </span>
              </div>

              <div className="neu-pressed-sm p-4 text-sm leading-6">{selected.text}</div>

              {selected.permalink && (
                <a
                  href={selected.permalink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-accent underline underline-offset-2"
                >
                  Ver publicación en Instagram
                </a>
              )}

              {selected.replyText && (
                <div className="rounded-xl bg-teal-soft/60 p-3 text-sm">
                  <p className="mb-1 text-xs font-bold text-teal">Tu respuesta</p>
                  {selected.replyText}
                </div>
              )}

              <div className="mt-auto flex flex-col gap-3">
                <NeuTextarea
                  rows={4}
                  placeholder="Escribe una respuesta…"
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                />
                <div className="flex flex-wrap gap-2">
                  <NeuButton
                    variant="primary"
                    loading={busy === "reply"}
                    disabled={!reply.trim()}
                    onClick={() => void sendReply()}
                  >
                    Enviar
                  </NeuButton>
                  <NeuButton
                    variant="teal"
                    loading={busy === "draft"}
                    onClick={() => void draftAi()}
                  >
                    <IconSparkles width={14} height={14} /> Borrador IA
                  </NeuButton>
                  <NeuButton variant="teal" loading={busy === "ai"} onClick={() => void sendAi()}>
                    Enviar con IA
                  </NeuButton>
                  <NeuButton
                    variant="ghost"
                    loading={busy === "ignore"}
                    onClick={() => void ignoreItem()}
                  >
                    Ignorar
                  </NeuButton>
                </div>
              </div>
            </>
          )}
        </NeuCard>
      </div>
    </div>
  );
}
