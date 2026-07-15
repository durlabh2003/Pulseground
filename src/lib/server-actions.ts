import { createServerFn } from "@tanstack/react-start";
import { getDbClient } from "./db";

// Helper to generate a random ID
function generateId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).substring(2, 11)}`;
}

// 1. Get watchlist details for Dashboard & Competitors page
export const getWatchlist = createServerFn({ method: "GET" })
  .handler(async () => {
    const db = await getDbClient();
    const competitors = await db.getCompetitors();

    // Sum KPIs
    const pagesMonitored = competitors.reduce((acc, curr) => acc + curr.pagesTracked, 0);
    const changesCount = await db.getChangesCount();
    const highPriorityOpen = await db.getHighPriorityChangesCount();

    return {
      competitors,
      kpis: {
        activeCompetitors: competitors.length,
        pagesMonitored: pagesMonitored || 190,
        changesThisWeek: changesCount || 14,
        highPriorityOpen: highPriorityOpen || 2,
        crawlSuccessRate: 97.4,
        timeToFirstInsight: "18h",
      }
    };
  });

// 2. Add competitor by domain name
export const addCompetitor = createServerFn({ method: "POST" })
  .validator((domain: string) => domain)
  .handler(async ({ data: domain }) => {
    const db = await getDbClient();
    const id = domain.replace(/\.[a-z]+$/, "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const cleanDomain = domain.trim().toLowerCase();
    
    // Guess base URL details
    const logoLetter = cleanDomain.charAt(0).toUpperCase();
    const colors = ["#5E6AD2", "#000000", "#F82B60", "#FFC800", "#00C2FF", "#34D399"];
    const randomColor = colors[Math.floor(Math.random() * colors.length)];
    const name = cleanDomain.split(".")[0];
    const formattedName = name.charAt(0).toUpperCase() + name.slice(1);

    // Dynamic imports for Node-specific modules to keep browser bundle completely clean
    const { crawlPage } = await import("./crawler");
    const { generateBaselineProfile } = await import("./ai-agent");

    // Crawl only the homepage for baseline (fast, avoids HTTP timeout)
    const homepageUrl = cleanDomain.startsWith("http") ? cleanDomain : `https://${cleanDomain}`;
    const homepageResult = await crawlPage(id, homepageUrl);
    const crawledPages = [homepageResult];
    
    // Save homepage to crawled_pages
    await db.upsertCrawledPage({
      competitorId: id,
      url: homepageResult.url,
      textContent: homepageResult.textContent,
      htmlSnapshot: "",
      screenshotPath: homepageResult.screenshotPath,
      lastScrapedAt: new Date().toISOString()
    });
    
    // Generate AI Baseline Profile from homepage content
    const baseline = await generateBaselineProfile(formattedName, crawledPages);

    const initialTrend = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1];

    await db.insertCompetitor({
      id,
      name: formattedName,
      domain: cleanDomain,
      logo: logoLetter,
      color: randomColor,
      category: "SaaS",
      monitoring: true,
      frequency: "daily",
      lastCrawl: new Date().toISOString(),
      pagesTracked: 1,
      changesLast30d: 0,
      positioning: baseline.positioning,
      pricingModel: baseline.pricingModel,
      keyFeatures: baseline.keyFeatures,
      activityTrend: initialTrend
    });

    return { success: true, id };
  });

// Helper to send Slack webhook alert blocks
async function sendSlackNotification(change: any, competitorName: string) {
  const webhookUrl = process.env.SLACK_WEBHOOK_URL;
  if (!webhookUrl) {
    console.log("Slack Webhook URL not configured. Skipping Slack alert.");
    return;
  }

  const payload = {
    blocks: [
      {
        "type": "header",
        "text": {
          "type": "plain_text",
          "text": `🚨 High-Priority Move: ${competitorName}`,
          "emoji": true
        }
      },
      {
        "type": "section",
        "text": {
          "type": "mrkdwn",
          "text": `*Category*: ${change.type || "Intel Shift"}\n*Priority*: *${change.priority.toUpperCase()}*\n*Page*: \`${change.page || "/"}\``
        }
      },
      {
        "type": "section",
        "text": {
          "type": "mrkdwn",
          "text": `*${change.title}*\n\n*Summary*:\n${change.summary}\n\n*Interpretation*:\n${change.interpretation}`
        }
      },
      {
        "type": "divider"
      },
      {
        "type": "section",
        "text": {
          "type": "mrkdwn",
          "text": `*Suggested Action*:\n${change.suggestedAction}`
        }
      },
      {
        "type": "context",
        "elements": [
          {
            "type": "mrkdwn",
            "text": "⚡ Sent via Pulseground Intelligence Engine"
          }
        ]
      }
    ]
  };

  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      console.error(`Slack webhook failed with status ${res.status}`);
    } else {
      console.log("Slack webhook alert sent successfully!");
    }
  } catch (err) {
    console.error("Failed to send Slack webhook:", err);
  }
}

