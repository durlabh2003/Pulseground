import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { AppShell, PageHeader } from "@/components/AppShell";
import {
  ChangeRow,
  changeTypeMeta,
  CompetitorAvatar,
  PriorityPill,
  Sparkline,
} from "@/components/intel";
import { getWatchlist, getAlerts, triggerCrawl, toggleCompetitorMonitoring } from "@/lib/server-actions";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Calendar, ExternalLink, Globe, Loader2, Pause, Play, RefreshCw } from "lucide-react";
import { LocalTime } from "@/components/ClientTime";
import { format } from "date-fns";
import { toast } from "sonner";

export const Route = createFileRoute("/competitors/$id")({
  loader: async ({ params }) => {
    const data = await getWatchlist();
    const competitor = data.competitors.find((c) => c.id === params.id);
    if (!competitor) throw notFound();
    return { competitorId: competitor.id };
  },
  component: CompetitorDetail,
  notFoundComponent: () => (
    <AppShell>
      <div className="p-10 text-center text-muted-foreground">
        Competitor not found.{" "}
        <Link to="/competitors" className="text-primary underline">
          Back to list
        </Link>
      </div>
    </AppShell>
  ),
});

function CompetitorDetail() {
  const { competitorId } = Route.useLoaderData();
  const queryClient = useQueryClient();

  const { data: watchlistData, isLoading: isWatchlistLoading } = useQuery({
    queryKey: ["watchlist"],
    queryFn: () => getWatchlist(),
  });

  const { data: alerts, isLoading: isAlertsLoading } = useQuery({
    queryKey: ["alerts", "all"],
    queryFn: () => getAlerts("all"),
  });

  const crawlMutation = useMutation({
    mutationFn: () => triggerCrawl(competitorId),
    onMutate: () => {
      toast.info("Triggered crawl & AI reasoning pass... This may take up to 20 seconds.");
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["watchlist"] });
      queryClient.invalidateQueries({ queryKey: ["alerts"] });
      toast.success(`Crawl complete! Detected ${res.changesDetected} new changes.`);
    },
    onError: () => {
      toast.error("Failed to run crawl on this competitor.");
    }
  });

  const toggleMutation = useMutation({
    mutationFn: (active: boolean) => toggleCompetitorMonitoring({ id: competitorId, active }),
    onSuccess: (_, active) => {
      queryClient.invalidateQueries({ queryKey: ["watchlist"] });
      toast.success(active ? "Monitoring resumed." : "Monitoring paused.");
    },
    onError: () => {
      toast.error("Failed to toggle monitoring status.");
    }
  });

  if (isWatchlistLoading || isAlertsLoading) {
    return (
      <AppShell>
        <div className="flex h-[calc(100vh-8rem)] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </AppShell>
    );
  }

  const competitor = watchlistData?.competitors.find(c => c.id === competitorId);
  if (!competitor) return null;

  const competitorChanges = (alerts ?? []).filter((c) => c.competitorId === competitor.id);

  return (
    <AppShell>
      <div className="px-5 md:px-8 pt-6">
        <Link
          to="/competitors"
          className="inline-flex items-center gap-1 text-xs text-mono uppercase tracking-widest text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3 w-3" /> All competitors
        </Link>
      </div>

      <div className="px-5 md:px-8 pt-4 pb-6 border-b border-border">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="flex items-start gap-4">
            <CompetitorAvatar competitor={competitor} size={64} />
            <div>
              <div className="eyebrow mb-1">{competitor.category}</div>
              <h1 className="font-display text-4xl font-semibold tracking-tight">
                {competitor.name}
              </h1>
              <a
                href={`https://${competitor.domain}`}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-flex items-center gap-1 text-sm text-mono text-muted-foreground hover:text-primary"
              >
                <Globe className="h-3.5 w-3.5" />
                {competitor.domain}
                <ExternalLink className="h-3 w-3" />
              </a>
              <p className="mt-4 text-sm text-foreground/80 max-w-xl italic">
                "{competitor.positioning}"
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button 
              onClick={() => toggleMutation.mutate(!competitor.monitoring)}
              disabled={toggleMutation.isPending}
              className="h-9 px-3 rounded-md border border-border bg-surface text-sm hover:bg-surface-elevated inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {competitor.monitoring ? (
                <>
                  <Pause className="h-3.5 w-3.5" /> Pause
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" /> Resume
                </>
              )}
            </button>
            <button 
              onClick={() => crawlMutation.mutate()}
              disabled={crawlMutation.isPending}
              className="h-9 px-3 rounded-md bg-primary text-primary-foreground text-sm font-medium inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer disabled:opacity-50"
            >
              {crawlMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              {crawlMutation.isPending ? "Crawling..." : "Re-crawl"}
            </button>
          </div>
        </div>
      </div>

      {/* Metrics */}
      <div className="px-5 md:px-8 py-6 grid grid-cols-2 md:grid-cols-4 gap-3">
        <MetricCard label="Pages tracked" value={competitor.pagesTracked.toString()} hint="tiers 1 + 2" />
        <MetricCard label="Changes / 30d" value={competitor.changesLast30d.toString()} hint="all severities" accent />
        <MetricCard label="Cadence" value={competitor.frequency} hint="crawl schedule" />
        <MetricCard
          label="Last crawl"
          valueNode={
            competitor.lastCrawl ? (
              <LocalTime
                iso={competitor.lastCrawl}
                formatter={(d) => format(d, "MMM d, HH:mm")}
                placeholder="—"
              />
            ) : (
              <span>—</span>
            )
          }
          hint="Tier 1 complete"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 border-t border-border">
        {/* Timeline / changes */}
        <div className="lg:col-span-2 border-r border-border">
          <div className="px-5 md:px-6 py-4 flex items-center justify-between border-b border-border">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-primary" />
              <div className="font-display font-semibold">Change timeline</div>
            </div>
            <span className="text-[11px] text-mono uppercase tracking-widest text-muted-foreground">
              {competitorChanges.length} events
            </span>
          </div>
          <div>
            {competitorChanges.map((c) => (
              <ChangeRow key={c.id} change={c} competitor={competitor} />
            ))}
            {competitorChanges.length === 0 && (
              <div className="p-10 text-center text-sm text-muted-foreground">
                No changes detected in the current window.
              </div>
            )}
          </div>
        </div>

        {/* Profile */}
        <div className="lg:col-span-1">
          <div className="p-5 md:p-6 border-b border-border">
            <div className="eyebrow mb-3">Activity · 12 weeks</div>
            <Sparkline data={competitor.activityTrend} color={competitor.color} />
            <div className="mt-2 flex justify-between text-[10px] text-mono uppercase tracking-widest text-muted-foreground">
              <span>W-12</span>
              <span>Today</span>
            </div>
          </div>

          <div className="p-5 md:p-6 border-b border-border space-y-4">
            <div>
              <div className="eyebrow mb-1.5">Pricing model</div>
              <div className="text-sm">{competitor.pricingModel}</div>
            </div>
            <div>
              <div className="eyebrow mb-1.5">Key features</div>
              <div className="flex flex-wrap gap-1.5">
                {competitor.keyFeatures.map((f: string) => (
                  <span
                    key={f}
                    className="text-[11px] text-mono px-2 py-1 rounded-md bg-surface border border-border"
                  >
                    {f}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="p-5 md:p-6">
            <div className="eyebrow mb-3">Change mix · 30d</div>
            <div className="space-y-2">
              {(["pricing", "feature", "ui", "positioning", "navigation", "content"] as const).map(
                (t) => {
                  const count = competitorChanges.filter((c) => c.type === t).length;
                  const total = Math.max(competitorChanges.length, 1);
                  const pct = (count / total) * 100;
                  const meta = changeTypeMeta[t];
                  const Icon = meta.icon;
                  return (
                    <div key={t}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="inline-flex items-center gap-1.5 text-foreground/80">
                          <Icon className="h-3 w-3" /> {meta.label}
                        </span>
                        <span className="text-mono text-muted-foreground">{count}</span>
                      </div>
                      <div className="h-1 rounded-full bg-border overflow-hidden">
                        <div
                          className="h-full bg-primary"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                },
              )}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function MetricCard({
  label,
  value,
  valueNode,
  hint,
  accent,
}: {
  label: string;
  value?: string;
  valueNode?: React.ReactNode;
  hint: string;
  accent?: boolean;
}) {
  return (
    <div
      className={`rounded-lg border p-4 bg-surface ${
        accent ? "border-primary/40" : "border-border"
      }`}
    >
      <div className="eyebrow">{label}</div>
      <div className="mt-2 font-display text-2xl font-semibold tracking-tight">{valueNode ?? value}</div>
      <div className="text-[11px] text-mono text-muted-foreground mt-0.5">{hint}</div>
    </div>
  );
}

