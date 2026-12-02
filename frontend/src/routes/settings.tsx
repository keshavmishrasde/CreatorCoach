import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Globe, Languages, Plug, Target, Wand2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, session } from "@/lib/api";
import { OAUTH_PLATFORMS, PLATFORM_META, type Language, type Platform } from "@/lib/types";
import { Bento, CardTitle, DemoTag, ErrorNote, PageHeader, Rows, ago } from "@/components/cc/bits";
import { PlatformBadge } from "@/components/cc/platform";
import { useSession } from "@/hooks/use-session";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Creator Coach" },
      {
        name: "description",
        content: "Connect platforms, set your niche and choose your idea language.",
      },
      { property: "og:title", content: "Settings — Creator Coach" },
      {
        property: "og:description",
        content: "Connect platforms, set your niche and choose your idea language.",
      },
    ],
  }),
  component: Settings,
});

function TagInput({
  label,
  values,
  onChange,
  max,
}: {
  label: string;
  values: string[];
  onChange: (v: string[]) => void;
  max: number;
}) {
  const [v, setV] = useState("");
  const add = () => {
    const t = v.trim();
    if (t && !values.includes(t) && values.length < max) onChange([...values, t]);
    setV("");
  };
  return (
    <div className="space-y-2">
      <Label>
        {label}{" "}
        <span className="font-normal text-muted-foreground">
          ({values.length}/{max})
        </span>
      </Label>
      {values.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {values.map((x) => (
            <span
              key={x}
              className="flex items-center gap-1 rounded-lg border border-primary-light bg-primary-soft px-2.5 py-1 text-sm font-medium text-accent-foreground"
            >
              {x}
              <button
                type="button"
                aria-label={`Remove ${x}`}
                onClick={() => onChange(values.filter((y) => y !== x))}
                className="rounded p-0.5 hover:bg-primary-light/60"
              >
                <X className="size-3.5" />
              </button>
            </span>
          ))}
        </div>
      )}
      <Input
        value={v}
        onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add();
          }
        }}
        onBlur={add}
        placeholder="Type and press Enter"
        className="rounded-xl"
        disabled={values.length >= max}
      />
    </div>
  );
}

const CONNECT_ERRORS: Record<string, string> = {
  access_denied: "You cancelled the connection.",
  INSUFFICIENT_SCOPE:
    "Permission wasn't granted. Tick every box on the consent screen and try again.",
  INVALID_STATE: "That sign-in link expired. Please try connecting again.",
  OAUTH_FAILED: "The platform rejected the sign-in. Check your app credentials and redirect URI.",
  INSTAGRAM_NOT_CONFIGURED: "Instagram isn't set up on the server yet.",
  BAD_OAUTH_CALLBACK: "The platform returned an incomplete response. Try again.",
};

