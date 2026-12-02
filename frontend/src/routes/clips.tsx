import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Download, Film, Loader2, Play, Scissors, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { clipsApi } from "@/lib/api";
import type { ClipItem, ClipJob, ClipOptions } from "@/lib/types";
import {
  Bento,
  CardTitle,
  Empty,
  ErrorNote,
  PageHeader,
  Rows,
  Tag,
  ago,
} from "@/components/cc/bits";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/clips")({
  head: () => ({
    meta: [
      { title: "Clip maker — Creator Coach" },
      {
        name: "description",
        content: "Upload a video and get ready-to-post short clips for Reels and Shorts.",
      },
      { property: "og:title", content: "Clip maker — Creator Coach" },
      {
        property: "og:description",
        content: "Upload a video and get ready-to-post short clips for Reels and Shorts.",
      },
    ],
  }),
  component: Clips,
});

const ACTIVE = ["queued", "analyzing", "cutting"];
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
const mb = (n?: number) => (n ? `${(n / 1048576).toFixed(1)} MB` : "");

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function ClipCard({ job, clip }: { job: ClipJob; clip: ClipItem }) {
  const [src, setSrc] = useState("");
  const [busy, setBusy] = useState<"play" | "dl" | null>(null);
  useEffect(
    () => () => {
      if (src) URL.revokeObjectURL(src);
    },
    [src],
  );

  const play = async () => {
    setBusy("play");
    try {
      setSrc(URL.createObjectURL(await clipsApi.blob(job.id, clip.index, true)));
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const download = async () => {
    setBusy("dl");
    try {
      saveBlob(
        await clipsApi.blob(job.id, clip.index),
        `${clip.title.replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 50) || "clip"}.mp4`,
      );
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-3.5 shadow-xs">
      <div
        className={cn(
          "overflow-hidden rounded-xl bg-stone-950/5 border border-border/60",
          job.options.aspect === "vertical" ? "aspect-[9/16] max-h-[360px]" : "aspect-video",
        )}
      >
        {src ? (
          <video src={src} controls autoPlay playsInline className="size-full object-contain" />
        ) : (
          <button
            type="button"
            onClick={play}
            disabled={busy === "play"}
            className="flex size-full items-center justify-center text-muted-foreground transition-colors hover:bg-primary-soft/50 hover:text-primary"
            aria-label={`Preview ${clip.title}`}
          >
            {busy === "play" ? (
              <Loader2 className="size-7 animate-spin text-primary" />
            ) : (
              <span className="flex size-12 items-center justify-center rounded-full bg-card shadow-sm">
                <Play className="size-5 fill-current text-primary" />
              </span>
            )}
          </button>
        )}
      </div>
      <div className="min-w-0 space-y-1">
        <div className="flex items-start justify-between gap-2">
          <p className="font-semibold leading-snug text-foreground">{clip.title}</p>
          <Tag tone="orange">{clip.score}/10</Tag>
        </div>
        <p className="num text-xs text-muted-foreground">
          {mmss(clip.startSec)}–{mmss(clip.endSec)} · {Math.round(clip.endSec - clip.startSec)}s{" "}
          {clip.sizeBytes ? `· ${mb(clip.sizeBytes)}` : ""}
        </p>
        {clip.hook && (
          <p className="text-sm text-foreground/90">
            <span className="font-medium text-muted-foreground">Hook: </span>
            {clip.hook}
          </p>
        )}
        {clip.reason && <p className="text-sm text-muted-foreground">{clip.reason}</p>}
      </div>
      <Button
        size="sm"
        variant="outline"
        onClick={download}
        disabled={busy === "dl"}
        className="mt-auto"
      >
        {busy === "dl" ? <Loader2 className="animate-spin" /> : <Download />} Download
      </Button>
    </div>
  );
}

function JobCard({ job, onDelete }: { job: ClipJob; onDelete: () => void }) {
  const active = ACTIVE.includes(job.status);
  return (
    <Bento>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-display text-base font-semibold text-foreground">
            {job.originalName || "Video"}
          </p>
          <p className="text-xs text-muted-foreground">
            {job.durationSec ? `${mmss(job.durationSec)} long · ` : ""}
            {ago(job.createdAt)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Tag
            tone={job.status === "done" ? "success" : job.status === "error" ? "error" : "orange"}
          >
            {active && <Loader2 className="size-3 animate-spin" aria-hidden />}
            {job.status === "done"
              ? `${job.clips.length} clips`
              : job.status === "error"
                ? "Failed"
                : job.stage}
          </Tag>
          <Button
            size="icon"
            variant="ghost"
            aria-label="Delete"
            onClick={onDelete}
            disabled={active}
          >
            <Trash2 />
          </Button>
        </div>
      </div>
      {job.status === "error" && (
        <ErrorNote error={new Error(job.error?.message || "Something went wrong.")} />
      )}
      {active && (
        <p className="text-sm text-muted-foreground">
          This can take a few minutes for longer videos. You can leave this page, it keeps running.
        </p>
      )}
      {job.status === "done" && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {job.clips.map((c) => (
            <ClipCard key={c.index} job={job} clip={c} />
          ))}
        </div>
      )}
    </Bento>
  );
}

function Clips() {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [opts, setOpts] = useState<ClipOptions>({
    count: 4,
    minSeconds: 15,
    maxSeconds: 45,
    aspect: "vertical",
  });
  const [pct, setPct] = useState(0);

  const jobs = useQuery({
    queryKey: ["clips"],
    queryFn: clipsApi.list,
    refetchInterval: (q) => (q.state.data?.some((j) => ACTIVE.includes(j.status)) ? 3000 : false),
  });
  const busy = !!jobs.data?.some((j) => ACTIVE.includes(j.status));

  const create = useMutation({
    mutationFn: () => clipsApi.create(file!, opts, setPct),
    onSuccess: () => {
      toast.success("Uploaded. Finding your best moments…");
      setFile(null);
      setPct(0);
      if (fileRef.current) fileRef.current.value = "";
      qc.invalidateQueries({ queryKey: ["clips"] });
    },
    onError: (e: Error) => {
      setPct(0);
      toast.error(e.message);
    },
  });
  const del = useMutation({
    mutationFn: clipsApi.remove,
    onSuccess: () => {
      toast("Removed");
      qc.invalidateQueries({ queryKey: ["clips"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const num =
    (k: keyof ClipOptions, min: number, max: number) => (e: ChangeEvent<HTMLInputElement>) =>
      setOpts((o) => ({ ...o, [k]: Math.min(max, Math.max(min, Number(e.target.value) || min)) }));
  const invalid = opts.maxSeconds <= opts.minSeconds;

  return (
    <>
      <PageHeader
        title="Clip maker"
        subtitle="Upload a long video. AI picks the best moments and cuts them into short clips for Reels and Shorts."
      />
      <Bento className="mb-6">
        <CardTitle
          icon={<Scissors />}
          title="New clips"
          hint="MP4, MOV or WebM. Keep your original file — the video is only used to make clips."
        />
        <form
          className="grid gap-4 md:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (file && !invalid) create.mutate();
          }}
        >
          <div className="space-y-1.5 md:col-span-2">
            <Label htmlFor="vid">Video file</Label>
            <label
              htmlFor="vid"
              className={cn(
                "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-6 text-center transition-colors",
                file
                  ? "border-primary bg-primary-soft/50"
                  : "border-border bg-muted/60 hover:border-primary/50 hover:bg-primary-soft/30",
              )}
            >
              <span className="flex size-10 items-center justify-center rounded-xl bg-card text-primary shadow-xs">
                <Film className="size-5" aria-hidden />
              </span>
              {file ? (
                <div>
                  <p className="text-sm font-semibold text-foreground">{file.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {mb(file.size)} · Click to replace
                  </p>
                </div>
              ) : (
                <div>
                  <p className="text-sm font-medium text-foreground">
                    Click to choose a video file
                  </p>
                  <p className="text-xs text-muted-foreground">MP4, MOV, or WebM</p>
                </div>
              )}
              <input
                id="vid"
                ref={fileRef}
                type="file"
                accept="video/*"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="sr-only"
              />
            </label>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cnt">Number of clips (1-8)</Label>
            <Input
              id="cnt"
              type="number"
              min={1}
              max={8}
              value={opts.count}
              onChange={num("count", 1, 8)}
              className="rounded-xl"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Format</Label>
            <div className="flex gap-2">
              {(["vertical", "original"] as const).map((a) => (
                <button
                  type="button"
                  key={a}
                  aria-pressed={opts.aspect === a}
                  onClick={() => setOpts((o) => ({ ...o, aspect: a }))}
                  className={cn(
                    "flex-1 rounded-xl border px-3 py-2 text-sm transition-colors",
                    opts.aspect === a
                      ? "border-primary bg-primary-soft font-semibold text-accent-foreground"
                      : "border-border bg-card text-foreground hover:bg-secondary",
                  )}
                >
                  {a === "vertical" ? "Vertical 9:16" : "Keep original"}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="min">Shortest clip (seconds)</Label>
            <Input
              id="min"
              type="number"
              min={8}
              max={60}
              value={opts.minSeconds}
              onChange={num("minSeconds", 8, 60)}
              className="rounded-xl"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="max">Longest clip (seconds)</Label>
            <Input
              id="max"
              type="number"
              min={15}
              max={90}
              value={opts.maxSeconds}
              onChange={num("maxSeconds", 15, 90)}
              className="rounded-xl"
            />
          </div>
          {invalid && (
            <div className="md:col-span-2">
              <ErrorNote error={new Error("Longest clip must be longer than the shortest.")} />
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3 md:col-span-2">
            <Button type="submit" size="lg" disabled={!file || invalid || create.isPending || busy}>
              {create.isPending ? <Loader2 className="animate-spin" /> : <Upload />}
              {create.isPending
                ? pct < 100
                  ? `Uploading ${pct}%`
                  : "Starting…"
                : busy
                  ? "Finish current video first"
                  : "Make clips"}
            </Button>
            {create.isPending && (
              <div className="h-2.5 w-44 overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
            )}
          </div>
        </form>
      </Bento>

      {jobs.isLoading ? (
        <Rows n={2} />
      ) : jobs.error ? (
        <ErrorNote error={jobs.error} />
      ) : !jobs.data?.length ? (
        <Empty
          title="No clips yet"
          body="Upload a video above and your clips will show up here, ready to download."
        />
      ) : (
        <div className="space-y-4">
          {jobs.data.map((j) => (
            <JobCard key={j.id} job={j} onDelete={() => del.mutate(j.id)} />
          ))}
        </div>
      )}
    </>
  );
}
