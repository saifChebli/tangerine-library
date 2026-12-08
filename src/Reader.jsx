import { useEffect, useMemo, useRef, useState } from 'react'
import { stripGutenberg, paginate, chapters as chapterIndex, isHeading } from './text.js'
import { useStored, usePage, useMeta, KEYS } from './store.js'
import Loader from './Loader.jsx'

const PAPERS = { auto: 'Parchment', linen: 'Linen', night: 'Night' }
const WPM = 230
const words = s => s.split(/\s+/).length
const em = p => p.split(/_([^_]+)_/).map((s, j) => (j % 2 ? <em key={j}>{s}</em> : s)) // Gutenberg _italics_

export default function Reader({ id }) {
  const { data, error, arrived } = usePage('read', id)
  const book = data?.book
  const text = useMemo(() => (data?.text ? stripGutenberg(data.text) : null), [data])
  const err = error ? 'This text could not be fetched. Please try again in a moment.'
    : data && !data.text ? 'This book is still under copyright in the US, so its text isn’t free to read here.' : ''
  const [reading, setReading] = useStored(KEYS.reading, {})
  const [size, setSize] = useStored('fontSize', 21)
  const [paper, setPaper] = useStored('paper', 'auto')
  const [dir, setDir] = useState('next')
  const [tucked, setTucked] = useState(false)
  const touch = useRef(null)
  const page = reading[id]?.page ?? 0
  // The book page is the canonical one; the reader is the same work, opened.
  useMeta({
    title: book ? `Read ${book.title} online free — ${book.authors[0] ?? 'Anonymous'}` : 'Read',
    description: book && `Read the full text of ${book.title} by ${book.authors.join(' & ') || 'an anonymous author'} free online: a calm, paginated reader with chapters, three papers and bookmarks.`,
    path: `/book/${id}`,
  })

  const pages = useMemo(() => (text ? paginate(text) : []), [text])
  const toc = useMemo(() => chapterIndex(pages), [pages])
  const pageWords = useMemo(() => pages.map(pg => pg.reduce((n, p) => n + words(p), 0)), [pages])

  const go = n => {
    const p = Math.max(0, Math.min(pages.length - 1, n))
    setDir(p < page ? 'prev' : 'next')
    setReading(r => ({ ...r, [id]: { id, title: book?.title ?? r[id]?.title ?? 'A book', page: p, at: Date.now() } }))
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  // Opening a book puts it on the "pick up where you left off" shelf.
  useEffect(() => { if (book && pages.length) go(page) }, [book, pages.length]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const key = e => {
      if (e.target.closest?.('input, select, textarea')) return
      if (e.key === 'ArrowRight') go(page + 1)
      if (e.key === 'ArrowLeft') go(page - 1)
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  })

  // The toolbar tucks away while scrolling down through a page and returns on the way up.
  useEffect(() => {
    let last = scrollY
    const on = () => { setTucked(scrollY > 120 && scrollY > last); last = scrollY }
    addEventListener('scroll', on, { passive: true })
    return () => removeEventListener('scroll', on)
  }, [])

  if (err) return <div className="reader"><p className="note">{err} <a href={`/book/${id}`}>Back to the book</a></p></div>
  if (!text) return <div className="reader"><Loader label="Unrolling the manuscript…" /></div>

  const chapter = [...toc].reverse().find(c => c.page <= page)
  const nextChapter = toc.find(c => c.page > page)?.page ?? pages.length
  const minutesLeft = Math.max(1, Math.round(pageWords.slice(page, nextChapter).reduce((a, b) => a + b, 0) / WPM))
  const pct = Math.round(((page + 1) / pages.length) * 100)

  return (
    <div className={`reader paper-${paper} ${arrived ? 'arrive' : ''}`}>
      <div className="reader-progress" role="progressbar" aria-label="Progress through the book" aria-valuenow={pct} aria-valuemin="0" aria-valuemax="100">
        <span style={{ width: `${pct}%` }} />
      </div>
      <nav className={`reader-bar ${tucked ? 'tucked' : ''}`} aria-label="Reading controls">
        <a href={`/book/${id}`} className="reader-back">← <span>{book?.title}</span></a>
        <div className="reader-tools">
          {toc.length > 1 && (
            <select aria-label="Jump to chapter" value={chapter?.page ?? ''} onChange={e => go(+e.target.value)}>
              {!chapter && <option value="">Contents</option>}
              {toc.map(c => <option key={c.page} value={c.page}>{c.title}</option>)}
            </select>
          )}
          <span className="papers" role="group" aria-label="Paper">
            {Object.entries(PAPERS).map(([k, label]) => (
              <button key={k} className={`swatch swatch-${k}`} aria-pressed={paper === k} aria-label={`${label} paper`} title={label} onClick={() => setPaper(k)} />
            ))}
          </span>
          <button onClick={() => setSize(s => Math.max(15, s - 2))} aria-label="Smaller text">A−</button>
          <button onClick={() => setSize(s => Math.min(30, s + 2))} aria-label="Larger text">A+</button>
          <a href={`/listen/${id}`} className="switch" aria-label="Listen to this book instead">♫</a>
        </div>
      </nav>

      <h1 className="sr-only">{book?.title}, page {page + 1}</h1>
      <article
        key={page}
        className={`page turn-${dir} ${page === 0 ? 'first' : ''}`}
        style={{ fontSize: size }}
        onTouchStart={e => { touch.current = e.touches[0].clientX }}
        onTouchEnd={e => {
          const dx = e.changedTouches[0].clientX - (touch.current ?? 0)
          if (Math.abs(dx) > 70) go(page + (dx < 0 ? 1 : -1))
        }}
      >
        {pages[page]?.map((p, i) => isHeading(p)
          ? <h2 key={i} className="chapter-title">{p}</h2>
          : <p key={i}>{em(p)}</p>)}
      </article>

      <nav className="pager" aria-label="Pages">
        <button className="btn ghost" onClick={() => go(page - 1)} disabled={page === 0}>← <span className="pager-word">Previous</span></button>
        <span className="pager-info">
          Page {page + 1} of {pages.length}
          <small>{chapter ? `${chapter.title} · ` : ''}{minutesLeft} min left in {chapter ? 'chapter' : 'section'}</small>
        </span>
        <button className="btn" onClick={() => go(page + 1)} disabled={page >= pages.length - 1}><span className="pager-word">Next</span> →</button>
      </nav>
    </div>
  )
}
