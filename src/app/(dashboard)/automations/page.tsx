import { AutomationsBoard } from "@/components/automations/AutomationsBoard";
import { getAccount, getChannels, BufferError } from "@/lib/buffer";
import { loadPublishAutomation } from "@/lib/publishAutomation";
import { getStore } from "@/lib/store";
import type { Channel } from "@/types";

export const dynamic = "force-dynamic";

export default async function AutomationsPage() {
  const store = getStore();
  const configured = Boolean(process.env.BUFFER_API_KEY) || Boolean(store.bufferApiKey);

  let organizationId = "";
  let channels: Channel[] = [];

  if (configured) {
    try {
      const account = await getAccount();
      organizationId = account.organizations[0]?.id ?? "";
      if (organizationId) {
        channels = await getChannels(organizationId);
      }
    } catch (err) {
      if (!(err instanceof BufferError && err.status === 401)) {
        /* board will show empty channels */
      }
    }
  }

  const config = await loadPublishAutomation();

  if (!configured || !organizationId) {
    return (
      <div className="neu-raised p-6 text-sm text-muted">
        Conecta Buffer en Ajustes para usar las automatizaciones de publicación.
      </div>
    );
  }

  return (
    <AutomationsBoard
      organizationId={organizationId}
      channels={channels}
      initialConfig={config}
    />
  );
}