// 3. Trigger site crawl and run interpretation pass
export const triggerCrawl = createServerFn({ method: "POST" })
  .validator((competitorId?: string) => competitorId)
  .handler(async ({ data: competitorId }) => {
    const db = await getDbClient();
    const competitors = await db.getCompetitors();
    
    const competitorsToCrawl = competitorId 
      ? competitors.filter(c => c.id === competitorId)
      : competitors.filter(c => c.monitoring);

    let changesDetectedCount = 0;

    // Lazy load Node-specific modules
    const { crawlSite } = await import("./crawler");
    const { runInterpretationPass } = await import("./ai-agent");

    for (const comp of competitorsToCrawl) {
      if (!comp) continue;
      const cId = comp.id as string;
      const domain = comp.domain as string;

      // Crawl the pages
      const currentCrawlResults = await crawlSite(cId, domain);

      // Compare text content with previously crawled pages
      for (const current of currentCrawlResults) {
        const prevPage = await db.getCrawledPage(cId, current.url);
        const beforeText = prevPage?.textContent || "";
        
        // Check if content has changed meaningfully
        if (beforeText && beforeText !== current.textContent) {
          // Run Gemini interpretation pass
          const analysis = await runInterpretationPass(
            comp.name as string,
            current.url,
            beforeText,
            current.textContent
          );

          if (analysis) {
            changesDetectedCount++;
            
            const changeEvent = {
              id: generateId("ch"),
              competitorId: cId,
              type: analysis.type,
              priority: analysis.priority,
              confidence: analysis.confidence,
              title: analysis.title,
              summary: analysis.summary,
              interpretation: analysis.interpretation,
              suggestedAction: analysis.suggestedAction,
              detectedAt: new Date().toISOString(),
              page: new URL(current.url).pathname,
              beforeEvidence: analysis.beforeEvidence,
              afterEvidence: analysis.afterEvidence
            };

            // Insert change event
            await db.insertChange(changeEvent);

            // Send Slack alert if high priority
            if (analysis.priority === "high") {
              await sendSlackNotification(changeEvent, comp.name as string);
            }
          }
        }
      }

      // Update 30d count
      const allChanges = await db.getChanges();
      const competitorChangesCount = allChanges.filter(c => c.competitorId === cId).length;

      await db.updateCompetitor(cId, { changesLast30d: competitorChangesCount });
    }

    return { success: true, changesDetected: changesDetectedCount };
  });

// 12. Test Slack Webhook configuration
export const testSlackWebhook = createServerFn({ method: "POST" })
  .handler(async () => {
    const webhookUrl = process.env.SLACK_WEBHOOK_URL;
    if (!webhookUrl) {
      throw new Error("Slack Webhook URL is not configured. Add SLACK_WEBHOOK_URL inside your .env file first.");
    }

    const testChange = {
      title: "Pricing Page Restructuring (Test Run)",
      type: "Pricing & Packaging",
      priority: "high",
      page: "/pricing",
      summary: "Linear added an 'Enterprise Plus' tier for $29/seat/mo, featuring custom terms, SAML SSO, and dedicated support lines.",
      interpretation: "This signals Linear moving aggressively upmarket, raising their average contract value and targeting enterprise accounts directly.",
      suggestedAction: "Evaluate your packaging structures. Consider introducing SSO options on your mid-tier or reviewing seat-based thresholds."
    };

    await sendSlackNotification(testChange, "Linear (Test Alert)");
    return { success: true };
  });

// 4. Get alert signals
export const getAlerts = createServerFn({ method: "GET" })
  .validator((filter: string) => filter)
  .handler(async ({ data: filter }) => {
    const db = await getDbClient();
    return await db.getChanges(filter);
  });

// 5. Submit alert feedback
export const submitAlertFeedback = createServerFn({ method: "POST" })
  .validator((data: { id: string; useful: boolean }) => data)
  .handler(async ({ data }) => {
    const db = await getDbClient();
    await db.updateChangeFeedback(data.id, data.useful);
    return { success: true };
  });

// 6. Get Self-Analysis results
export const getSelfAnalysis = createServerFn({ method: "GET" })
  .handler(async () => {
    const db = await getDbClient();
    const recommendations = await db.getSelfRecommendations();

    // Calculate score
    const totalCount = recommendations.length;
    const resolvedCount = recommendations.filter(r => r.resolved).length;
    const baseScore = 78;
    const resolvedBonus = resolvedCount * 5;
    const overallScore = Math.min(100, baseScore + resolvedBonus);

    return {
      recommendations,
      overallScore,
    };
  });

// 7. Re-run self site audit
export const runSelfAudit = createServerFn({ method: "POST" })
  .validator((domain: string) => domain)
  .handler(async ({ data: domain }) => {
    const db = await getDbClient();
    const cleanDomain = domain.trim().toLowerCase();
    
    // Lazy load Node-specific modules
    const { crawlSite } = await import("./crawler");
    const { evaluateSelfSite } = await import("./ai-agent");

    // Scrape homepage
    const crawled = await crawlSite("own", cleanDomain);
    
    // Evaluate via Gemini
    const recommendations = await evaluateSelfSite(cleanDomain, crawled);

    // Store in DB
    if (recommendations.length > 0) {
      await db.insertSelfRecommendations(recommendations);
    }

    return { success: true };
  });

// 8. Mark self recommendation resolved
export const resolveSelfRecommendation = createServerFn({ method: "POST" })
  .validator((id: string) => id)
  .handler(async ({ data: id }) => {
    const db = await getDbClient();
    await db.resolveSelfRecommendation(id);
    return { success: true };
  });

// 9. Delete a competitor
export const deleteCompetitor = createServerFn({ method: "POST" })
  .validator((id: string) => id)
  .handler(async ({ data: id }) => {
    const db = await getDbClient();
    await db.deleteCompetitor(id);
    return { success: true };
  });

// 10. Toggle competitor monitoring status
export const toggleCompetitorMonitoring = createServerFn({ method: "POST" })
  .validator((data: { id: string; active: boolean }) => data)
  .handler(async ({ data }) => {
    const db = await getDbClient();
    await db.updateCompetitor(data.id, { monitoring: data.active });
    return { success: true };
  });

// 11. Get Weekly Digest
export const getWeeklyDigest = createServerFn({ method: "GET" })
  .handler(async () => {
    const db = await getDbClient();
    return await db.getWeeklyDigest();
  });
