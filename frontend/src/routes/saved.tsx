import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Pin, PinOff, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { STATUS_LABEL, type SavedIdea, type Status } from "@/lib/types";
import { Bento, Empty, ErrorNote, PageHeader, Rows, Tag, ago } from "@/components/cc/bits";
import { IdeaCard } from "@/components/cc/IdeaCard";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/saved")({
  head: () => ({
    meta: [
      { title: "Saved ideas — Creator Coach" },
      { name: "description", content: "Track your saved content ideas from to-make to posted." },
      { property: "og:title", content: "Saved ideas — Creator Coach" },
      {
        property: "og:description",
        content: "Track your saved content ideas from to-make to posted.",
      },
    ],
  }),
  component: Saved,
});

const STATUSES: Status[] = ["to_make", "in_progress", "posted"];

function Notes({ idea }: { idea: SavedIdea }) {
  const qc = useQueryClient();
  const [v, setV] = useState(idea.notes || "");
  useEffect(() => setV(idea.notes || ""), [idea.notes]);
  const m = useMutation({
    mutationFn: () => api.updateIdea(idea.id, { notes: v }),
    onSuccess: () => {
      toast.success("Notes saved");
      qc.invalidateQueries({ queryKey: ["saved"] });
    },
  });
  return (
    <div className="mt-3 w-full">
      <Textarea
        aria-label="Notes"
        value={v}
        onChange={(e) => setV(e.target.value)}
        placeholder="Jot down hooks, links, shoot notes…"
        className="min-h-16 rounded-xl text-sm"
      />
      {v !== (idea.notes || "") && (
        <Button
          size="sm"
          variant="outline"
          className="mt-2"
          onClick={() => m.mutate()}
          disabled={m.isPending}
        >
          Save notes
        </Button>
      )}
    </div>
  );
}

function Saved() {
  const qc = useQueryClient();
  const [status, setStatus] = useState<Status | undefined>();
  const [pinned, setPinned] = useState(false);
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setSearch(q), 300);
    return () => clearTimeout(t);
  }, [q]);
  const filters = { status, pinned: pinned || undefined, search: search || undefined };
  const list = useQuery({ queryKey: ["saved", filters], queryFn: () => api.saved(filters) });
  const done = () => qc.invalidateQueries({ queryKey: ["saved"] });
  const upd = useMutation({
    mutationFn: ({ id, s }: { id: string; s: Status }) => api.updateIdea(id, { status: s }),
    onSuccess: done,
  });
  const pin = useMutation({
    mutationFn: ({ id, p }: { id: string; p: boolean }) => api.pinIdea(id, p),
    onSuccess: done,
  });
  const del = useMutation({
    mutationFn: api.deleteIdea,
    onSuccess: () => {
      toast("Idea removed");
      done();
    },
  });

  return (
    <>
      <PageHeader
        title="Saved ideas"
        subtitle="Your idea board — move things along as you make them."
      />
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {[undefined, ...STATUSES].map((s) => (
          <button
            key={s ?? "all"}
            type="button"
            aria-pressed={status === s}
            onClick={() => setStatus(s)}
            className={cn(
              "rounded-xl border px-3.5 py-1.5 text-sm transition-colors",
              status === s
                ? "border-primary bg-primary-soft font-semibold text-accent-foreground"
                : "border-border bg-card text-foreground hover:bg-secondary",
            )}
          >
            {s ? STATUS_LABEL[s] : "All"}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={pinned}
          onClick={() => setPinned(!pinned)}
          className={cn(
            "flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-sm transition-colors",
            pinned
              ? "border-amber-300 bg-warning-soft font-semibold text-amber-800"
              : "border-border bg-card text-foreground hover:bg-secondary",
          )}
        >
          <Pin className="size-3.5" />
          Pinned
        </button>
        <label className="relative ml-auto w-full sm:w-64">
          <span className="sr-only">Search ideas</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search your ideas"
            className="rounded-xl bg-card pl-9"
          />
        </label>
      </div>
      {list.error ? (
        <ErrorNote error={list.error} />
      ) : list.isLoading ? (
        <Rows n={4} />
      ) : !list.data?.ideas.length ? (
        <Bento>
          <Empty
            title={
              status || pinned || search ? "Nothing matches that filter" : "No saved ideas yet"
            }
            body={
              status || pinned || search
                ? "Try a different filter or search."
                : "Save ideas from the Idea studio and they'll wait for you here."
            }
            action={
              !status && !pinned && !search ? (
                <Button asChild>
                  <Link to="/ideas">Open Idea studio</Link>
                </Button>
              ) : undefined
            }
          />
        </Bento>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.data.ideas.map((i) => (
            <IdeaCard
              key={i.id}
              idea={{ ...i, platform: i.source?.platform ?? undefined }}
              footer={
                <div className="mt-2 w-full border-t border-border pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Status"
                      value={i.status}
                      onChange={(e) => upd.mutate({ id: i.id, s: e.target.value as Status })}
                      className="h-9 rounded-xl border border-border bg-card px-2.5 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {STATUS_LABEL[s]}
                        </option>
                      ))}
                    </select>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={i.pinned ? "Unpin" : "Pin"}
                      onClick={() => pin.mutate({ id: i.id, p: !i.pinned })}
                    >
                      {i.pinned ? <PinOff /> : <Pin />}
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Delete idea"
                      onClick={() => del.mutate(i.id)}
                    >
                      <Trash2 />
                    </Button>
                    <span className="ml-auto flex gap-1.5">
                      {i.pinned && <Tag tone="warning">Pinned</Tag>}
                      <Tag>{i.source?.type === "fresh" ? "Fresh" : "Comments"}</Tag>
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">Saved {ago(i.createdAt)}</p>
                  <Notes idea={i} />
                </div>
              }
            />
          ))}
        </div>
      )}
    </>
  );
}
