import { NextResponse } from "next/server";
import { getAccount, getPosts } from "@/lib/buffer";
import { computeBestTimeSlots, toLocalDatetimeInput } from "@/lib/bestTime";
import {
  importFeedToBuffer,
  loadPublishAutomation,
  previewFeed,
  runEvergreen,
  savePublishAutomation,
} from "@/lib/publishAutomation";
import type { EvergreenConfig, FeedItem, PublishAutomation } from "@/types";

type Body =
  | { op: "getConfig" }
  | {
      op: "saveConfig";
      config: Partial<PublishAutomation> & {
        evergreen?: Partial<EvergreenConfig>;
      };
    }
  | { op: "previewFeed"; rssUrl?: string; sheetsCsvUrl?: string; limit?: number }
  | {
      op: "importFeed";
      items: FeedItem[];
      channelIds: string[];
      mode?: "addToQueue" | "customScheduled";
      applyBrand?: boolean;
      useBestTime?: boolean;
      organizationId: string;
    }
  | { op: "bestSlots"; organizationId: string; channelIds?: string[] }
  | { op: "runEvergreen"; organizationId: string; force?: boolean };

export async function GET() {
  const config = await loadPublishAutomation();
  return NextResponse.json({ config });
}

export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  try {
    switch (body.op) {
      case "getConfig": {
        return NextResponse.json({ config: await loadPublishAutomation() });
      }

      case "saveConfig": {
        const config = await savePublishAutomation(body.config);
        return NextResponse.json({ ok: true, config });
      }

      case "previewFeed": {
        const items = await previewFeed({
          rssUrl: body.rssUrl,
          sheetsCsvUrl: body.sheetsCsvUrl,
          limit: body.limit,
        });
        return NextResponse.json({ items });
      }

      case "importFeed": {
        if (!body.channelIds?.length) {
          return NextResponse.json(
            { error: "Selecciona al menos un canal." },
            { status: 400 },
          );
        }
        if (!body.items?.length) {
          return NextResponse.json({ error: "No hay ítems para importar." }, { status: 400 });
        }
        let postsForTiming = undefined;
        if (body.useBestTime) {
          const page = await getPosts(body.organizationId, { status: ["sent"] }, 100);
          postsForTiming = page.edges;
        }
        const result = await importFeedToBuffer({
          items: body.items.slice(0, 20),
          channelIds: body.channelIds,
          mode: body.mode,
          applyBrand: body.applyBrand,
          useBestTime: body.useBestTime,
          postsForTiming,
        });
        return NextResponse.json(result);
      }

      case "bestSlots": {
        const page = await getPosts(
          body.organizationId,
          {
            status: ["sent"],
            ...(body.channelIds?.length ? { channelIds: body.channelIds } : {}),
          },
          100,
        );
        const slots = computeBestTimeSlots(page.edges, { top: 6 });
        return NextResponse.json({
          slots,
          suggestedLocal: slots[0] ? toLocalDatetimeInput(slots[0].nextDueAt) : null,
        });
      }

      case "runEvergreen": {
        const account = await getAccount();
        const orgId = body.organizationId || account.organizations[0]?.id;
        if (!orgId) {
          return NextResponse.json({ error: "Sin organización Buffer." }, { status: 400 });
        }
        const page = await getPosts(orgId, { status: ["sent"] }, 100);
        const result = await runEvergreen({
          organizationId: orgId,
          posts: page.edges,
          force: body.force,
        });
        return NextResponse.json(result);
      }

      default:
        return NextResponse.json({ error: "Operación no válida." }, { status: 400 });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error inesperado.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