function Settings() {
  const qc = useQueryClient();
  const { sample } = useSession();
  const me = useQuery({ queryKey: ["me"], queryFn: api.me });
  const conns = useQuery({ queryKey: ["connections"], queryFn: api.connections });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["connections"] });
    qc.invalidateQueries({ queryKey: ["stats"] });
  };
  const connect = useMutation({
    mutationFn: async (p: Platform) =>
      OAUTH_PLATFORMS.includes(p)
        ? (window.location.href = await api.authUrl(p as "youtube" | "instagram"))
        : api.connectDemo(p),
    onSuccess: (_d, p) => {
      if (!OAUTH_PLATFORMS.includes(p)) {
        toast.success(`${PLATFORM_META[p].label} connected in demo mode`);
        refresh();
      }
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const disconnect = useMutation({
    mutationFn: api.disconnect,
    onSuccess: () => {
      toast("Disconnected");
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const [topics, setTopics] = useState<string[]>([]);
  const [keywords, setKeywords] = useState<string[]>([]);
  useEffect(() => {
    if (me.data) {
      setTopics(me.data.niche?.topics || []);
      setKeywords(me.data.niche?.keywords || []);
    }
  }, [me.data]);
  const saveNiche = useMutation({
    mutationFn: () =>
      api.setNiche({
        ...(topics.length ? { topics } : {}),
        ...(keywords.length ? { keywords } : {}),
      }),
    onSuccess: () => {
      toast.success("Niche saved");
      qc.invalidateQueries({ queryKey: ["me"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const detect = useMutation({
    mutationFn: api.detectNiche,
    onSuccess: (d) => {
      setTopics(d.niche?.topics || []);
      setKeywords(d.niche?.keywords || []);
      toast.success("Niche detected from your YouTube videos");
      qc.invalidateQueries({ queryKey: ["me"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const lang = useMutation({
    mutationFn: api.setLanguage,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["me"] }),
  });

  // Backend OAuth callback returns here: /settings?connected=youtube or ?error=CODE
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const ok = q.get("connected");
    const err = q.get("error");
    if (!ok && !err) return;
    if (ok) {
      toast.success(`${ok} connected`);
      refresh();
    } else toast.error(CONNECT_ERRORS[err!] || `Connect failed: ${err}`);
    window.history.replaceState({}, "", "/settings");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [apiUrl, setApiUrl] = useState("");
  useEffect(() => setApiUrl(session.apiUrl()), []);

  return (
    <>
      <PageHeader title="Settings" subtitle="Your platforms, niche and how ideas are written." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Bento className="lg:col-span-2">
          <CardTitle
            icon={<Plug />}
            title="Platforms"
            hint="YouTube and Instagram connect to your real account. X and LinkedIn run in demo mode for now."
          />
          {conns.isLoading ? (
            <Rows n={2} />
          ) : conns.error ? (
            <ErrorNote error={conns.error} />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {conns.data!.map((c) => (
                <div
                  key={c.platform}
                  className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4"
                >
                  <PlatformBadge platform={c.platform} />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 font-semibold text-foreground">
                      {PLATFORM_META[c.platform].label}
                      {c.connected && <DemoTag mode={c.mode} />}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {c.connected
                        ? c.lastSyncedAt
                          ? `Synced ${ago(c.lastSyncedAt)}`
                          : "Connected"
                        : OAUTH_PLATFORMS.includes(c.platform)
                          ? "Sign in to connect your account"
                          : "Try it with demo data"}
                    </p>
                  </div>
                  {c.connected ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => disconnect.mutate(c.platform)}
                      disabled={disconnect.isPending}
                    >
                      Disconnect
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      onClick={() => connect.mutate(c.platform)}
                      disabled={connect.isPending}
                    >
                      {OAUTH_PLATFORMS.includes(c.platform) ? "Connect" : "Use demo"}
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Bento>

        <Bento delay={60}>
          <CardTitle
            icon={<Target />}
            title="Your niche"
            hint="Helps us pick trends and fresh ideas that fit you."
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => detect.mutate()}
                disabled={detect.isPending}
              >
                <Wand2 />
                {detect.isPending ? "Detecting…" : "Detect from YouTube"}
              </Button>
            }
          />
          <div className="space-y-4">
            <TagInput label="Topics" values={topics} onChange={setTopics} max={5} />
            <TagInput label="Keywords" values={keywords} onChange={setKeywords} max={10} />
            <Button
              onClick={() => saveNiche.mutate()}
              disabled={saveNiche.isPending || (!topics.length && !keywords.length)}
            >
              Save niche
            </Button>
          </div>
        </Bento>

        <div className="space-y-4">
          <Bento delay={120}>
            <CardTitle
              icon={<Languages />}
              title="Idea language"
              hint="The language your ideas and insights are written in."
            />
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Language">
              {(["english", "hindi", "hinglish"] as Language[]).map((l) => {
                const selected = (me.data?.language || "english") === l;
                return (
                  <button
                    key={l}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => lang.mutate(l)}
                    className={cn(
                      "rounded-xl border py-3 text-sm capitalize transition-colors",
                      selected
                        ? "border-primary bg-primary-soft font-semibold text-accent-foreground"
                        : "border-border bg-card text-foreground hover:bg-secondary",
                    )}
                  >
                    {l}
                  </button>
                );
              })}
            </div>
          </Bento>

          <Bento delay={180}>
            <CardTitle
              icon={<Globe />}
              title="Backend address"
              hint="Where your Creator Coach server runs."
            />
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                session.setApiUrl(apiUrl);
                if (sample) {
                  window.location.href = session.googleLoginUrl();
                } else {
                  toast.success("Saved");
                  qc.invalidateQueries();
                }
              }}
            >
              <Input
                type="url"
                required
                value={apiUrl}
                onChange={(e) => setApiUrl(e.target.value)}
                placeholder="https://your-backend.example.com"
                className="rounded-xl"
              />
              <Button type="submit">{sample ? "Sign in" : "Save"}</Button>
            </form>
          </Bento>
        </div>
      </div>
    </>
  );
}
