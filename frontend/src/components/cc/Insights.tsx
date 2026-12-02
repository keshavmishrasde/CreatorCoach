import { useMemo, useState } from "react";
import {
  CircleHelp,
  Frown,
  Heart,
  Megaphone,
  Meh,
  MessagesSquare,
  Search,
  Smile,
  ThumbsUp,
  User,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { AnalyzeResult } from "@/lib/types";
import { Bento, CardTitle, Empty } from "./bits";
import { cn } from "@/lib/utils";

const isQ = (t: string) => /\?|^(how|what|why|can|could|should|is|do)\b/i.test(t.trim());
const isReq = (t: string) =>
  /\b(please|would love|make a|share|cover|breakdown|tutorial)\b/i.test(t);

export function SentimentBar({ s }: { s: NonNullable<AnalyzeResult["sentiment"]> }) {
  const rows = [
    { k: "Positive", v: s.positive, i: Smile, c: "bg-success" },
    { k: "Neutral", v: s.neutral, i: Meh, c: "bg-stone-400" },
    { k: "Negative", v: s.negative, i: Frown, c: "bg-destructive" },
    { k: "Questions", v: s.questions, i: CircleHelp, c: "bg-primary" },
  ];
  const max = Math.max(1, ...rows.map((r) => r.v));
  return (
    <ul className="space-y-3">
      {rows.map(({ k, v, i: I, c }) => (
        <li key={k} className="grid grid-cols-[100px_1fr_32px] items-center gap-3 text-sm">
          <span className="flex items-center gap-2 text-foreground">
            <I className="size-4 text-muted-foreground" aria-hidden />
            {k}
          </span>
          <span className="h-2.5 overflow-hidden rounded-full bg-secondary">
            <span
              className={cn("grow-x block h-full rounded-full", c)}
              style={{ width: `${(v / max) * 100}%` }}
            />
          </span>
          <span className="num text-right font-semibold text-foreground">{v}</span>
        </li>
      ))}
    </ul>
  );
}

function List({ items, empty }: { items: string[]; empty: string }) {
  if (!items.length) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="space-y-2">
      {items.slice(0, 4).map((t, i) => (
        <li
          key={i}
          className="rounded-xl border border-border/60 bg-muted px-3 py-2 text-sm leading-snug text-foreground"
        >
          {t}
        </li>
      ))}
    </ul>
  );
}

type FilterKey = "all" | "questions" | "requests" | "popular";
const POPULAR_MIN_LIKES = 5;

function CommentBrowser({ comments }: { comments: { text: string; likes: number }[] }) {
  const [filter, setFilter] = useState<FilterKey>("all");
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(15);

  const tests: Record<FilterKey, (c: { text: string; likes: number }) => boolean> = {
    all: () => true,
    questions: (c) => isQ(c.text),
    requests: (c) => isReq(c.text),
    popular: (c) => c.likes >= POPULAR_MIN_LIKES,
  };

  const counts = useMemo(
    () =>
      Object.fromEntries(
        (Object.keys(tests) as FilterKey[]).map((k) => [k, comments.filter(tests[k]).length]),
      ) as Record<FilterKey, number>,
    [comments], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return comments
      .filter((c) => tests[filter](c) && (!term || c.text.toLowerCase().includes(term)))
      .sort((a, b) => b.likes - a.likes);
  }, [comments, filter, q]); // eslint-disable-line react-hooks/exhaustive-deps

  const chips: { k: FilterKey; label: string }[] = [
    { k: "all", label: "All" },
    { k: "questions", label: "Questions" },
    { k: "requests", label: "Requests" },
    { k: "popular", label: `${POPULAR_MIN_LIKES}+ likes` },
  ];

  return (
    <Bento delay={300} className="md:col-span-2">
      <CardTitle
        icon={<MessagesSquare />}
        title="Browse comments"
        hint="Filter to find what to answer or make next"
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {chips.map(({ k, label }) => (
          <button
            key={k}
            type="button"
            aria-pressed={filter === k}
            onClick={() => {
              setFilter(k);
              setLimit(15);
            }}
            className={cn(
              "rounded-xl border px-3 py-1.5 text-sm transition-colors",
              filter === k
                ? "border-primary bg-primary-soft font-semibold text-accent-foreground"
                : "border-border bg-card text-foreground hover:bg-secondary",
            )}
          >
            {label} <span className="num opacity-75">{counts[k]}</span>
          </button>
        ))}
        <div className="relative ml-auto w-full sm:w-60">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            aria-label="Search comments"
            placeholder="Search comments"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setLimit(15);
            }}
            className="rounded-xl pl-9"
          />
        </div>
      </div>

      {!shown.length ? (
        <p className="text-sm text-muted-foreground">No comments match this filter.</p>
      ) : (
        <ul className="space-y-2">
          {shown.slice(0, limit).map((c, i) => (
            <li
              key={i}
              className="flex items-start justify-between gap-3 rounded-xl border border-border/60 bg-muted px-3.5 py-2.5 text-sm leading-snug"
            >
              <span className="text-foreground">{c.text}</span>
              <span className="num flex shrink-0 items-center gap-1 text-xs font-medium text-muted-foreground">
                <ThumbsUp className="size-3" aria-hidden />
                {c.likes}
              </span>
            </li>
          ))}
        </ul>
      )}

      {shown.length > limit && (
        <Button
          variant="outline"
          size="sm"
          className="mt-3"
          onClick={() => setLimit((l) => l + 15)}
        >
          Show more ({shown.length - limit} left)
        </Button>
      )}
    </Bento>
  );
}

