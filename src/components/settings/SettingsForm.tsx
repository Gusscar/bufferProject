"use client";

import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChannelAvatar } from "@/components/ChannelAvatar";
import { NeuButton, NeuSpinner } from "@/components/neu/NeuButton";
import { NeuCard } from "@/components/neu/NeuCard";
import { NeuInput } from "@/components/neu/NeuInput";
import { NeuSelect } from "@/components/neu/NeuSelect";
import { NeuTextarea } from "@/components/neu/NeuTextarea";
import { listImageModels } from "@/lib/pollinations";
import { listTextModels } from "@/lib/llm";
import { cn, SERVICE_LABEL } from "@/lib/format";
import {
  IconAlert,
  IconChat,
  IconCheck,
  IconKey,
  IconSparkles,
  IconStack,
} from "@/components/icons";
import { normalizeBrand } from "@/lib/brandRules";
import type { Account, BrandProfile, Channel, MetaConnection, SkinId } from "@/types";
import { SetupForm } from "@/components/SetupForm";

type SkinOption = {
  id: SkinId;
  name: string;
  tagline: string;
  description: string;
  logoMark: string;
  logoLockup: string;
  wordmark?: string;
  hero?: string;
};

export function SettingsForm({
  configured,
  account,
  channels,
  model,
  llmModel,
  brand,
  metaConfigured,
  metaUsername,
  metaWebhookUrl,
  skinId,
  skins,
}: {
  configured: boolean;
  account: Account | null;
  channels: Channel[];
  model: string;
  llmModel: string;
  brand: BrandProfile;
  metaConfigured: boolean;
  metaUsername?: string | null;
  metaWebhookUrl?: string | null;
  skinId: SkinId;
  skins: SkinOption[];
}) {
  const router = useRouter();
  const [key, setKey] = useState("");
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [pollinationsKey, setPollinationsKey] = useState("");
  const [savingPollinationsKey, setSavingPollinationsKey] = useState(false);
  const [pollinationsMessage, setPollinationsMessage] = useState<{ kind: "error" | "ok"; text: string } | null>(null);
  const [activeModel, setActiveModel] = useState(model || "flux");
  const [savingModel, setSavingModel] = useState(false);
  const [activeLlmModel, setActiveLlmModel] = useState(llmModel || "openai");
  const [savingLlmModel, setSavingLlmModel] = useState(false);
  const [message, setMessage] = useState<{ kind: "error" | "ok"; text: string } | null>(null);
  const [brandForm, setBrandForm] = useState<BrandProfile>(() => normalizeBrand(brand));
  const [savingBrand, setSavingBrand] = useState(false);
  const [brandMessage, setBrandMessage] = useState<{ kind: "error" | "ok"; text: string } | null>(null);
  const [metaToken, setMetaToken] = useState("");
  const [metaIgUserId, setMetaIgUserId] = useState("");
  const [metaHost, setMetaHost] = useState<MetaConnection["graphHost"]>("graph.instagram.com");
  const [savingMeta, setSavingMeta] = useState(false);
  const [metaMessage, setMetaMessage] = useState<{ kind: "error" | "ok"; text: string } | null>(null);
  const [metaOk, setMetaOk] = useState(metaConfigured);
  const [metaUser, setMetaUser] = useState(metaUsername ?? null);
  const [activeSkin, setActiveSkin] = useState<SkinId>(skinId);
  const [savingSkin, setSavingSkin] = useState(false);
  const [skinMessage, setSkinMessage] = useState<{ kind: "error" | "ok"; text: string } | null>(null);

  async function saveKey(e: React.FormEvent) {
    e.preventDefault();
    if (!key.trim()) return;
    setTesting(true);
    setTestResult(null);
    setMessage(null);
    try {
      const res = await fetch("/api/store", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "setKey", key }),
      });
      if (!res.ok) throw new Error("No se pudo guardar la clave.");
      const test = await fetch("/api/buffer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "getAccount" }),
      });
      const testJson = await test.json().catch(() => ({}));
      if (!test.ok) {
        setTestResult({
          ok: false,
          text: `Clave guardada, pero Buffer rechazó la conexión: ${testJson.error ?? "revísala e inténtalo de nuevo."}`,
        });
        return;
      }
      setTestResult({ ok: true, text: "Conexión exitosa con Buffer." });
      setKey("");
      router.refresh();
    } catch (e) {
      setTestResult({ ok: false, text: e instanceof Error ? e.message : "Error de red." });
    } finally {
      setTesting(false);
    }
  }

  async function savePollinationsKey(e: React.FormEvent) {
    e.preventDefault();
    if (!pollinationsKey.trim()) return;
    setSavingPollinationsKey(true);
    setPollinationsMessage(null);
    try {
      const res = await fetch("/api/store", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "setPollinationsKey", key: pollinationsKey }),
      });
      if (!res.ok) throw new Error("No se pudo guardar la clave.");
      setPollinationsMessage({
        kind: "ok",
        text: "API key de Pollinations guardada. Ya puedes generar imágenes.",
      });
      setPollinationsKey("");
      router.refresh();
    } catch (e) {
      setPollinationsMessage({
        kind: "error",
        text: e instanceof Error ? e.message : "Error de red.",
      });
    } finally {
      setSavingPollinationsKey(false);
    }
  }

  async function onModelChange(next: string) {
    setActiveModel(next);
    setSavingModel(true);
    setMessage(null);
    try {
      const res = await fetch("/api/store", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "setModel", model: next }),
      });
      if (!res.ok) throw new Error("No se pudo guardar el modelo.");
      setMessage({ kind: "ok", text: `Modelo de imagen actualizado a ${next}.` });
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : "Error al guardar." });
    } finally {
      setSavingModel(false);
    }
  }

  async function onLlmModelChange(next: string) {
    setActiveLlmModel(next);
    setSavingLlmModel(true);
    setMessage(null);
    try {
      const res = await fetch("/api/store", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "setLlmModel", model: next }),
      });
      if (!res.ok) throw new Error("No se pudo guardar el modelo.");
      setMessage({ kind: "ok", text: `Modelo de texto actualizado a ${next}.` });
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : "Error al guardar." });
    } finally {
      setSavingLlmModel(false);
    }
  }

  async function saveBrand(e: React.FormEvent) {
    e.preventDefault();
    setSavingBrand(true);
    setBrandMessage(null);
    try {
      const res = await fetch("/api/store", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "setBrand", brand: brandForm }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "No se pudo guardar el branding.");
      setBrandMessage({ kind: "ok", text: "Branding guardado. Se usará en las generaciones con IA." });
    } catch (e) {
      setBrandMessage({ kind: "error", text: e instanceof Error ? e.message : "Error al guardar." });
    } finally {
      setSavingBrand(false);
    }
  }

  async function chooseSkin(next: SkinId) {
    if (next === activeSkin) return;
    setSavingSkin(true);
    setSkinMessage(null);
    try {
      const res = await fetch("/api/store", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "setSkin", skinId: next }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        brand?: BrandProfile;
      };
      if (!res.ok) throw new Error(json.error ?? "No se pudo cambiar el skin.");
      setActiveSkin(next);
      if (json.brand) setBrandForm(normalizeBrand(json.brand));
      document.documentElement.setAttribute("data-skin", next);
      setSkinMessage({
        kind: "ok",
        text: `Skin “${skins.find((s) => s.id === next)?.name ?? next}” activado.`,
      });
      router.refresh();
    } catch (e) {
      setSkinMessage({
        kind: "error",
        text: e instanceof Error ? e.message : "Error al cambiar skin.",
      });
    } finally {
      setSavingSkin(false);
    }
  }

  async function saveMeta(e: React.FormEvent) {
    e.preventDefault();
    if (!metaToken.trim() || !metaIgUserId.trim()) return;
    setSavingMeta(true);
    setMetaMessage(null);
    try {
      const res = await fetch("/api/meta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          op: "setConnection",
          accessToken: metaToken,
          igUserId: metaIgUserId,
          graphHost: metaHost,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        igUsername?: string | null;
      };
      if (!res.ok) throw new Error(json.error ?? "No se pudo guardar Meta.");
      const test = await fetch("/api/meta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "testConnection" }),
      });
      const testJson = (await test.json().catch(() => ({}))) as {
        error?: string;
        profile?: { username?: string };
      };
      if (!test.ok) {
        setMetaOk(true);
        setMetaMessage({
          kind: "error",
          text: `Guardado, pero la prueba falló: ${testJson.error ?? "revisa el token."}`,
        });
        return;
      }
      setMetaOk(true);
      setMetaUser(testJson.profile?.username ?? json.igUsername ?? null);
      setMetaToken("");
      setMetaMessage({
        kind: "ok",
        text: `Instagram conectado${testJson.profile?.username ? ` (@${testJson.profile.username})` : ""}.`,
      });
      router.refresh();
    } catch (err) {
      setMetaMessage({
        kind: "error",
        text: err instanceof Error ? err.message : "Error de red.",
      });
    } finally {
      setSavingMeta(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="neu-raised p-5">
        <h1 className="text-xl font-extrabold tracking-tight">Ajustes</h1>
        <p className="mt-1 text-sm text-muted">
          Skin de marca, Buffer, Instagram/Meta e IA.
        </p>
      </section>

      <NeuCard className="flex flex-col gap-4">
        <h2 className="flex items-center gap-2 text-sm font-bold">
          <IconStack className="text-accent" /> Skin de marca
        </h2>
        <p className="text-sm text-muted">
          Cambia colores, logos y branding del panel. Niños de la Luz, Tribuu (amarillo/coral)
          y eCloud4 (azul/cian/menta).
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {skins.map((skin) => {
            const selected = activeSkin === skin.id;
            const isTribuu = skin.id === "tribuu";
            const isEcloud = skin.id === "ecloud";
            const brandedPreview = isTribuu || isEcloud;
            return (
              <button
                key={skin.id}
                type="button"
                disabled={savingSkin}
                onClick={() => void chooseSkin(skin.id)}
                className={cn(
                  "neu-raised-sm flex flex-col gap-3 overflow-hidden p-0 text-left transition-all",
                  selected && "ring-2 ring-accent",
                )}
              >
                {isTribuu ? (
                  <span className="relative block overflow-hidden bg-[var(--warning)] px-4 py-5">
                    <span
                      aria-hidden
                      className="pointer-events-none absolute -right-4 -top-6 h-20 w-20 rounded-full bg-white/30"
                    />
                    <Image
                      src={skin.wordmark || skin.logoLockup}
                      alt={skin.name}
                      width={140}
                      height={36}
                      className="skin-blend relative z-[1] h-8 w-auto object-contain object-left"
                    />
                    <span className="relative z-[1] mt-2 block text-[11px] font-medium text-[var(--fg)]/70">
                      El bienestar de un niño se crea en equipo
                    </span>
                  </span>
                ) : null}
                {isEcloud ? (
                  <span className="relative block overflow-hidden bg-[linear-gradient(135deg,#0f4f8a_0%,#1878c6_55%,#14b8a6_100%)] px-4 py-5">
                    <span
                      aria-hidden
                      className="pointer-events-none absolute -right-4 -top-6 h-20 w-20 rounded-full bg-white/20"
                    />
                    <Image
                      src={skin.wordmark || skin.logoLockup}
                      alt={skin.name}
                      width={150}
                      height={36}
                      className="skin-blend relative z-[1] h-8 w-auto object-contain object-left"
                    />
                    <span className="relative z-[1] mt-2 block text-[11px] font-medium text-white/75">
                      Banca digital en la nube
                    </span>
                  </span>
                ) : null}
                <span className="flex flex-col gap-3 p-4">
                  <span className="flex items-center gap-3">
                    {!brandedPreview && (
                      <span className="neu-pressed-sm flex h-12 w-12 items-center justify-center overflow-hidden !bg-white p-1.5">
                        <Image
                          src={skin.logoMark}
                          alt=""
                          width={40}
                          height={40}
                          className="h-full w-full object-contain"
                        />
                      </span>
                    )}
                    <span>
                      <span className="block font-bold">{skin.name}</span>
                      <span className="block text-xs font-semibold tracking-wide text-muted">
                        {skin.tagline}
                      </span>
                    </span>
                  </span>
                  <span className="block text-xs leading-5 text-muted">{skin.description}</span>
                  {selected && (
                    <span className="text-xs font-bold text-accent">Activo</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
        {savingSkin && (
          <p className="flex items-center gap-2 text-xs text-muted">
            <NeuSpinner className="h-3.5 w-3.5" /> Aplicando skin…
          </p>
        )}
        {skinMessage && (
          <p
            className={cn(
              "flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium",
              skinMessage.kind === "ok" ? "bg-teal-soft text-teal" : "bg-danger/10 text-danger",
            )}
          >
            {skinMessage.kind === "ok" ? (
              <IconCheck width={16} height={16} />
            ) : (
              <IconAlert width={16} height={16} />
            )}
            {skinMessage.text}
          </p>
        )}
      </NeuCard>

      {message && (
        <p
          className={cn(
            "neu-raised-sm flex items-center gap-2 px-4 py-3 text-sm font-medium",
            message.kind === "error" ? "!bg-danger/10 text-danger" : "!bg-teal-soft text-teal",
          )}
        >
          {message.kind === "error" ? (
            <IconAlert width={16} height={16} />
          ) : (
            <IconCheck width={16} height={16} />
          )}
          {message.text}
        </p>
      )}

      {/* Account info */}
      {account ? (
        <NeuCard className="flex flex-col gap-4 sm:flex-row sm:items-center">
          {account.avatar ? (
            <ChannelAvatar
              id={account.id}
              src={account.avatar}
              size={56}
              className="neu-pressed-sm h-14 w-14 rounded-2xl object-cover"
            />
          ) : (
            <span className="neu-pressed-sm flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/10 font-bold text-accent">
              {account.name?.charAt(0) || account.email.charAt(0)}
            </span>
          )}
          <div className="flex-1">
            <p className="font-bold">{account.name || account.email}</p>
            <p className="text-sm text-muted">{account.email}</p>
            <p className="mt-1 text-xs text-muted">
              {account.organizations.map((o) => o.name).join(", ") || "Sin organización"} ·{" "}
              {channels.length} canales conectados
            </p>
          </div>
          <div className="flex gap-2">
            {channels.slice(0, 5).map((ch) => (
              <ChannelAvatar
                key={ch.id}
                id={ch.id}
                src={ch.avatar}
                size={32}
                title={`${SERVICE_LABEL[ch.service]} · ${ch.name}`}
                className="neu-pressed-sm h-8 w-8 rounded-xl object-cover"
              />
            ))}
          </div>
        </NeuCard>
      ) : (
        <NeuCard className="text-sm text-muted">
          Sin conexión actual. Guarda tu API key abajo. También puedes configurarla en el
          archivo <code className="text-foreground">.env.local</code> con{" "}
          <code className="text-foreground">BUFFER_API_KEY=</code>.
        </NeuCard>
      )}

      {/* API key */}
      {!configured && (
        <NeuCard>
          <SetupForm />
        </NeuCard>
      )}

      {configured && (
        <NeuCard className="flex flex-col gap-4">
          <form onSubmit={(e) => void saveKey(e)} className="flex flex-col gap-4">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <IconKey className="text-accent" /> Actualizar API key
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]">
              <NeuInput
                type="password"
                autoComplete="off"
                placeholder="Nueva API key de Buffer (opcional)"
                icon={<IconKey width={16} height={16} />}
                value={key}
                onChange={(e) => setKey(e.target.value)}
              />
              <NeuButton type="submit" variant="primary" loading={testing} disabled={!key.trim()}>
                {testing ? "Probando…" : "Guardar y probar"}
              </NeuButton>
            </div>
            {testResult && (
              <p
                className={cn(
                  "flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium",
                  testResult.ok ? "bg-teal-soft text-teal" : "bg-danger/10 text-danger",
                )}
              >
                {testResult.ok ? (
                  <IconCheck width={16} height={16} />
                ) : (
                  <IconAlert width={16} height={16} />
                )}
                {testResult.text}
              </p>
            )}
          </form>
        </NeuCard>
      )}

      {/* Instagram / Meta */}
      <NeuCard className="flex flex-col gap-4">
        <h2 className="flex items-center gap-2 text-sm font-bold">
          <IconChat className="text-accent" /> Instagram (Meta) — Inbox
        </h2>
        <p className="text-sm text-muted">
          Buffer no cubre respuestas a comentarios ni DMs. Conecta la API de Instagram
          Professional para el Inbox, webhooks y auto-reply con IA.
        </p>
        {metaOk ? (
          <p className="rounded-xl bg-teal-soft px-3 py-2 text-sm font-medium text-teal">
            Conectado{metaUser ? ` · @${metaUser}` : ""}. Gestiona respuestas en{" "}
            <a href="/inbox" className="underline underline-offset-2">
              Inbox
            </a>
            .
          </p>
        ) : (
          <p className="rounded-xl bg-warning/10 px-3 py-2 text-sm text-warning">
            Aún no hay token de Meta configurado.
          </p>
        )}
        <form onSubmit={(e) => void saveMeta(e)} className="flex flex-col gap-3">
          <NeuInput
            type="password"
            autoComplete="off"
            label="Access token"
            placeholder="Instagram User o Page access token"
            icon={<IconKey width={16} height={16} />}
            value={metaToken}
            onChange={(e) => setMetaToken(e.target.value)}
          />
          <NeuInput
            label="Instagram User ID (IG_ID)"
            placeholder="Ej. 17841…"
            value={metaIgUserId}
            onChange={(e) => setMetaIgUserId(e.target.value)}
          />
          <NeuSelect
            label="Graph host"
            value={metaHost}
            onChange={(e) => setMetaHost(e.target.value as MetaConnection["graphHost"])}
          >
            <option value="graph.instagram.com">graph.instagram.com (Instagram Login)</option>
            <option value="graph.facebook.com">graph.facebook.com (Facebook Login)</option>
          </NeuSelect>
          <NeuButton
            type="submit"
            variant="primary"
            loading={savingMeta}
            disabled={!metaToken.trim() || !metaIgUserId.trim()}
            className="self-start"
          >
            {savingMeta ? "Probando…" : "Guardar y probar"}
          </NeuButton>
          {metaMessage && (
            <p
              className={cn(
                "flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium",
                metaMessage.kind === "ok" ? "bg-teal-soft text-teal" : "bg-danger/10 text-danger",
              )}
            >
              {metaMessage.kind === "ok" ? (
                <IconCheck width={16} height={16} />
              ) : (
                <IconAlert width={16} height={16} />
              )}
              {metaMessage.text}
            </p>
          )}
        </form>
        <ul className="flex flex-col gap-2 text-sm text-muted">
          <li className="flex items-start gap-2">
            <IconAlert className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            Permisos mínimos: comentarios (
            <code className="text-foreground">instagram_business_manage_comments</code>) y
            mensajes (
            <code className="text-foreground">instagram_business_manage_messages</code>), más
            basic.
          </li>
          <li className="flex items-start gap-2">
            <IconStack className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            En Meta Developers → Webhooks, suscribe{" "}
            <code className="text-foreground">comments</code> y{" "}
            <code className="text-foreground">messages</code>
            {metaWebhookUrl ? (
              <>
                {" "}
                a <code className="break-all text-foreground">{metaWebhookUrl}</code>
              </>
            ) : (
              <> (define NEXT_PUBLIC_SITE_URL para ver la URL del webhook)</>
            )}
            .
          </li>
          <li className="flex items-start gap-2">
            <IconKey className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            También puedes usar <code className="text-foreground">META_ACCESS_TOKEN</code>,{" "}
            <code className="text-foreground">META_IG_USER_ID</code> y{" "}
            <code className="text-foreground">META_WEBHOOK_VERIFY_TOKEN</code> en{" "}
            <code className="text-foreground">.env.local</code>.
          </li>
        </ul>
      </NeuCard>

      {/* Image model */}
      <NeuCard className="flex flex-col gap-4">
        <h2 className="flex items-center gap-2 text-sm font-bold">
          <IconSparkles className="text-accent" /> Generador de imágenes (Pollinations)
        </h2>
        <form
          onSubmit={(e) => void savePollinationsKey(e)}
          className="flex flex-col gap-3"
        >
          <label className="block">
            <span className="mb-2 flex items-center gap-2 text-sm font-semibold text-muted">
              <IconKey className="h-4 w-4" /> API key de Pollinations (obligatoria)
            </span>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]">
              <NeuInput
                type="password"
                autoComplete="off"
                placeholder="sk_… (consíguela en enter.pollinations.ai/keys)"
                icon={<IconKey width={16} height={16} />}
                value={pollinationsKey}
                onChange={(e) => setPollinationsKey(e.target.value)}
              />
              <NeuButton
                type="submit"
                variant="primary"
                loading={savingPollinationsKey}
                disabled={!pollinationsKey.trim()}
              >
                {savingPollinationsKey ? "Guardando…" : "Guardar"}
              </NeuButton>
            </div>
          </label>
          {pollinationsMessage && (
            <p
              className={cn(
                "flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium",
                pollinationsMessage.kind === "ok"
                  ? "bg-teal-soft text-teal"
                  : "bg-danger/10 text-danger",
              )}
            >
              {pollinationsMessage.kind === "ok" ? (
                <IconCheck width={16} height={16} />
              ) : (
                <IconAlert width={16} height={16} />
              )}
              {pollinationsMessage.text}
            </p>
          )}
        </form>
        <NeuSelect
          label="Modelo"
          value={activeModel}
          onChange={(e) => void onModelChange(e.target.value)}
        >
          {listImageModels().map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </NeuSelect>
        {savingModel && (
          <p className="flex items-center gap-2 text-xs text-muted">
            <NeuSpinner className="h-3.5 w-3.5" /> Guardando…
          </p>
        )}
        <ul className="flex flex-col gap-2 text-sm text-muted">
          <li className="flex items-start gap-2">
            <IconAlert className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            Pollinations exige una API key válida para generar imágenes (error 401 en caso
            contrario). Puedes obtenerla en{" "}
            <span className="text-foreground">enter.pollinations.ai/keys</span> o definirla con{" "}
            <code className="text-foreground">POLLINATIONS_API_KEY=</code> en{" "}
            <code className="text-foreground">.env.local</code>.
          </li>
          <li className="flex items-start gap-2">
            <IconStack className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            La imagen se genera en la nube de Pollinations. Sin key pueden aparecer marcas de
            agua y el servicio impone límites por cuenta.
          </li>
          <li className="flex items-start gap-2">
            <IconCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal" />
            Recomendado: “flux” para calidad general y “turbo” para resultados más rápidos.
          </li>
        </ul>
      </NeuCard>

      {/* Branding */}
      <NeuCard className="flex flex-col gap-4">
        <h2 className="flex items-center gap-2 text-sm font-bold">
          <IconStack className="text-accent" /> Branding de la fundación
        </h2>
        <p className="text-sm text-muted">
          Este contexto se usa cuando el switch &quot;Usar branding&quot; está activado al
          generar texto o imágenes con IA en el composer de publicaciones. Si lo dejas vacío,
          la IA genera contenido genérico aunque el switch esté activado.
        </p>
        <form onSubmit={(e) => void saveBrand(e)} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <NeuInput
              label="Nombre de la marca"
              placeholder="Niños de la Luz Venezuela"
              value={brandForm.name}
              onChange={(e) => setBrandForm({ ...brandForm, name: e.target.value })}
            />
            <NeuInput
              label="Público objetivo"
              placeholder="Donantes, voluntarios y familias en Venezuela"
              value={brandForm.audience}
              onChange={(e) => setBrandForm({ ...brandForm, audience: e.target.value })}
            />
          </div>
          <NeuTextarea
            label="Misión / qué hace la fundación"
            placeholder="Describe brevemente la misión y el trabajo de la fundación…"
            value={brandForm.mission}
            onChange={(e) => setBrandForm({ ...brandForm, mission: e.target.value })}
          />
          <NeuTextarea
            label="Tono de voz"
            placeholder="Ej. cercano, esperanzador, profesional, sin tecnicismos…"
            value={brandForm.tone}
            onChange={(e) => setBrandForm({ ...brandForm, tone: e.target.value })}
          />
          <NeuTextarea
            label="Estilo visual para imágenes generadas con IA"
            placeholder="Ej. colores cálidos, luz natural, fotografía documental, niños sonriendo, sin texto superpuesto…"
            value={brandForm.visualStyle}
            onChange={(e) => setBrandForm({ ...brandForm, visualStyle: e.target.value })}
          />
          <NeuInput
            label="Hashtags de marca (opcional)"
            placeholder="#NiñosDeLaLuz #Venezuela"
            value={brandForm.hashtags}
            onChange={(e) => setBrandForm({ ...brandForm, hashtags: e.target.value })}
          />
          <NeuTextarea
            label="CTA de marca (opcional)"
            placeholder="Ej. ¿Nos ayudas a seguir? Comparte o comenta."
            value={brandForm.cta ?? ""}
            onChange={(e) => setBrandForm({ ...brandForm, cta: e.target.value })}
          />
          {brandMessage && (
            <p
              className={cn(
                "flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium",
                brandMessage.kind === "ok" ? "bg-teal-soft text-teal" : "bg-danger/10 text-danger",
              )}
            >
              {brandMessage.kind === "ok" ? (
                <IconCheck width={16} height={16} />
              ) : (
                <IconAlert width={16} height={16} />
              )}
              {brandMessage.text}
            </p>
          )}
          <NeuButton type="submit" variant="primary" loading={savingBrand} className="self-start">
            {savingBrand ? "Guardando…" : "Guardar branding"}
          </NeuButton>
        </form>
      </NeuCard>

      {/* Text AI */}
      <NeuCard className="flex flex-col gap-4">
        <h2 className="flex items-center gap-2 text-sm font-bold">
          <IconSparkles className="text-accent" /> Texto con IA
        </h2>
        <p className="text-sm text-muted">
          Usa el mismo proveedor y API key de Pollinations para generar el texto de los posts
          y sugerir respuestas a comentarios. El modelo es configurable aquí y más adelante
          puedes conectar otro proveedor con{" "}
          <code className="text-foreground">LLM_API_KEY</code>,{" "}
          <code className="text-foreground">LLM_MODEL</code> y{" "}
          <code className="text-foreground">LLM_BASE_URL</code> en{" "}
          <code className="text-foreground">.env.local</code>.
        </p>
        <NeuSelect
          label="Modelo de texto"
          value={activeLlmModel}
          onChange={(e) => void onLlmModelChange(e.target.value)}
        >
          {listTextModels().map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </NeuSelect>
        {savingLlmModel && (
          <p className="flex items-center gap-2 text-xs text-muted">
            <NeuSpinner className="h-3.5 w-3.5" /> Guardando…
          </p>
        )}
        <ul className="flex flex-col gap-2 text-sm text-muted">
          <li className="flex items-start gap-2">
            <IconAlert className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            Necesita la misma API key de Pollinations (Ajustes → Generador de imágenes) o la
            variable <code className="text-foreground">POLLINATIONS_API_KEY</code>.
          </li>
          <li className="flex items-start gap-2">
            <IconStack className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            En Inbox puedes generar borradores o activar auto-reply (comentarios/DMs) con el
            branding de arriba.
          </li>
        </ul>
      </NeuCard>

      <div className="flex flex-col items-center gap-2 py-4 opacity-70">
        <Image
          src={skins.find((s) => s.id === activeSkin)?.logoLockup ?? "/brand/ninos-de-la-luz/logo-lockup.png"}
          alt={skins.find((s) => s.id === activeSkin)?.name ?? "Marca"}
          width={160}
          height={40}
          className="h-10 w-auto object-contain"
        />
        <p className="text-xs text-muted">
          Panel de comunicaciones · {skins.find((s) => s.id === activeSkin)?.name}
        </p>
      </div>
    </div>
  );
}