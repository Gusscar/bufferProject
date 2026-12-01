export type Service =
  | "bluesky"
  | "facebook"
  | "googlebusiness"
  | "instagram"
  | "linkedin"
  | "mastodon"
  | "pinterest"
  | "startPage"
  | "substack"
  | "threads"
  | "tiktok"
  | "twitter"
  | "whatsapp"
  | "youtube";

export type PostStatus =
  | "draft"
  | "needs_approval"
  | "scheduled"
  | "sending"
  | "sent"
  | "error";

export type ShareMode =
  | "addToQueue"
  | "customScheduled"
  | "shareNext"
  | "shareNow";

export type SchedulingType = "automatic" | "notification";

export type DayOfWeek = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export type PostMetricUnit = "count" | "percentage";

export interface Account {
  id: string;
  email: string;
  name?: string | null;
  avatar?: string | null;
  timezone?: string | null;
  organizations: Organization[];
}

export interface Organization {
  id: string;
  name: string;
}

export interface ScheduleV2 {
  day: DayOfWeek;
  paused: boolean;
  times: string[];
}

export interface Channel {
  id: string;
  name: string;
  displayName?: string | null;
  descriptor: string;
  avatar: string;
  service: Service;
  type?: string | null;
  timezone: string;
  isQueuePaused: boolean;
  postingSchedule: ScheduleV2[];
  postingGoal?: { cadence: number; goal: number } | null;
  externalLink?: string | null;
}

export interface PostMetric {
  type: string;
  name: string;
  value: number;
  unit: PostMetricUnit;
}

export interface PostAsset {
  id?: string | null;
  source: string;
  thumbnail?: string | null;
  type?: string | null;
}

export interface PostTag {
  id: string;
  name: string;
  color?: string | null;
}

export interface Post {
  id: string;
  text: string;
  status: PostStatus;
  dueAt?: string | null;
  sentAt?: string | null;
  createdAt: string;
  updatedAt?: string | null;
  channelId: string;
  channelService: Service;
  channelName?: string | null;
  channelAvatar?: string | null;
  schedulingType?: SchedulingType | null;
  shareMode?: ShareMode | null;
  isCustomScheduled?: boolean | null;
  externalLink?: string | null;
  error?: { message: string } | null;
  assets: PostAsset[];
  metrics?: PostMetric[] | null;
  metricsUpdatedAt?: string | null;
  tags?: PostTag[] | null;
  allowedActions?: string[] | null;
}

export interface PostsPage {
  edges: Post[];
  pageInfo: { endCursor?: string | null; hasNextPage: boolean };
  totalCount?: number | null;
}

export interface AggregatedMetrics {
  metrics: PostMetric[];
  metricsUpdatedAt?: string | null;
}

/* ---------- App-local ---------- */

export interface KpiSnapshot {
  id: string;
  date: string;
  metrics: Record<string, number>;
  channelFilter: string;
}

export interface ConnectionState {
  apiKeySet: boolean;
  account?: Account | null;
  channels: Channel[];
}

export interface BrandProfile {
  name: string;
  mission: string;
  tone: string;
  audience: string;
  visualStyle: string;
  hashtags: string;
  /** Call to action corto al final del post (opcional). */
  cta: string;
}

export interface EvergreenConfig {
  enabled: boolean;
  intervalWeeks: number;
  minReactions: number;
  channelIds: string[];
  lastRunAt?: string | null;
  /** IDs de posts originales ya republicados */
  republishedIds: string[];
}

export interface PublishAutomation {
  rssUrl: string;
  sheetsCsvUrl: string;
  defaultChannelIds: string[];
  /** Máx. ítems a importar por corrida */
  importLimit: number;
  evergreen: EvergreenConfig;
}

export interface FeedItem {
  id: string;
  title: string;
  text: string;
  link?: string | null;
  imageUrl?: string | null;
  publishedAt?: string | null;
  source: "rss" | "sheets";
}

export interface BestTimeSlot {
  day: DayOfWeek;
  hour: number;
  score: number;
  sampleSize: number;
  /** Próxima fecha ISO sugerida para este slot */
  nextDueAt: string;
}

/* ---------- Instagram / Meta inbox ---------- */

export type InboxKind = "comment" | "dm";

export type InboxItemStatus = "open" | "replied" | "ignored" | "auto_replied";

export interface MetaConnection {
  accessToken?: string;
  igUserId?: string;
  igUsername?: string;
  graphHost: "graph.instagram.com" | "graph.facebook.com";
  apiVersion: string;
}

export interface InboxAutomation {
  commentsEnabled: boolean;
  messagesEnabled: boolean;
  discloseBot: boolean;
  maxChars: number;
}

export interface InboxMessage {
  id: string;
  kind: InboxKind;
  /** Comment ID or message mid */
  externalId: string;
  /** Media ID for comments; conversation/thread key for DMs */
  threadId: string;
  mediaId?: string | null;
  parentCommentId?: string | null;
  fromId: string;
  fromUsername?: string | null;
  text: string;
  createdAt: string;
  permalink?: string | null;
  status: InboxItemStatus;
  replyText?: string | null;
  repliedAt?: string | null;
  autoReplied?: boolean;
  direction: "inbound" | "outbound";
}

export type SkinId = "ninos-de-la-luz" | "tribuu" | "ecloud";

export interface AppStore {
  bufferApiKey?: string;
  pollinationsApiKey?: string;
  pollinationsModel: string;
  llmModel: string;
  imageSeed: number;
  snapshots: KpiSnapshot[];
  bufferCache: Record<string, { ts: number; value: unknown }>;
  brand: BrandProfile;
  skinId: SkinId;
  meta: MetaConnection;
  inboxAutomation: InboxAutomation;
  inbox: InboxMessage[];
  publishAutomation: PublishAutomation;
}