export function CommenterInsights({
  result,
  comments = [],
}: {
  result?: AnalyzeResult | null;
  comments?: { text: string; likes: number }[];
}) {
  if (!result?.sentiment && !comments.length) {
    return (
      <Empty
        title="Not enough comments yet"
        body="Once your audience starts talking, we'll help you find the patterns."
      />
    );
  }

  const sorted = [...comments].sort((a, b) => b.likes - a.likes);
  const faqs = sorted.filter((c) => isQ(c.text)).map((c) => `${c.text} · ${c.likes} likes`);
  const reqs = sorted
    .filter((c) => isReq(c.text) && !isQ(c.text))
    .map((c) => `${c.text} · ${c.likes} likes`);
  const s = result?.sentiment;
  const p = result?.persona;

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {s && (
        <Bento className="md:row-span-2">
          <CardTitle icon={<Heart />} title="Audience sentiment" hint="How comments feel overall" />
          <SentimentBar s={s} />
          {!!s.topPraise?.length && (
            <div className="mt-5">
              <p className="mb-2 text-sm font-semibold text-foreground">What they love</p>
              <List items={s.topPraise} empty="" />
            </div>
          )}
        </Bento>
      )}

      <Bento delay={60}>
        <CardTitle
          icon={<CircleHelp />}
          title="Frequently asked"
          hint="Questions from your comments"
        />
        <List items={faqs} empty="No clear questions in these comments." />
      </Bento>

      <Bento delay={120}>
        <CardTitle
          icon={<Megaphone />}
          title="Repeated requests"
          hint="Things people want you to make"
        />
        <List items={reqs} empty="No direct requests spotted yet." />
      </Bento>

      {s && (
        <Bento delay={180}>
          <CardTitle icon={<Frown />} title="Common problems" hint="Complaints worth fixing" />
          <List items={s.topComplaints || []} empty="Nothing negative stood out — nice." />
        </Bento>
      )}

      {p && (
        <Bento delay={240} className="border-primary-light bg-primary-soft/60">
          <CardTitle icon={<User />} title="Who's watching" hint="Audience observations" />
          <dl className="space-y-3 text-sm">
            {(
              [
                ["Who they are", p.whoTheyAre],
                ["What they ask", p.whatTheyAsk],
                ["What they like", p.whatTheyLike],
              ] as const
            )
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k}>
                  <dt className="font-semibold text-foreground">{k}</dt>
                  <dd className="text-muted-foreground">{v}</dd>
                </div>
              ))}
          </dl>
        </Bento>
      )}

      {!!comments.length && <CommentBrowser comments={comments} />}
    </div>
  );
}
