import { createFileRoute } from "@tanstack/react-router";
import { AppShell, PageHeader } from "@/components/AppShell";
import { PriorityPill } from "@/components/intel";
import { getSelfAnalysis, runSelfAudit, resolveSelfRecommendation } from "@/lib/server-actions";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/self-analysis")({
  component: SelfAnalysis,
});

function SelfAnalysis() {
  const queryClient = useQueryClient();

  const { data: analysisData, isLoading } = useQuery({
    queryKey: ["selfAnalysis"],
    queryFn: () => getSelfAnalysis(),
  });

  const auditMutation = useMutation({
    mutationFn: () => runSelfAudit({ domain: "acme.io" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["selfAnalysis"] });
      toast.success("Self-analysis completed! Fresh recommendations generated.");
    },
    onError: () => {
      toast.error("Failed to run self-analysis audit. Verify API key settings.");
    }
  });

  const resolveMutation = useMutation({
    mutationFn: (id: string) => resolveSelfRecommendation({ id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["selfAnalysis"] });
      toast.success("Recommendation marked as resolved.");
    },
    onError: () => {
      toast.error("Failed to update recommendation.");
    }
  });

  if (isLoading) {
    return (
      <AppShell>
        <div className="flex h-[calc(100vh-8rem)] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </AppShell>
    );
  }

  const recommendations = analysisData?.recommendations ?? [];
  const openRecommendations = recommendations.filter(r => !r.resolved);

  const categories = ["UX", "Conversion", "Accessibility", "Content", "Performance"] as const;
  
  const scores = categories.map((cat) => {
    const catRecs = recommendations.filter((r) => r.category === cat);
    const unresolved = catRecs.filter((r) => !r.resolved).length;
    // Deduct 10 points for each unresolved recommendation in that category
    const val = Math.max(50, Math.min(100, 95 - unresolved * 12));
    return { label: cat, value: val };
  });

  const overall = Math.round(scores.reduce((s, x) => s + x.value, 0) / scores.length);

  return (
    <AppShell>
      <PageHeader
        eyebrow="Your site · acme.io"
        title="Self-analysis"
        description="Continuous, evidence-grounded audit of your own product surface. Last full pass 4h ago."
        actions={
          <button 
            onClick={() => auditMutation.mutate()}
            disabled={auditMutation.isPending}
            className="h-9 px-3 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            {auditMutation.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            {auditMutation.isPending ? "Analyzing..." : "Re-run analysis"}
          </button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 border-b border-border">
        {/* Score */}
        <div className="p-6 md:p-8 border-r border-border flex flex-col items-center justify-center bg-surface/40">
          <div className="eyebrow mb-4">Overall health</div>
          <div className="relative h-40 w-40">
            <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
              <circle cx="50" cy="50" r="42" stroke="var(--color-border)" strokeWidth="6" fill="none" />
              <circle
                cx="50" cy="50" r="42"
                stroke="var(--color-primary)"
                strokeWidth="6"
                fill="none"
                strokeLinecap="round"
                strokeDasharray={`${(overall / 100) * 264} 264`}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <div className="font-display text-4xl font-semibold">{overall}</div>
              <div className="text-[10px] text-mono uppercase tracking-widest text-muted-foreground">
                / 100
              </div>
            </div>
          </div>
          <div className="mt-4 text-xs text-muted-foreground text-center max-w-[16rem]">
            {openRecommendations.length === 0 
              ? "All caught up! Your product surface has no high-priority concerns." 
              : `Active audit pass shows ${openRecommendations.length} unresolved recommendations.`}
          </div>
        </div>

        {/* Category breakdown */}
        <div className="lg:col-span-2 p-6 md:p-8">
          <div className="eyebrow mb-4">By category</div>
          <div className="space-y-4">
            {scores.map((s) => (
              <div key={s.label}>
                <div className="flex items-center justify-between text-sm mb-1.5">
                  <span className="font-medium">{s.label}</span>
                  <span className="text-mono text-muted-foreground">{s.value} / 100</span>
                </div>
                <div className="h-1.5 rounded-full bg-border overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${s.value}%`,
                      background:
                        s.value >= 85
                          ? "var(--color-positive)"
                          : s.value >= 70
                          ? "var(--color-primary)"
                          : "var(--color-high)",
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="px-5 md:px-8 py-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <h2 className="font-display text-xl font-semibold tracking-tight">
              Prioritized recommendations
            </h2>
          </div>
          <span className="text-[11px] text-mono uppercase tracking-widest text-muted-foreground">
            {openRecommendations.length} open
          </span>
        </div>

        <div className="space-y-3">
          {openRecommendations.map((r) => (
            <div
              key={r.id}
              className="rounded-lg border border-border bg-surface p-5 hover:border-primary/30 transition-colors"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <PriorityPill priority={r.priority} />
                    <span className="text-[10px] text-mono uppercase tracking-widest text-muted-foreground">
                      {r.category}
                    </span>
                    <span className="text-[10px] text-mono uppercase tracking-widest text-muted-foreground">
                      · {r.page}
                    </span>
                  </div>
                  <div className="font-display font-semibold text-lg leading-snug">
                    {r.title}
                  </div>
                  <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">
                    {r.description}
                  </p>

                  <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="rounded-md bg-background border border-border p-3">
                      <div className="eyebrow text-[9px] mb-1">Expected impact</div>
                      <div className="text-sm">{r.impact}</div>
                    </div>
                    <div className="rounded-md bg-background border border-border p-3">
                      <div className="eyebrow text-[9px] mb-1">Effort</div>
                      <div className="text-sm">{r.effort}</div>
                    </div>
                  </div>
                </div>

                <button 
                  onClick={() => resolveMutation.mutate(r.id)}
                  disabled={resolveMutation.isPending}
                  className="h-8 px-3 rounded-md border border-border bg-background text-xs hover:bg-surface-elevated inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Mark resolved
                </button>
              </div>
            </div>
          ))}
          {openRecommendations.length === 0 && (
            <div className="p-8 border border-dashed border-border rounded-lg text-center text-sm text-muted-foreground">
              No open recommendations! Your product surface is fully optimized.
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

