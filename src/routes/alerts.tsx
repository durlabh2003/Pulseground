import { createFileRoute } from "@tanstack/react-router";
import { AppShell, PageHeader } from "@/components/AppShell";
import {
  changeTypeMeta,
  CompetitorAvatar,
  ConfidenceBar,
  PriorityPill,
} from "@/components/intel";
import { getAlerts, getWatchlist, submitAlertFeedback } from "@/lib/server-actions";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { TimeAgo } from "@/components/ClientTime";
import { ArrowRight, Check, Loader2, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { useState, useEffect } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/alerts")({
  component: AlertsPage,
});

function AlertsPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<"all" | "high" | "medium" | "low">("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const { data: watchlistData, isLoading: isWatchlistLoading } = useQuery({
    queryKey: ["watchlist"],
    queryFn: () => getWatchlist(),
  });

  const { data: alerts, isLoading: isAlertsLoading } = useQuery({
    queryKey: ["alerts", filter],
    queryFn: () => getAlerts(filter),
  });

  const feedbackMutation = useMutation({
    mutationFn: (data: { id: string; useful: boolean }) => submitAlertFeedback(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["alerts"] });
      toast.success("Feedback submitted!");
    },
    onError: () => {
      toast.error("Failed to submit feedback.");
    }
  });

  const competitors = watchlistData?.competitors ?? [];
  const filtered = alerts ?? [];
  
  // Set initial selected alert when alerts load or change
  useEffect(() => {
    if (filtered.length > 0) {
      if (!selectedId || !filtered.some(c => c.id === selectedId)) {
        setSelectedId(filtered[0].id);
      }
    } else {
      setSelectedId(null);
    }
  }, [filtered, selectedId]);

  if (isWatchlistLoading || isAlertsLoading) {
    return (
      <AppShell>
        <div className="flex h-[calc(100vh-8rem)] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </AppShell>
    );
  }

  const selected = filtered.find((c) => c.id === selectedId) || filtered[0];
  const selectedCompetitor = selected 
    ? competitors.find((c) => c.id === selected.competitorId) 
    : null;
  const meta = selected ? changeTypeMeta[selected.type] : null;

  return (
    <AppShell>
      <PageHeader
        eyebrow="Change feed"
        title="Signals"
        description="Every detected change, ranked by significance. Interpretation only runs on grounded factual diffs."
        actions={
          <div className="flex items-center gap-1 p-1 rounded-md border border-border bg-surface">
            {(["all", "high", "medium", "low"] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 h-7 text-xs text-mono uppercase tracking-widest rounded-sm transition-colors ${
                  filter === f
                    ? "bg-surface-elevated text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-5 min-h-[calc(100vh-14rem)]">
        {/* List */}
        <div className="lg:col-span-2 border-r border-border overflow-y-auto">
          {filtered.map((c) => {
            const comp = competitors.find((x) => x.id === c.competitorId);
            if (!comp) return null;
            const meta = changeTypeMeta[c.type];
            const Icon = meta.icon;
            const active = c.id === selectedId;
            return (
              <button
                key={c.id}
                onClick={() => setSelectedId(c.id)}
                className={`w-full text-left px-5 py-4 border-b border-border transition-colors ${
                  active ? "bg-surface" : "hover:bg-surface/60"
                } relative`}
              >
                {active && (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 h-8 w-0.5 bg-primary rounded-r" />
                )}
                <div className="flex items-start gap-3">
                  <CompetitorAvatar competitor={comp} size={32} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 text-[11px] text-mono uppercase tracking-widest text-muted-foreground">
                      <Icon className="h-3 w-3" /> {meta.label}
                      <span className="text-border">·</span>
                      {comp.name}
                    </div>
                    <div className="text-sm font-medium mt-1 leading-snug">
                      {c.title}
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <PriorityPill priority={c.priority} />
                      <TimeAgo iso={c.detectedAt} className="text-[11px] text-mono text-muted-foreground" />
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
          {filtered.length === 0 && (
            <div className="p-10 text-center text-sm text-muted-foreground">
              No signals found for this filter.
            </div>
          )}
        </div>

        {/* Detail */}
        <div className="lg:col-span-3 bg-surface/40">
          {selected && selectedCompetitor && meta ? (
            <div key={selected.id} className="p-6 md:p-8 space-y-6 animate-fade-in-up">
              <div>
                <div className="flex items-center gap-2 eyebrow">
                  <meta.icon className="h-3.5 w-3.5" /> {meta.label} change
                  <span className="text-border">·</span>
                  <span>{selectedCompetitor.domain}{selected.page}</span>
                </div>
                <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight leading-tight">
                  {selected.title}
                </h2>
                <div className="mt-3 flex items-center gap-3">
                  <PriorityPill priority={selected.priority} />
                  <ConfidenceBar level={selected.confidence} />
                  <span className="text-[11px] text-mono text-muted-foreground">
                    Detected <TimeAgo iso={selected.detectedAt} />
                  </span>
                </div>
              </div>

              <div>
                <div className="eyebrow mb-2">Evidence — factual diff</div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-lg border border-border bg-background p-4 hover:border-negative/40 transition-colors">
                    <div className="flex items-center gap-2 text-[11px] text-mono uppercase tracking-widest text-negative mb-2">
                      <X className="h-3 w-3" /> Before
                    </div>
                    <div className="text-sm leading-relaxed text-foreground/80 font-mono break-words whitespace-pre-wrap">
                      {selected.evidence.before || "—"}
                    </div>
                  </div>
                  <div className="rounded-lg border border-positive/30 bg-positive/5 p-4 hover:border-positive/60 transition-colors">
                    <div className="flex items-center gap-2 text-[11px] text-mono uppercase tracking-widest text-positive mb-2">
                      <Check className="h-3 w-3" /> After
                    </div>
                    <div className="text-sm leading-relaxed text-foreground font-mono break-words whitespace-pre-wrap">
                      {selected.evidence.after || "—"}
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <div className="eyebrow mb-2">Why it matters — interpretation pass</div>
                <div className="rounded-lg border border-border bg-background p-5">
                  <p className="text-sm leading-relaxed text-foreground/90">
                    {selected.interpretation}
                  </p>
                  <div className="mt-4 pt-4 border-t border-border">
                    <div className="flex items-start gap-2">
                      <ArrowRight className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                      <div>
                        <div className="text-[11px] text-mono uppercase tracking-widest text-primary">
                          Suggested action
                        </div>
                        <p className="text-sm mt-1 leading-relaxed text-foreground/90">
                          {selected.suggestedAction}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-dashed border-border p-4">
                <div>
                  <div className="text-sm font-medium">
                    {selected.useful === true
                      ? "Thanks — logged as useful."
                      : selected.useful === false
                      ? "Got it — we'll tune this pattern."
                      : "Was this insight useful?"}
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    Feedback tunes future interpretation quality.
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => feedbackMutation.mutate({ id: selected.id, useful: true })}
                    className={`h-9 px-3 rounded-md border transition-all inline-flex items-center gap-1.5 text-sm cursor-pointer ${
                      selected.useful === true
                        ? "bg-positive/15 border-positive/50 text-positive scale-105"
                        : "border-border bg-background hover:bg-positive/10 hover:border-positive/40 hover:-translate-y-0.5"
                    }`}
                  >
                    <ThumbsUp className="h-3.5 w-3.5" /> Useful
                  </button>
                  <button
                    onClick={() => feedbackMutation.mutate({ id: selected.id, useful: false })}
                    className={`h-9 px-3 rounded-md border transition-all inline-flex items-center gap-1.5 text-sm cursor-pointer ${
                      selected.useful === false
                        ? "bg-negative/15 border-negative/50 text-negative scale-105"
                        : "border-border bg-background hover:bg-negative/10 hover:border-negative/40 hover:-translate-y-0.5"
                    }`}
                  >
                    <ThumbsDown className="h-3.5 w-3.5" /> Not useful
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              Select a signal from the list to view its details.
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

