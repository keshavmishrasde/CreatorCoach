import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { MessagesSquare, RefreshCw, Sparkles, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import {
  PLATFORMS,
  PLATFORM_META,
  type AnalyzeBody,
  type AnalyzeResult,
  type Platform,
} from "@/lib/types";
import { Bento, Empty, ErrorNote, PageHeader, Rows, Tag } from "@/components/cc/bits";
import { PlatformIcon } from "@/components/cc/platform";
import { IdeaCard } from "@/components/cc/IdeaCard";
import { CommenterInsights } from "@/components/cc/Insights";
import { useSaveIdea } from "@/hooks/use-save-idea";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/ideas")({
  head: () => ({
    meta: [
      { title: "Idea studio — Creator Coach" },
      {
        name: "description",
        content: "Generate content ideas from your comments or fresh trends.",
      },
      { property: "og:title", content: "Idea studio — Creator Coach" },
      {
        property: "og:description",
        content: "Generate content ideas from your comments or fresh trends.",
      },
    ],
  }),
  component: Ideas,
});

const FORMATS = ["Long video", "Short / Reel", "Thread", "Carousel"];
const TONES = ["Educational", "Storytelling", "Funny", "Honest"];
const REFINES = [
  "Make it shorter",
  "Storytelling format",
  "More beginner-friendly",
  "More like this",
];

function Chip({
  on,
  children,
  onClick,
}: {
  on: boolean;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "rounded-xl border px-3 py-1.5 text-sm transition-colors",
        on
          ? "border-primary bg-primary-soft font-semibold text-accent-foreground"
          : "border-border bg-card text-foreground hover:bg-secondary",
      )}
    >
      {children}
    </button>
  );
}

