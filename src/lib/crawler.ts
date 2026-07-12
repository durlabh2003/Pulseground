import { getDbClient } from "./db";
import { existsSync, mkdirSync } from "fs";
import { join } from "path";
import * as dotenv from "dotenv";

// Load env variables
dotenv.config();

// Ensure screenshot directory exists
const screenshotBaseDir = join(process.cwd(), "public", "screenshots");
if (!existsSync(screenshotBaseDir)) {
  mkdirSync(screenshotBaseDir, { recursive: true });
}

function cleanUrlForFilename(url: string): string {
  return url
    .replace(/^https?:\/\//, "")
    .replace(/[^a-zA-Z0-9]/g, "_")
    .slice(0, 100);
}

export interface CrawlResult {
  url: string;
  title: string;
  textContent: string;
  screenshotPath: string;
}

export async function crawlPage(competitorId: string, url: string): Promise<CrawlResult> {
  console.log(`Crawling page: ${url} for ${competitorId}...`);
  const safeFilename = `${cleanUrlForFilename(url)}.png`;
  const relativeScreenshotPath = `/screenshots/${competitorId}/${safeFilename}`;
  const absoluteScreenshotPath = join(screenshotBaseDir, competitorId, safeFilename);

  const competitorDir = join(screenshotBaseDir, competitorId);
  if (!existsSync(competitorDir)) {
    mkdirSync(competitorDir, { recursive: true });
  }

  // Lazy load Playwright
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({
    headless: true,
  });

  try {
    const page = await browser.newPage();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
    
    await page.waitForTimeout(2000);

    const title = await page.title();
    
    const textContent = await page.evaluate(() => {
      const scripts = document.querySelectorAll("script, style, iframe, noscript");
      scripts.forEach(s => s.remove());
      return document.body.innerText || "";
    });

    await page.screenshot({ path: absoluteScreenshotPath, fullPage: false });

    await browser.close();

    return {
      url,
      title,
      textContent: textContent.trim(),
      screenshotPath: relativeScreenshotPath,
    };
  } catch (error) {
    await browser.close();
    throw error;
  }
}

export async function discoverPages(domain: string): Promise<string[]> {
  const url = domain.startsWith("http") ? domain : `https://${domain}`;
  console.log(`Discovering links on homepage: ${url}...`);

  // Lazy load Playwright
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 20000 });
    
    const links = await page.evaluate((homepageUrl) => {
      const anchors = Array.from(document.querySelectorAll("a"));
      const origin = new URL(homepageUrl).origin;
      
      return anchors
        .map(a => a.href)
        .filter(href => {
          try {
            const u = new URL(href);
            return u.origin === origin && !u.hash && !u.pathname.includes("@");
          } catch {
            return false;
          }
        });
    }, url);

    await browser.close();
    
    const uniqueLinks = Array.from(new Set(links)).slice(0, 10);
    const pricingGuess = `${url}/pricing`;
    if (!uniqueLinks.includes(pricingGuess)) {
      uniqueLinks.push(pricingGuess);
    }
    
    return uniqueLinks;
  } catch (error) {
    await browser.close();
    console.error(`Page discovery failed for ${domain}:`, error);
    return [url, `${url}/pricing`, `${url}/features`];
  }
}

export async function crawlSite(competitorId: string, domain: string): Promise<CrawlResult[]> {
  const pagesToCrawl = await discoverPages(domain);
  const results: CrawlResult[] = [];
  const db = await getDbClient();

  for (const url of pagesToCrawl) {
    try {
      const result = await crawlPage(competitorId, url);
      results.push(result);
      
      await db.upsertCrawledPage({
        competitorId,
        url: result.url,
        textContent: result.textContent,
        htmlSnapshot: "",
        screenshotPath: result.screenshotPath,
        lastScrapedAt: new Date().toISOString()
      });
    } catch (err) {
      console.error(`Error crawling page ${url}:`, err);
    }
  }

  if (results.length > 0) {
    await db.updateCompetitor(competitorId, {
      lastCrawl: new Date().toISOString(),
      pagesTracked: results.length
    });
  }

  return results;
}
