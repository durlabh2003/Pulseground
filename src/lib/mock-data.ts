export type Priority = "high" | "medium" | "low";
export type ChangeType =
  | "pricing"
  | "feature"
  | "ui"
  | "navigation"
  | "content"
  | "positioning";
export type Confidence = "high" | "medium" | "low";

export interface Competitor {
  id: string;
  name: string;
  domain: string;
  logo: string; // letter
  color: string; // hex-ish
  category: string;
  monitoring: boolean;
  frequency: "daily" | "weekly";
  lastCrawl: string; // ISO
  pagesTracked: number;
  changesLast30d: number;
  positioning: string;
  pricingModel: string;
  keyFeatures: string[];
  activityTrend: number[]; // last 12 weeks
}

export interface ChangeEvent {
  id: string;
  competitorId: string;
  type: ChangeType;
  priority: Priority;
  confidence: Confidence;
  title: string;
  summary: string;
  interpretation: string;
  suggestedAction: string;
  detectedAt: string;
  page: string;
  evidence: {
    before: string;
    after: string;
  };
  useful?: boolean | null;
}

export interface SelfRecommendation {
  id: string;
  priority: Priority;
  category: "UX" | "Conversion" | "Accessibility" | "Content" | "Performance";
  title: string;
  description: string;
  impact: string;
  effort: "Low" | "Medium" | "High";
  page: string;
}

export const competitors: Competitor[] = [
  {
    id: "linear",
    name: "Linear",
    domain: "linear.app",
    logo: "L",
    color: "#5E6AD2",
    category: "Project Management",
    monitoring: true,
    frequency: "daily",
    lastCrawl: "2026-07-06T14:12:00Z",
    pagesTracked: 47,
    changesLast30d: 12,
    positioning: "Purpose-built for modern software teams",
    pricingModel: "Per-seat, freemium",
    keyFeatures: ["Cycles", "Roadmaps", "Insights", "Triage"],
    activityTrend: [2, 1, 3, 2, 4, 2, 5, 3, 6, 4, 7, 5],
  },
  {
    id: "notion",
    name: "Notion",
    domain: "notion.so",
    logo: "N",
    color: "#000000",
    category: "Workspace",
    monitoring: true,
    frequency: "daily",
    lastCrawl: "2026-07-06T13:44:00Z",
    pagesTracked: 82,
    changesLast30d: 21,
    positioning: "The connected workspace where better, faster work happens",
    pricingModel: "Per-seat with generous free tier",
    keyFeatures: ["AI", "Databases", "Wiki", "Docs"],
    activityTrend: [4, 5, 3, 6, 8, 5, 7, 9, 6, 8, 10, 9],
  },
  {
    id: "airtable",
    name: "Airtable",
    domain: "airtable.com",
    logo: "A",
    color: "#F82B60",
    category: "Databases",
    monitoring: true,
    frequency: "weekly",
    lastCrawl: "2026-07-04T09:20:00Z",
    pagesTracked: 61,
    changesLast30d: 4,
    positioning: "Build the apps your teams need",
    pricingModel: "Per-seat, workspace tiers",
    keyFeatures: ["Interfaces", "Automations", "AI", "Sync"],
    activityTrend: [1, 2, 1, 3, 2, 1, 2, 4, 3, 2, 3, 4],
  },
];

