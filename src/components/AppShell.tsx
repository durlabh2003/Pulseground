import { Link, useRouterState } from "@tanstack/react-router";
import {
  Activity,
  Bell,
  Command,
  FileText,
  Gauge,
  LayoutDashboard,
  LogOut,
  Search,
  Settings,
  Sparkles,
  Target,
} from "lucide-react";
import type { ReactNode } from "react";
import { ThemeToggle } from "./ThemeToggle";
import { toast } from "sonner";

const nav = [
  { to: "/", label: "Overview", icon: LayoutDashboard, exact: true },
  { to: "/alerts", label: "Change feed", icon: Activity },
  { to: "/competitors", label: "Competitors", icon: Target },
  { to: "/self-analysis", label: "Self-analysis", icon: Sparkles },
  { to: "/reports", label: "Reports", icon: FileText },
  { to: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="flex min-h-screen">
        {/* Sidebar */}
        <aside className="hidden md:flex w-64 flex-col border-r border-border bg-sidebar sticky top-0 h-screen">
          <div className="px-5 py-5 border-b border-sidebar-border">
            <Link to="/" className="flex items-center gap-2.5 group">
              <div className="relative h-8 w-8 rounded-md bg-primary flex items-center justify-center shadow-[0_0_24px_-6px_var(--color-primary)]">
                <Gauge className="h-4 w-4 text-primary-foreground" strokeWidth={2.5} />
              </div>
              <div className="leading-tight">
                <div className="font-display font-semibold text-sm tracking-tight">
                  Pulseground
                </div>
                <div className="text-[10px] text-mono text-muted-foreground tracking-widest uppercase">
                  Intel · v0.1
                </div>
              </div>
            </Link>
          </div>

          <nav className="flex-1 px-3 py-4 space-y-0.5">
            <div className="eyebrow px-3 pb-2">Workspace</div>
            {nav.map((item) => {
              const active = item.exact
                ? pathname === item.to
                : pathname.startsWith(item.to);
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors ${
                    active
                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                      : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
                  }`}
                >
                  <Icon className="h-4 w-4" strokeWidth={2} />
                  <span>{item.label}</span>
                  {active && (
                    <span className="ml-auto h-1.5 w-1.5 rounded-full bg-primary" />
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="p-4 border-t border-sidebar-border">
            <div className="rounded-lg bg-surface-elevated p-3 space-y-2">
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-positive animate-pulse" />
                <span className="text-[11px] text-mono uppercase tracking-wider text-muted-foreground">
                  Crawler live
                </span>
              </div>
              <div className="text-xs text-muted-foreground leading-relaxed">
                Next tier-1 sweep in <span className="text-mono text-foreground">02h 14m</span>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <div className="h-7 w-7 rounded-full bg-gradient-to-br from-primary to-chart-4 text-primary-foreground flex items-center justify-center text-[11px] font-semibold">
                  U
                </div>
                <div className="text-xs">
                  <div className="font-medium">Active Member</div>
                  <div className="text-muted-foreground text-[11px]">Workspace</div>
                </div>
              </div>
              <button
                onClick={() => {
                  const isSecure = window.location.protocol === "https:";
                  document.cookie = `sb-access-token=; path=/; max-age=0; SameSite=Lax;${isSecure ? " Secure;" : ""}`;
                  toast.success("Logged out successfully");
                  window.location.href = "/login";
                }}
                className="h-7 w-7 rounded-md border border-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-surface-elevated transition-colors cursor-pointer"
                title="Log out"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </aside>

        {/* Main */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Topbar */}
          <header className="sticky top-0 z-20 h-14 border-b border-border bg-background/85 backdrop-blur flex items-center gap-3 px-5">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="text-mono uppercase tracking-widest">
                {pathname === "/" ? "Overview" : pathname.replace("/", "").split("/")[0]}
              </span>
              <span className="h-1 w-1 rounded-full bg-border" />
              <span className="text-mono">Mon · 06 Jul · 14:22 IST</span>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <div className="hidden sm:flex items-center gap-2 h-9 px-3 rounded-md bg-surface border border-border text-xs text-muted-foreground w-64">
                <Search className="h-3.5 w-3.5" />
                <span>Search competitors, changes…</span>
                <span className="ml-auto flex items-center gap-1 text-mono text-[10px]">
                  <Command className="h-3 w-3" />K
                </span>
              </div>
              <ThemeToggle />
              <button className="relative h-9 w-9 rounded-md bg-surface border border-border flex items-center justify-center hover:bg-surface-elevated transition-colors">
                <Bell className="h-4 w-4" />
                <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-high" />
              </button>
            </div>
          </header>

          <main className="flex-1 min-w-0">{children}</main>
        </div>
      </div>
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="px-5 md:px-8 pt-8 pb-6 border-b border-border">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          {eyebrow && <div className="eyebrow mb-2">{eyebrow}</div>}
          <h1 className="font-display text-3xl md:text-4xl font-semibold tracking-tight">
            {title}
          </h1>
          {description && (
            <p className="mt-2 text-sm text-muted-foreground max-w-2xl">
              {description}
            </p>
          )}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}
