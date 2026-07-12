import { createFileRoute } from "@tanstack/react-router";
import { AppShell, PageHeader } from "@/components/AppShell";
import { getWeeklyDigest } from "@/lib/server-actions";
import { useQuery } from "@tanstack/react-query";
import { Download, Loader2, Mail, MessageSquare } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/reports")({
  component: Reports,
});

const past = [
  { week: "Jun 23 – Jun 29, 2026", high: 1, medium: 4, low: 6 },
  { week: "Jun 16 – Jun 22, 2026", high: 0, medium: 3, low: 8 },
  { week: "Jun 09 – Jun 15, 2026", high: 2, medium: 2, low: 5 },
  { week: "Jun 02 – Jun 08, 2026", high: 1, medium: 5, low: 4 },
];

function Reports() {
  const { data: digestData, isLoading } = useQuery({
    queryKey: ["weeklyDigest"],
    queryFn: () => getWeeklyDigest(),
  });

  const handleSendNow = () => {
    toast.success("Weekly digest email sent to subscribers!");
  };

  const handleExport = () => {
    toast.success("PDF report export started.");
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

  const weeklyDigest = digestData ?? {
    weekOf: "Current Week",
    headline: "No weekly summaries generated yet.",
    summary: "Please run competitor crawls to compile intelligence alerts.",
    highlights: [],
    metrics: {
      crawlsCompleted: 0,
      changesDetected: 0,
      highPriority: 0,
      mediumPriority: 0,
      lowPriority: 0,
    }
  };

  return (
    <AppShell>
      <PageHeader
        eyebrow="Weekly digest"
        title="Reports"
        description="Automated summaries of the week's meaningful competitor activity. Delivered to your inbox every Monday."
        actions={
          <>
            <button 
              onClick={handleExport}
              className="h-9 px-3 rounded-md border border-border bg-surface text-sm hover:bg-surface-elevated inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" /> Export PDF
            </button>
            <button 
              onClick={handleSendNow}
              className="h-9 px-3 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Mail className="h-3.5 w-3.5" /> Send now
            </button>
          </>
        }
      />

      <div className="px-5 md:px-8 py-8 max-w-4xl">
        <div className="rounded-2xl border border-border bg-gradient-to-b from-surface to-background overflow-hidden">
          <div className="p-8 border-b border-border">
            <div className="flex items-center justify-between mb-4">
              <div className="eyebrow">{weeklyDigest.weekOf}</div>
              <span className="text-[10px] text-mono uppercase tracking-widest px-2 py-1 rounded-full bg-positive/10 text-positive border border-positive/30">
                {digestData ? "delivered" : "draft"}
              </span>
            </div>
            <h2 className="font-display text-3xl font-semibold tracking-tight leading-tight">
              {weeklyDigest.headline}
            </h2>
            <p className="mt-3 text-base text-foreground/80 leading-relaxed">
              {weeklyDigest.summary}
            </p>
          </div>

          <div className="p-8 border-b border-border">
            <div className="eyebrow mb-4">This week's highlights</div>
            <ol className="space-y-3">
              {weeklyDigest.highlights.map((h, i) => (
                <li key={i} className="flex gap-4 items-start">
                  <span className="font-display text-2xl font-semibold text-primary tabular-nums w-8">
                    0{i + 1}
                  </span>
                  <span className="text-foreground/90 leading-relaxed pt-1">{h}</span>
                </li>
              ))}
              {weeklyDigest.highlights.length === 0 && (
                <div className="text-sm text-muted-foreground italic">No highlights recorded yet. Run competitor crawls.</div>
              )}
            </ol>
          </div>

          <div className="p-8 grid grid-cols-2 md:grid-cols-5 gap-4">
            {[
              { label: "Crawls", value: weeklyDigest.metrics.crawlsCompleted },
              { label: "Changes", value: weeklyDigest.metrics.changesDetected },
              { label: "High", value: weeklyDigest.metrics.highPriority, color: "text-high" },
              { label: "Medium", value: weeklyDigest.metrics.mediumPriority, color: "text-medium" },
              { label: "Low", value: weeklyDigest.metrics.lowPriority, color: "text-low" },
            ].map((m) => (
              <div key={m.label} className="text-center">
                <div className={`font-display text-3xl font-semibold ${m.color ?? ""}`}>
                  {m.value}
                </div>
                <div className="eyebrow mt-1">{m.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Delivery */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="rounded-lg border border-border bg-surface p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-md bg-primary/15 text-primary flex items-center justify-center">
              <Mail className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <div className="text-sm font-medium">Email digest</div>
              <div className="text-xs text-muted-foreground">
                Monday 08:00 · priya@acme.io
              </div>
            </div>
            <span className="text-[10px] text-mono uppercase tracking-widest text-positive">
              on
            </span>
          </div>
          <div className="rounded-lg border border-border bg-surface p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-md bg-muted text-muted-foreground flex items-center justify-center">
              <MessageSquare className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <div className="text-sm font-medium">Slack alerts (high-priority)</div>
              <div className="text-xs text-muted-foreground">
                #competitive-intel · daily batch
              </div>
            </div>
            <span className="text-[10px] text-mono uppercase tracking-widest text-positive">
              on
            </span>
          </div>
        </div>

        {/* Past digests */}
        <div className="mt-10">
          <div className="eyebrow mb-3">Past digests</div>
          <div className="rounded-lg border border-border overflow-hidden">
            {past.map((p, i) => (
              <div
                key={i}
                className="flex items-center px-4 py-3 border-b border-border last:border-0 hover:bg-surface transition-colors cursor-pointer"
              >
                <div className="font-mono text-sm">{p.week}</div>
                <div className="ml-auto flex items-center gap-3 text-[11px] text-mono uppercase tracking-widest">
                  <span className="text-high">{p.high} H</span>
                  <span className="text-medium">{p.medium} M</span>
                  <span className="text-low">{p.low} L</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}

