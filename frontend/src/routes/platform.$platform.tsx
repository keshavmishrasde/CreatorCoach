import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  CalendarClock,
  Eye,
  Heart,
  Lightbulb,
  MessagesSquare,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { PLATFORMS, PLATFORM_META, type AnalyzeResult, type Platform } from "@/lib/types";
import {
  Bento,
  CardTitle,
  DemoTag,
  Empty,
  ErrorNote,
  PageHeader,
  Rows,
  Tag,
  ago,
  fmt,
} from "@/components/cc/bits";
import { PlatformBadge } from "@/components/cc/platform";
import { CommenterInsights } from "@/components/cc/Insights";
import { IdeaCard } from "@/components/cc/IdeaCard";
import { useSaveIdea } from "@/hooks/use-save-idea";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/platform/$platform")({
  params: {
    parse: (p) => {
      if (!PLATFORMS.includes(p.platform as Platform)) throw notFound();
      return { platform: p.platform as Platform };
    },
  },
  head: ({ params }) => {
    const l = PLATFORM_META[params.platform as Platform]?.label ?? "Platform";
    return {
      meta: [
        { title: `${l} — Creator Coach` },
        {
          name: "description",
          content: `${l} performance, commenter insights and content recommendations.`,
        },
        { property: "og:title", content: `${l} insights — Creator Coach` },
        {
          property: "og:description",
          content: `${l} performance, commenter insights and content recommendations.`,
        },
      ],
    };
  },
  component: PlatformPage,
});

