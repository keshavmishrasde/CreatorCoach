// Sample workspace: lets people explore the app before connecting a real backend.
// Every screen shows a "Sample data" label while this is active.
import type {
  AnalyzeResult,
  BestTime,
  CompetitorGap,
  Connection,
  SavedIdea,
  Stats,
  Trend,
  User,
} from "./types";

export const sampleUser: User = {
  id: "sample",
  email: "you@example.com",
  name: "Sample Creator",
  niche: {
    topics: ["Content creation", "Productivity"],
    keywords: ["editing", "growth", "planning"],
  },
  language: "english",
};
export let sampleConnections: Connection[] = [
  {
    platform: "youtube",
    connected: false,
    mode: null,
    status: "not_connected",
    lastSyncedAt: null,
  },
  {
    platform: "instagram",
    connected: false,
    mode: null,
    status: "not_connected",
    lastSyncedAt: null,
  },
  { platform: "x", connected: true, mode: "demo", status: "active", lastSyncedAt: null },
  { platform: "linkedin", connected: true, mode: "demo", status: "active", lastSyncedAt: null },
];
export function setSampleConnections(c: Connection[]) {
  sampleConnections = c;
}

export const sampleStats: Record<string, Stats> = {
  x: {
    followers: 5200,
    views: 184000,
    likes: 9100,
    items: [
      {
        title: "5 editing shortcuts thread",
        views: 32000,
        likes: 1400,
        publishedAt: "2026-11-02T13:30:00+05:30",
      },
      {
        title: "My content planning system",
        views: 21000,
        likes: 980,
        publishedAt: "2026-10-28T19:00:00+05:30",
      },
    ],
  },
  linkedin: {
    followers: 3800,
    views: 96000,
    likes: 4300,
    items: [
      {
        title: "How I pitch brands",
        views: 18000,
        likes: 760,
        publishedAt: "2026-11-04T09:15:00+05:30",
      },
      {
        title: "Creator + job balance",
        views: 14000,
        likes: 610,
        publishedAt: "2026-10-30T08:45:00+05:30",
      },
    ],
  },
};
export const sampleComments: Record<string, { text: string; likes: number }[]> = {
  x: [
    { text: "Please make a thread on how you plan your content week", likes: 42 },
    { text: "Your last video on editing shortcuts saved me hours", likes: 31 },
    { text: "Can you cover how to grow from 0 to 1k followers?", likes: 27 },
    { text: "Audio was low in the last one, otherwise great", likes: 9 },
  ],
  linkedin: [
    { text: "Would love a breakdown of how you pitch brands as a creator", likes: 56 },
    { text: "Great insights, please share your content calendar template", likes: 38 },
    { text: "How do you balance a full-time job and creating?", likes: 33 },
    { text: "Too long, could be shorter", likes: 4 },
  ],
};
export const sampleTrends: Record<string, { trends: Trend[] }> = {
  x: {
    trends: [
      {
        topic: "AI tools for video editing",
        why: "Creators are comparing new auto-edit tools this week",
        source: "Demo data",
        demo: true,
      },
      {
        topic: "Build in public journeys",
        why: "Posts about sharing weekly progress get strong replies",
        source: "Demo data",
        demo: true,
      },
      {
        topic: "Short-form vs long-form",
        why: "Ongoing debate about which format grows faster",
        source: "Demo data",
        demo: true,
      },
    ],
  },
  linkedin: {
    trends: [
      {
        topic: "Personal branding for students",
        why: "Career-focused creator posts are getting high engagement",
        source: "Demo data",
        demo: true,
      },
      {
        topic: "Creator income reports",
        why: "Transparent earnings breakdowns are performing well",
        source: "Demo data",
        demo: true,
      },
      {
        topic: "Carousel posts on workflows",
        why: "Document-style posts keep readers swiping",
        source: "Demo data",
        demo: true,
      },
    ],
  },
};
export const sampleBestTime: BestTime = {
  platform: "x",
  lowData: true,
  sampleSize: 2,
  warning: "Low data: connect more videos for a more reliable recommendation.",
  recommendations: [
    { day: "Mon", time: "13:00 IST", averageViews: 32000, sampleSize: 1 },
    { day: "Tue", time: "19:00 IST", averageViews: 21000, sampleSize: 1 },
  ],
};
export const sampleAnalyze: AnalyzeResult = {
  sentiment: {
    positive: 2,
    negative: 1,
    neutral: 0,
    questions: 3,
    topPraise: ["Editing shortcuts saved time"],
    topComplaints: ["Audio was low in the last one"],
  },
  persona: {
    whoTheyAre: "Early-stage creators building a following on the side.",
    whatTheyAsk: "How to plan a content week and grow from 0 to 1k.",
    whatTheyLike: "Practical, time-saving shortcuts.",
  },
  ideas: [
    {
      title: "How I plan a full content week in 60 minutes",
      platform: "x",
      score: 9,
      scriptOutline:
        "1. The Sunday hour\n2. Batch topics from comments\n3. Template walkthrough\n4. Show the calendar",
      thumbnailConcept: "Calendar with a 60-min timer",
      titleVariants: [
        "My 60-minute content week",
        "Plan a week of posts in an hour",
        "The content week system",
      ],
      thumbnailTextVariants: ["1 HOUR. 1 WEEK.", "PLAN FASTER", "MY SYSTEM"],
      scoreReason:
        "Directly asked: “Please make a thread on how you plan your content week” (42 likes).",
      trendReason: "Connects to “Build in public journeys”.",
    },
    {
      title: "0 → 1k followers: what actually worked",
      platform: "x",
      score: 8,
      scriptOutline: "1. Where I started\n2. The 3 posts that moved the needle\n3. What I'd skip",
      thumbnailConcept: "Simple growth line from 0 to 1k",
      titleVariants: ["0 to 1k, honestly", "My first 1,000 followers", "What got me to 1k"],
      thumbnailTextVariants: ["0 → 1K", "FIRST 1,000", "HONEST GROWTH"],
      scoreReason: "Asked: “Can you cover how to grow from 0 to 1k followers?” (27 likes).",
      trendReason: null,
    },
  ],
};
export const sampleCompetitor: CompetitorGap = {
  summary: "Sample only — competitor analysis needs a live backend with a YouTube API key.",
  gaps: [
    {
      topic: "Beginner audio setup",
      evidence: "Competitors rarely cover budget audio fixes",
      opportunity: "Short guide responding to your own audio feedback",
    },
  ],
};
export let sampleSaved: SavedIdea[] = [];
export function setSampleSaved(s: SavedIdea[]) {
  sampleSaved = s;
}