function Ideas() {
  const conns = useQuery({ queryKey: ["connections"], queryFn: api.connections });
  const connected = (conns.data || []).filter((c) => c.connected).map((c) => c.platform);
  const [source, setSource] = useState<"comments" | "fresh">("comments");
  const [platform, setPlatform] = useState<Platform | "all">();
  const [scope, setScope] = useState<"per_video" | "channel_wide">("channel_wide");
  const [videoId, setVideoId] = useState("");
  const [pref, setPref] = useState("");
  const [format, setFormat] = useState<string>();
  const [tone, setTone] = useState<string>();
  const [count, setCount] = useState(3);
  const [extra, setExtra] = useState("");
  const [result, setResult] = useState<AnalyzeResult | null>(null);
  const [last, setLast] = useState<AnalyzeBody | null>(null);
  const plat = platform ?? connected[0];

  const run = useMutation({ mutationFn: api.analyze, onSuccess: setResult });
  const body = (extraInstruction?: string): AnalyzeBody => {
    const chips = { format, tone, count };
    if (source === "fresh")
      return { source, preference: pref || undefined, preferenceChips: chips, extraInstruction };
    if (plat === "all")
      return {
        source,
        mode: "combined",
        videoId: videoId || undefined,
        preference: pref || undefined,
        preferenceChips: chips,
        extraInstruction,
      };
    return {
      source,
      platform: plat,
      mode: videoId && scope === "per_video" ? "per_video" : scope,
      videoId: scope === "per_video" ? videoId || undefined : undefined,
      preference: pref || undefined,
      preferenceChips: chips,
      extraInstruction,
    };
  };
  const go = (b: AnalyzeBody) => {
    setLast(b);
    run.mutate(b);
  };
  const save = useSaveIdea({
    type: last?.source || source,
    platform: last?.platform ?? null,
    videoId: last?.videoId ?? null,
  });

  return (
    <>
      <PageHeader
        title="Idea studio"
        subtitle="Tell us where to look, and we'll turn it into ideas you can actually make."
      />
      <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
        <Bento className="h-fit lg:sticky lg:top-6">
          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              go(body());
            }}
          >
            <div
              className="grid grid-cols-2 gap-1.5 rounded-xl bg-secondary p-1"
              role="radiogroup"
              aria-label="Idea source"
            >
              {(
                [
                  ["comments", MessagesSquare, "From comments"],
                  ["fresh", Sparkles, "Fresh ideas"],
                ] as const
              ).map(([k, I, l]) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={source === k}
                  onClick={() => {
                    setSource(k);
                    setResult(null);
                    run.reset();
                  }}
                  className={cn(
                    "flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm transition-all",
                    source === k
                      ? "bg-card font-semibold text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <I className={cn("size-4", source === k && "text-primary")} />
                  {l}
                </button>
              ))}
            </div>
            <p className="-mt-2 text-sm text-muted-foreground">
              {source === "comments"
                ? "Ideas based on what your audience is asking for."
                : "New ideas from your niche and current trends — no comments needed."}
            </p>

            {source === "comments" && (
              <>
                <div className="space-y-2">
                  <Label>Platform</Label>
                  {!connected.length && !conns.isLoading ? (
                    <p className="text-sm text-muted-foreground">
                      Connect a platform in Settings first.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {PLATFORMS.filter((p) => connected.includes(p)).map((p) => (
                        <Chip key={p} on={plat === p} onClick={() => setPlatform(p)}>
                          <span className="flex items-center gap-1.5">
                            <PlatformIcon platform={p} className="size-4" />
                            {PLATFORM_META[p].label}
                          </span>
                        </Chip>
                      ))}
                      {connected.some((p) => p === "youtube" || p === "instagram") && (
                        <Chip on={plat === "all"} onClick={() => setPlatform("all")}>
                          YouTube + Instagram
                        </Chip>
                      )}
                    </div>
                  )}
                </div>
                {plat !== "all" && (
                  <div className="space-y-2">
                    <Label>Look at</Label>
                    <div className="flex gap-2">
                      <Chip on={scope === "channel_wide"} onClick={() => setScope("channel_wide")}>
                        My whole channel
                      </Chip>
                      <Chip on={scope === "per_video"} onClick={() => setScope("per_video")}>
                        One video
                      </Chip>
                    </div>
                  </div>
                )}
                {(plat === "youtube" && scope === "per_video") || plat === "all" ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="vid">
                      YouTube video ID{" "}
                      {plat === "all" && (
                        <span className="font-normal text-muted-foreground">(optional)</span>
                      )}
                    </Label>
                    <Input
                      id="vid"
                      value={videoId}
                      onChange={(e) => setVideoId(e.target.value.trim())}
                      placeholder="e.g. dQw4w9WgXcQ"
                      maxLength={11}
                      pattern="[\w-]{11}"
                      title="11-character YouTube video ID"
                      className="rounded-xl"
                    />
                  </div>
                ) : null}
              </>
            )}

            <div className="space-y-2">
              <Label>Format</Label>
              <div className="flex flex-wrap gap-2">
                {FORMATS.map((f) => (
                  <Chip
                    key={f}
                    on={format === f}
                    onClick={() => setFormat(format === f ? undefined : f)}
                  >
                    {f}
                  </Chip>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Tone</Label>
              <div className="flex flex-wrap gap-2">
                {TONES.map((f) => (
                  <Chip key={f} on={tone === f} onClick={() => setTone(tone === f ? undefined : f)}>
                    {f}
                  </Chip>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="count">
                How many ideas? <span className="num font-bold text-primary">{count}</span>
              </Label>
              <input
                id="count"
                type="range"
                min={1}
                max={10}
                value={count}
                onChange={(e) => setCount(+e.target.value)}
                className="w-full cursor-pointer accent-primary"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pref">
                Anything else? <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Textarea
                id="pref"
                value={pref}
                maxLength={300}
                onChange={(e) => setPref(e.target.value)}
                placeholder="e.g. I'm launching a course next month"
                className="rounded-xl"
              />
            </div>

            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={run.isPending || (source === "comments" && !plat)}
            >
              <Wand2 />
              {run.isPending ? "Thinking…" : "Generate ideas"}
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              You can generate up to 10 times every 15 minutes.
            </p>
          </form>
        </Bento>

        <div className="min-w-0 space-y-6">
          {run.error && <ErrorNote error={run.error} />}
          {run.isPending ? (
            <Rows n={4} />
          ) : !result ? (
            <Bento>
              <Empty
                title="Your ideas will land here"
                body="Choose a source on the left and hit Generate — it usually takes a few seconds."
              />
            </Bento>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="mr-auto text-xl font-bold text-foreground">
                  {result.ideas.length} ideas for you
                </h2>
                {result.fromCache && <Tag tone="orange">From recent results</Tag>}
              </div>
              <div className="grid gap-4 xl:grid-cols-2">
                {result.ideas.map((i) => (
                  <IdeaCard
                    key={i.title}
                    idea={i}
                    onSave={() => save.mutate(i)}
                    saving={save.isPending}
                  />
                ))}
              </div>
              <Bento className="border-primary-light bg-primary-soft/60">
                <p className="mb-3 flex items-center gap-2 font-display font-semibold text-foreground">
                  <RefreshCw className="size-4 text-primary" />
                  Not quite right? Refine them
                </p>
                <div className="flex flex-wrap gap-2">
                  {REFINES.map((r) => (
                    <Chip
                      key={r}
                      on={false}
                      onClick={() => last && go({ ...last, extraInstruction: r })}
                    >
                      {r}
                    </Chip>
                  ))}
                </div>
                <form
                  className="mt-3 flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (last && extra) go({ ...last, extraInstruction: extra });
                  }}
                >
                  <Input
                    value={extra}
                    maxLength={200}
                    onChange={(e) => setExtra(e.target.value)}
                    placeholder="Or say it your way…"
                    className="rounded-xl bg-card"
                  />
                  <Button type="submit" variant="outline" disabled={!extra}>
                    Refine
                  </Button>
                </form>
              </Bento>
              {result.sentiment && (
                <section>
                  <h2 className="mb-4 text-xl font-bold text-foreground">
                    What your audience is saying
                  </h2>
                  <CommenterInsights result={result} />
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
