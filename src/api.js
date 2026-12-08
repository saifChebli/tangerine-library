// Discovery: Open Library (fast, CORS-enabled, real reading popularity, links works to
// Project Gutenberg + LibriVox). Full text: Gutenberg. Audio: LibriVox. Both via same-origin proxy.
const OL = 'https://openlibrary.org'
const FIELDS = 'key,title,author_name,author_key,cover_i,first_publish_year,id_project_gutenberg,id_librivox,readinglog_count,ratings_average,ratings_count,editions,editions.title,editions.language,editions.id_project_gutenberg'
// ponytail: "classic" = first published before 1955 and has an English edition; widen if the catalogue feels thin.
const CLASSICS = 'first_publish_year:[* TO 1955] language:eng'
export const SORTS = { popular: ['readinglog', 'Most beloved'], rating: ['rating', 'Highest rated'], old: ['old', 'Oldest first'], new: ['new', 'Newest first'] }
const PAGE = 24

// Strip Solr syntax from what people type so "war: peace" can't break the query.
const clean = s => s.replace(/[:"()[\]{}^~*?\\/!+-]/g, ' ').trim()

export async function searchBooks({ q = '', author = '', topic = '', sort = 'popular', free = true, page = 1, limit = PAGE } = {}) {
  const parts = [CLASSICS]
  if (free) parts.push('id_project_gutenberg:[* TO *]')
  if (topic) parts.push(`subject:"${topic}"`)
  if (author) parts.push(`author_key:${author}`)
  // Bracketed, or OL's parser silently drops the free text next to fielded filters (0 hits).
  const text = clean(q)
  if (text) parts.push(`(${text})`)
  const p = new URLSearchParams({ q: parts.join(' '), lang: 'en', fields: FIELDS, limit, page })
  // When someone types, "Most beloved" ranks by relevance: popularity floats loose matches (Gatsby for "orwell").
  if (!(text && sort === 'popular')) p.set('sort', SORTS[sort][0])
  const d = await getJSON(`${OL}/search.json?${p}`)
  const books = d.docs.map(toBook)
  books.forEach(b => known.set(b.id, b)) // book pages opened from a list need no request
  return { books, count: d.numFound, more: page * limit < d.numFound }
}

const known = new Map()
export async function getBook(id) {
  if (known.has(id)) return known.get(id)
  const p = new URLSearchParams({ q: `key:/works/${id}`, lang: 'en', fields: FIELDS })
  const doc = (await getJSON(`${OL}/search.json?${p}`)).docs[0]
  if (!doc) throw new Error('Not found')
  const b = toBook(doc)
  known.set(id, b)
  return b
}

// Work record: description + subjects (kept out of list queries to keep them small).
export async function getWork(id) {
  const w = await getJSON(`${OL}/works/${id}.json`)
  const d = w.description
  return { description: typeof d === 'string' ? d : d?.value ?? '', subjects: w.subjects ?? [] }
}

function toBook(doc) {
  // With lang=en, editions.docs[0] is the best English edition: its title ("Metamorphosis",
  // not "Die Verwandlung") and its Gutenberg id (English text, not the German one).
  const ed = doc.editions?.docs?.[0]
  const en = ed?.language?.includes('eng') ? ed : null
  const enTitle = en?.title?.replace(/\s*[([].*$/, '').trim()
  return {
    id: doc.key.split('/').pop(),
    title: enTitle && enTitle.toLowerCase() !== doc.title.toLowerCase() ? enTitle : doc.title,
    authors: doc.author_name ?? [],
    authorKeys: doc.author_key ?? [],
    cover: doc.cover_i ?? null,
    year: doc.first_publish_year,
    gutenberg: en?.id_project_gutenberg?.[0] ?? doc.id_project_gutenberg?.[0] ?? null,
    librivox: (doc.id_librivox ?? []).filter(x => /^\d+$/.test(x)),
    readers: doc.readinglog_count ?? 0,
    rating: doc.ratings_average,
    ratings: doc.ratings_count ?? 0,
  }
}

export const coverUrl = (b, size = 'M') => b.cover ? `https://covers.openlibrary.org/b/id/${b.cover}-${size}.jpg` : null
export const olUrl = b => `${OL}/works/${b.id}`

export async function getText(gutenbergId) {
  const r = await fetch(`/gutenberg/cache/epub/${gutenbergId}/pg${gutenbergId}.txt`)
  if (!r.ok) throw new Error('Text unavailable')
  return r.text()
}

// LibriVox: try the recordings Open Library links (numeric ids), then a title search.
export async function findAudiobook(book) {
  for (const id of book.librivox.slice(0, 3)) {
    const d = await getJSON(`/librivox/api/feed/audiobooks/?id=${id}&extended=1&format=json`).catch(() => null)
    const hit = d?.books?.find(b => b.sections?.length)
    if (hit) return hit
  }
  const short = book.title.split(/[;:]/)[0].trim()
  const d = await getJSON(`/librivox/api/feed/audiobooks/?title=${encodeURIComponent('^' + short)}&extended=1&format=json`).catch(() => null)
  return d?.books?.find(b => b.sections?.length) ?? null
}

// ---- Page data: everything a screen needs before its tangerine loader lifts ----
// Resolves when the image is downloaded and decoded (or failed, or after `ms`): pages appear complete, not half-painted.
export const imgReady = (url, ms = 3000) => url
  ? Promise.race([new Promise(r => { const i = new Image(); i.src = url; i.decode().then(r, r) }), wait(ms)])
  : Promise.resolve()
const wait = ms => new Promise(r => setTimeout(r, ms))
// Slow extras give up after `ms` with undefined; the page then fetches them in place, so one sluggish archive never holds the door.
const cap = (p, ms = 6000) => Promise.race([p, wait(ms).then(() => undefined)])

const loaders = {
  book: async id => {
    const book = await getBook(id)
    const [work, audio] = await Promise.all([
      cap(getWork(id).catch(() => NO_WORK)),
      book.gutenberg ? cap(findAudiobook(book).catch(() => null)) : null, // no free text = no LibriVox recording
      imgReady(coverUrl(book, 'L')),
    ])
    return { book, work, audio }
  },
  read: async id => {
    const book = await getBook(id)
    return { book, text: book.gutenberg ? await getText(book.gutenberg) : null }
  },
  listen: async id => {
    const book = await getBook(id)
    const [audio] = await Promise.all([findAudiobook(book).catch(() => null), imgReady(coverUrl(book))])
    return { book, audio }
  },
}
export const NO_WORK = { description: '', subjects: [] }
export const canLoad = kind => kind in loaders

// One promise per page, shared by hover-prefetch and render. ponytail: never evicted (a few book texts per session); LRU if it grows.
const pages = new Map()
export function loadPage(kind, id) {
  const k = `${kind}/${id}`
  if (!pages.has(k)) {
    const p = loaders[kind](id)
    p.then(v => { p.value = v }, () => pages.delete(k))
    pages.set(k, p)
  }
  return pages.get(k)
}
export const peekPage = (kind, id) => pages.get(`${kind}/${id}`)?.value // sync: ready pages render in their first frame

// ponytail: unbounded in-memory cache, fine for a session; add LRU if memory ever matters.
const cache = new Map()
function getJSON(url) {
  if (!cache.has(url)) {
    cache.set(url, fetchJSON(url).catch(e => { cache.delete(url); throw e }))
  }
  return cache.get(url)
}

// Open Library occasionally resets a connection or 5xx's under load: one quiet retry before giving up.
const fetchJSON = (url, tries = 2) => fetch(url)
  .then(r => { if (!r.ok) throw new Error(`Request failed (${r.status})`); return r.json() })
  .catch(e => (tries > 1 && !/\(4\d\d\)/.test(e.message) ? wait(800).then(() => fetchJSON(url, tries - 1)) : Promise.reject(e)))
