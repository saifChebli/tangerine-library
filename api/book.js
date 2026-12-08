// /book/:id for crawlers and link previews (WhatsApp, X, Slack, Facebook don't run JS):
// the same SPA shell, with this book's title, description, cover and Book JSON-LD already in <head>.
// People get the normal app on top (useMeta then sets the very same values). Cached at Vercel's CDN.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { getBook, getWork, NO_WORK } from '../src/api.js'
import { bookMeta, clip } from '../src/bookMeta.js'

const esc = s => String(s).replace(/[&<>"]/g, c => `&${{ '&': 'amp', '<': 'lt', '>': 'gt', '"': 'quot' }[c]};`)
const wait = ms => new Promise(r => setTimeout(r, ms))

// spa.html ships inside the function (vercel.json includeFiles); fetching it from the site is the fallback.
let shell
const loadShell = async origin => (shell ??= await readFile(path.join(process.cwd(), 'dist', 'spa.html'), 'utf8')
  .catch(() => fetch(`${origin}/spa.html`).then(r => (r.ok ? r.text() : Promise.reject(new Error(`shell ${r.status}`))))))

const page = (html, status, sMaxAge) => new Response(html, {
  status,
  headers: {
    'content-type': 'text/html; charset=utf-8',
    // Long CDN life for good answers; a minute for fallbacks so a slow Open Library moment doesn't stick.
    'cache-control': `public, max-age=0, s-maxage=${sMaxAge}, stale-while-revalidate=604800`,
  },
})

const noindex = html => meta(html, 'robots', 'noindex, follow')

// Swap one <meta> value; tags are matched by their name/property in the shell.
const meta = (html, key, value) =>
  html.replace(new RegExp(`(<meta (?:name|property)="${key}" content=")[^"]*(")`), (_, a, b) => a + esc(value) + b)

export function inject(html, m, url, cover) {
  const title = m.title.length + 20 <= 60 ? `${m.title} · Tangerine Library` : m.title
  const d = clip(m.summary)
  let h = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>
  <link rel="canonical" href="${esc(url)}" />
  <meta property="og:url" content="${esc(url)}" />
  <script type="application/ld+json" id="ld-page">${JSON.stringify({ '@context': 'https://schema.org', ...m.ld }).replace(/</g, '\u003c')}</script>`)
  for (const [k, v] of [['description', d], ['og:title', title], ['og:description', d], ['og:type', 'book'], ['twitter:title', title], ['twitter:description', d]]) h = meta(h, k, v)
  if (cover) {
    // Covers are portrait: the small "summary" card shows them whole instead of a 2:1 crop.
    h = meta(meta(meta(meta(h, 'og:image', cover), 'twitter:image', cover), 'og:image:alt', `Cover of ${m.ld.name}`), 'twitter:card', 'summary')
    h = h.replace(/\s*<meta property="og:image:(?:width|height)"[^>]*>/g, '')
  }
  return h
}

export async function GET(request) {
  const url = new URL(request.url)
  const host = request.headers.get('x-forwarded-host') ?? url.host
  const origin = `${/^(localhost|127\.)/.test(host) ? 'http' : 'https'}://${host}`
  const id = url.searchParams.get('id') ?? ''
  const html = await loadShell(origin)
  if (!/^OL\d+W$/.test(id)) return page(noindex(html), 404, 3600)

  // Never keep a bot (or a person) waiting long on Open Library: past 4s, serve the plain shell.
  // Only the first request per book per day pays this; the CDN answers the rest instantly.
  const data = await Promise.race([
    Promise.all([getBook(id), getWork(id).catch(() => NO_WORK)]),
    wait(4000).then(() => null),
  ]).catch(e => (e.message === 'Not found' ? 'missing' : null))
  if (data === 'missing') return page(noindex(html), 404, 3600)
  if (!data) return page(html, 200, 60)

  const [book, work] = data
  const pageUrl = `${origin}/book/${id}`
  const m = bookMeta(book, work, pageUrl)
  return page(inject(html, m, pageUrl, m.cover), 200, 86400)
}
