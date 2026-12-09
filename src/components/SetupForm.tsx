"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { NeuButton } from "@/components/neu/NeuButton";
import { NeuInput } from "@/components/neu/NeuInput";
import { IconAlert, IconCheck, IconKey } from "@/components/icons";

export function SetupForm() {
  const router = useRouter();
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setOk(null);
    try {
      const res = await fetch("/api/store", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "setKey", key: key.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error ?? "No se pudo guardar o validar la clave.");
        return;
      }
      const name = json.account?.name || json.account?.email;
      setOk(
        name
          ? `Conectado como ${name}. Cargando panel…`
          : "Clave válida. Cargando panel…",
      );
      setKey("");
      router.refresh();
    } catch {
      setError("Error de red al guardar la clave.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="mt-6 space-y-4">
      <NeuInput
        type="password"
        autoComplete="off"
        label="API key de Buffer"
        icon={<IconKey width={16} height={16} />}
        placeholder="Pega aquí tu personal API key"
        value={key}
        onChange={(e) => setKey(e.target.value)}
        required
      />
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
      <NeuButton type="submit" variant="primary" size="lg" loading={busy} className="w-full">
        {busy ? "Verificando con Buffer…" : "Conectar Buffer"}
      </NeuButton>
      <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted">
        <IconCheck width={13} height={13} className="text-teal" />
        En Vercel también puedes definir BUFFER_API_KEY en Environment Variables
      </p>
    </form>
  );
}
