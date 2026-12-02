import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { CalendarClock, Plus, Swords, TrendingUp, Trophy, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { PLATFORM_META, type Platform } from "@/lib/types";
import {
  Bento,
  CardTitle,
  Empty,
  ErrorNote,
  PageHeader,
  Rows,
  Tag,
  fmt,
} from "@/components/cc/bits";
import { PlatformBadge } from "@/components/cc/platform";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/insights")({
  head: () => ({
    meta: [
      { title: "Insights — Creator Coach" },
      {
        name: "description",
        content: "Trends in your niche, your best posting times and competitor content gaps.",
      },
      { property: "og:title", content: "Insights — Creator Coach" },
      {
        property: "og:description",
        content: "Trends in your niche, your best posting times and competitor content gaps.",
      },
    ],
  }),
  component: Insights,
});

function Insights() {
  const conns = useQuery({ queryKey: ["connections"], queryFn: api.connections });
  const connected = (conns.data || []).filter((c) => c.connected).map((c) => c.platform);
  const trends = useQuery({
    queryKey: ["trends", "all", connected],
    queryFn: () => api.trends(connected),
    enabled: connected.length > 0,
  });
  const best = useQuery({
    queryKey: ["bestTime"],
    queryFn: api.bestTime,
    enabled: connected.length > 0,
  });
  const [chans, setChans] = useState(["", ""]);
  const gap = useMutation({ mutationFn: () => api.competitorGap(chans.filter(Boolean)) });
  const bt = best.data;
  const maxV = Math.max(1, ...(bt?.recommendations || []).map((r) => r.averageViews));

  return (
    <>
      <PageHeader
        title="Insights"
        subtitle="What's moving in your niche, when to post, and what others are missing."
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <Bento className="lg:col-span-2">
          <CardTitle
            icon={<TrendingUp />}
            title="Trending in your niche"
            hint="Across your connected platforms"
          />
          {!connected.length ? (
            <Empty
              title="No platforms connected yet"
              body="Let's bring your audience insights together."
            />
          ) : trends.isLoading ? (
            <Rows n={4} />
          ) : trends.error ? (
            <ErrorNote error={trends.error} />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {Object.entries(trends.data || {}).flatMap(([p, v]) =>
                (v.trends || []).map((t) => (
                  <div
                    key={p + t.topic}
                    className="flex gap-3 rounded-xl border border-border bg-card p-4"
                  >
                    <PlatformBadge platform={p as Platform} size="sm" />
                    <div className="min-w-0">
                      <p className="font-semibold leading-snug text-foreground">{t.topic}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{t.why}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {t.demo && <Tag tone="warning">Demo</Tag>}
                        {t.aiEstimated && <Tag tone="orange">AI-estimated</Tag>}
                      </div>
                    </div>
                  </div>
                )),
              )}
            </div>
          )}
        </Bento>

        <Bento delay={80}>
          <CardTitle
            icon={<CalendarClock />}
            title="Best times to post"
            hint={
              bt ? `From ${PLATFORM_META[bt.platform].label} · ${bt.sampleSize} posts` : undefined
            }
          />
          {!connected.length ? (
            <Empty
              title="Nothing to read yet"
              body="Connect a platform and we'll find your sweet spots."
            />
          ) : best.isLoading ? (
            <Rows n={3} />
          ) : best.error ? (
            <ErrorNote error={best.error} />
          ) : !bt?.recommendations.length ? (
            <Empty
              title="Not enough posts yet"
              body="Post a little more and we'll spot your best windows."
            />
          ) : (
            <>
              <ol className="space-y-3">
                {bt.recommendations.map((r, i) => (
                  <li key={i}>
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="flex items-center gap-1.5 font-semibold text-foreground">
                        {i === 0 && <Trophy className="size-3.5 text-primary" aria-hidden />}
                        {r.day} · {r.time}
                      </span>
                      <span className="num font-semibold text-foreground">
                        {fmt(r.averageViews)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-secondary">
                      <div
                        className={cn(
                          "grow-x h-full rounded-full",
                          i === 0 ? "bg-primary" : "bg-orange-300",
                        )}
                        style={{ width: `${(r.averageViews / maxV) * 100}%` }}
                      />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      average views · {r.sampleSize} post{r.sampleSize > 1 ? "s" : ""}
                    </p>
                  </li>
                ))}
              </ol>
              {bt.lowData && (
                <p className="mt-4 rounded-xl border border-amber-200 bg-warning-soft p-3 text-xs text-amber-900">
                  {bt.warning}
                </p>
              )}
            </>
          )}
        </Bento>

        <Bento delay={160} className="lg:col-span-3">
          <CardTitle
            icon={<Swords />}
            title="Competitor gap finder"
            hint="Paste 2–3 YouTube channels in your space. We'll find topics they're not covering."
          />
          <form
            className="grid gap-4 lg:grid-cols-[1fr_auto]"
            onSubmit={(e) => {
              e.preventDefault();
              gap.mutate();
            }}
          >
            <div className="grid gap-2.5 sm:grid-cols-3">
              {chans.map((c, i) => (
                <div key={i} className="relative">
                  <Input
                    type="url"
                    required={i < 2}
                    aria-label={`Competitor channel ${i + 1}`}
                    value={c}
                    onChange={(e) => setChans(chans.map((x, j) => (j === i ? e.target.value : x)))}
                    placeholder="https://youtube.com/@channel"
                    className="rounded-xl pr-9"
                  />
                  {i === 2 && (
                    <button
                      type="button"
                      aria-label="Remove channel"
                      onClick={() => setChans(chans.slice(0, 2))}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1 text-muted-foreground hover:bg-secondary"
                    >
                      <X className="size-4" />
                    </button>
                  )}
                </div>
              ))}
              {chans.length < 3 && (
                <Button type="button" variant="outline" onClick={() => setChans([...chans, ""])}>
                  <Plus />
                  Add a third
                </Button>
              )}
            </div>
            <Button type="submit" disabled={gap.isPending}>
              {gap.isPending ? "Comparing…" : "Find gaps"}
            </Button>
          </form>
          {gap.error && (
            <div className="mt-4">
              <ErrorNote error={gap.error} />
            </div>
          )}
          {gap.data && (
            <div className="fade-up mt-6">
              <p className="mb-4 rounded-xl border border-primary-light bg-primary-soft/60 p-4 text-sm text-foreground">
                {gap.data.summary}
              </p>
              <div className="grid gap-3 md:grid-cols-3">
                {gap.data.gaps.map((g) => (
                  <div key={g.topic} className="rounded-xl border border-border bg-card p-4">
                    <p className="font-display font-semibold text-foreground">{g.topic}</p>
                    <p className="mt-2 text-sm text-foreground/90">
                      <span className="font-medium text-muted-foreground">Why it's open: </span>
                      {g.evidence}
                    </p>
                    <p className="mt-2 text-sm text-foreground/90">
                      <span className="font-medium text-muted-foreground">Your angle: </span>
                      {g.opportunity}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Bento>
      </div>
    </>
  );
}
