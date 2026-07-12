import { createFileRoute } from "@tanstack/react-router";
import { AppShell, PageHeader } from "@/components/AppShell";
import { CompetitorAvatar } from "@/components/intel";
import { getWatchlist, addCompetitor, toggleCompetitorMonitoring, deleteCompetitor } from "@/lib/server-actions";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Pause, Play, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/settings")({
  component: Settings,
});

function Settings() {
  const queryClient = useQueryClient();

  const { data: watchlistData, isLoading } = useQuery({
    queryKey: ["watchlist"],
    queryFn: () => getWatchlist(),
  });

  const addMutation = useMutation({
    mutationFn: (domain: string) => addCompetitor(domain),
    onMutate: () => {
      toast.info("Setting up competitor & running baseline pass...");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["watchlist"] });
      toast.success("Competitor added successfully!");
    },
    onError: () => {
      toast.error("Failed to add competitor.");
    }
  });

  const toggleMutation = useMutation({
    mutationFn: (data: { id: string; active: boolean }) => toggleCompetitorMonitoring(data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["watchlist"] });
      toast.success(variables.active ? "Monitoring resumed." : "Monitoring paused.");
    },
    onError: () => {
      toast.error("Failed to toggle monitoring.");
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteCompetitor(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["watchlist"] });
      queryClient.invalidateQueries({ queryKey: ["alerts"] });
      toast.success("Competitor removed.");
    },
    onError: () => {
      toast.error("Failed to remove competitor.");
    }
  });

  const handleAdd = () => {
    const domain = prompt("Enter competitor domain (e.g. slite.com):");
    if (domain) {
      addMutation.mutate(domain);
    }
  };

  const handleDelete = (id: string, name: string) => {
    if (confirm(`Are you sure you want to remove ${name}? This deletes all history and alerts.`)) {
      deleteMutation.mutate(id);
    }
  };

  if (isLoading) {
    return (
      <AppShell>
        <div className="flex h-[calc(100vh-8rem)] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </AppShell>
    );
  }

  const competitors = watchlistData?.competitors ?? [];

  return (
    <AppShell>
      <PageHeader
        eyebrow="Configuration"
        title="Settings"
        description="Manage monitored sites, crawl cadence, and notification preferences."
      />

      <div className="px-5 md:px-8 py-8 max-w-4xl space-y-8">
        {/* Own site */}
        <Section
          title="Your site"
          description="The source of self-analysis recommendations."
        >
          <Row
            title="acme.io"
            subtitle="Weekly deep pass · last crawled 4h ago"
            action={
              <button className="h-8 px-3 rounded-md border border-border bg-background text-xs hover:bg-surface-elevated inline-flex items-center gap-1.5 cursor-pointer">
                <Pause className="h-3.5 w-3.5" /> Pause
              </button>
            }
          />
        </Section>

        {/* Competitors */}
        <Section
          title="Monitored competitors"
          description="Up to 3 competitor URLs on the MVP plan. Configure cadence per site."
          action={
            <button 
              onClick={handleAdd}
              disabled={addMutation.isPending}
              className="h-9 px-3 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              {addMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              Add
            </button>
          }
        >
          {competitors.map((c) => (
            <div
              key={c.id}
              className="flex items-center gap-3 px-4 py-3 border-b border-border last:border-0"
            >
              <CompetitorAvatar competitor={c} size={32} />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium">{c.name}</div>
                <div className="text-[11px] text-mono text-muted-foreground">
                  {c.domain} · {c.pagesTracked} pages
                </div>
              </div>
              <select
                className="h-8 px-2 rounded-md bg-background border border-border text-xs text-mono"
                defaultValue={c.frequency}
                disabled
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
              </select>
              <button 
                onClick={() => toggleMutation.mutate({ id: c.id, active: !c.monitoring })}
                disabled={toggleMutation.isPending}
                className="h-8 w-8 rounded-md border border-border bg-background text-muted-foreground hover:text-foreground flex items-center justify-center cursor-pointer disabled:opacity-50"
              >
                {c.monitoring ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              </button>
              <button 
                onClick={() => handleDelete(c.id, c.name)}
                disabled={deleteMutation.isPending}
                className="h-8 w-8 rounded-md border border-border bg-background text-muted-foreground hover:text-negative flex items-center justify-center cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          {competitors.length === 0 && (
            <div className="p-6 text-center text-sm text-muted-foreground">
              No competitors tracked yet. Click 'Add' to start monitoring.
            </div>
          )}
        </Section>

        {/* Notifications */}
        <Section
          title="Notifications"
          description="Where and when we send meaningful signals."
        >
          {[
            { label: "Weekly email digest", value: "priya@acme.io · Mondays 08:00 IST", on: true },
            { label: "High-priority alerts (email)", value: "Immediate · deduplicated hourly", on: true },
            { label: "Slack — high-priority", value: "#competitive-intel · daily batch", on: true },
            { label: "Slack — all changes", value: "Off", on: false },
          ].map((n) => (
            <div
              key={n.label}
              className="flex items-center gap-3 px-4 py-3 border-b border-border last:border-0"
            >
              <div className="flex-1">
                <div className="text-sm font-medium">{n.label}</div>
                <div className="text-xs text-muted-foreground text-mono">{n.value}</div>
              </div>
              <label className="inline-flex items-center cursor-pointer">
                <div
                  className={`relative h-5 w-9 rounded-full transition-colors ${
                    n.on ? "bg-primary" : "bg-border"
                  }`}
                >
                  <div
                    className={`absolute top-0.5 h-4 w-4 rounded-full bg-background transition-transform ${
                      n.on ? "translate-x-4" : "translate-x-0.5"
                    }`}
                  />
                </div>
              </label>
            </div>
          ))}
        </Section>

        {/* Crawl controls */}
        <Section title="Crawl policy" description="Defaults applied to all sites; can be overridden per competitor.">
          <Row title="Tier 1 sweep (homepage, pricing, product)" subtitle="Every 4 hours" />
          <Row title="Tier 2 sweep (sitemap-prioritized)" subtitle="Daily · cap 80 pages" />
          <Row title="Tier 3 deep crawl" subtitle="Monthly · off in MVP" muted />
          <Row title="Respect robots.txt" subtitle="Enforced · not overridable" muted />
        </Section>
      </div>
    </AppShell>
  );
}

function Section({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="flex items-end justify-between mb-3">
        <div>
          <h2 className="font-display text-lg font-semibold tracking-tight">{title}</h2>
          {description && (
            <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
          )}
        </div>
        {action}
      </div>
      <div className="rounded-lg border border-border bg-surface overflow-hidden">
        {children}
      </div>
    </section>
  );
}

function Row({
  title,
  subtitle,
  action,
  muted,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  muted?: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-3 px-4 py-3 border-b border-border last:border-0 ${
        muted ? "opacity-70" : ""
      }`}
    >
      <div className="flex-1">
        <div className="text-sm font-medium">{title}</div>
        {subtitle && <div className="text-xs text-muted-foreground text-mono">{subtitle}</div>}
      </div>
      {action}
    </div>
  );
}

