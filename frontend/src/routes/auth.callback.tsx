import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { session } from "@/lib/api";

export const Route = createFileRoute("/auth/callback")({
  head: () => ({
    meta: [{ title: "Signing you in — Creator Coach" }, { name: "robots", content: "noindex" }],
  }),
  component: Callback,
});

function Callback() {
  const [err, setErr] = useState("");
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const token = p.get("token");
    if (token) {
      session.setToken(token);
      window.location.replace("/");
    } else {
      setErr(p.get("error") || "Sign-in didn't finish.");
    }
  }, []);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-muted px-6 text-center">
      <div className="cc-card max-w-sm p-8">
        {err ? (
          <>
            <p className="font-display text-lg font-bold text-foreground">
              We couldn't sign you in
            </p>
            <p className="mt-2 text-sm text-muted-foreground">{err}</p>
            <a
              href="/login"
              className="mt-5 inline-flex h-10 items-center justify-center rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
            >
              Try again
            </a>
          </>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="size-6 animate-spin text-primary" aria-hidden />
            <p className="text-sm font-medium text-muted-foreground">Signing you in…</p>
          </div>
        )}
      </div>
    </div>
  );
}
