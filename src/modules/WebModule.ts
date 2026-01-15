// ============================================
// Web Module - Web search and scraping
// ============================================

import { WebSearchResult, WebPageContent } from '../types';
import { logger } from '../utils/logger';
import { workflowTracker } from '../core/WorkflowTracker';

// Note: In production, you'd use actual playwright and cheerio
// This is a simplified implementation that uses fetch

export class WebModule {
  private browserLaunched = false;

  async initialize(): Promise<void> {
    // Initialize browser if needed
    logger.info('Web module initialized');
  }

  async searchWeb(query: string): Promise<WebSearchResult[]> {
    workflowTracker.searchingWeb(query);
    
    try {
      // This is a placeholder - in real implementation, use a search API
      // For example: Google Custom Search API, Bing Search API, or DuckDuckGo
      logger.info(`Searching web for: ${query}`);
      
      // Simulated results for now
      const results: WebSearchResult[] = [
        {
          title: `Search results for: ${query}`,
          url: `https://www.google.com/search?q=${encodeURIComponent(query)}`,
          snippet: 'To enable web search, configure a search API key.',
        }
      ];

      return results;
    } catch (error) {
      logger.error('Web search error:', error);
      return [];
    }
  }

  async fetchPage(url: string): Promise<WebPageContent> {
    workflowTracker.readingWeb(url, 0);

    try {
      logger.info(`Fetching: ${url}`);
      
      // Use native fetch (available in Node 18+)
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'XAIA/1.0 (AI Coding Agent)',
        },
      });

      workflowTracker.readingWeb(url, 50);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const html = await response.text();
      workflowTracker.readingWeb(url, 100);

      // Basic HTML parsing (in production, use cheerio)
      const title = this.extractTitle(html);
      const content = this.extractTextContent(html);
      const links = this.extractLinks(html, url);

      return {
        url,
        title,
        content,
        links,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      logger.error(`Failed to fetch page: ${message}`);
      return {
        url,
        title: 'Error',
        content: `Failed to fetch: ${message}`,
        links: [],
      };
    }
  }

  private extractTitle(html: string): string {
    const match = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    return match ? match[1].trim() : 'Untitled';
  }

  private extractTextContent(html: string): string {
    // Remove script and style tags
    let text = html
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    // Limit content length
    if (text.length > 10000) {
      text = text.substring(0, 10000) + '...';
    }

    return text;
  }

  private extractLinks(html: string, baseUrl: string): string[] {
    const links: string[] = [];
    const regex = /href=["']([^"']+)["']/gi;
    let match;

    while ((match = regex.exec(html)) !== null) {
      try {
        const link = new URL(match[1], baseUrl).href;
        if (link.startsWith('http') && !links.includes(link)) {
          links.push(link);
        }
      } catch {
        // Invalid URL, skip
      }
    }

    return links.slice(0, 50); // Limit to 50 links
  }

  async fetchWithPlaywright(url: string): Promise<WebPageContent> {
    // Placeholder for Playwright-based fetching
    // In production, this would launch a headless browser
    logger.info('Playwright fetch not implemented, using basic fetch');
    return this.fetchPage(url);
  }

  async destroy(): Promise<void> {
    // Cleanup browser instance
    this.browserLaunched = false;
  }
}

export const webModule = new WebModule();
