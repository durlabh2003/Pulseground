import { existsSync, mkdirSync } from "fs";
import { join } from "path";

// Normalizes URLs to prevent trailing slash mismatches in DB lookups
export function normalizeUrl(url: string): string {
  if (!url) return url;
  let u = url.trim();
  if (u.endsWith("/")) {
    u = u.slice(0, -1);
  }
  return u;
}

// Define the unified DbClient Repository Interface
export interface DbClient {
  getCompetitors(): Promise<any[]>;
  insertCompetitor(data: any): Promise<void>;
  updateCompetitor(id: string, updates: any): Promise<void>;
  deleteCompetitor(id: string): Promise<void>;
  
  getChanges(priorityFilter?: string): Promise<any[]>;
  getChangesCount(): Promise<number>;
  getHighPriorityChangesCount(): Promise<number>;
  insertChange(data: any): Promise<void>;
  updateChangeFeedback(id: string, useful: boolean): Promise<void>;
  
  getSelfRecommendations(): Promise<any[]>;
  insertSelfRecommendations(recs: any[]): Promise<void>;
  resolveSelfRecommendation(id: string): Promise<void>;
  
  getWeeklyDigest(): Promise<any | null>;
  insertWeeklyDigest(data: any): Promise<void>;
  
  getCrawledPage(competitorId: string, url: string): Promise<any | null>;
  upsertCrawledPage(data: any): Promise<void>;
}

// ----------------------------------------------------
// 1. SQLite Repository Implementation
// ----------------------------------------------------
class SQLiteDbClient implements DbClient {
  private db: any;

  constructor(dbInstance: any) {
    this.db = dbInstance;
  }

  async getCompetitors(): Promise<any[]> {
    const res = await this.db.execute("SELECT * FROM competitors");
    return res.rows.map((r: any) => ({
      id: r.id,
      name: r.name,
      domain: r.domain,
      logo: r.logo,
      color: r.color,
      category: r.category,
      monitoring: r.monitoring === 1,
      frequency: r.frequency,
      lastCrawl: r.lastCrawl || "",
      pagesTracked: Number(r.pagesTracked ?? 0),
      changesLast30d: Number(r.changesLast30d ?? 0),
      positioning: r.positioning || "",
      pricingModel: r.pricingModel || "",
      keyFeatures: JSON.parse(r.keyFeatures || "[]"),
      activityTrend: JSON.parse(r.activityTrend || "[]"),
    }));
  }

