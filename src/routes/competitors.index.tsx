import { createFileRoute, Link } from '@tanstack/react-router';
import { AppShell, PageHeader } from "@/components/AppShell";
import { CompetitorAvatar, Sparkline } from "@/components/intel";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getWatchlist, addCompetitor } from "@/lib/server-actions";
import { ArrowUpRight, Loader2, Pause, Plus } from "lucide-react";
import { TimeAgo } from "@/components/ClientTime";
import { toast } from "sonner";

export const Route = createFileRoute("/competitors/")({
  component: CompetitorsList,
});

function CompetitorsList() {
  const queryClient = useQueryClient();

  const { data: watchlistData, isLoading } = useQuery({
    queryKey: ["watchlist"],
    queryFn: () => getWatchlist(),
  });

  const addMutation = useMutation({
    mutationFn: (domain: string) => addCompetitor(domain),
    onMutate: () => {
      toast.info("Crawling site & building AI baseline profile... This may take up to 30 seconds.");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["watchlist"] });
      toast.success("Competitor watchlist updated successfully!");
    },
    onError: () => {
      toast.error("Failed to add competitor. Check domain name or internet settings.");
    }
  });

  const handleAddCompetitor = () => {
    const domain = prompt("Enter competitor domain (e.g. slite.com):");
    if (domain) {
      addMutation.mutate(domain);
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
        eyebrow="Watchlist"
        title="Competitors"
        description="Monitored surfaces across your competitive set. Add up to 3 on the MVP plan."
        actions={
          <button 
            onClick={handleAddCompetitor}
            disabled={addMutation.isPending}
            className="h-9 px-3 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            {addMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            Add competitor
          </button>
        }
      />

      <div className="px-5 md:px-8 py-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {competitors.map((c, i) => (
          <Link
            key={c.id}
            to="/competitors/$id"
            params={{ id: c.id }}
            className="group rounded-xl border border-border bg-surface p-5 transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:bg-surface-elevated hover:shadow-[0_24px_48px_-24px_color-mix(in_oklab,var(--color-primary)_40%,transparent)] animate-fade-in-up"
            style={{ animationDelay: `${i * 80}ms` }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <CompetitorAvatar competitor={c} size={44} />
                <div>
                  <div className="font-display font-semibold text-lg leading-tight group-hover:text-primary transition-colors">
                    {c.name}
                  </div>
                  <div className="text-[11px] text-mono text-muted-foreground uppercase tracking-widest mt-0.5">
                    {c.domain}
                  </div>
                </div>
              </div>
              <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
            </div>

            <p className="mt-4 text-sm text-foreground/80 leading-relaxed line-clamp-2">
              "{c.positioning}"
            </p>

            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <Stat label="Pages" value={c.pagesTracked.toString()} />
              <Stat label="30d Δ" value={c.changesLast30d.toString()} accent />
              <Stat label="Cadence" value={c.frequency} />
            </div>

            <div className="mt-4">
              <div className="flex items-center justify-between text-[10px] text-mono uppercase tracking-widest text-muted-foreground mb-1">
                <span>Activity · 12w</span>
                <span className="inline-flex items-center gap-1">
                  <Pause className="h-3 w-3" />
                  <TimeAgo iso={c.lastCrawl} />
                </span>
              </div>
              <Sparkline data={c.activityTrend} color={c.color} />
            </div>
          </Link>
        ))}

        {/* Add card */}
        <button 
          onClick={handleAddCompetitor}
          disabled={addMutation.isPending}
          className="rounded-xl border border-dashed border-border p-5 flex flex-col items-center justify-center min-h-[280px] text-muted-foreground hover:border-primary/40 hover:text-primary transition-colors cursor-pointer disabled:opacity-50"
        >
          <div className="h-10 w-10 rounded-full border border-current flex items-center justify-center mb-2">
            {addMutation.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Plus className="h-5 w-5" />}
          </div>
          <div className="font-display text-sm">
            {addMutation.isPending ? "Adding competitor..." : "Add competitor"}
          </div>
          <div className="text-[11px] text-mono uppercase tracking-widest mt-1">
            {addMutation.isPending ? "Setting up crawl baseline" : `${3 - competitors.length} / 3 slots left`}
          </div>
        </button>
      </div>
    </AppShell>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-md border border-border bg-background/50 py-2">
      <div className="eyebrow text-[9px]">{label}</div>
      <div className={`text-mono text-sm font-semibold mt-0.5 ${accent ? "text-primary" : ""}`}>
        {value}
      </div>
    </div>
  );
}

