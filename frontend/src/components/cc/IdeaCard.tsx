import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  BookmarkPlus,
  ChevronDown,
  Copy,
  FileDown,
  Flame,
  Loader2,
  MessageSquareQuote,
  ScrollText,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { copyText, downloadText, ideaToMarkdown, scriptToMarkdown } from "@/lib/export";
import type { Idea, ScriptLength, ScriptResult } from "@/lib/types";
import { Meter, Tag } from "./bits";
import { PlatformBadge } from "./platform";
import { cn } from "@/lib/utils";

// Evidence strength comes from what the backend actually returned: comment proof and/or a trend link.
export function evidenceOf(i: Idea): { label: string; level: number } {
  const c = !!i.scoreReason?.trim();
  const t = !!i.trendReason?.trim();
  if (c && t) return { label: "Strong — comments + trend", level: 3 };
  if (c) return { label: "Good — backed by comments", level: 2 };
  if (t) return { label: "Light — trend only", level: 1 };
  return { label: "Not enough evidence", level: 0 };
}

const LENGTHS: { k: ScriptLength; label: string }[] = [
  { k: "short", label: "Short / Reel (~1 min)" },
  { k: "medium", label: "Medium (~3 min)" },
  { k: "long", label: "Long (~8 min)" },
];

function ScriptDialog({
  idea,
  script,
  setScript,
}: {
  idea: Idea;
  script: ScriptResult | null;
  setScript: (s: ScriptResult) => void;
}) {
  const [length, setLength] = useState<ScriptLength>("short");
  const gen = useMutation({
    mutationFn: () =>
      api.expandScript({
        title: idea.title,
        scriptOutline: idea.scriptOutline,
        thumbnailConcept: idea.thumbnailConcept,
        platform: idea.platform,
        length,
      }),
    onSuccess: setScript,
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">
          <ScrollText /> {script ? "View script" : "Write full script"}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="pr-6 leading-snug">{idea.title}</DialogTitle>
          <DialogDescription>
            AI writes a ready-to-record script from this idea. Edit it to sound like you.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-center gap-2">
          {LENGTHS.map(({ k, label }) => (
            <button
              key={k}
              type="button"
              aria-pressed={length === k}
              onClick={() => setLength(k)}
              className={cn(
                "rounded-xl border px-3 py-2 text-sm transition-colors",
                length === k
                  ? "border-primary bg-primary-soft font-semibold text-accent-foreground"
                  : "border-border bg-card text-foreground hover:bg-secondary",
              )}
            >
              {label}
            </button>
          ))}
          <Button onClick={() => gen.mutate()} disabled={gen.isPending} className="ml-auto">
            {gen.isPending ? <Loader2 className="animate-spin" /> : <ScrollText />}
            {gen.isPending ? "Writing…" : script ? "Rewrite" : "Generate"}
          </Button>
        </div>
        {script && (
          <div className="space-y-3 text-sm">
            <div className="rounded-xl border border-primary-light bg-primary-soft p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-accent-foreground">
                Hook{script.estimatedSeconds ? ` · ~${script.estimatedSeconds}s total` : ""}
              </p>
              <p className="mt-1 font-medium text-foreground">{script.hook}</p>
            </div>
            {script.sections.map((s, n) => (
              <div key={n} className="rounded-xl border border-border bg-card p-3.5">
                <p className="font-semibold text-foreground">
                  {n + 1}. {s.heading}
                </p>
                <p className="mt-1 whitespace-pre-line text-foreground/90">{s.voiceover}</p>
                {s.onScreen && (
                  <p className="mt-2 text-xs text-muted-foreground">On screen: {s.onScreen}</p>
                )}
              </div>
            ))}
            {script.cta && (
              <div className="rounded-xl border border-border bg-muted p-3.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Call to action
                </p>
                <p className="mt-1 text-foreground">{script.cta}</p>
              </div>
            )}
            <div className="flex gap-2 pt-1">
              <Button
                variant="outline"
                size="sm"
                onClick={async () =>
                  toast(
                    (await copyText(scriptToMarkdown(script))) ? "Script copied" : "Couldn't copy",
                  )
                }
              >
                <Copy /> Copy script
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function IdeaCard({
  idea,
  onSave,
  saving,
  footer,
  compact,
}: {
  idea: Idea;
  onSave?: () => void;
  saving?: boolean;
  footer?: React.ReactNode;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [script, setScript] = useState<ScriptResult | null>(null);
  const ev = evidenceOf(idea);
  const md = () => ideaToMarkdown(idea, script);

  return (
    <article className="cc-card cc-card-hover flex flex-col p-5">
      <div className="flex items-start gap-3">
        {idea.platform && <PlatformBadge platform={idea.platform} size="sm" />}
        <h3 className="flex-1 text-[16px] font-semibold leading-snug text-foreground">
          {idea.title}
        </h3>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4">
        <Meter label="Opportunity" value={idea.score ?? 0} tone="orange" />
        <div>
          <p className="mb-1.5 text-xs text-muted-foreground">Evidence</p>
          <div className="flex items-center gap-1.5" aria-label={`Evidence: ${ev.label}`}>
            {[1, 2, 3].map((n) => (
              <span
                key={n}
                className={cn(
                  "h-2 flex-1 rounded-full",
                  n <= ev.level ? "bg-primary" : "bg-secondary",
                )}
              />
            ))}
          </div>
          <p className="mt-1 text-xs font-medium text-foreground">{ev.label.split(" — ")[0]}</p>
        </div>
      </div>

      {idea.scoreReason && (
        <div className="mt-4 flex gap-2.5 rounded-xl border border-border/80 bg-muted p-3 text-sm">
          <MessageSquareQuote className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <p className="text-foreground/90">
            <span className="font-semibold text-foreground">Audience need: </span>
            {idea.scoreReason}
          </p>
        </div>
      )}

      {idea.trendReason && (
        <p className="mt-2.5 flex gap-2 text-sm text-muted-foreground">
          <TrendingUp className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <span>{idea.trendReason}</span>
        </p>
      )}

      {!compact && (
        <>
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            className="mt-4 flex items-center gap-1.5 self-start text-sm font-medium text-accent-foreground transition-colors hover:text-primary"
          >
            Script, titles & thumbnail
            <ChevronDown
              className={cn("size-4 transition-transform duration-150", open && "rotate-180")}
            />
          </button>
          {open && (
            <div className="fade-up mt-3 space-y-4 border-t border-border pt-3 text-sm">
              {idea.scriptOutline && (
                <div>
                  <p className="mb-1 font-semibold text-foreground">Script outline</p>
                  <p className="whitespace-pre-line text-muted-foreground">{idea.scriptOutline}</p>
                </div>
              )}
              {!!idea.titleVariants?.length && (
                <div>
                  <p className="mb-1.5 font-semibold text-foreground">Title options</p>
                  <ul className="space-y-1.5">
                    {idea.titleVariants.map((t) => (
                      <li
                        key={t}
                        className="rounded-xl border border-border bg-muted/60 px-3 py-2 text-foreground"
                      >
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {idea.thumbnailConcept && (
                <div>
                  <p className="mb-1 font-semibold text-foreground">Thumbnail concept</p>
                  <p className="text-muted-foreground">{idea.thumbnailConcept}</p>
                  {!!idea.thumbnailTextVariants?.length && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {idea.thumbnailTextVariants.map((t) => (
                        <Tag key={t} tone="orange">
                          {t}
                        </Tag>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
        {onSave && (
          <Button onClick={onSave} disabled={saving}>
            <BookmarkPlus /> Save idea
          </Button>
        )}
        {!compact && <ScriptDialog idea={idea} script={script} setScript={setScript} />}
        <Button
          variant="ghost"
          size="icon"
          aria-label="Copy idea"
          title="Copy idea"
          onClick={async () => toast((await copyText(md())) ? "Idea copied" : "Couldn't copy")}
        >
          <Copy />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Download idea as Markdown"
          title="Download as .md"
          onClick={() => downloadText(idea.title, md())}
        >
          <FileDown />
        </Button>
        {(idea.score ?? 0) >= 8 && (
          <Tag tone="orange">
            <Flame className="size-3" /> Top pick
          </Tag>
        )}
        {footer}
      </div>
    </article>
  );
}
