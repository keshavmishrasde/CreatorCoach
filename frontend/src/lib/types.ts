export type Platform = "youtube" | "instagram" | "x" | "linkedin";
export const PLATFORMS: Platform[] = ["youtube", "instagram", "x", "linkedin"];
export const OAUTH_PLATFORMS: Platform[] = ["youtube", "instagram"];
export type Mode = "real" | "demo";
export type Language = "english" | "hindi" | "hinglish";
export type Status = "to_make" | "in_progress" | "posted";

export interface User {
  id: string;
  email: string;
  name: string;
  picture?: string;
  niche?: { topics?: string[]; keywords?: string[] };
  language?: Language;
}
export interface Connection {
  platform: Platform;
  connected: boolean;
  mode: Mode | null;
  status?: string;
  lastSyncedAt?: string | null;
}
export interface StatItem {
  id?: string;
  title: string;
  views?: number;
  likes?: number;
  comments?: number;
  publishedAt?: string;
}
export interface Stats {
  followers?: number;
  views?: number;
  likes?: number;
  items?: StatItem[];
}
export interface Sentiment {
  positive: number;
  negative: number;
  neutral: number;
  questions: number;
  topPraise?: string[];
  topComplaints?: string[];
}
export interface Idea {
  id?: string;
  title: string;
  scriptOutline?: string;
  thumbnailConcept?: string;
  titleVariants?: string[];
  thumbnailTextVariants?: string[];
  score?: number;
  scoreReason?: string;
  trendReason?: string | null;
  platform?: Platform;
}
export interface AnalyzeResult {
  sentiment?: Sentiment;
  persona?: { whoTheyAre?: string; whatTheyAsk?: string; whatTheyLike?: string };
  ideas: Idea[];
  fromCache?: boolean;
  [k: string]: unknown;
}
export interface SavedIdea extends Idea {
  id: string;
  status: Status;
  notes: string;
  pinned: boolean;
  source: { type: "comments" | "fresh"; platform?: Platform | null; videoId?: string | null };
  createdAt: string;
  updatedAt: string;
}
export interface Trend {
  topic: string;
  why: string;
  source?: string;
  demo?: boolean;
  aiEstimated?: boolean;
  platform?: Platform;
}
export interface BestTime {
  platform: Platform;
  lowData: boolean;
  sampleSize: number;
  warning: string | null;
  recommendations: { day: string; time: string; averageViews: number; sampleSize: number }[];
}
export interface CompetitorGap {
  summary: string;
  gaps: { topic: string; evidence: string; opportunity: string }[];
}
export interface AnalyzeBody {
  source: "comments" | "fresh";
  platform?: Platform;
  mode?: "per_video" | "channel_wide" | "combined";
  videoId?: string;
  preference?: string;
  preferenceChips?: { format?: string; tone?: string; count?: number };
  extraInstruction?: string;
}

export const PLATFORM_META: Record<
  Platform,
  { label: string; unit: string; viewLabel: string; likeLabel: string }
> = {
  youtube: { label: "YouTube", unit: "Subscribers", viewLabel: "Views", likeLabel: "Likes" },
  instagram: { label: "Instagram", unit: "Followers", viewLabel: "Reach", likeLabel: "Likes" },
  x: { label: "X", unit: "Followers", viewLabel: "Impressions", likeLabel: "Likes" },
  linkedin: {
    label: "LinkedIn",
    unit: "Connections",
    viewLabel: "Impressions",
    likeLabel: "Reactions",
  },
};
export const STATUS_LABEL: Record<Status, string> = {
  to_make: "To make",
  in_progress: "In progress",
  posted: "Posted",
};

export type ClipStatus = "queued" | "analyzing" | "cutting" | "done" | "error";
export interface ClipItem {
  index: number;
  title: string;
  hook: string;
  reason: string;
  score: number;
  startSec: number;
  endSec: number;
  sizeBytes?: number;
}
export interface ClipOptions {
  count: number;
  minSeconds: number;
  maxSeconds: number;
  aspect: "vertical" | "original";
}
export interface ClipJob {
  id: string;
  status: ClipStatus;
  stage: string;
  originalName?: string;
  durationSec?: number;
  options: ClipOptions;
  clips: ClipItem[];
  error: { code: string; message: string } | null;
  createdAt: string;
  updatedAt: string;
}

export type ScriptLength = "short" | "medium" | "long";
export interface ScriptSection {
  heading: string;
  voiceover: string;
  onScreen: string;
}
export interface ScriptResult {
  hook: string;
  sections: ScriptSection[];
  cta: string;
  estimatedSeconds: number | null;
}
