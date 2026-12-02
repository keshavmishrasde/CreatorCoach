import * as S from "./sample";
import type {
  AnalyzeBody,
  AnalyzeResult,
  BestTime,
  CompetitorGap,
  Connection,
  Language,
  Platform,
  SavedIdea,
  Stats,
  Status,
  Trend,
  User,
  ClipJob,
  ClipOptions,
  ScriptLength,
  ScriptResult,
} from "./types";

const K = { api: "cc_api", token: "cc_token", sample: "cc_sample" };
const ls = () => (typeof window === "undefined" ? null : window.localStorage);

export const session = {
  apiUrl: () => (ls()?.getItem(K.api) || import.meta.env.VITE_API_URL || "").replace(/\/$/, ""),
  setApiUrl: (u: string) => ls()?.setItem(K.api, u.trim().replace(/\/$/, "")),
  token: () => ls()?.getItem(K.token) || "",
  setToken: (t: string) => {
    ls()?.setItem(K.token, t);
    ls()?.removeItem(K.sample);
  },
  isSample: () => ls()?.getItem(K.sample) === "1",
  startSample: () => ls()?.setItem(K.sample, "1"),
  signedIn: () => session.isSample() || !!session.token(),
  signOut: () => {
    ls()?.removeItem(K.token);
    ls()?.removeItem(K.sample);
  },
  googleLoginUrl: () => `${session.apiUrl()}/auth/google`,
};

export class ApiError extends Error {
  constructor(
    message: string,
    public code?: string,
    public status?: number,
  ) {
    super(message);
  }
}

