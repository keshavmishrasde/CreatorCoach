import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueries, useQuery } from "@tanstack/react-query";
import { ArrowRight, Bookmark, Clock, Lightbulb, Plug, Scissors, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { PLATFORM_META, type Platform } from "@/lib/types";
import { Bento, CardTitle, DemoTag, Empty, Rows, Tag, ago, fmt } from "@/components/cc/bits";
import { PlatformBadge } from "@/components/cc/platform";
import { evidenceOf } from "@/components/cc/IdeaCard";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard — Creator Coach" },
      {
        name: "description",
        content: "Your creator workspace: platforms, stats and content opportunities at a glance.",
      },
      { property: "og:title", content: "Creator Coach — your creator workspace" },
      {
        property: "og:description",
        content:
          "Turn audience comments into content ideas across YouTube, Instagram, X and LinkedIn.",
      },
    ],
  }),
  component: Dashboard,
});

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function Dashboard() {
  const me = useQuery({ queryKey: ["me"], queryFn: api.me });
  const conns = useQuery({ queryKey: ["connections"], queryFn: api.connections });
  const connected = (conns.data || []).filter((c) => c.connected);
  const stats = useQueries({
    queries: connected.map((c) => ({
      queryKey: ["stats", c.platform],
      queryFn: () => api.stats(c.platform),
    })),
  });
  const saved = useQuery({ queryKey: ["saved", {}], queryFn: () => api.saved({}) });

  const sMap = Object.fromEntries(
    stats.filter((q) => q.data).map((q) => [q.data!.platform, q.data!]),
  );
  const totals = Object.values(sMap).reduce(
    (a, s) => ({
      f: a.f + (s.stats.followers || 0),
      v: a.v + (s.stats.views || 0),
      l: a.l + (s.stats.likes || 0),
    }),
    { f: 0, v: 0, l: 0 },
  );
  const recent = Object.values(sMap)
    .flatMap((s) =>
      (s.stats.items || []).map((i) => ({ ...i, platform: s.platform as Platform, mode: s.mode })),
    )
    .sort((a, b) => +new Date(b.publishedAt || 0) - +new Date(a.publishedAt || 0))
    .slice(0, 5);
  const opps = (saved.data?.ideas || [])
    .filter((i) => i.status !== "posted")
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || (b.score || 0) - (a.score || 0))
    .slice(0, 3);
  const first = me.data?.name?.split(" ")[0];

  return (
    <div className="grid gap-4 md:grid-cols-6">
      <Bento className="relative overflow-hidden border-primary-light/80 bg-gradient-to-br from-card via-card to-primary-soft/70 md:col-span-6 lg:col-span-4">
        <div className="relative max-w-xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary-light bg-primary-soft px-3 py-1 text-xs font-semibold text-accent-foreground">
            <Sparkles className="size-3.5 text-primary" aria-hidden />
            {greeting()}
            {first ? `, ${first}` : ""}
          </span>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-foreground sm:text-[30px]">
            What will you create this week?
          </h1>
          <p className="mt-2 text-[15px] text-muted-foreground">
            Let your audience comments do the brainstorming. We turn real questions and niche trends
            into ideas ready to film.
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <Button asChild size="lg">
              <Link to="/ideas">
                <Sparkles /> Find content ideas
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/clips">
                <Scissors /> Make short clips
              </Link>
            </Button>
            <Button asChild size="lg" variant="ghost">
              <Link to="/insights">See trends</Link>
            </Button>
          </div>
        </div>
      </Bento>

      <Bento delay={60} className="md:col-span-6 lg:col-span-2">
        <CardTitle
          title="Overview"
          hint={
            connected.length
              ? `Across ${connected.length} connected platform${connected.length > 1 ? "s" : ""}`
              : "Connect a platform to see numbers"
          }
        />
        {stats.some((q) => q.isLoading) ? (
          <Rows n={3} />
        ) : (
          <dl className="space-y-3.5">
            {[
              ["Audience", totals.f],
              ["Views & impressions", totals.v],
              ["Likes & reactions", totals.l],
            ].map(([k, v]) => (
              <div
                key={k as string}
                className="flex items-baseline justify-between border-b border-border pb-3 last:border-0 last:pb-0"
              >
                <dt className="text-sm text-muted-foreground">{k}</dt>
                <dd className="num text-2xl font-bold text-foreground">
                  {connected.length ? fmt(v as number) : "—"}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </Bento>

      <Bento delay={120} className="md:col-span-6">
        <CardTitle
          icon={<Plug />}
          title="Connected platforms"
          action={
            <Button asChild variant="outline" size="sm">
              <Link to="/settings">Manage</Link>
            </Button>
          }
        />
        {conns.isLoading ? (
          <Rows n={1} />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(conns.data || []).map((c) => (
              <Link
                key={c.platform}
                to="/platform/$platform"
                params={{ platform: c.platform }}
                className="cc-card cc-card-hover flex items-center gap-3 p-4 shadow-none"
              >
                <PlatformBadge platform={c.platform} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-foreground">{PLATFORM_META[c.platform].label}</p>
                  {c.connected ? (
                    <p className="num text-sm text-muted-foreground">
                      {fmt(sMap[c.platform]?.stats.followers)}{" "}
                      {PLATFORM_META[c.platform].unit.toLowerCase()}
                    </p>
                  ) : (
                    <p className="text-sm text-muted-foreground">Not connected</p>
                  )}
                </div>
                {c.connected && <DemoTag mode={c.mode} />}
              </Link>
            ))}
          </div>
        )}
      </Bento>

      <Bento delay={180} className="md:col-span-6 lg:col-span-3">
        <CardTitle icon={<Clock />} title="Recent activity" hint="Your latest posts" />
        {!connected.length ? (
          <Empty
            title="No platforms connected yet"
            body="Connect a platform to bring your audience insights together."
            action={
              <Button asChild>
                <Link to="/settings">Connect a platform</Link>
              </Button>
            }
          />
        ) : !recent.length ? (
          <Rows n={3} />
        ) : (
          <ul className="divide-y divide-border">
            {recent.map((r, i) => (
              <li key={i} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                <PlatformBadge platform={r.platform} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">{r.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {ago(r.publishedAt)} · {PLATFORM_META[r.platform].label}
                  </p>
                </div>
                <span className="num text-sm font-semibold text-foreground">{fmt(r.views)}</span>
              </li>
            ))}
          </ul>
        )}
      </Bento>

      <Bento delay={240} className="md:col-span-6 lg:col-span-3">
        <CardTitle
          icon={<Lightbulb />}
          title="Content opportunities"
          hint="Your best ideas still waiting"
          action={
            <Button asChild variant="ghost" size="sm">
              <Link to="/saved">
                <Bookmark /> All saved
              </Link>
            </Button>
          }
        />
        {saved.isLoading ? (
          <Rows n={3} />
        ) : !opps.length ? (
          <Empty
            title="No new opportunities right now"
            body="Your next great content idea might be just around the corner."
            action={
              <Button asChild>
                <Link to="/ideas">
                  Generate ideas <ArrowRight />
                </Link>
              </Button>
            }
          />
        ) : (
          <ul className="space-y-2.5">
            {opps.map((o) => {
              const ev = evidenceOf(o);
              return (
                <li key={o.id}>
                  <Link
                    to="/saved"
                    className="flex items-center gap-3 rounded-xl border border-border bg-card p-3 transition-colors hover:border-primary-light hover:bg-primary-soft/40"
                  >
                    <span className="num flex size-11 shrink-0 flex-col items-center justify-center rounded-xl border border-primary-light bg-primary-soft text-lg font-bold leading-none text-accent-foreground">
                      {o.score ?? "–"}
                      <span className="text-[9px] font-medium text-muted-foreground">score</span>
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-foreground">{o.title}</p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        <Tag tone="orange">Evidence: {ev.label.split(" — ")[0]}</Tag>
                        {o.pinned && <Tag tone="warning">Pinned</Tag>}
                      </div>
                    </div>
                    <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Bento>
    </div>
  );
}
