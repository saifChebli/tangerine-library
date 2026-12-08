import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { searchBooks } from './src/api.js'

// Same-origin proxies, mirrored for production in vercel.json: Gutenberg (full text) and
// LibriVox (audio feed) send no CORS headers. Open Library does, so it's called directly.
const proxy = {
  '/gutenberg': { target: 'https://www.gutenberg.org', changeOrigin: true, rewrite: p => p.replace(/^\/gutenberg/, '') },
  '/librivox': { target: 'https://librivox.org', changeOrigin: true, rewrite: p => p.replace(/^\/librivox/, '') },
}

// Absolute site URL for canonical/og/sitemap. On Vercel this is the production domain automatically
// (custom domain once one is attached); set SITE_URL to override.
const SITE = (process.env.SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:4173')).replace(/\/$/, '')

// The 500 most-read free classics, fetched once per build (and once per dev session). Network down → fewer or no books (build still succeeds).
let top, fetched
// Each page fails alone (Open Library sometimes 5xx's under load): keep whatever arrived.
const fetchPage = (page, tries = 3) => searchBooks({ page, limit: 100 }).then(d => d.books,
  e => tries > 1 ? fetchPage(page, tries - 1) : (console.warn(`[seo] top books page ${page}: ${e.message}`), []))
// One page at a time: Open Library drops parallel bursts of these heavy queries.
const topBooks = () => (top ??= [1, 2, 3, 4, 5].reduce((acc, page) => acc.then(async all => [...all, await fetchPage(page)]), Promise.resolve([]))
  .then(pages => (fetched = [...new Map(pages.flat().map(b => [b.id, b])).values()])))

const esc = s => s.replace(/[&<>"]/g, c => `&${{ '&': 'amp', '<': 'lt', '>': 'gt', '"': 'quot' }[c]};`)

const seo = {
  name: 'seo',
  // Site URL + a static, crawlable card catalogue (real <a href> links) for crawlers that don't run JS.
  async transformIndexHtml(html, ctx) {
    // Dev never waits on Open Library (~10s): the list appears on a later reload. Builds wait.
    const books = ctx.server ? (topBooks(), fetched ?? []) : await topBooks()
    const list = books.slice(0, 48)
      .map(b => `<li><a href="/book/${b.id}">${esc(b.title)}</a> <span>${esc(b.authors[0] ?? 'Anonymous')}</span></li>`).join('')
    return html.replaceAll('__SITE__', SITE).replace('<!--catalogue-->', list)
  },
}

const sitemapAndRobots = {
  name: 'sitemap-robots',
  apply: 'build',
  async generateBundle() {
    const day = new Date().toISOString().slice(0, 10)
    const urls = [`${SITE}/`, ...(await topBooks()).map(b => `${SITE}/book/${b.id}`)]
    this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source:
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${u}</loc><lastmod>${day}</lastmod></url>`).join('\n')}\n</urlset>\n` })
    this.emitFile({ type: 'asset', fileName: 'robots.txt', source:
      `User-agent: *\nAllow: /\n# Same-origin proxies to Gutenberg/LibriVox: not our content to index\nDisallow: /gutenberg/\nDisallow: /librivox/\nDisallow: /library\n\nSitemap: ${SITE}/sitemap.xml\n` })
  },
}

// Inline the (small, ~8KB gzipped) stylesheet into index.html so first paint waits on no extra request.
// Then emit spa.html: the same shell without the home page's canonical/og:url, served for every other
// path (vercel.json), where useMeta sets the right ones. A wrong static canonical would point all book pages at "/".
const inlineCss = {
  name: 'inline-css',
  apply: 'build',
  enforce: 'post',
  generateBundle(_, bundle) {
    const html = bundle['index.html']
    for (const [name, file] of Object.entries(bundle)) {
      if (!name.endsWith('.css')) continue
      html.source = html.source.replace(new RegExp(`<link rel="stylesheet"[^>]*href="/${name}"[^>]*>`), () => `<style>${file.source}</style>`)
      delete bundle[name]
    }
    this.emitFile({ type: 'asset', fileName: 'spa.html', source: html.source.replace(/\s*<link rel="canonical"[^>]*>|\s*<meta property="og:url"[^>]*>/g, '') })
  },
}

export default defineConfig({
  plugins: [react(), seo, sitemapAndRobots, inlineCss],
  server: { proxy },
  preview: { proxy },
})
