import { createFileRoute } from "@tanstack/react-router";
import { AppShell, PageHeader } from "@/components/AppShell";
import { CompetitorAvatar } from "@/components/intel";
import { getWatchlist, addCompetitor, toggleCompetitorMonitoring, deleteCompetitor, testSlackWebhook } from "@/lib/server-actions";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Pause, Play, Plus, Trash2, Send } from "lucide-react";
import { toast } from "sonner";
import { useState } from "react";

export const Route = createFileRoute("/settings")({
  component: Settings,
});

function Settings() {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [domainInput, setDomainInput] = useState("");

  const { data: watchlistData, isLoading } = useQuery({
    queryKey: ["watchlist"],
    queryFn: () => getWatchlist(),
  });

  const addMutation = useMutation({
    mutationFn: (domain: string) => addCompetitor({ domain }),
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
    mutationFn: (id: string) => deleteCompetitor({ id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["watchlist"] });
      queryClient.invalidateQueries({ queryKey: ["alerts"] });
      toast.success("Competitor removed.");
    },
    onError: () => {
      toast.error("Failed to remove competitor.");
    }
  });

  const testSlackMutation = useMutation({
    mutationFn: () => testSlackWebhook(),
    onMutate: () => {
      toast.info("Sending test notification to Slack...");
    },
    onSuccess: () => {
      toast.success("Test notification sent! Check your Slack channel.");
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to send test notification. Check SLACK_WEBHOOK_URL in .env");
    }
  });

  const handleOpenAddModal = () => {
    setDomainInput("");
    setIsModalOpen(true);
  };

  const handleConfirmAdd = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (domainInput.trim()) {
      addMutation.mutate(domainInput.trim());
      setIsModalOpen(false);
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
              onClick={handleOpenAddModal}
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
          <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
            <div className="flex-1">
              <div className="text-sm font-medium">Weekly email digest</div>
              <div className="text-xs text-muted-foreground text-mono">priya@acme.io · Mondays 08:00 IST</div>
            </div>
            <label className="inline-flex items-center cursor-pointer">
              <div className="relative h-5 w-9 rounded-full bg-primary transition-colors">
                <div className="absolute top-0.5 h-4 w-4 rounded-full bg-background transition-transform translate-x-4" />
              </div>
            </label>
          </div>

          <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
            <div className="flex-1">
              <div className="text-sm font-medium">High-priority alerts (email)</div>
              <div className="text-xs text-muted-foreground text-mono">Immediate · deduplicated hourly</div>
            </div>
            <label className="inline-flex items-center cursor-pointer">
              <div className="relative h-5 w-9 rounded-full bg-primary transition-colors">
                <div className="absolute top-0.5 h-4 w-4 rounded-full bg-background transition-transform translate-x-4" />
              </div>
            </label>
          </div>

          <div className="flex items-center gap-3 px-4 py-3">
            <div className="flex-1">
              <div className="text-sm font-medium">Slack Webhook Alerts</div>
              <div className="text-xs text-muted-foreground mt-0.5">
                Pushes rich Block Kit notifications to Slack for high-priority shifts.
              </div>
              <div className="text-[10px] text-mono text-muted-foreground mt-1 uppercase tracking-wider">
                Configure <code className="text-primary bg-primary/10 px-1 py-0.5 rounded font-mono">SLACK_WEBHOOK_URL</code> in <code className="font-mono">.env</code>
              </div>
            </div>
            <button
              onClick={() => testSlackMutation.mutate()}
              disabled={testSlackMutation.isPending}
              className="h-8 px-3 rounded-md border border-border bg-background text-xs hover:bg-surface-elevated text-foreground inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {testSlackMutation.isPending ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Send className="h-3 w-3" />
              )}
              {testSlackMutation.isPending ? "Testing..." : "Test Webhook"}
            </button>
          </div>
        </Section>

        {/* Crawl controls */}
        <Section title="Crawl policy" description="Defaults applied to all sites; can be overridden per competitor.">
          <Row title="Tier 1 sweep (homepage, pricing, product)" subtitle="Every 4 hours" />
          <Row title="Tier 2 sweep (sitemap-prioritized)" subtitle="Daily · cap 80 pages" />
          <Row title="Tier 3 deep crawl" subtitle="Monthly · off in MVP" muted />
          <Row title="Respect robots.txt" subtitle="Enforced · not overridable" muted />
        </Section>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in">
          <div 
            className="w-full max-w-md rounded-xl border border-border bg-surface-elevated p-6 shadow-2xl animate-scale-in"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display font-semibold text-lg text-foreground mb-1">
              Add Monitored Competitor
            </h3>
            <p className="text-xs text-muted-foreground mb-4">
              Enter the domain name. We will auto-discover links, extract copy, and build the initial AI profile.
            </p>
            
            <form onSubmit={handleConfirmAdd} className="space-y-4">
              <div>
                <label className="block text-[11px] text-mono uppercase tracking-widest text-muted-foreground mb-1.5">
                  Competitor Domain
                </label>
                <input 
                  type="text" 
                  autoFocus
                  placeholder="e.g. slite.com"
                  value={domainInput}
                  onChange={(e) => setDomainInput(e.target.value)}
                  className="w-full h-10 px-3 rounded-md border border-border bg-background text-sm text-foreground focus:outline-none focus:border-primary/50"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button 
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="h-9 px-4 rounded-md border border-border hover:bg-surface text-sm font-medium text-muted-foreground cursor-pointer"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  disabled={!domainInput.trim() || addMutation.isPending}
                  className="h-9 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer"
                >
                  Add Competitor
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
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

