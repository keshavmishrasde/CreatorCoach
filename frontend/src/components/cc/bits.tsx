import type { ReactNode } from "react";
import { AlertCircle, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

export const fmt = (n?: number) =>
  n == null
    ? "—"
    : new Intl.NumberFormat("en", {
        notation: n >= 10000 ? "compact" : "standard",
        maximumFractionDigits: 1,
      }).format(n);

export const ago = (d?: string | null) => {
  if (!d) return "";
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 0) return new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  for (const [u, n] of [
    ["y", 31536000],
    ["mo", 2592000],
    ["d", 86400],
    ["h", 3600],
    ["m", 60],
  ] as const) {
    if (s >= n) return `${Math.floor(s / n)}${u} ago`;
  }
  return "just now";
};

export function Bento({
  className,
  children,
  hover,
  delay = 0,
}: {
  className?: string;
  children: ReactNode;
  hover?: boolean;
  delay?: number;
}) {
  return (
    <section
      className={cn("cc-card fade-up p-5 sm:p-6", hover && "cc-card-hover", className)}
      style={delay ? { animationDelay: `${delay}ms` } : undefined}
    >
      {children}
    </section>
  );
}

export function CardTitle({
  icon,
  title,
  hint,
  action,
}: {
  icon?: ReactNode;
  title: string;
  hint?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="flex items-start gap-2.5 min-w-0">
        {icon && (
          <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary [&_svg]:size-4">
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <h2 className="text-[16px] font-semibold tracking-tight text-foreground">{title}</h2>
          {hint && <p className="mt-0.5 text-sm text-muted-foreground">{hint}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <header className="fade-up mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-[28px]">
          {title}
        </h1>
        {subtitle && <p className="mt-1 max-w-2xl text-[15px] text-muted-foreground">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

type TagTone =
  | "neutral"
  | "orange"
  | "success"
  | "warning"
  | "error"
  | "sage"
  | "lavender"
  | "peach"
  | "butter"
  | "coral";

export function Tag({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: TagTone;
  className?: string;
}) {
  const styles: Record<TagTone, string> = {
    neutral: "bg-secondary text-muted-foreground border-transparent",
    orange: "bg-primary-soft text-accent-foreground border-primary-light",
    success: "bg-success-soft text-success border-green-200",
    warning: "bg-warning-soft text-amber-800 border-amber-200",
    error: "bg-error-soft text-destructive border-red-200",
    // Backward-compatible aliases mapped to the new design system
    sage: "bg-success-soft text-success border-green-200",
    lavender: "bg-primary-soft text-accent-foreground border-primary-light",
    peach: "bg-primary-soft text-accent-foreground border-primary-light",
    butter: "bg-warning-soft text-amber-800 border-amber-200",
    coral: "bg-error-soft text-destructive border-red-200",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        styles[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function DemoTag({ mode }: { mode?: string | null }) {
  if (mode === "real") return <Tag tone="success">Live data</Tag>;
  return <Tag tone="orange">Demo data</Tag>;
}

export function Empty({
  title,
  body,
  action,
  className,
}: {
  title: string;
  body: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center rounded-xl border border-dashed border-border bg-muted/60 px-6 py-10 text-center",
        className,
      )}
    >
      <span className="mb-3.5 inline-flex size-12 items-center justify-center rounded-2xl border border-primary-light bg-primary-soft text-primary">
        <Sparkles className="size-5" aria-hidden />
      </span>
      <p className="font-display text-base font-semibold text-foreground">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorNote({ error }: { error: unknown }) {
  const msg = error instanceof Error ? error.message : "Something went wrong.";
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-error-soft px-4 py-3 text-sm text-destructive"
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{msg}</span>
    </div>
  );
}

export function Rows({ n = 3 }: { n?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: n }).map((_, i) => (
        <Skeleton key={i} className="h-14 rounded-xl bg-secondary" />
      ))}
    </div>
  );
}

export function Meter({
  value,
  max = 10,
  label,
  tone = "orange",
}: {
  value: number;
  max?: number;
  label: string;
  tone?: "orange" | "sage" | "lavender" | "peach";
}) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));
  const bg = tone === "sage" ? "bg-success" : "bg-primary";
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-xs text-muted-foreground">
        <span>{label}</span>
        <span className="num font-semibold text-foreground">
          {value}/{max}
        </span>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-secondary"
        role="meter"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
      >
        <div className={cn("grow-x h-full rounded-full", bg)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
