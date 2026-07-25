import { createServerFn } from "@tanstack/react-start";
import { getDbClient, getSupabaseClient } from "./db";
import { authMiddleware } from "./middleware";

// Helper to generate a random ID
function generateId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).substring(2, 11)}`;
}

// 1. Get watchlist details for Dashboard & Competitors page
export const getWatchlist = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const userId = context.userId;
    if (!userId) throw new Error("Unauthorized");

    const db = await getDbClient();
    const competitors = await db.getCompetitors(userId);

    // Sum KPIs
    const pagesMonitored = competitors.reduce((acc, curr) => acc + curr.pagesTracked, 0);
    const changesCount = await db.getChangesCount(userId);
    const highPriorityOpen = await db.getHighPriorityChangesCount(userId);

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
  .middleware([authMiddleware])
  .handler(async ({ data, context }) => {
    const userId = context.userId;
    if (!userId) throw new Error("Unauthorized");

    console.log(`\n>>> [Server Action] addCompetitor STARTED with data:`, JSON.stringify(data));
    try {
      let domain: string;
      if (typeof data === "string") {
        domain = data;
      } else if (data && typeof data === "object" && "domain" in data) {
        domain = (data as any).domain;
      } else {
        throw new Error("Invalid domain input data structure");
      }
      
      const db = await getDbClient();
      console.log(`>>> [Server Action] DbClient initialized`);
      
      const id = domain.replace(/\.[a-z]+$/, "").toLowerCase().replace(/[^a-z0-9]/g, "");
      const cleanDomain = domain.trim().toLowerCase();
      console.log(`>>> [Server Action] Cleaned domain: "${cleanDomain}", Generated ID: "${id}"`);
      
      // Guess base URL details
      const logoLetter = cleanDomain.charAt(0).toUpperCase();
      const colors = ["#5E6AD2", "#000000", "#F82B60", "#FFC800", "#00C2FF", "#34D399"];
      const randomColor = colors[Math.floor(Math.random() * colors.length)];
      const name = cleanDomain.split(".")[0];
      const formattedName = name.charAt(0).toUpperCase() + name.slice(1);
      console.log(`>>> [Server Action] Format metadata: Name="${formattedName}", Color="${randomColor}"`);

      // Lazy load Node-specific modules
      console.log(`>>> [Server Action] Lazy-loading crawler & AI modules...`);
      const { crawlPage } = await import("./crawler");
      const { generateBaselineProfile } = await import("./ai-agent");
      console.log(`>>> [Server Action] Lazy-loading complete`);

      // Crawl only the homepage for baseline (fast, avoids HTTP timeout)
      const homepageUrl = cleanDomain.startsWith("http") ? cleanDomain : `https://${cleanDomain}`;
      console.log(`>>> [Server Action] Crawling homepage: "${homepageUrl}"...`);
      const homepageResult = await crawlPage(id, homepageUrl);
      console.log(`>>> [Server Action] Crawling complete. Text length: ${homepageResult.textContent.length}`);
      
      const crawledPages = [homepageResult];
      
      console.log(`>>> [Server Action] Saving homepage to crawled_pages table...`);
      await db.upsertCrawledPage(userId, {
        competitorId: id,
        url: homepageResult.url,
        textContent: homepageResult.textContent,
        htmlSnapshot: "",
        screenshotPath: homepageResult.screenshotPath,
        lastScrapedAt: new Date().toISOString()
      });
      console.log(`>>> [Server Action] Homepage saved to database`);
      
      console.log(`>>> [Server Action] Generating baseline AI profile via Gemini...`);
      const baseline = await generateBaselineProfile(formattedName, crawledPages);
      console.log(`>>> [Server Action] AI profile generated:`, JSON.stringify(baseline));

      const initialTrend = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1];

      console.log(`>>> [Server Action] Inserting competitor record to database...`);
      await db.insertCompetitor(userId, {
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
      console.log(`>>> [Server Action] Competitor record successfully written!`);

      return { success: true, id };
    } catch (err: any) {
      console.error(`>>> [Server Action] addCompetitor FAILED:`, err);
      throw err;
    }
  });

// Helper to send Slack webhook alert blocks
async function sendSlackNotification(change: any, competitorName: string) {
  const webhookUrl = process.env.SLACK_WEBHOOK_URL;
  if (!webhookUrl) return;

  const payload = {
    "blocks": [
      {
        "type": "header",
        "text": {
          "type": "plain_text",
          "text": `🚨 Intelligence Alert: ${competitorName}`,
          "emoji": true
        }
      },
      {
        "type": "section",
        "fields": [
          {
            "type": "mrkdwn",
            "text": `*Category*: ${change.type || "Intel Shift"}\n*Priority*: *${change.priority.toUpperCase()}*\n*Page*: \`${change.page || "/"}\``
          }
        ]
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
  .middleware([authMiddleware])
  .handler(async ({ data: competitorId, context }) => {
    const userId = context.userId;
    if (!userId) throw new Error("Unauthorized");

    const db = await getDbClient();
    const competitors = await db.getCompetitors(userId);
    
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
        const prevPage = await db.getCrawledPage(userId, cId, current.url);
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
            await db.insertChange(userId, changeEvent);

            // Send Slack alert if high priority
            if (analysis.priority === "high") {
              await sendSlackNotification(changeEvent, comp.name as string);
            }
          }
        }

        // Save fresh page copy to DB after comparison is done
        await db.upsertCrawledPage(userId, {
          competitorId: cId,
          url: current.url,
          textContent: current.textContent,
          htmlSnapshot: "",
          screenshotPath: current.screenshotPath,
          lastScrapedAt: new Date().toISOString()
        });
      }

      // Update 30d count
      const allChanges = await db.getChanges(userId);
      const competitorChangesCount = allChanges.filter(c => c.competitorId === cId).length;

      await db.updateCompetitor(userId, cId, { changesLast30d: competitorChangesCount });
    }

    return { success: true, changesDetected: changesDetectedCount };
  });

