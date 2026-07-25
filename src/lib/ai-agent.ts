import * as dotenv from "dotenv";

dotenv.config();

// Helper to get GoogleGenAI client if API key is present (loaded asynchronously)
async function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  const { GoogleGenAI } = await import("@google/genai");
  return new GoogleGenAI({ apiKey });
}

export interface BaselineProfile {
  positioning: string;
  pricingModel: string;
  keyFeatures: string[];
}

export interface SelfRecommendation {
  id: string;
  priority: "high" | "medium" | "low";
  category: "UX" | "Conversion" | "Accessibility" | "Content" | "Performance";
  title: string;
  description: string;
  impact: string;
  effort: "Low" | "Medium" | "High";
  page: string;
}

export interface InterpretedChange {
  type: "pricing" | "feature" | "ui" | "navigation" | "content" | "positioning";
  priority: "high" | "medium" | "low";
  confidence: "high" | "medium" | "low";
  title: string;
  summary: string;
  interpretation: string;
  suggestedAction: string;
  beforeEvidence: string;
  afterEvidence: string;
}

export interface WeeklyDigestData {
  headline: string;
  summary: string;
  highlights: string[];
}

// 1. Generate Baseline Profile for a newly tracked competitor
export async function generateBaselineProfile(
  name: string,
  crawledPages: Array<{ url: string; textContent: string }>
): Promise<BaselineProfile> {
  const ai = await getAiClient();
  if (!ai) {
    console.warn("GEMINI_API_KEY not found. Using fallback baseline profile.");
    return {
      positioning: `Leading platform in the ${name} space.`,
      pricingModel: "Per-seat pricing, starting at $15/user/month.",
      keyFeatures: ["Core Dashboard", "Collaboration", "Integrations", "AI Assist"],
    };
  }

  const pagesSummary = crawledPages
    .map(p => `URL: ${p.url}\nCONTENT:\n${p.textContent.slice(0, 3000)}\n---`)
    .join("\n");

  const prompt = `You are a Competitive Intelligence Agent. Analyze the following scraped page contents from competitor "${name}" and return a structured JSON response matching the following schema. Keep descriptions concise and targeted.

JSON Schema:
{
  "positioning": "Tagline or positioning statement explaining how they differentiate",
  "pricingModel": "Summary of pricing structure (e.g. Free Tier, Per-seat pricing, Custom enterprise)",
  "keyFeatures": ["Feature 1", "Feature 2", "Feature 3", "Feature 4"]
}

Scraped Pages data:
${pagesSummary}

Respond ONLY with valid JSON. Do not include markdown code block syntax.`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
    });

    const text = response.text?.trim() || "";
    const cleanedText = text.replace(/^```json/, "").replace(/```$/, "").trim();
    return JSON.parse(cleanedText) as BaselineProfile;
  } catch (err) {
    console.error("Gemini baseline profile generation failed:", err);
    return {
      positioning: "A competitor in project management and workspace optimization.",
      pricingModel: "Pricing details could not be parsed dynamically. Usually per-seat or usage-based.",
      keyFeatures: ["Workspace Collaboration", "Task Tracking", "API Integrations"],
    };
  }
}

// 2. Evaluate own site to generate prioritised UX/Conversion/Accessibility recommendations
export async function evaluateSelfSite(
  domain: string,
  crawledPages: Array<{ url: string; textContent: string }>
): Promise<SelfRecommendation[]> {
  const ai = await getAiClient();
  if (!ai) {
    console.warn("GEMINI_API_KEY not found. Using fallback self recommendations.");
    return [
      {
        id: "s_rec_fb1",
        priority: "high",
        category: "Conversion",
        title: "Consolidate Multiple Competing Hero CTAs",
        description: "Your landing page features three conflicting buttons ('Book Demo', 'Start Free Trial', 'Contact Sales') in close proximity. This creates choice fatigue and dilutes signup rates.",
        impact: "Consolidating to one clear primary CTA and one secondary CTA can lift signup conversion by 5-10%.",
        effort: "Low",
        page: "/",
      },
      {
        id: "s_rec_fb2",
        priority: "medium",
        category: "UX",
        title: "Enterprise contact option is buried",
        description: "High-volume clients have no quick way to request bulk sales info above the fold, causing high bounce rates among enterprise buyers.",
        impact: "Surfacing an 'Enterprise' tab or quick-contact button could boost enterprise pipeline inquiries.",
        effort: "Medium",
        page: "/pricing",
      }
    ];
  }

  const pagesSummary = crawledPages
    .map(p => `URL: ${p.url}\nCONTENT:\n${p.textContent.slice(0, 3000)}\n---`)
    .join("\n");

  const prompt = `You are an expert AI product designer and UX research consultant. Evaluate the following pages crawled from our own website "${domain}" and detect issues regarding UX, Conversion Rate Optimization (CRO), Accessibility, Content Clarity, and Performance.
Return a structured JSON list of up to 4 recommendations.

JSON Schema (return a JSON array):
[
  {
    "id": "unique_string_id",
    "priority": "high" | "medium" | "low",
    "category": "UX" | "Conversion" | "Accessibility" | "Content" | "Performance",
    "title": "Short descriptive title of recommendation",
    "description": "Elaborate the finding and why it is a bottleneck",
    "impact": "Expected outcome / conversion lift metric estimate",
    "effort": "Low" | "Medium" | "High",
    "page": "relative page route (e.g. '/' or '/pricing')"
  }
]

Scraped Page Data:
${pagesSummary}

Respond ONLY with valid JSON. Do not include markdown code block syntax.`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
    });

    const text = response.text?.trim() || "";
    const cleanedText = text.replace(/^```json/, "").replace(/```$/, "").trim();
    return JSON.parse(cleanedText) as SelfRecommendation[];
  } catch (err) {
    console.error("Gemini self-analysis failed:", err);
    return [];
  }
}

