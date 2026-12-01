import {
  IconChat,
  IconExternal,
  IconLink,
  IconRefresh,
  IconSend,
  IconSparkles,
} from "@/components/icons";
import { cn, formatCompact, relativeTime } from "@/lib/format";
import type { PostMetric } from "@/types";

const PRIORITY = [
  "reactions",
  "likes",
  "comments",
  "impressions",
  "reach",
  "views",
  "engagementRate",
  "reposts",
  "shares",
  "saves",
] as const;

const LABEL: Record<string, string> = {
  reactions: "Reacciones",
  likes: "Me gusta",
  comments: "Comentarios",
  impressions: "Impresiones",
  reach: "Alcance",
  views: "Vistas",
  engagementRate: "Engagement",
  reposts: "Reposts",
  shares: "Compartidos",
  saves: "Guardados",
};

function iconFor(type: string) {
  switch (type) {
    case "comments":
      return <IconChat className="h-3.5 w-3.5" />;
    case "impressions":
    case "reach":
    case "views":
      return <IconExternal className="h-3.5 w-3.5" />;
    case "engagementRate":
      return <IconSparkles className="h-3.5 w-3.5" />;
    case "reposts":
      return <IconRefresh className="h-3.5 w-3.5" />;
    case "shares":
    case "saves":
      return <IconLink className="h-3.5 w-3.5" />;
    default:
      return <IconSend className="h-3.5 w-3.5" />;
  }
}

function formatMetric(m: PostMetric): string {
  if (m.unit === "percentage") {
    return `${Math.round(m.value * 10) / 10}%`;
  }
  return formatCompact(m.value);
}

function pickMetrics(metrics: PostMetric[]): PostMetric[] {
  const byType = new Map(metrics.map((m) => [m.type, m]));
  // Prefer reactions over likes when both exist
  if (byType.has("reactions")) byType.delete("likes");
  const picked: PostMetric[] = [];
  for (const type of PRIORITY) {
    const m = byType.get(type);
    if (m) picked.push(m);
  }
  return picked.slice(0, 5);
}

export function PostMetricsBar({
  metrics,
  metricsUpdatedAt,
  className,
}: {
  metrics?: PostMetric[] | null;
  metricsUpdatedAt?: string | null;
  className?: string;
}) {
  const list = metrics?.length ? pickMetrics(metrics) : [];

  if (list.length === 0) {
    return (
      <p className={cn("mt-2 text-[11px] text-muted", className)}>
        Métricas pendientes · Buffer actualiza ~1 vez al día
      </p>
    );
  }

  return (
    <div className={cn("mt-2 flex flex-col gap-1", className)}>
      <ul className="flex flex-wrap gap-1.5">
        {list.map((m) => (
          <li
            key={m.type}
            title={m.name || LABEL[m.type] || m.type}
            className="neu-pressed-sm inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-muted"
          >
            <span className="text-accent">{iconFor(m.type)}</span>
            <span className="text-foreground">{formatMetric(m)}</span>
            <span>{LABEL[m.type] ?? m.name}</span>
          </li>
        ))}
      </ul>
      {metricsUpdatedAt && (
        <span className="text-[10px] text-muted">
          Actualizado {relativeTime(metricsUpdatedAt)}
        </span>
      )}
    </div>
  );
}
