/**
 * Robots that collect pages to train models or to sell the data, by the name they give
 * (https://github.com/ai-robots-txt/ai.robots.txt). Left out on purpose: search engines, link
 * previews and the assistants that fetch a page to answer someone, as they bring visitors.
 */
const SCRAPERS = [
  'AI2Bot',
  'Amazonbot',
  'anthropic-ai',
  'Brightbot',
  'Bytespider',
  'CCBot',
  'ChatGLM-Spider',
  'ClaudeBot',
  'cohere-training-data-crawler',
  'Crawl4AI',
  'DeepSeekBot',
  'Diffbot',
  'ERNIEBot',
  'FacebookBot',
  'FirecrawlAgent',
  'GPTBot',
  'Hunyuan',
  'ImagesiftBot',
  'img2dataset',
  'KimiBot',
  'LAIONDownloader',
  'meta-externalagent',
  'MistralAI-Training',
  'MoonshotBot',
  'omgili',
  'PanguBot',
  'QwenBot',
  'Scrapy',
  'TikTokSpider',
  'Timpibot',
  'YandexAdditional',
].map((name) => name.toLowerCase())

/** Only stops the robots that say who they are: one that poses as a browser gets through. */
export function isScraper(userAgent: string | null): boolean {
  const name = userAgent?.toLowerCase() ?? ''
  return SCRAPERS.some((scraper) => name.includes(scraper))
}
