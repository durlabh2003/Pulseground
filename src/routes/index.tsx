import * as React from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { AppShell, PageHeader } from "@/components/AppShell";
import { ChangeRow, CompetitorAvatar, PriorityPill } from "@/components/intel";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getWatchlist, triggerCrawl, getAlerts, getWeeklyDigest } from "@/lib/server-actions";
import { ArrowUpRight, Radio, Zap, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AreaChart, Area, XAxis, YAxis, Tooltip, Legend, CartesianGrid, ResponsiveContainer } from "recharts";

export const Route = createFileRoute("/")({
  component: Overview,
});

function Overview() {
  const queryClient = useQueryClient();

  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => {
    setMounted(true);
  }, []);

  const { data: watchlistData, isLoading: isWatchlistLoading } = useQuery({
    queryKey: ["watchlist"],
    queryFn: () => getWatchlist(),
  });

  const { data: alertsData, isLoading: isAlertsLoading } = useQuery({
    queryKey: ["alerts", "all"],
    queryFn: () => getAlerts("all"),
  });

  const { data: digestData, isLoading: isDigestLoading } = useQuery({
    queryKey: ["weeklyDigest"],
    queryFn: () => getWeeklyDigest(),
  });

  const crawlMutation = useMutation({
    mutationFn: () => triggerCrawl(),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["watchlist"] });
      queryClient.invalidateQueries({ queryKey: ["alerts"] });
      toast.success(`Crawl complete! Detected ${res.changesDetected} new signals.`);
    },
    onError: () => {
      toast.error("Scrape and analysis pass failed. Check API key settings.");
    }
  });

  if (isWatchlistLoading || isAlertsLoading || isDigestLoading) {
    return (
      <AppShell>
        <div className="flex h-[calc(100vh-8rem)] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </AppShell>
    );
  }

  const competitors = watchlistData?.competitors ?? [];
  const kpis = watchlistData?.kpis ?? {
    activeCompetitors: 0,
    pagesMonitored: 0,
    changesThisWeek: 0,
    highPriorityOpen: 0,
    crawlSuccessRate: 100,
    timeToFirstInsight: "—",
  };

  // Map 12 weeks of data
  const chartData = Array.from({ length: 12 }, (_, weekIndex) => {
    const dataPoint: any = { name: `Wk ${weekIndex + 1}` };
    competitors.forEach((c) => {
      const trend = Array.isArray(c.activityTrend) ? c.activityTrend : [];
      dataPoint[c.name] = trend[weekIndex] ?? 0;
    });
    return dataPoint;
  });

  const topChanges = (alertsData ?? []).slice(0, 4);
  const weeklyDigest = digestData ?? {
    weekOf: "Current Week",
    headline: "No weekly summaries generated yet.",
    summary: "Run crawls to populate intelligence reports.",
    highlights: [],
  };

  return (
    <AppShell>
      <PageHeader
        eyebrow={`Week of ${weeklyDigest.weekOf}`}
        title="Overview"
        description={`Only what changed, only what matters. ${kpis.highPriorityOpen} high priority moves identified.`}
        actions={
          <button 
            onClick={() => crawlMutation.mutate()}
            disabled={crawlMutation.isPending}
            className="h-9 px-3.5 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-all hover:shadow-[0_0_24px_-4px_var(--color-primary)] inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            {crawlMutation.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Zap className="h-3.5 w-3.5" />
            )}
            {crawlMutation.isPending ? "Crawling..." : "Run crawl now"}
          </button>
        }
      />

      {/* Focus hero: 3 numbers, that's it */}
      <section className="px-5 md:px-8 py-8 border-b border-border animate-fade-in-up">
        <div className="grid grid-cols-3 gap-4 md:gap-8">
          <FocusStat
            label="Signals this week"
            value={kpis.changesThisWeek}
            hint={`${kpis.highPriorityOpen} high priority · needs review`}
            accent
          />
          <FocusStat
            label="Competitors tracked"
            value={kpis.activeCompetitors}
            hint={`${kpis.pagesMonitored} pages across tiers`}
          />
          <FocusStat
            label="Crawl health"
            value={`${kpis.crawlSuccessRate}%`}
            hint="Live · next sweep 02h 14m"
            live
          />
        </div>
      </section>

      {/* Activity Trend Chart Section */}
      {mounted && competitors.length > 0 && (
        <section className="px-5 md:px-8 py-8 border-b border-border animate-fade-in-up">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-primary animate-pulse" />
              <div className="font-display font-semibold text-sm">Competitor Activity Trends</div>
              <span className="text-[10px] text-mono uppercase tracking-widest text-muted-foreground ml-1">
                · last 12 weeks
              </span>
            </div>
          </div>
          <div className="w-full h-[320px] bg-card/30 border border-border/80 rounded-xl p-4 md:p-6 shadow-sm backdrop-blur-md">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  {competitors.map((c) => (
                    <linearGradient key={c.id} id={`grad-${c.id}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={c.color || "#5E6AD2"} stopOpacity={0.2}/>
                      <stop offset="95%" stopColor={c.color || "#5E6AD2"} stopOpacity={0}/>
                    </linearGradient>
                  ))}
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.05)" />
                <XAxis 
                  dataKey="name" 
                  stroke="rgba(255,255,255,0.4)" 
                  fontSize={11} 
                  tickLine={false} 
                  axisLine={false} 
                />
                <YAxis 
                  stroke="rgba(255,255,255,0.4)" 
                  fontSize={11} 
                  tickLine={false} 
                  axisLine={false} 
                  allowDecimals={false}
                />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: "#0B0B0C", 
                    borderColor: "rgba(255,255,255,0.1)",
                    borderRadius: "8px",
                    color: "#fff",
                    fontSize: "12px",
                    fontFamily: "monospace"
                  }}
                  itemStyle={{ color: "#fff" }}
                />
                <Legend 
                  verticalAlign="top" 
                  height={36} 
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{ fontSize: "11px", fontFamily: "monospace", color: "rgba(255,255,255,0.6)" }} 
                />
                {competitors.map((c) => (
                  <Area
                    key={c.id}
                    type="monotone"
                    dataKey={c.name}
                    stroke={c.color || "#5E6AD2"}
                    strokeWidth={2}
                    fillOpacity={1}
                    fill={`url(#grad-${c.id})`}
                    activeDot={{ r: 4, strokeWidth: 0 }}
                  />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3">
        {/* Change feed */}
        <div className="lg:col-span-2 border-r border-border">
          <div className="px-5 md:px-6 py-4 flex items-center justify-between border-b border-border">
            <div className="flex items-center gap-2">
              <Radio className="h-4 w-4 text-primary" />
              <div className="font-display font-semibold">Latest signals</div>
              <span className="text-[10px] text-mono uppercase tracking-widest text-muted-foreground ml-1">
                · live
              </span>
            </div>
            <Link
              to="/alerts"
              className="text-xs text-mono uppercase tracking-widest text-muted-foreground hover:text-primary transition-colors inline-flex items-center gap-1 group"
            >
              View all
              <ArrowUpRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          </div>
          <div>
            {topChanges.map((c, i) => {
              const comp = competitors.find((x) => x.id === c.competitorId);
              if (!comp) return null;
              return (
                <div
                  key={c.id}
                  className="animate-fade-in-up"
                  style={{ animationDelay: `${i * 60}ms` }}
                >
                  <ChangeRow change={c} competitor={comp} />
                </div>
              );
            })}
            {topChanges.length === 0 && (
              <div className="p-8 text-center text-sm text-muted-foreground">
                No signal activities found. Click 'Run crawl now' to start crawling.
              </div>
            )}
          </div>
        </div>

        {/* Weekly digest + competitors */}
        <aside className="lg:col-span-1">
          <div
            className="p-5 md:p-6 border-b border-border animate-fade-in-up"
            style={{ animationDelay: "120ms" }}
          >
            <div className="eyebrow mb-3">Weekly digest · {weeklyDigest.weekOf}</div>
            <div className="font-display text-lg leading-snug">
              {weeklyDigest.headline}
            </div>
            <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
              {weeklyDigest.summary}
            </p>
            <Link
              to="/reports"
              className="mt-4 inline-flex items-center gap-1 text-xs text-mono uppercase tracking-widest text-primary group"
            >
              Read full report
              <ArrowUpRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          </div>

          <div
            className="p-5 md:p-6 animate-fade-in-up"
            style={{ animationDelay: "200ms" }}
          >
            <div className="font-display font-semibold text-sm mb-3">
              Monitored competitors
            </div>
            <div className="space-y-1">
              {competitors.map((c, i) => (
                <Link
                  key={c.id}
                  to="/competitors/$id"
                  params={{ id: c.id }}
                  className="flex items-center gap-3 p-2 rounded-md hover:bg-surface transition-all hover:translate-x-0.5 group animate-fade-in-up"
                  style={{ animationDelay: `${240 + i * 60}ms` }}
                >
                  <CompetitorAvatar competitor={c} size={32} />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate group-hover:text-primary transition-colors">
                      {c.name}
                    </div>
                    <div className="text-[11px] text-mono text-muted-foreground truncate">
                      {c.changesLast30d} changes · 30d
                    </div>
                  </div>
                  {c.changesLast30d > 10 && <PriorityPill priority="high" />}
                </Link>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </AppShell>
  );
}

function FocusStat({
  label,
  value,
  hint,
  accent,
  live,
}: {
  label: string;
  value: string | number;
  hint: string;
  accent?: boolean;
  live?: boolean;
}) {
  return (
    <div className="group">
      <div className="flex items-center gap-2">
        <div className="eyebrow">{label}</div>
        {live && (
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full rounded-full bg-positive animate-ping-slow" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-positive" />
          </span>
        )}
      </div>
      <div
        className={`mt-3 font-display font-semibold tracking-tight leading-none text-5xl md:text-6xl transition-colors ${
          accent ? "text-primary" : "text-foreground"
        }`}
      >
        {value}
      </div>
      <div className="mt-3 text-xs text-muted-foreground text-mono">{hint}</div>
    </div>
  );
}