async function req<T>(path: string, init: RequestInit = {}): Promise<T> {
  const base = session.apiUrl();
  if (!base) throw new ApiError("Add your backend address in Settings first.", "NO_API");
  let res: Response;
  try {
    res = await fetch(base + path, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.token()}`,
        ...(init.headers || {}),
      },
    });
  } catch {
    throw new ApiError("We couldn't reach your backend. Is it running?", "NETWORK");
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) {
      session.signOut();
      if (typeof window !== "undefined" && window.location.pathname !== "/login")
        window.location.replace("/login");
    }
    throw new ApiError(
      body?.error?.message || `Request failed (${res.status})`,
      body?.error?.code,
      res.status,
    );
  }
  return body.data as T;
}
const delay = <T>(v: T, ms = 350) =>
  new Promise<T>((r) => setTimeout(() => r(structuredClone(v)), ms));
const sample = () => session.isSample();
const notConnected = (p: string) => new ApiError(`${p} is not connected`, "NOT_CONNECTED", 404);

const NEEDS_LIVE = () =>
  new ApiError("Clip maker needs a live backend. Leave sample mode and sign in first.", "SAMPLE");
const authHeader = () => ({ Authorization: `Bearer ${session.token()}` });

export const clipsApi = {
  list: (): Promise<ClipJob[]> =>
    sample()
      ? Promise.reject(NEEDS_LIVE())
      : req<{ jobs: ClipJob[] }>("/clips").then((d) => d.jobs),
  remove: (id: string) =>
    sample() ? Promise.reject(NEEDS_LIVE()) : req(`/clips/${id}`, { method: "DELETE" }),
  // fetch upload progress nahi deta, isliye XHR
  create: (file: File, opts: ClipOptions, onProgress?: (pct: number) => void) =>
    new Promise<ClipJob>((resolve, reject) => {
      if (sample()) return reject(NEEDS_LIVE());
      const base = session.apiUrl();
      if (!base)
        return reject(new ApiError("Add your backend address in Settings first.", "NO_API"));
      const fd = new FormData();
      fd.append("video", file);
      (Object.entries(opts) as [string, string | number][]).forEach(([k, v]) =>
        fd.append(k, String(v)),
      );
      const x = new XMLHttpRequest();
      x.open("POST", base + "/clips");
      x.setRequestHeader("Authorization", authHeader().Authorization);
      x.upload.onprogress = (e) => {
        if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100));
      };
      x.onerror = () =>
        reject(new ApiError("We couldn't reach your backend. Is it running?", "NETWORK"));
      x.onload = () => {
        let body: any = {};
        try {
          body = JSON.parse(x.responseText);
        } catch {
          /* not json */
        }
        if (x.status === 401) {
          session.signOut();
          window.location.replace("/login");
        }
        if (x.status >= 200 && x.status < 300) resolve(body.data.job as ClipJob);
        else
          reject(
            new ApiError(
              body?.error?.message || `Upload failed (${x.status})`,
              body?.error?.code,
              x.status,
            ),
          );
      };
      x.send(fd);
    }),
  // Download/preview ke liye auth header chahiye, isliye blob fetch
  blob: async (id: string, n: number, inline = false): Promise<Blob> => {
    let res: Response;
    try {
      res = await fetch(
        `${session.apiUrl()}/clips/${id}/clips/${n}/download${inline ? "?inline=1" : ""}`,
        { headers: authHeader() },
      );
    } catch {
      throw new ApiError("We couldn't reach your backend. Is it running?", "NETWORK");
    }
    if (!res.ok) {
      const b = await res.json().catch(() => ({}));
      throw new ApiError(
        b?.error?.message || `Download failed (${res.status})`,
        b?.error?.code,
        res.status,
      );
    }
    return res.blob();
  },
};

export const api = {
  me: () =>
    (sample() ? delay({ user: S.sampleUser }) : req<{ user: User }>("/me")).then((d) => d.user),
  setNiche: (niche: { topics?: string[]; keywords?: string[] }) =>
    sample()
      ? delay(((S.sampleUser.niche = niche), { niche }))
      : req("/me/niche", { method: "PATCH", body: JSON.stringify(niche) }),
  detectNiche: () =>
    sample()
      ? Promise.reject(
          new ApiError(
            "Connect your YouTube account first to detect niche",
            "YOUTUBE_NOT_CONNECTED",
          ),
        )
      : req<{ niche: User["niche"] }>("/me/niche/detect", { method: "POST" }),
  setLanguage: (language: Language) =>
    sample()
      ? delay(((S.sampleUser.language = language), { language }))
      : req("/me/language", { method: "PATCH", body: JSON.stringify({ language }) }),

  connections: () =>
    (sample()
      ? delay({ connections: S.sampleConnections })
      : req<{ connections: Connection[] }>("/connections")
    ).then((d) => d.connections),
  authUrl: (p: "youtube" | "instagram") =>
    sample()
      ? Promise.reject(
          new ApiError(
            "Real accounts need a live backend. Leave sample mode and sign in first.",
            "SAMPLE",
          ),
        )
      : req<{ url: string }>(`/connections/${p}/auth-url`).then((d) => d.url),
  connectDemo: (p: Platform) => {
    if (sample()) {
      S.setSampleConnections(
        S.sampleConnections.map((c) =>
          c.platform === p ? { ...c, connected: true, mode: "demo", status: "active" } : c,
        ),
      );
      return delay({});
    }
    return req(`/connections/${p}/demo`, { method: "POST" });
  },
  disconnect: (p: Platform) => {
    if (sample()) {
      S.setSampleConnections(
        S.sampleConnections.map((c) =>
          c.platform === p ? { ...c, connected: false, mode: null, status: "not_connected" } : c,
        ),
      );
      return delay({});
    }
    return req(`/connections/${p}`, { method: "DELETE" });
  },

  stats: (p: Platform) => {
    if (sample()) {
      const c = S.sampleConnections.find((x) => x.platform === p);
      return c?.connected && S.sampleStats[p]
        ? delay({ platform: p, mode: "demo" as const, stats: S.sampleStats[p] })
        : Promise.reject(notConnected(p));
    }
    return req<{ platform: Platform; mode: "real" | "demo"; stats: Stats }>(`/dashboard/${p}`);
  },
  comments: (p: Platform, videoId?: string) => {
    if (sample()) {
      const c = S.sampleComments[p];
      if (!c) return Promise.reject(notConnected(p));
      return delay({
        platform: p,
        mode: "demo" as const,
        summary: { received: c.length, kept: c.length, removed: {} },
        comments: c.map((x) => ({ ...x, platform: p })),
      });
    }
    const q = new URLSearchParams({ limit: "100", ...(videoId ? { videoId } : {}) });
    return req<{
      platform: Platform;
      mode: string;
      summary: { received: number; kept: number; removed: Record<string, number> };
      comments: { text: string; likes: number; platform: Platform }[];
    }>(`/dashboard/${p}/comments?${q}`);
  },

  expandScript: (b: {
    title: string;
    scriptOutline?: string;
    thumbnailConcept?: string;
    platform?: Platform;
    length: ScriptLength;
  }): Promise<ScriptResult> =>
    sample()
      ? delay<ScriptResult>(
          {
            hook: `Nobody tells you this about ${b.title.slice(0, 60)}, and it changes everything.`,
            sections: [
              {
                heading: "The problem",
                voiceover:
                  "Most people get this wrong because they follow generic advice. Here's what actually happens.",
                onScreen: "Quick cut of the common mistake",
              },
              {
                heading: "What works",
                voiceover: "Instead, do this one thing first, then build on it step by step.",
                onScreen: "Screen recording of the steps",
              },
            ],
            cta: "Comment which part you want me to go deeper on.",
            estimatedSeconds: 45,
          },
          1500,
        )
      : req<{ script: ScriptResult }>("/analyze/script", {
          method: "POST",
          body: JSON.stringify(b),
        }).then((d) => d.script),
  analyze: (body: AnalyzeBody) =>
    sample()
      ? delay(S.sampleAnalyze, 1200)
      : req<AnalyzeResult>("/analyze", { method: "POST", body: JSON.stringify(body) }),

  trends: (platforms?: Platform[]): Promise<Record<string, { trends?: Trend[]; error?: string }>> =>
    (sample()
      ? delay({
          trends: Object.fromEntries(
            (platforms || ["x", "linkedin"])
              .filter((p) => S.sampleTrends[p])
              .map((p) => [p, S.sampleTrends[p]!]),
          ) as Record<string, { trends?: Trend[]; error?: string }>,
        })
      : req<{ trends: Record<string, { trends?: Trend[]; error?: string }> }>(
          `/insights/trends${platforms?.length ? `?platforms=${platforms.join(",")}` : ""}`,
        )
    ).then((d) => d.trends),
  bestTime: () => (sample() ? delay(S.sampleBestTime) : req<BestTime>("/insights/best-time")),
  competitorGap: (channels: string[]) =>
    sample()
      ? delay(S.sampleCompetitor, 900)
      : req<CompetitorGap>("/insights/competitor-gap", {
          method: "POST",
          body: JSON.stringify({ channels }),
        }),

  saved: (
    q: {
      status?: Status;
      platform?: Platform;
      source?: string;
      pinned?: boolean;
      search?: string;
    } = {},
  ) => {
    if (sample()) {
      let r = S.sampleSaved;
      if (q.status) r = r.filter((i) => i.status === q.status);
      if (q.pinned) r = r.filter((i) => i.pinned);
      if (q.search) r = r.filter((i) => i.title.toLowerCase().includes(q.search!.toLowerCase()));
      return delay({ ideas: [...r].sort((a, b) => Number(b.pinned) - Number(a.pinned)) });
    }
    const p = new URLSearchParams([
      ["limit", "100"],
      ...Object.entries(q)
        .filter(([, v]) => v !== undefined && v !== "")
        .map(([k, v]) => [k, String(v)] as [string, string]),
    ]);
    return req<{ ideas: SavedIdea[] }>(`/saved?${p}`);
  },
  saveIdea: (idea: Partial<SavedIdea> & { title: string; source: SavedIdea["source"] }) => {
    if (sample()) {
      const now = new Date().toISOString();
      if (S.sampleSaved.some((i) => i.title.toLowerCase() === idea.title.toLowerCase()))
        return Promise.reject(new ApiError("You already saved this idea", "DUPLICATE"));
      S.setSampleSaved([
        {
          status: "to_make",
          notes: "",
          pinned: false,
          ...idea,
          id: crypto.randomUUID(),
          createdAt: now,
          updatedAt: now,
        } as SavedIdea,
        ...S.sampleSaved,
      ]);
      return delay({});
    }
    const { platform: _p, id: _i, ...body } = idea as SavedIdea;
    return req("/saved", { method: "POST", body: JSON.stringify(body) });
  },
  updateIdea: (id: string, patch: Partial<Pick<SavedIdea, "status" | "notes" | "title">>) => {
    if (sample()) {
      S.setSampleSaved(
        S.sampleSaved.map((i) =>
          i.id === id ? { ...i, ...patch, updatedAt: new Date().toISOString() } : i,
        ),
      );
      return delay({});
    }
    return req(`/saved/${id}`, { method: "PATCH", body: JSON.stringify(patch) });
  },
  pinIdea: (id: string, pinned: boolean) => {
    if (sample()) {
      S.setSampleSaved(S.sampleSaved.map((i) => (i.id === id ? { ...i, pinned } : i)));
      return delay({});
    }
    return req(`/saved/${id}/pin`, { method: "PATCH", body: JSON.stringify({ pinned }) });
  },
  deleteIdea: (id: string) => {
    if (sample()) {
      S.setSampleSaved(S.sampleSaved.filter((i) => i.id !== id));
      return delay({});
    }
    return req(`/saved/${id}`, { method: "DELETE" });
  },
};
