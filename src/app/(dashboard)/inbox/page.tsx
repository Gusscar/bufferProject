import { InboxBoard } from "@/components/inbox/InboxBoard";
import {
  getMetaConfig,
  isMetaConfigured,
} from "@/lib/meta";
import { getInboxAutomation, getPublicBaseUrl, listInbox } from "@/lib/store";

export const dynamic = "force-dynamic";

export default function InboxPage() {
  const configured = isMetaConfigured();
  const cfg = getMetaConfig();
  const base = getPublicBaseUrl();

  return (
    <InboxBoard
      initialItems={listInbox()}
      initialAutomation={getInboxAutomation()}
      configured={configured}
      igUsername={cfg.igUsername}
      webhookUrl={base ? `${base}/api/meta/webhook` : null}
    />
  );
}
