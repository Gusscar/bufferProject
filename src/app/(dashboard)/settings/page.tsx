import { getStore, getPublicBaseUrl } from "@/lib/store";
import { getBrand } from "@/lib/brand";
import { getAccount, getChannels, BufferError } from "@/lib/buffer";
import { getMetaConfig, isMetaConfigured } from "@/lib/meta";
import { isBufferConfigured } from "@/lib/secrets";
import { getActiveSkinId, listSkins } from "@/lib/skins";
import { SettingsForm } from "@/components/settings/SettingsForm";
import type { Account, Channel } from "@/types";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const store = getStore();
  const configured = await isBufferConfigured();

  let account: Account | null = null;
  let channels: Channel[] = [];

  if (configured) {
    try {
      account = await getAccount();
      const organizationId = account.organizations[0]?.id;
      if (organizationId) {
        channels = await getChannels(organizationId);
      }
    } catch (err) {
      if (!(err instanceof BufferError && err.status === 401)) {
        /* mostrar estado general; el formulario prueba conexión */
      }
    }
  }

  const brand = await getBrand();
  const meta = getMetaConfig();
  const base = getPublicBaseUrl();
  const skins = listSkins().map((s) => ({
    id: s.id,
    name: s.name,
    tagline: s.tagline,
    description: s.description,
    logoMark: s.logoMark,
    logoLockup: s.logoLockup,
    wordmark: s.wordmark,
    hero: s.hero,
  }));

  return (
    <SettingsForm
      configured={configured}
      account={account}
      channels={channels}
      model={store.pollinationsModel}
      llmModel={store.llmModel}
      brand={brand}
      metaConfigured={isMetaConfigured()}
      metaUsername={meta.igUsername}
      metaWebhookUrl={base ? `${base}/api/meta/webhook` : null}
      skinId={await getActiveSkinId()}
      skins={skins}
    />
  );
}