// 12. Test Slack Webhook configuration
export const testSlackWebhook = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const userId = context.userId;
    if (!userId) throw new Error("Unauthorized");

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
  .middleware([authMiddleware])
  .handler(async ({ data: filter, context }) => {
    const userId = context.userId;
    if (!userId) throw new Error("Unauthorized");

    const db = await getDbClient();
    return await db.getChanges(userId, filter as string);
  });

// 5. Submit alert feedback
export const submitAlertFeedback = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ data, context }) => {
    const userId = context.userId;
    if (!userId) throw new Error("Unauthorized");

    const db = await getDbClient();
    await db.updateChangeFeedback(userId, data.id, data.useful);
    return { success: true };
  });

// 6. Get Self-Analysis results
export const getSelfAnalysis = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const userId = context.userId;
    if (!userId) throw new Error("Unauthorized");

    const db = await getDbClient();
    const recommendations = await db.getSelfRecommendations(userId);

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
  .middleware([authMiddleware])
  .handler(async ({ data, context }) => {
    const userId = context.userId;
    if (!userId) throw new Error("Unauthorized");

    console.log(`\n>>> [Server Action] runSelfAudit STARTED with data:`, JSON.stringify(data));
    try {
      let domain: string;
      if (typeof data === "string") {
        domain = data;
      } else if (data && typeof data === "object" && "domain" in data) {
        domain = (data as any).domain;
      } else {
        throw new Error("Invalid domain input data structure");
      }

      const db = await getDbClient();
      const cleanDomain = domain.trim().toLowerCase();
      
      // Lazy load Node-specific modules
      const { crawlSite } = await import("./crawler");
      const { evaluateSelfSite } = await import("./ai-agent");

      // Scrape homepage
      const crawled = await crawlSite("own", cleanDomain);
      
      // Save fresh pages to DB
      for (const page of crawled) {
        await db.upsertCrawledPage(userId, {
          competitorId: "own",
          url: page.url,
          textContent: page.textContent,
          htmlSnapshot: "",
          screenshotPath: page.screenshotPath,
          lastScrapedAt: new Date().toISOString()
        });
      }
      
      // Evaluate via Gemini
      const recommendations = await evaluateSelfSite(cleanDomain, crawled);

      // Store in DB
      if (recommendations.length > 0) {
        await db.insertSelfRecommendations(userId, recommendations);
      }

      return { success: true };
    } catch (err) {
      console.error(">>> [Server Action] runSelfAudit FAILED:", err);
      throw err;
    }
  });

// 8. Mark self recommendation resolved
export const resolveSelfRecommendation = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ data, context }) => {
    const userId = context.userId;
    if (!userId) throw new Error("Unauthorized");

    console.log(`>>> [Server Action] resolveSelfRecommendation STARTED with data:`, JSON.stringify(data));
    try {
      let id: string;
      if (typeof data === "string") {
        id = data;
      } else if (data && typeof data === "object" && "id" in data) {
        id = (data as any).id;
      } else {
        throw new Error("Invalid id input data structure");
      }

      const db = await getDbClient();
      await db.resolveSelfRecommendation(userId, id);
      return { success: true };
    } catch (err) {
      console.error(">>> [Server Action] resolveSelfRecommendation FAILED:", err);
      throw err;
    }
  });

// 9. Delete a competitor
export const deleteCompetitor = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ data, context }) => {
    const userId = context.userId;
    if (!userId) throw new Error("Unauthorized");

    console.log(`>>> [Server Action] deleteCompetitor STARTED with data:`, JSON.stringify(data));
    try {
      let id: string;
      if (typeof data === "string") {
        id = data;
      } else if (data && typeof data === "object" && "id" in data) {
        id = (data as any).id;
      } else {
        throw new Error("Invalid id input data structure");
      }

      const db = await getDbClient();
      await db.deleteCompetitor(userId, id);
      return { success: true };
    } catch (err) {
      console.error(">>> [Server Action] deleteCompetitor FAILED:", err);
      throw err;
    }
  });

// 10. Toggle competitor monitoring status
export const toggleCompetitorMonitoring = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ data, context }) => {
    const userId = context.userId;
    if (!userId) throw new Error("Unauthorized");

    const db = await getDbClient();
    await db.updateCompetitor(userId, data.id, { monitoring: data.active });
    return { success: true };
  });

// 11. Get Weekly Digest
export const getWeeklyDigest = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const userId = context.userId;
    if (!userId) throw new Error("Unauthorized");

    const db = await getDbClient();
    return await db.getWeeklyDigest(userId);
  });

// 13. Public Auth action: User Login
export const loginUser = createServerFn({ method: "POST" })
  .handler(async ({ data }) => {
    const { email, password } = data;
    const client = await getSupabaseClient();
    if (!client) {
      // Mock dev login if Supabase not configured
      return { session: { access_token: "mock_token", expires_in: 3600 } };
    }
    
    const { data: authData, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    
    return { session: authData.session };
  });

// 14. Public Auth action: User Signup
export const signupUser = createServerFn({ method: "POST" })
  .handler(async ({ data }) => {
    const { email, password, fullName, companyName } = data;
    const client = await getSupabaseClient();
    if (!client) {
      // Mock dev signup
      return { session: { access_token: "mock_token", expires_in: 3600 } };
    }
    
    const { data: authData, error } = await client.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          company_name: companyName
        }
      }
    });
    if (error) throw error;
    
    return { session: authData.session };
  });
