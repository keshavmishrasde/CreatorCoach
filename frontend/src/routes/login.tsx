import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, MessageCircle, Sparkles, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { session } from "@/lib/api";
import { Logo } from "@/components/cc/AppShell";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in — Creator Coach" },
      {
        name: "description",
        content: "Sign in to turn your audience comments into content ideas.",
      },
      { property: "og:title", content: "Sign in — Creator Coach" },
      {
        property: "og:description",
        content: "Sign in to turn your audience comments into content ideas.",
      },
    ],
  }),
  component: Login,
});

function Login() {
  const nav = useNavigate();
  const [api, setApi] = useState("");
  useEffect(() => {
    if (session.signedIn()) nav({ to: "/" });
    setApi(session.apiUrl());
  }, [nav]);

  const google = () => {
    session.setApiUrl(api);
    window.location.href = session.googleLoginUrl();
  };
  const sample = () => {
    session.startSample();
    window.location.href = "/";
  };

  return (
    <div className="grid min-h-screen bg-card lg:grid-cols-2">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <div className="fade-up my-auto w-full max-w-md py-12">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary-light bg-primary-soft px-3 py-1 text-xs font-semibold text-accent-foreground">
            <Sparkles className="size-3.5 text-primary" aria-hidden />
            AI Content Studio
          </span>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-foreground sm:text-[34px]">
            Your audience is already telling you what to make next.
          </h1>
          <p className="mt-3 text-[15px] text-muted-foreground">
            CreatorCoach reads your comments, spots patterns, and turns them into video ideas and
            scripts you can film this week.
          </p>
          <form
            className="mt-8 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              google();
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="api">Backend address</Label>
              <Input
                id="api"
                required
                type="url"
                value={api}
                onChange={(e) => setApi(e.target.value)}
                placeholder="https://your-backend.example.com"
                className="h-11 rounded-xl bg-card"
              />
              <p className="text-xs text-muted-foreground">
                Where your CreatorCoach server is running, e.g. http://localhost:5000
              </p>
            </div>
            <Button type="submit" size="lg" className="w-full">
              Continue with Google <ArrowRight />
            </Button>
          </form>
          <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            or
            <span className="h-px flex-1 bg-border" />
          </div>
          <Button variant="outline" size="lg" className="w-full" onClick={sample}>
            Explore a sample workspace
          </Button>
        </div>
      </div>

      <div className="relative hidden overflow-hidden border-l border-border bg-primary-soft lg:flex lg:items-center lg:justify-center">
        <div
          className="absolute -right-20 -top-20 size-80 rounded-full bg-primary-light/70"
          aria-hidden
        />
        <div
          className="absolute -bottom-24 left-8 size-72 rounded-full bg-primary-light/50"
          aria-hidden
        />
        <div className="relative w-[400px] space-y-4 px-4">
          {[
            {
              i: MessageCircle,
              t: "“Can you cover how to grow from 0 to 1k?”",
              s: "27 people liked this question",
              d: 0,
            },
            {
              i: TrendingUp,
              t: "Build-in-public posts are trending",
              s: "Matches what your audience asks for",
              d: 100,
            },
            {
              i: Sparkles,
              t: "0 → 1k followers: what actually worked",
              s: "Opportunity 8/10 · backed by comments",
              d: 200,
            },
          ].map(({ i: I, t, s, d }, k) => (
            <div
              key={k}
              className="cc-card fade-up flex items-start gap-3.5 p-4"
              style={{ animationDelay: `${d}ms`, marginLeft: k * 20 }}
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary-light bg-primary-soft text-primary">
                <I className="size-5" aria-hidden />
              </span>
              <div>
                <p className="font-semibold leading-snug text-foreground">{t}</p>
                <p className="mt-0.5 text-sm text-muted-foreground">{s}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
