import { useEffect, useState } from 'react'
import { searchBooks, imgReady, coverUrl, SORTS } from './api.js'
import { useMeta } from './store.js'
import { useScrollMotion } from './motion.js'
import Card from './Card.jsx'
import Gallery from './Gallery.jsx'
import Loader from './Loader.jsx'
import { Continue } from './Library.jsx'

// The loader lifts once the first rows of covers are in, so the grid appears painted, not as empty frames.
const firstCovers = d => Promise.all(d.books.slice(0, 12).map(b => imgReady(coverUrl(b), 2500))).then(() => d)

const SHELVES = ['', 'fiction', 'poetry', 'philosophy', 'history', 'drama', 'adventure', 'romance', 'mystery', 'science fiction', 'fantasy']

// Home view. The masthead and hero above it are static HTML in index.html.
export default function App() {
  // ?q= deep links (also the target of the WebSite SearchAction in index.html).
  const [q, setQ] = useState(() => new URLSearchParams(location.search).get('q') ?? '')
  const [draft, setDraft] = useState(q)
  const [author, setAuthor] = useState(null) // { key, name }
  const [sort, setSort] = useState('popular')
  const [topic, setTopic] = useState('')
  const [free, setFree] = useState(true)
  const [books, setBooks] = useState([])
  const [count, setCount] = useState(0)
  const [page, setPage] = useState(1)
  const [more, setMore] = useState(false)
  const [status, setStatus] = useState('loading')
  useMeta({ path: '/' })

  const query = { q, author: author?.key, sort, topic, free }
  useEffect(() => {
    let live = true
    setStatus('loading')
    searchBooks(query)
      .then(firstCovers)
      .then(d => { if (live) { setBooks(d.books); setCount(d.count); setMore(d.more); setPage(1); setStatus('ok') } })
      .catch(() => live && setStatus('error'))
    return () => { live = false }
  }, [q, author, sort, topic, free]) // eslint-disable-line react-hooks/exhaustive-deps

  const loadMore = async () => {
    setStatus('more')
    try { const d = await firstCovers(await searchBooks({ ...query, page: page + 1 })); setBooks(b => [...b, ...d.books]); setMore(d.more); setPage(page + 1) } catch {}
    setStatus('ok')
  }

  // Tablet/desktop only: on phones GSAP's layout work costs more than the motion is worth (CSS fade instead).
  useScrollMotion('(min-width: 768px) and (prefers-reduced-motion: no-preference)', (gsap, ScrollTrigger) => {
    gsap.to('.hero-art .slides', { yPercent: 6, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } })
    ScrollTrigger.batch('.grid .card:not(.shown)', {
      start: 'top bottom',
      onEnter: els => {
        els.forEach(e => e.classList.add('shown'))
        gsap.from(els, { y: 40, autoAlpha: 0, duration: 0.8, stagger: 0.06, ease: 'power2.out' })
      },
    })
  }, [books])

  // Most frequent authors in the current results become one-tap filters.
  const tally = new Map()
  books.forEach(b => b.authorKeys[0] && tally.set(b.authorKeys[0], { key: b.authorKeys[0], name: b.authors[0], n: (tally.get(b.authorKeys[0])?.n ?? 0) + 1 }))
  const authors = [...tally.values()].sort((a, b) => b.n - a.n).slice(0, 10)

  return (
    <>
      <div className="wrap"><Continue /></div>
      <Gallery />

      <section className="wrap collection" id="collection" aria-labelledby="collection-title">
        <div className="collection-head">
          <h2 id="collection-title">The Collection</h2>
          <form className="search" role="search" onSubmit={e => { e.preventDefault(); setQ(draft.trim()) }}>
            <input type="search" value={draft} onChange={e => setDraft(e.target.value)} placeholder="Search a title or an author…" aria-label="Search books by title or author" />
            <button>Seek</button>
          </form>
        </div>
        <div className="controls">
          <div className="chips" role="group" aria-label="Shelves">
            {SHELVES.map(t => (
              <button key={t} className={`pill ${topic === t ? 'on' : ''}`} aria-pressed={topic === t} onClick={() => setTopic(t)}>{t || 'All shelves'}</button>
            ))}
          </div>
          <div className="controls-right">
            <button className={`pill ${free ? 'on' : ''}`} aria-pressed={free} onClick={() => setFree(!free)}>¶ Free to read</button>
            <label className="sort">Order by
              <select value={sort} onChange={e => setSort(e.target.value)}>
                {Object.entries(SORTS).map(([k, [, label]]) => <option key={k} value={k}>{label}</option>)}
              </select>
            </label>
          </div>
        </div>

        <div className="chips authors" role="group" aria-label="Filter by author">
          <span className="label">Composers of the page:</span>
          {author
            ? <button className="pill on" onClick={() => setAuthor(null)} aria-label={`Clear author filter ${author.name}`}>✕ {author.name}</button>
            : authors.map(a => <button key={a.key} className="pill ghost" onClick={() => setAuthor(a)}>{a.name}</button>)}
          {q && <button className="pill on" onClick={() => { setQ(''); setDraft('') }} aria-label={`Clear search for ${q}`}>✕ “{q}”</button>}
        </div>

        {status === 'ok' && <p className="count">{count.toLocaleString()} {count === 1 ? 'volume' : 'volumes'}{free ? ' free to read' : ''}{!free && ' · some are still under copyright and can be borrowed on Open Library'}</p>}
        {status === 'error' && <p className="note">The library doors are stuck. Please try again in a moment.</p>}
        {status === 'loading' ? <Loader /> : (
          <>
            {status !== 'error' && books.length === 0 && <p className="note">No volumes found on this shelf. {free && 'Try turning off “Free to read” to include books still under copyright.'}</p>}
            <div className="grid">{books.map(b => <Card key={b.id} book={b} />)}</div>
            {status === 'more' ? <Loader label="Bringing more volumes…" />
              : more && <div className="center"><button className="btn" onClick={loadMore}>Bring more volumes</button></div>}
          </>
        )}
      </section>
    </>
  )
}
