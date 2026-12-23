import { describe, expect, it } from 'vitest'

import { isScraper } from './scrapers'

describe('isScraper', () => {
  it.each([
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)',
    'CCBot/2.0 (https://commoncrawl.org/faq/)',
    'meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)',
    'Scrapy/2.11 (+https://scrapy.org)',
    'bytespider',
  ])('knows %s', (userAgent) => {
    expect(isScraper(userAgent)).toBe(true)
  })

  it.each([
    // People, search engines, link previews, assistants that answer someone, monitoring.
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
    'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot',
    'Mozilla/5.0 (compatible; Claude-User/1.0; +Claude-User@anthropic.com)',
    'Mozilla/5.0 (compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)',
    'Uptime-Kuma/2.0',
    '',
  ])('lets %s in', (userAgent) => {
    expect(isScraper(userAgent)).toBe(false)
  })

  it('lets in a visitor who sends no user agent', () => {
    expect(isScraper(null)).toBe(false)
  })
})
