import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Bookmark,
  Compass,
  LayoutGrid,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Scissors,
  Settings,
  Sparkles,
  Zap,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { api, session } from "@/lib/api";
import { PLATFORMS, PLATFORM_META } from "@/lib/types";
import { useSession } from "@/hooks/use-session";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { PlatformIcon } from "./platform";
import { cn } from "@/lib/utils";

const PRIMARY_NAV = [
  { to: "/", label: "Dashboard", short: "Home", icon: LayoutGrid },
  { to: "/ideas", label: "Idea studio", short: "Ideas", icon: Sparkles },
  { to: "/clips", label: "Clip maker", short: "Clips", icon: Scissors },
  { to: "/saved", label: "Saved ideas", short: "Saved", icon: Bookmark },
  { to: "/insights", label: "Insights", short: "Insights", icon: Compass },
] as const;

const SIDEBAR_NAV = [
  ...PRIMARY_NAV,
  { to: "/settings", label: "Settings", short: "Settings", icon: Settings },
] as const;

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="relative inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs">
        <Zap className="size-4.5 fill-current" aria-hidden />
      </span>
      {!compact && (
        <span className="font-display text-[17px] font-bold tracking-tight text-foreground">
          Creator<span className="text-primary">Coach</span>
        </span>
      )}
    </span>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { ready, signedIn, sample } = useSession();
  const loc = useLocation();
  const nav = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const me = useQuery({ queryKey: ["me"], queryFn: api.me, enabled: ready && signedIn });
  const conns = useQuery({
    queryKey: ["connections"],
    queryFn: api.connections,
    enabled: ready && signedIn,
  });

  useEffect(() => {
    if (ready && !signedIn) nav({ to: "/login" });
  }, [ready, signedIn, nav]);

  useEffect(() => {
    setMobileOpen(false);
  }, [loc.pathname]);

  if (!ready || !signedIn) return <div className="min-h-screen bg-muted" />;

  const active = (to: string) => (to === "/" ? loc.pathname === "/" : loc.pathname.startsWith(to));
  const item =
    "flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] transition-colors duration-150 min-h-[42px]";
  const user = me.data;

  const platformLinks = (compactMode = false) =>
    PLATFORMS.map((p) => {
      const c = conns.data?.find((x) => x.platform === p);
      const isCurrent = loc.pathname === `/platform/${p}`;
      return (
        <Link
          key={p}
          to="/platform/$platform"
          params={{ platform: p }}
          title={compactMode ? PLATFORM_META[p].label : undefined}
          className={cn(
            item,
            "py-2",
            compactMode && "justify-center px-2",
            isCurrent
              ? "bg-primary-soft font-semibold text-accent-foreground"
              : "text-muted-foreground hover:bg-secondary hover:text-foreground",
          )}
        >
          <PlatformIcon
            platform={p}
            className={cn("size-4 shrink-0", isCurrent && "text-primary")}
          />
          {!compactMode && <span className="flex-1 truncate">{PLATFORM_META[p].label}</span>}
          {!compactMode && (
            <span
              className={cn(
                "size-2 rounded-full",
                c?.connected ? (c.mode === "real" ? "bg-success" : "bg-warning") : "bg-stone-300",
              )}
              aria-label={c?.connected ? `${c.mode} connected` : "not connected"}
            />
          )}
        </Link>
      );
    });

  return (
    <div
      className={cn(
        "min-h-screen bg-muted lg:grid",
        collapsed ? "lg:grid-cols-[76px_1fr]" : "lg:grid-cols-[260px_1fr]",
      )}
    >
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-border bg-sidebar px-3.5 py-5 lg:flex">
        <div
          className={cn(
            "flex items-center",
            collapsed ? "justify-center" : "justify-between px-1.5",
          )}
        >
          <Link to="/" aria-label="CreatorCoach Home">
            <Logo compact={collapsed} />
          </Link>
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <PanelLeftClose className="size-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            aria-label="Expand sidebar"
            className="mx-auto mt-3 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <PanelLeftOpen className="size-4" />
          </button>
        )}

        <nav className="mt-7 space-y-1" aria-label="Main">
          {SIDEBAR_NAV.map(({ to, label, icon: I }) => {
            const isAct = active(to);
            return (
              <Link
                key={to}
                to={to}
                title={collapsed ? label : undefined}
                className={cn(
                  item,
                  collapsed && "justify-center px-2",
                  isAct
                    ? "bg-primary-soft font-semibold text-accent-foreground"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                )}
              >
                <I className={cn("size-[18px] shrink-0", isAct && "text-primary")} aria-hidden />
                {!collapsed && <span>{label}</span>}
              </Link>
            );
          })}
        </nav>

        {!collapsed ? (
          <p className="mt-7 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Platforms
          </p>
        ) : (
          <div className="my-5 border-t border-border" />
        )}

        <nav className={cn("space-y-1", !collapsed && "mt-2")} aria-label="Platforms">
          {platformLinks(collapsed)}
        </nav>

        <div
          className={cn(
            "mt-auto rounded-2xl border border-border bg-muted/70 p-2.5",
            collapsed && "p-1.5",
          )}
        >
          <div className={cn("flex items-center gap-2.5", collapsed && "justify-center")}>
            {user?.picture ? (
              <img
                src={user.picture}
                alt=""
                className="size-9 shrink-0 rounded-full object-cover"
              />
            ) : (
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft font-display text-sm font-bold text-primary">
                {user?.name?.[0] ?? "C"}
              </span>
            )}
            {!collapsed && (
              <>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {user?.name ?? "Loading…"}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {sample ? "Sample workspace" : user?.email}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Sign out"
                  title="Sign out"
                  onClick={() => {
                    session.signOut();
                    window.location.href = "/login";
                  }}
                  className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
                >
                  <LogOut className="size-4" />
                </button>
              </>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="min-w-0 flex flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-card/95 px-4 py-3 backdrop-blur-sm lg:hidden">
          <Link to="/" aria-label="CreatorCoach Home">
            <Logo />
          </Link>
          <div className="flex items-center gap-1.5">
            <Link
              to="/settings"
              aria-label="Settings"
              className={cn(
                "inline-flex size-10 items-center justify-center rounded-xl transition-colors",
                active("/settings")
                  ? "bg-primary-soft text-primary"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground",
              )}
            >
              <Settings className="size-5" />
            </Link>
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <button
                  type="button"
                  aria-label="Open menu"
                  className="inline-flex size-10 items-center justify-center rounded-xl border border-border bg-card text-foreground hover:bg-secondary"
                >
                  <Menu className="size-5" />
                </button>
              </SheetTrigger>
              <SheetContent side="right" className="flex w-[290px] flex-col p-5">
                <SheetHeader className="text-left">
                  <SheetTitle>
                    <Logo />
                  </SheetTitle>
                </SheetHeader>
                <div className="mt-6 flex-1 space-y-6 overflow-y-auto">
                  <div>
                    <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Workspace
                    </p>
                    <nav className="space-y-1" aria-label="Mobile menu">
                      {SIDEBAR_NAV.map(({ to, label, icon: I }) => {
                        const isAct = active(to);
                        return (
                          <Link
                            key={to}
                            to={to}
                            className={cn(
                              item,
                              isAct
                                ? "bg-primary-soft font-semibold text-accent-foreground"
                                : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                            )}
                          >
                            <I className={cn("size-[18px]", isAct && "text-primary")} aria-hidden />
                            {label}
                          </Link>
                        );
                      })}
                    </nav>
                  </div>
                  <div>
                    <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Platforms
                    </p>
                    <nav className="space-y-1" aria-label="Mobile platforms">
                      {platformLinks(false)}
                    </nav>
                  </div>
                </div>
                <div className="mt-4 rounded-2xl border border-border bg-muted p-3">
                  <div className="flex items-center gap-3">
                    {user?.picture ? (
                      <img src={user.picture} alt="" className="size-9 rounded-full object-cover" />
                    ) : (
                      <span className="flex size-9 items-center justify-center rounded-full bg-primary-soft font-display text-sm font-bold text-primary">
                        {user?.name?.[0] ?? "C"}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{user?.name ?? "Loading…"}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {sample ? "Sample workspace" : user?.email}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="Sign out"
                      onClick={() => {
                        session.signOut();
                        window.location.href = "/login";
                      }}
                      className="rounded-lg p-2 text-muted-foreground hover:bg-card hover:text-foreground"
                    >
                      <LogOut className="size-4" />
                    </button>
                  </div>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </header>

        {sample && (
          <div className="border-b border-primary-light bg-primary-soft px-4 py-2 text-center text-sm text-foreground">
            Exploring sample workspace — demo data only.{" "}
            <Link
              to="/settings"
              className="font-semibold text-accent-foreground underline underline-offset-2 hover:text-primary"
            >
              Connect your backend
            </Link>
          </div>
        )}

        <main
          key={loc.pathname}
          className="mx-auto w-full max-w-[1200px] flex-1 px-4 pb-24 pt-6 sm:px-8 lg:pb-12 lg:pt-8"
        >
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation (5 primary items) */}
      <nav
        aria-label="Mobile"
        className="fixed inset-x-3 bottom-3 z-40 grid grid-cols-5 rounded-2xl border border-border bg-card/95 p-1.5 shadow-[var(--shadow-lift)] backdrop-blur-sm lg:hidden"
      >
        {PRIMARY_NAV.map(({ to, short, icon: I }) => {
          const isAct = active(to);
          return (
            <Link
              key={to}
              to={to}
              className={cn(
                "flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] transition-colors",
                isAct
                  ? "bg-primary-soft font-semibold text-accent-foreground"
                  : "text-muted-foreground",
              )}
            >
              <I className={cn("size-5", isAct && "text-primary")} aria-hidden />
              <span>{short}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