  async insertCompetitor(c: any): Promise<void> {
    await this.db.execute({
      sql: `INSERT OR REPLACE INTO competitors 
        (id, name, domain, logo, color, category, monitoring, frequency, lastCrawl, pagesTracked, changesLast30d, positioning, pricingModel, keyFeatures, activityTrend)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        c.id, c.name, c.domain, c.logo, c.color, c.category,
        c.monitoring ? 1 : 0, c.frequency, c.lastCrawl, c.pagesTracked, c.changesLast30d,
        c.positioning, c.pricingModel, JSON.stringify(c.keyFeatures), JSON.stringify(c.activityTrend)
      ]
    });
  }

  async updateCompetitor(id: string, updates: any): Promise<void> {
    const sets: string[] = [];
    const args: any[] = [];
    
    for (const [key, value] of Object.entries(updates)) {
      sets.push(`${key} = ?`);
      if (typeof value === "object" && value !== null) {
        args.push(JSON.stringify(value));
      } else if (typeof value === "boolean") {
        args.push(value ? 1 : 0);
      } else {
        args.push(value);
      }
    }
    
    args.push(id);
    await this.db.execute({
      sql: `UPDATE competitors SET ${sets.join(", ")} WHERE id = ?`,
      args
    });
  }

  async deleteCompetitor(id: string): Promise<void> {
    await this.db.execute({ sql: "DELETE FROM competitors WHERE id = ?", args: [id] });
    await this.db.execute({ sql: "DELETE FROM changes WHERE competitorId = ?", args: [id] });
    await this.db.execute({ sql: "DELETE FROM crawled_pages WHERE competitorId = ?", args: [id] });
  }

  async getChanges(priorityFilter?: string): Promise<any[]> {
    let sql = "SELECT * FROM changes";
    const args: any[] = [];
    if (priorityFilter && priorityFilter !== "all") {
      sql += " WHERE priority = ?";
      args.push(priorityFilter);
    }
    sql += " ORDER BY detectedAt DESC";
    const res = await this.db.execute({ sql, args });
    return res.rows.map((r: any) => ({
      id: r.id,
      competitorId: r.competitorId,
      type: r.type,
      priority: r.priority,
      confidence: r.confidence,
      title: r.title,
      summary: r.summary,
      interpretation: r.interpretation,
      suggestedAction: r.suggestedAction,
      detectedAt: r.detectedAt,
      page: r.page,
      evidence: {
        before: r.beforeEvidence,
        after: r.afterEvidence,
      },
      useful: r.useful === 1 ? true : r.useful === 0 ? false : null,
    }));
  }

  async getChangesCount(): Promise<number> {
    const res = await this.db.execute("SELECT count(*) as count FROM changes");
    return Number(res.rows[0]?.count ?? 0);
  }

  async getHighPriorityChangesCount(): Promise<number> {
    const res = await this.db.execute("SELECT count(*) as count FROM changes WHERE priority = 'high' AND useful IS NOT 0");
    return Number(res.rows[0]?.count ?? 0);
  }

  async insertChange(ch: any): Promise<void> {
    await this.db.execute({
      sql: `INSERT INTO changes 
        (id, competitorId, type, priority, confidence, title, summary, interpretation, suggestedAction, detectedAt, page, beforeEvidence, afterEvidence, useful)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
      args: [
        ch.id, ch.competitorId, ch.type, ch.priority, ch.confidence, ch.title, ch.summary,
        ch.interpretation, ch.suggestedAction, ch.detectedAt, ch.page, ch.beforeEvidence, ch.afterEvidence
      ]
    });
  }

  async updateChangeFeedback(id: string, useful: boolean): Promise<void> {
    await this.db.execute({
      sql: "UPDATE changes SET useful = ? WHERE id = ?",
      args: [useful ? 1 : 0, id]
    });
  }

  async getSelfRecommendations(): Promise<any[]> {
    const res = await this.db.execute("SELECT * FROM self_recommendations");
    return res.rows.map((r: any) => ({
      id: r.id,
      priority: r.priority,
      category: r.category,
      title: r.title,
      description: r.description,
      impact: r.impact,
      effort: r.effort,
      page: r.page,
      resolved: r.resolved === 1,
    }));
  }

  async insertSelfRecommendations(recs: any[]): Promise<void> {
    await this.db.execute("DELETE FROM self_recommendations");
    for (const r of recs) {
      await this.db.execute({
        sql: `INSERT INTO self_recommendations 
          (id, priority, category, title, description, impact, effort, page, resolved)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`,
        args: [r.id, r.priority, r.category, r.title, r.description, r.impact, r.effort, r.page]
      });
    }
  }

  async resolveSelfRecommendation(id: string): Promise<void> {
    await this.db.execute({
      sql: "UPDATE self_recommendations SET resolved = 1 WHERE id = ?",
      args: [id]
    });
  }

  async getWeeklyDigest(): Promise<any | null> {
    const res = await this.db.execute("SELECT * FROM weekly_digests LIMIT 1");
    const digest = res.rows[0];
    if (!digest) return null;
    return {
      weekOf: digest.weekOf,
      headline: digest.headline,
      summary: digest.summary,
      highlights: JSON.parse(digest.highlights || "[]"),
      metrics: {
        crawlsCompleted: Number(digest.crawlsCompleted ?? 0),
        changesDetected: Number(digest.changesDetected ?? 0),
        highPriority: Number(digest.highPriority ?? 0),
        mediumPriority: Number(digest.mediumPriority ?? 0),
        lowPriority: Number(digest.lowPriority ?? 0),
      }
    };
  }