// 3. Compare before vs after contents and perform the reasoning/interpretation pass
export async function runInterpretationPass(
  competitorName: string,
  pageUrl: string,
  beforeContent: string,
  afterContent: string
): Promise<InterpretedChange | null> {
  const ai = await getAiClient();
  if (!ai) {
    console.warn("GEMINI_API_KEY not found. Mocking AI change interpretation.");
    return {
      type: "content",
      priority: "medium",
      confidence: "high",
      title: "Content updates detected on home page",
      summary: "Competitor updated their marketing copy and headers.",
      interpretation: "They are focusing more on collaboration features, which might represent a shift to target mid-market teams.",
      suggestedAction: "Monitor their social media and marketing campaign shifts this week.",
      beforeEvidence: beforeContent.slice(0, 150),
      afterEvidence: afterContent.slice(0, 150),
    };
  }

  const prompt = `You are a Competitive Intelligence Officer. A change was detected on competitor "${competitorName}" page "${pageUrl}".
Analyze the "Before Scraped Text" and "After Scraped Text" below. Determine if a meaningful change occurred (pricing update, feature release, UI/copy redesign, navigation adjustment, positioning shift).
If it's just minor noise (like a timestamp change or counter update), you can return null.
Otherwise, return a JSON response explaining the business significance.

JSON Schema:
{
  "type": "pricing" | "feature" | "ui" | "navigation" | "content" | "positioning",
  "priority": "high" | "medium" | "low",
  "confidence": "high" | "medium" | "low",
  "title": "Concise, punchy title summarizing the change",
  "summary": "Factual summary of what exactly changed",
  "interpretation": "So what? Why does this matter to our business? What are they signaling?",
  "suggestedAction": "Suggested counter-move or product/sales action",
  "beforeEvidence": "Snippet/sentence of text showing the old version",
  "afterEvidence": "Snippet/sentence of text showing the new version"
}

Before Scraped Text:
${beforeContent.slice(0, 15000)}

After Scraped Text:
${afterContent.slice(0, 15000)}

Respond ONLY with valid JSON or null. Do not include markdown code block syntax.`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
    });

    const text = response.text?.trim() || "";
    const cleanedText = text.replace(/^```json/, "").replace(/```$/, "").trim();
    if (cleanedText === "null") {
      return null;
    }
    return JSON.parse(cleanedText) as InterpretedChange;
  } catch (err) {
    console.error("Gemini interpretation pass failed:", err);
    return null;
  }
}

// 4. Generate Weekly Digest summarizing detected changes
export async function generateWeeklyDigest(
  weekOf: string,
  changesList: Array<{ competitorName: string; title: string; summary: string; type: string }>
): Promise<WeeklyDigestData> {
  const ai = await getAiClient();
  if (!ai) {
    console.warn("GEMINI_API_KEY not found. Returning fallback weekly digest.");
    return {
      headline: "Competitor activity continues to ramp up, focusing on price optimizations.",
      summary: "We tracked pricing and positioning changes across monitored SaaS platforms. The adjustments reflect standard mid-year tier optimization.",
      highlights: [
        "Monitored pricing adjustments indicate category margin focus.",
        "Increased landing page iterations emphasizing fast setup times.",
        "Competitors continue to trim down nav elements to optimize trial funnels."
      ]
    };
  }

  const changesSummary = changesList
    .map(c => `- [${c.competitorName}] (${c.type}): ${c.title} -> ${c.summary}`)
    .join("\n");

  const prompt = `You are a Competitive Analyst. Synthesize the following competitor changes detected during the week of "${weekOf}" and write an executive weekly digest.

JSON Schema:
{
  "headline": "A short, engaging headline summary of the week (max 12 words)",
  "summary": "A 2-3 sentence overview paragraph describing the key trends and takeaways of competitor movements this week.",
  "highlights": [
    "Highlight 1: concise sentence highlighting the most important change",
    "Highlight 2: concise sentence",
    "Highlight 3: concise sentence"
  ]
}

Competitor Changes this week:
${changesSummary}

Respond ONLY with valid JSON. Do not include markdown code block syntax.`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
    });

    const text = response.text?.trim() || "";
    const cleanedText = text.replace(/^```json/, "").replace(/```$/, "").trim();
    return JSON.parse(cleanedText) as WeeklyDigestData;
  } catch (err) {
    console.error("Gemini digest generation failed:", err);
    return {
      headline: "Weekly updates compiled.",
      summary: "Competitor adjustments remain steady.",
      highlights: ["No major alerts recorded."]
    };
  }
}
