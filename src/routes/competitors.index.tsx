import { createFileRoute, Link } from '@tanstack/react-router';
import { AppShell, PageHeader } from "@/components/AppShell";
import { CompetitorAvatar, Sparkline } from "@/components/intel";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getWatchlist, addCompetitor } from "@/lib/server-actions";
import { ArrowUpRight, Loader2, Pause, Plus } from "lucide-react";
import { TimeAgo } from "@/components/ClientTime";
import { toast } from "sonner";
import { useState } from "react";

export const Route = createFileRoute("/competitors/")({
  component: CompetitorsList,
});

function CompetitorsList() {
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
            onClick={handleOpenAddModal}
            disabled={addMutation.isPending}
            className="h-9 px-3 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer animate-fade-in"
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
          onClick={handleOpenAddModal}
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