  async insertWeeklyDigest(digest: any): Promise<void> {
    await this.db.execute("DELETE FROM weekly_digests");
    await this.db.execute({
      sql: `INSERT INTO weekly_digests 
        (weekOf, headline, summary, highlights, crawlsCompleted, changesDetected, highPriority, mediumPriority, lowPriority)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        digest.weekOf, digest.headline, digest.summary, JSON.stringify(digest.highlights),
        digest.metrics.crawlsCompleted, digest.metrics.changesDetected,
        digest.metrics.highPriority, digest.metrics.mediumPriority, digest.metrics.lowPriority
      ]
    });
  }

  async getCrawledPage(competitorId: string, url: string): Promise<any | null> {
    const normalizedUrl = normalizeUrl(url);
    const res = await this.db.execute({
      sql: "SELECT * FROM crawled_pages WHERE competitorId = ? AND url = ?",
      args: [competitorId, normalizedUrl]
    });
    const r = res.rows[0];
    if (!r) return null;
    return {
      competitorId: r.competitorId,
      url: r.url,
      textContent: r.text_content,
      htmlSnapshot: r.html_snapshot,
      screenshotPath: r.screenshot_path,
      lastScrapedAt: r.last_scraped_at,
    };
  }

  async upsertCrawledPage(p: any): Promise<void> {
    const normalizedUrl = normalizeUrl(p.url);
    await this.db.execute({
      sql: `INSERT OR REPLACE INTO crawled_pages 
        (competitorId, url, text_content, html_snapshot, screenshot_path, last_scraped_at)
        VALUES (?, ?, ?, ?, ?, ?)`,
      args: [
        p.competitorId, normalizedUrl, p.textContent, p.htmlSnapshot || "", p.screenshotPath || "", p.lastScrapedAt
      ]
    });
  }
}

// ----------------------------------------------------
// 2. Supabase Repository Implementation
// ----------------------------------------------------
class SupabaseDbClient implements DbClient {
  private supabase: any;

  constructor(supabaseClient: any) {
    this.supabase = supabaseClient;
  }

  async getCompetitors(): Promise<any[]> {
    const { data, error } = await this.supabase
      .from("competitors")
      .select("*");
    
    if (error) throw error;
    
    return (data || []).map((r: any) => ({
      id: r.id,
      name: r.name,
      domain: r.domain,
      logo: r.logo,
      color: r.color,
      category: r.category,
      monitoring: r.monitoring === true,
      frequency: r.frequency,
      lastCrawl: r.last_crawl || "",
      pagesTracked: Number(r.pages_tracked ?? 0),
      changesLast30d: Number(r.changes_last_30d ?? 0),
      positioning: r.positioning || "",
      pricingModel: r.pricing_model || "",
      keyFeatures: typeof r.key_features === "string" ? JSON.parse(r.key_features) : (r.key_features || []),
      activityTrend: typeof r.activity_trend === "string" ? JSON.parse(r.activity_trend) : (r.activity_trend || []),
    }));
  }

  async insertCompetitor(c: any): Promise<void> {
    const { error } = await this.supabase
      .from("competitors")
      .upsert({
        id: c.id,
        name: c.name,
        domain: c.domain,
        logo: c.logo,
        color: c.color,
        category: c.category,
        monitoring: c.monitoring === true,
        frequency: c.frequency,
        last_crawl: c.lastCrawl,
        pages_tracked: c.pagesTracked,
        changes_last_30d: c.changesLast30d,
        positioning: c.positioning,
        pricing_model: c.pricingModel,
        key_features: c.keyFeatures || [],
        activity_trend: c.activityTrend || []
      }, { onConflict: "id" });
      
    if (error) throw error;
  }

  async updateCompetitor(id: string, updates: any): Promise<void> {
    // Map camelCase fields to snake_case for Supabase
    const mappedUpdates: any = {};
    for (const [key, value] of Object.entries(updates)) {
      if (key === "lastCrawl") mappedUpdates.last_crawl = value;
      else if (key === "pagesTracked") mappedUpdates.pages_tracked = value;
      else if (key === "changesLast30d") mappedUpdates.changes_last_30d = value;
      else if (key === "keyFeatures") mappedUpdates.key_features = value;
      else if (key === "activityTrend") mappedUpdates.activity_trend = value;
      else mappedUpdates[key] = value;
    }

    const { error } = await this.supabase
      .from("competitors")
      .update(mappedUpdates)
      .eq("id", id);
      
    if (error) throw error;
  }

  async deleteCompetitor(id: string): Promise<void> {
    const { error: error1 } = await this.supabase.from("competitors").delete().eq("id", id);
    if (error1) throw error1;
    
    await this.supabase.from("changes").delete().eq("competitor_id", id);
    await this.supabase.from("crawled_pages").delete().eq("competitor_id", id);
  }

  async getChanges(priorityFilter?: string): Promise<any[]> {
    let query = this.supabase.from("changes").select("*");
    
    if (priorityFilter && priorityFilter !== "all") {
      query = query.eq("priority", priorityFilter);
    }
    
    const { data, error } = await query.order("detected_at", { ascending: false });
    if (error) throw error;
    
    return (data || []).map((r: any) => ({
      id: r.id,
      competitorId: r.competitor_id,
      type: r.type,
      priority: r.priority,
      confidence: r.confidence,
      title: r.title,
      summary: r.summary,
      interpretation: r.interpretation,
      suggestedAction: r.suggested_action,
      detectedAt: r.detected_at,
      page: r.page,
      evidence: {
        before: r.before_evidence,
        after: r.after_evidence,
      },
      useful: r.useful,
    }));
  }

  async getChangesCount(): Promise<number> {
    const { count, error } = await this.supabase
      .from("changes")
      .select("*", { count: "exact", head: true });
      
    if (error) throw error;
    return count || 0;
  }

  async getHighPriorityChangesCount(): Promise<number> {
    const { count, error } = await this.supabase
      .from("changes")
      .select("*", { count: "exact", head: true })
      .eq("priority", "high")
      .not("useful", "is", false); // Not rejected
      
    if (error) throw error;
    return count || 0;
  }

  async insertChange(ch: any): Promise<void> {
    const { error } = await this.supabase
      .from("changes")
      .insert({
        id: ch.id,
        competitor_id: ch.competitorId,
        type: ch.type,
        priority: ch.priority,
        confidence: ch.confidence,
        title: ch.title,
        summary: ch.summary,
        interpretation: ch.interpretation,
        suggested_action: ch.suggestedAction,
        detected_at: ch.detectedAt,
        page: ch.page,
        before_evidence: ch.beforeEvidence,
        after_evidence: ch.afterEvidence,
        useful: null
      });
      
    if (error) throw error;
  }

  async updateChangeFeedback(id: string, useful: boolean): Promise<void> {
    const { error } = await this.supabase
      .from("changes")
      .update({ useful })
      .eq("id", id);
      
    if (error) throw error;
  }

  async getSelfRecommendations(): Promise<any[]> {
    const { data, error } = await this.supabase
      .from("self_recommendations")
      .select("*");
      
    if (error) throw error;
    
    return (data || []).map((r: any) => ({
      id: r.id,
      priority: r.priority,
      category: r.category,
      title: r.title,
      description: r.description,
      impact: r.impact,
      effort: r.effort,
      page: r.page,
      resolved: r.resolved === true,
    }));
  }

  async insertSelfRecommendations(recs: any[]): Promise<void> {
    const { error: delError } = await this.supabase
      .from("self_recommendations")
      .delete()
      .not("id", "is", null); // Delete all rows
      
    if (delError) throw delError;

    if (recs.length === 0) return;

    const { error } = await this.supabase
      .from("self_recommendations")
      .insert(recs.map(r => ({
        id: r.id,
        priority: r.priority,
        category: r.category,
        title: r.title,
        description: r.description,
        impact: r.impact,
        effort: r.effort,
        page: r.page,
        resolved: false
      })));
      
    if (error) throw error;
  }

  async resolveSelfRecommendation(id: string): Promise<void> {
    const { error } = await this.supabase
      .from("self_recommendations")
      .update({ resolved: true })
      .eq("id", id);
      
    if (error) throw error;
  }

  async getWeeklyDigest(): Promise<any | null> {
    const { data, error } = await this.supabase
      .from("weekly_digests")
      .select("*")
      .limit(1);
      
    if (error) throw error;
    const digest = data?.[0];
    if (!digest) return null;
    
    return {
      weekOf: digest.week_of,
      headline: digest.headline,
      summary: digest.summary,
      highlights: typeof digest.highlights === "string" ? JSON.parse(digest.highlights) : (digest.highlights || []),
      metrics: {
        crawlsCompleted: Number(digest.crawls_completed ?? 0),
        changesDetected: Number(digest.changes_detected ?? 0),
        highPriority: Number(digest.high_priority ?? 0),
        mediumPriority: Number(digest.medium_priority ?? 0),
        lowPriority: Number(digest.low_priority ?? 0),
      }
    };
  }

  async insertWeeklyDigest(digest: any): Promise<void> {
    const { error: delError } = await this.supabase
      .from("weekly_digests")
      .delete()
      .not("week_of", "is", null);
      
    if (delError) throw delError;

    const { error } = await this.supabase
      .from("weekly_digests")
      .insert({
        week_of: digest.weekOf,
        headline: digest.headline,
        summary: digest.summary,
        highlights: digest.highlights || [],
        crawls_completed: digest.metrics.crawlsCompleted,
        changes_detected: digest.metrics.changesDetected,
        high_priority: digest.metrics.highPriority,
        medium_priority: digest.metrics.mediumPriority,
        low_priority: digest.metrics.lowPriority
      });
      
    if (error) throw error;
  }

  async getCrawledPage(competitorId: string, url: string): Promise<any | null> {
    const normalizedUrl = normalizeUrl(url);
    const { data, error } = await this.supabase
      .from("crawled_pages")
      .select("*")
      .eq("competitor_id", competitorId)
      .eq("url", normalizedUrl)
      .limit(1);
      
    if (error) throw error;
    const r = data?.[0];
    if (!r) return null;
    
    return {
      competitorId: r.competitor_id,
      url: r.url,
      textContent: r.text_content,
      htmlSnapshot: r.html_snapshot,
      screenshotPath: r.screenshot_path,
      lastScrapedAt: r.last_scraped_at,
    };
  }

  async upsertCrawledPage(p: any): Promise<void> {
    const normalizedUrl = normalizeUrl(p.url);
    const { error } = await this.supabase
      .from("crawled_pages")
      .upsert({
        competitor_id: p.competitorId,
        url: normalizedUrl,
        text_content: p.textContent,
        html_snapshot: p.htmlSnapshot || "",
        screenshot_path: p.screenshotPath || "",
        last_scraped_at: p.lastScrapedAt
      }, { onConflict: "competitor_id,url" });
      
    if (error) throw error;
  }
}

// ----------------------------------------------------
// 3. Dynamic Factory Initialization
// ----------------------------------------------------
let dbClientInstance: DbClient | null = null;
let rawLibSqlDb: any = null;

// Returns SQLite raw connection if needed for migrations/seeding
export async function getDb() {
  if (!rawLibSqlDb) {
    const { createClient } = await import("@libsql/client");
    rawLibSqlDb = createClient({
      url: "file:pulseground.db",
    });
  }
  return rawLibSqlDb;
}

// Main Dynamic Repository Getter
export async function getDbClient(): Promise<DbClient> {
  if (dbClientInstance) {
    return dbClientInstance;
  }

  const dotenv = await import("dotenv");
  dotenv.config();

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

  if (supabaseUrl && supabaseAnonKey) {
    console.log("Supabase URL and Anon Key detected. Initializing Supabase client...");
    const { createClient } = await import("@supabase/supabase-js");
    const supabase = createClient(supabaseUrl, supabaseAnonKey);
    dbClientInstance = new SupabaseDbClient(supabase);
  } else {
    console.log("Supabase credentials missing. Falling back to local SQLite...");
    const sqliteInstance = await getDb();
    dbClientInstance = new SQLiteDbClient(sqliteInstance);
  }

  return dbClientInstance;
}

// Run schema setup and initial mock seed if database is empty
export async function initDb() {
  // Try initializing Supabase (we assume table structure was created via SQL DDL manually in dashboard).
  // We can seed Supabase if competitors are empty.
  const client = await getDbClient();
  let competitors: any[] = [];
  
  try {
    competitors = await client.getCompetitors();
  } catch (err) {
    console.warn("Could not query competitors table. If using Supabase, make sure your tables are created via SQL Editor first.", err);
    // If SQLite, run table DDL
    if (!(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY)) {
      console.log("Local SQLite setup - executing DDL migrations...");
      const db = await getDb();
      await db.execute(`
        CREATE TABLE IF NOT EXISTS competitors (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          domain TEXT NOT NULL,
          logo TEXT NOT NULL,
          color TEXT NOT NULL,
          category TEXT NOT NULL,
          monitoring INTEGER DEFAULT 1,
          frequency TEXT DEFAULT 'daily',
          lastCrawl TEXT,
          pagesTracked INTEGER DEFAULT 0,
          changesLast30d INTEGER DEFAULT 0,
          positioning TEXT,
          pricingModel TEXT,
          keyFeatures TEXT,
          activityTrend TEXT
        );
      `);

      await db.execute(`
        CREATE TABLE IF NOT EXISTS changes (
          id TEXT PRIMARY KEY,
          competitorId TEXT NOT NULL,
          type TEXT NOT NULL,
          priority TEXT NOT NULL,
          confidence TEXT NOT NULL,
          title TEXT NOT NULL,
          summary TEXT NOT NULL,
          interpretation TEXT NOT NULL,
          suggestedAction TEXT NOT NULL,
          detectedAt TEXT NOT NULL,
          page TEXT NOT NULL,
          beforeEvidence TEXT NOT NULL,
          afterEvidence TEXT NOT NULL,
          useful INTEGER
        );
      `);

      await db.execute(`
        CREATE TABLE IF NOT EXISTS self_recommendations (
          id TEXT PRIMARY KEY,
          priority TEXT NOT NULL,
          category TEXT NOT NULL,
          title TEXT NOT NULL,
          description TEXT NOT NULL,
          impact TEXT NOT NULL,
          effort TEXT NOT NULL,
          page TEXT NOT NULL,
          resolved INTEGER DEFAULT 0
        );
      `);

      await db.execute(`
        CREATE TABLE IF NOT EXISTS weekly_digests (
          weekOf TEXT PRIMARY KEY,
          headline TEXT NOT NULL,
          summary TEXT NOT NULL,
          highlights TEXT NOT NULL,
          crawlsCompleted INTEGER,
          changesDetected INTEGER,
          highPriority INTEGER,
          mediumPriority INTEGER,
          lowPriority INTEGER
        );
      `);

      await db.execute(`
        CREATE TABLE IF NOT EXISTS crawled_pages (
          competitorId TEXT NOT NULL,
          url TEXT NOT NULL,
          text_content TEXT NOT NULL,
          html_snapshot TEXT,
          screenshot_path TEXT,
          last_scraped_at TEXT NOT NULL,
          PRIMARY KEY (competitorId, url)
        );
      `);
      competitors = await client.getCompetitors();
    } else {
      throw err;
    }
  }

  // Seeding disabled - database starts empty as requested.
}