export const changes: ChangeEvent[] = [
  {
    id: "c1",
    competitorId: "linear",
    type: "pricing",
    priority: "high",
    confidence: "high",
    title: "Business plan price raised from $14 to $16 per seat",
    summary:
      "Linear updated the Business tier from $14/user/mo to $16/user/mo. Startup tier unchanged.",
    interpretation:
      "A 14% increase on the mid-tier suggests confidence in retention. Their Business plan sits closest to our own Team plan ($15). This narrows the price gap and weakens a common objection we hear from prospects.",
    suggestedAction:
      "Update battlecards within 24h. Consider holding our pricing steady this quarter to open a clear value gap on the sales floor.",
    detectedAt: "2026-07-06T11:24:00Z",
    page: "/pricing",
    evidence: {
      before: "Business — $14 per user / month, billed annually",
      after: "Business — $16 per user / month, billed annually",
    },
    useful: null,
  },
  {
    id: "c2",
    competitorId: "notion",
    type: "feature",
    priority: "high",
    confidence: "high",
    title: "Launched 'Notion Agents' — autonomous workspace assistants",
    summary:
      "New feature page announcing agents that can execute multi-step tasks across databases and docs. Positioned prominently in nav.",
    interpretation:
      "Direct expansion into agentic AI territory. Notion is anchoring the narrative that workspace agents belong inside the workspace, not in a separate tool. This affects our positioning as an 'AI layer on top of your stack.'",
    suggestedAction:
      "Draft a positioning response emphasizing horizontal reach across best-of-breed tools vs. lock-in. Brief the exec team before Friday.",
    detectedAt: "2026-07-06T09:02:00Z",
    page: "/product/ai",
    evidence: {
      before: "Notion AI — Ask, write, and summarize.",
      after:
        "Notion Agents — Delegate research, updates, and follow-ups to autonomous agents that work across your workspace.",
    },
    useful: true,
  },
  {
    id: "c3",
    competitorId: "notion",
    type: "ui",
    priority: "medium",
    confidence: "high",
    title: "Homepage redesign: video-first hero replaces product screenshot",
    summary:
      "Above-the-fold hero replaced static screenshot with 22s autoplay product demo. New headline: 'Work with intelligence.'",
    interpretation:
      "A move toward demo-driven conversion. Signals stronger investment in top-of-funnel storytelling. Their previous headline emphasized 'workspace' — the new one leads with 'intelligence,' reinforcing the AI narrative.",
    suggestedAction:
      "Watch bounce-rate benchmarks in the category. Consider A/B testing a video hero on our own site.",
    detectedAt: "2026-07-05T22:14:00Z",
    page: "/",
    evidence: {
      before: "Static screenshot of workspace, headline: 'The connected workspace.'",
      after: "22s autoplay demo video, headline: 'Work with intelligence.'",
    },
    useful: null,
  },
  {
    id: "c4",
    competitorId: "linear",
    type: "positioning",
    priority: "medium",
    confidence: "medium",
    title: "New 'For Startups' landing page with $50/mo flat pricing",
    summary:
      "Dedicated landing page targeting seed-stage startups. Flat $50/mo for teams up to 10 through the Linear for Startups program.",
    interpretation:
      "Aggressive PLG move into the earliest segment. This is where our free tier acquires most users. Expect competitive pressure on trial-to-paid conversion for teams sub-10.",
    suggestedAction:
      "Model impact on free-tier expansion. Consider counter-program: mentor network + credits rather than pure price.",
    detectedAt: "2026-07-04T18:40:00Z",
    page: "/startups",
    evidence: {
      before: "No dedicated startup landing page.",
      after:
        "New page: 'Linear for Startups — $50/mo flat for teams up to 10. Free for YC + Techstars.'",
    },
    useful: null,
  },
  {
    id: "c5",
    competitorId: "airtable",
    type: "feature",
    priority: "low",
    confidence: "high",
    title: "Added 'Kanban view' improvements to changelog",
    summary:
      "Minor iteration: card grouping by multi-select fields, drag-to-reorder within groups.",
    interpretation:
      "Table-stakes UX polish. Unlikely to move deals. Worth noting for feature-comparison tables.",
    suggestedAction: "Update comparison matrix at next refresh. No urgent action.",
    detectedAt: "2026-07-03T10:12:00Z",
    page: "/whatsnew",
    evidence: {
      before: "Kanban grouping limited to single-select fields.",
      after: "Kanban grouping supports multi-select + drag-reorder within groups.",
    },
    useful: true,
  },
  {
    id: "c6",
    competitorId: "notion",
    type: "navigation",
    priority: "low",
    confidence: "medium",
    title: "Top nav restructured — 'Agents' promoted, 'Templates' demoted",
    summary:
      "Primary navigation reordered. 'Agents' now sits second position. 'Templates' moved into 'Resources' dropdown.",
    interpretation:
      "Confirms the strategic bet on Agents. De-emphasizing templates signals the community-content flywheel is no longer a lead marketing asset.",
    suggestedAction: "Note in weekly digest. No immediate response required.",
    detectedAt: "2026-07-02T15:30:00Z",
    page: "/",
    evidence: {
      before: "Product · Templates · Solutions · Pricing · Docs",
      after: "Product · Agents · Solutions · Pricing · Resources",
    },
    useful: null,
  },
  {
    id: "c7",
    competitorId: "linear",
    type: "content",
    priority: "low",
    confidence: "high",
    title: "3 new customer stories published",
    summary:
      "New case studies: Ramp, Vercel, Retool. All emphasize velocity metrics.",
    interpretation:
      "Continued investment in enterprise-grade social proof. Notable: all three logos are also our prospects.",
    suggestedAction: "Share with sales; refresh our own case-study pipeline.",
    detectedAt: "2026-07-01T08:55:00Z",
    page: "/customers",
    evidence: {
      before: "24 customer stories listed.",
      after: "27 customer stories listed (Ramp, Vercel, Retool added).",
    },
    useful: null,
  },
];