function PlatformPage() {
  const { platform } = Route.useParams();
  const meta = PLATFORM_META[platform];
  const conns = useQuery({ queryKey: ["connections"], queryFn: api.connections });
  const conn = conns.data?.find((c) => c.platform === platform);
  const on = !!conn?.connected;
  const stats = useQuery({
    queryKey: ["stats", platform],
    queryFn: () => api.stats(platform),
    enabled: on,
  });
  const [videoId, setVideoId] = useState<string | undefined>();
  const needsVideo = conn?.mode === "real";
  const comments = useQuery({
    queryKey: ["comments", platform, videoId],
    queryFn: () => api.comments(platform, videoId),
    enabled: on && (!needsVideo || !!videoId),
  });
  const best = useQuery({ queryKey: ["bestTime"], queryFn: api.bestTime, enabled: on });
  const trends = useQuery({
    queryKey: ["trends", platform],
    queryFn: () => api.trends([platform]),
    enabled: on,
  });
  const [result, setResult] = useState<AnalyzeResult | null>(null);
  const analyze = useMutation({
    mutationFn: () =>
      api.analyze({
        source: "comments",
        platform,
        mode: videoId ? "per_video" : needsVideo ? "channel_wide" : "per_video",
        videoId,
      }),
    onSuccess: setResult,
  });
  const save = useSaveIdea({ type: "comments", platform, videoId: videoId ?? null });

  const header = (
    <PageHeader
      title={meta.label}
      subtitle={on ? undefined : "Not connected yet"}
      action={
        <div className="flex items-center gap-2.5">
          {on && <DemoTag mode={conn?.mode} />}
          <PlatformBadge platform={platform} />
        </div>
      }
    />
  );

  if (conns.isLoading)
    return (
      <>
        {header}
        <Rows n={4} />
      </>
    );
  if (!on) {
    return (
      <>
        {header}
        <Bento>
          <Empty
            title={`${meta.label} isn't connected yet`}
            body="Connect it to see your numbers, commenter insights and ideas tailored to this audience."
            action={
              <Button asChild>
                <Link to="/settings">Connect {meta.label}</Link>
              </Button>
            }
          />
        </Bento>
      </>
    );
  }

  const s = stats.data?.stats;
  const items = s?.items || [];
  const maxV = Math.max(1, ...items.map((i) => i.views || 0));
  const bt = best.data?.platform === platform ? best.data : null;

  return (
    <>
      {header}
      <div className="grid gap-4 md:grid-cols-3">
        {(
          [
            [Users, meta.unit, s?.followers],
            [Eye, meta.viewLabel, s?.views],
            [Heart, meta.likeLabel, s?.likes],
          ] as const
        ).map(([I, k, v], i) => (
          <Bento key={k} delay={i * 50} className="p-5">
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="flex size-7 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <I className="size-4" aria-hidden />
              </span>
              {k}
            </p>
            <p className="num mt-3 text-3xl font-bold text-foreground">
              {stats.isLoading ? "…" : fmt(v)}
            </p>
          </Bento>
        ))}

        <Bento delay={150} className="md:col-span-2">
          <CardTitle
            title="Recent posts"
            hint={
              needsVideo ? "Pick a post to read its comments" : "Performance of your latest posts"
            }
          />
          {stats.isLoading ? (
            <Rows />
          ) : stats.error ? (
            <ErrorNote error={stats.error} />
          ) : !items.length ? (
            <Empty title="No posts yet" body="Once you publish, your posts will show up here." />
          ) : (
            <ul className="space-y-2">
              {items.slice(0, 8).map((it, i) => (
                <li key={it.id || i}>
                  <button
                    type="button"
                    disabled={!needsVideo || !it.id}
                    onClick={() => {
                      setVideoId(it.id);
                      setResult(null);
                    }}
                    className={cn(
                      "w-full rounded-xl border border-transparent p-3 text-left transition-colors enabled:hover:bg-muted",
                      videoId && videoId === it.id && "border-primary-light bg-primary-soft/60",
                    )}
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="truncate text-sm font-semibold text-foreground">{it.title}</p>
                      <span className="num shrink-0 text-sm font-semibold text-foreground">
                        {fmt(it.views)}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary">
                      <div
                        className="grow-x h-full rounded-full bg-primary"
                        style={{ width: `${((it.views || 0) / maxV) * 100}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      {ago(it.publishedAt)} · {fmt(it.likes)} {meta.likeLabel.toLowerCase()}
                      {it.comments != null && ` · ${fmt(it.comments)} comments`}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Bento>

        <Bento delay={200}>
          <CardTitle
            icon={<CalendarClock />}
            title="Best times to post"
            hint={bt ? `Based on ${bt.sampleSize} posts` : undefined}
          />
          {best.isLoading ? (
            <Rows n={2} />
          ) : !bt || !bt.recommendations.length ? (
            <Empty
              title="No posting windows yet"
              body={
                best.data
                  ? `Posting times are worked out from ${PLATFORM_META[best.data.platform].label} right now.`
                  : "Post a little more and we'll spot your best windows."
              }
            />
          ) : (
            <>
              <ol className="space-y-2">
                {bt.recommendations.map((r, i) => (
                  <li
                    key={i}
                    className={cn(
                      "flex items-center justify-between rounded-xl border p-3",
                      i === 0
                        ? "border-primary-light bg-primary-soft/70"
                        : "border-transparent bg-muted",
                    )}
                  >
                    <div>
                      <p className="font-semibold text-foreground">
                        {r.day} · {r.time}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {r.sampleSize} post{r.sampleSize > 1 ? "s" : ""}
                      </p>
                    </div>
                    <span className="num text-sm font-semibold text-foreground">
                      {fmt(r.averageViews)} avg
                    </span>
                  </li>
                ))}
              </ol>
              {bt.warning && <p className="mt-3 text-xs text-muted-foreground">{bt.warning}</p>}
            </>
          )}
        </Bento>
      </div>

      <section className="mt-10">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold text-foreground">
              <MessagesSquare className="size-5 text-primary" aria-hidden />
              Commenter insights
            </h2>
            <p className="text-sm text-muted-foreground">
              {comments.data
                ? `${comments.data.summary.kept} useful comments (filtered from ${comments.data.summary.received})`
                : needsVideo && !videoId
                  ? "Pick a post above, or analyse your whole channel"
                  : "Reading your comments…"}
            </p>
          </div>
          <Button onClick={() => analyze.mutate()} disabled={analyze.isPending}>
            <Sparkles />
            {analyze.isPending
              ? "Reading comments…"
              : needsVideo && !videoId
                ? "Analyse whole channel"
                : "Find patterns & ideas"}
          </Button>
        </div>
        {analyze.error && (
          <div className="mb-4">
            <ErrorNote error={analyze.error} />
          </div>
        )}
        {comments.isLoading || analyze.isPending ? (
          <Rows n={3} />
        ) : (
          <CommenterInsights result={result} comments={comments.data?.comments} />
        )}
      </section>

      <section className="mt-10 grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <h2 className="mb-4 flex items-center gap-2 text-xl font-bold text-foreground">
            <Lightbulb className="size-5 text-primary" aria-hidden />
            Content recommendations
          </h2>
          {result?.ideas?.length ? (
            <div className="grid gap-4 md:grid-cols-2">
              {result.ideas.map((i) => (
                <IdeaCard
                  key={i.title}
                  idea={{ ...i, platform: i.platform || platform }}
                  onSave={() => save.mutate({ ...i, platform })}
                  saving={save.isPending}
                />
              ))}
            </div>
          ) : (
            <Bento>
              <Empty
                title="No recommendations yet"
                body="Hit “Find patterns & ideas” and we'll turn what your audience says into things to make."
              />
            </Bento>
          )}
        </div>

        <Bento>
          <CardTitle icon={<TrendingUp />} title="Trending now" hint={`On ${meta.label}`} />
          {trends.isLoading ? (
            <Rows n={3} />
          ) : (trends.data?.[platform]?.trends || []).length ? (
            <ul className="space-y-3">
              {trends.data![platform]!.trends!.map((t) => (
                <li key={t.topic} className="rounded-xl border border-border/60 bg-muted p-3">
                  <p className="font-semibold leading-snug text-foreground">{t.topic}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{t.why}</p>
                  {(t.demo || t.aiEstimated) && (
                    <Tag className="mt-2" tone={t.demo ? "warning" : "orange"}>
                      {t.demo ? "Demo" : "AI-estimated"}
                    </Tag>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <Empty
              title="Nothing trending yet"
              body={trends.data?.[platform]?.error || "Check back soon — trends refresh regularly."}
            />
          )}
        </Bento>
      </section>
    </>
  );
}
