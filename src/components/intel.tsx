import { TimeAgo } from "./ClientTime";
import {
  AlertTriangle,
  ArrowUpRight,
  Compass,
  DollarSign,
  Image as ImageIcon,
  Layout,
  MessageSquare,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import type { ChangeEvent, ChangeType, Competitor, Priority } from "@/lib/mock-data";
import { Link } from "@tanstack/react-router";

export const changeTypeMeta: Record<
  ChangeType,
  { label: string; icon: LucideIcon }
> = {
  pricing: { label: "Pricing", icon: DollarSign },
  feature: { label: "Feature", icon: Sparkles },
  ui: { label: "UI redesign", icon: ImageIcon },
  navigation: { label: "Navigation", icon: Compass },
  content: { label: "Content", icon: MessageSquare },
  positioning: { label: "Positioning", icon: Layout },
};

export function PriorityPill({ priority }: { priority: Priority }) {
  const styles = {
    high: "bg-high/15 text-high border-high/30",
    medium: "bg-medium/15 text-medium border-medium/30",
    low: "bg-low/15 text-low border-low/30",
  } as const;
  const dot = {
    high: "bg-high",
    medium: "bg-medium",
    low: "bg-low",
  } as const;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] text-mono uppercase tracking-widest border ${styles[priority]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot[priority]}`} />
      {priority}
    </span>
  );
}

export function ConfidenceBar({ level }: { level: "high" | "medium" | "low" }) {
  const bars = level === "high" ? 3 : level === "medium" ? 2 : 1;
  return (
    <div className="inline-flex items-center gap-1.5">
      <div className="flex gap-0.5">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className={`h-3 w-1 rounded-sm ${
              i < bars ? "bg-foreground/70" : "bg-border"
            }`}
          />
        ))}
      </div>
      <span className="text-[10px] text-mono uppercase tracking-widest text-muted-foreground">
        {level} conf
      </span>
    </div>
  );
}

export function CompetitorAvatar({
  competitor,
  size = 32,
}: {
  competitor: Competitor;
  size?: number;
}) {
  return (
    <div
      className="rounded-md flex items-center justify-center font-display font-semibold text-white shrink-0"
      style={{
        background: `linear-gradient(135deg, ${competitor.color}, ${competitor.color}cc)`,
        width: size,
        height: size,
        fontSize: size * 0.42,
      }}
    >
      {competitor.logo}
    </div>
  );
}

export function ChangeRow({
  change,
  competitor,
}: {
  change: ChangeEvent;
  competitor: Competitor;
}) {
  const meta = changeTypeMeta[change.type];
  const Icon = meta.icon;
  return (
    <Link
      to="/alerts"
      className="group relative block px-5 md:px-6 py-4 border-b border-border hover:bg-surface transition-all"
    >
      <span className="absolute left-0 top-0 h-full w-0.5 bg-primary scale-y-0 group-hover:scale-y-100 origin-top transition-transform duration-300" />
      <div className="flex items-start gap-4">
        <div className="transition-transform duration-300 group-hover:scale-105">
          <CompetitorAvatar competitor={competitor} size={36} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="text-mono text-[11px] uppercase tracking-widest text-muted-foreground">
              {competitor.name}
              <span className="mx-1.5 text-border">/</span>
              {competitor.domain}{change.page}
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] text-mono uppercase tracking-widest text-muted-foreground">
              <Icon className="h-3 w-3" />
              {meta.label}
            </span>
          </div>
          <div className="text-sm font-medium text-foreground leading-snug group-hover:text-primary transition-colors">
            {change.title}
          </div>
          <div className="mt-1.5 text-xs text-muted-foreground leading-relaxed line-clamp-2">
            {change.interpretation}
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-3">
            <PriorityPill priority={change.priority} />
            <ConfidenceBar level={change.confidence} />
            <TimeAgo iso={change.detectedAt} className="text-[11px] text-mono text-muted-foreground" />
          </div>
        </div>
        <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      </div>
    </Link>
  );
}

export function EmptyState({
  icon: Icon = AlertTriangle,
  title,
  description,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
}) {
  return (
    <div className="text-center py-16 px-5">
      <div className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-surface border border-border mb-3">
        <Icon className="h-5 w-5 text-muted-foreground" />
      </div>
      <div className="font-display text-lg">{title}</div>
      {description && (
        <div className="text-sm text-muted-foreground mt-1">{description}</div>
      )}
    </div>
  );
}

export function Sparkline({ data, color = "var(--color-primary)" }: { data: number[]; color?: string }) {
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const range = max - min || 1;
  const w = 100;
  const h = 28;
  const step = w / (data.length - 1);
  const points = data
    .map((v, i) => `${i * step},${h - ((v - min) / range) * h}`)
    .join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-7" preserveAspectRatio="none">
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