export const selfRecommendations: SelfRecommendation[] = [
  {
    id: "s1",
    priority: "high",
    category: "Conversion",
    title: "Primary CTA on homepage competes with itself",
    description:
      "Three above-the-fold CTAs ('Start free', 'Book demo', 'See pricing') dilute focus. Session recordings show 34% of users hover between two CTAs before clicking away.",
    impact: "Estimated 8–14% lift on hero-to-signup conversion by consolidating to one primary + one secondary.",
    effort: "Low",
    page: "/",
  },
  {
    id: "s2",
    priority: "high",
    category: "UX",
    title: "Pricing page lacks anchor for enterprise buyers",
    description:
      "No 'Enterprise' column or contact-sales path is visible without scrolling past three self-serve tiers. Buyers with 200+ seats have no clear route on the page.",
    impact: "Loss of high-ACV inbound. Competitors surface enterprise contact above the fold.",
    effort: "Medium",
    page: "/pricing",
  },
  {
    id: "s3",
    priority: "medium",
    category: "Accessibility",
    title: "Nav dropdown fails keyboard navigation",
    description:
      "Product dropdown does not open on Enter/Space when focused via Tab. Screen readers announce as 'button' with no expanded state.",
    impact: "WCAG 2.1 AA violation. Blocks a portion of enterprise procurement review.",
    effort: "Low",
    page: "global",
  },
  {
    id: "s4",
    priority: "medium",
    category: "Content",
    title: "Feature pages read as spec sheets, not narratives",
    description:
      "Six of eight feature pages open with a bullet list. No hero use-case, no customer proof, no visual demonstration in the first viewport.",
    impact: "Weakens mid-funnel narrative — sales still relies on live demo to convey value.",
    effort: "High",
    page: "/features/*",
  },
  {
    id: "s5",
    priority: "low",
    category: "Performance",
    title: "Homepage LCP is 3.2s on mobile 4G",
    description:
      "Largest contentful paint driven by an unoptimized 480kb hero image. Above Google's 2.5s 'good' threshold.",
    impact: "Modest SEO risk. No measurable user-behavior impact yet.",
    effort: "Low",
    page: "/",
  },
];

export const kpis = {
  activeCompetitors: 3,
  pagesMonitored: 190,
  changesThisWeek: 14,
  highPriorityOpen: 2,
  crawlSuccessRate: 97.4,
  timeToFirstInsight: "18h",
};

export const weeklyDigest = {
  weekOf: "Jun 30 – Jul 6, 2026",
  headline: "Two high-priority moves this week — both from AI-adjacent players",
  summary:
    "Notion launched 'Agents' and Linear increased Business-tier pricing by 14%. Together these compress the competitive gap on our two most-common objections: AI depth and pricing.",
  highlights: [
    "Notion 'Agents' launch reshapes the AI-in-workspace narrative",
    "Linear Business tier now $16/seat — narrows gap with our Team plan",
    "Linear opened a startup-targeted flat-rate program at $50/mo",
  ],
  metrics: {
    crawlsCompleted: 41,
    changesDetected: 14,
    highPriority: 2,
    mediumPriority: 5,
    lowPriority: 7,
  },
};

export const activityHeatmap = Array.from({ length: 12 }, (_, w) =>
  Array.from({ length: 7 }, (_, d) => ({
    week: w,
    day: d,
    count: Math.max(
      0,
      Math.round(
        Math.sin((w * 7 + d) * 0.7) * 2 + Math.random() * 3 + (w > 8 ? 2 : 0),
      ),
    ),
  })),
).flat();
