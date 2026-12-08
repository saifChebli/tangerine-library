import { useEffect, useState } from 'react'
import { getWork, findAudiobook, coverUrl, olUrl, NO_WORK } from './api.js'
import { useStored, usePage, useMeta, snap, KEYS } from './store.js'
import { bookMeta, clip } from './bookMeta.js'
import Loader from './Loader.jsx'

export default function Book({ id }) {
  const { data, error, arrived } = usePage('book', id)
  // Extras that took too long in the loader (see api.cap) are finished here, in place.
  const [late, setLate] = useState({})
  const [shelf, setShelf] = useStored(KEYS.shelf, [])
  const [reading] = useStored(KEYS.reading, {})
  const [heard] = useStored(KEYS.heard, {})

  const book = data?.book
  const work = data?.work ?? late.work
  const audio = data?.audio !== undefined ? data.audio : late.audio
  const m = book && bookMeta(book, work, location.origin + location.pathname)
  const { description, by } = m ?? {}
  useMeta(m ? { title: m.title, description: m.summary, ld: m.ld } : { title: error ? 'Volume not found' : 'A volume', noindex: !!error })

  useEffect(() => {
    if (!book) return
    if (data.work === undefined) getWork(id).catch(() => NO_WORK).then(w => setLate(l => ({ ...l, work: w })))
    if (data.audio === undefined) findAudiobook(book).catch(() => null).then(a => setLate(l => ({ ...l, audio: a })))
  }, [book]) // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <div className="wrap"><p className="note">This volume could not be found. <a href="/">Return to the salon</a></p></div>
  if (!book) return <div className="wrap"><Loader label="Taking the volume from the shelf…" /></div>

  const fav = shelf.some(f => f.id === book.id)
  const toggle = () => setShelf(f => fav ? f.filter(x => x.id !== book.id) : [snap(book), ...f])
  const img = coverUrl(book, 'L')
  const read = reading[id]
  const lis = heard[id]

  return (
    <div className={`wrap book ${arrived ? 'arrive' : ''}`}>
      <a href="/" className="back">← Back to the salon</a>
      <div className="book-grid">
        <div className="frame big" style={{ viewTransitionName: 'cover' }}>
          {img ? <img src={img} alt={`Cover of ${book.title}`} width="320" height="480" /> : <div className="nocover">{book.title}</div>}
        </div>
        <div>
          <h1>{book.title}</h1>
          <p className="byline">{by}{book.year && <small> · first published {book.year}</small>}</p>
          <p className="readers">
            ♪ {book.readers.toLocaleString()} readers keep it on their shelves
            {book.rating && <> · <span aria-label={`Rated ${book.rating.toFixed(1)} out of 5`}>★ {book.rating.toFixed(1)}</span></>}
          </p>
          {work === undefined ? <p className="summary muted">…</p> : description && <p className="summary">{clip(description, 900)}</p>}

          <div className="doors" role="group" aria-label="How would you like to enjoy this book?">
            {book.gutenberg ? (
              <a className="door" href={`/read/${book.id}`}>
                <span className="door-icon" aria-hidden="true">¶</span>
                <strong>Read</strong>
                <small>{read ? `Resume at page ${read.page + 1}` : 'Open the text by candlelight'}</small>
              </a>
            ) : (
              <a className="door off" href={olUrl(book)} target="_blank" rel="noopener">
                <span className="door-icon" aria-hidden="true">¶</span>
                <strong>Borrow</strong>
                <small>Still under copyright in the US — borrow it free on Open Library ↗</small>
              </a>
            )}
            {audio ? (
              <a className="door" href={`/listen/${book.id}`}>
                <span className="door-icon" aria-hidden="true">♫</span>
                <strong>Listen</strong>
                <small>{lis ? `Resume movement ${lis.chapter + 1}` : `${audio.sections.length} movements · ${audio.totaltime}`}</small>
              </a>
            ) : (
              <div className="door off">
                <span className="door-icon" aria-hidden="true">♫</span>
                <strong>Listen</strong>
                <small>{audio === undefined ? 'Searching the archives…' : 'No recording yet'}</small>
              </div>
            )}
          </div>

          <button className={`btn ghost ${fav ? 'on' : ''}`} onClick={toggle} aria-pressed={fav}>{fav ? '♥ In your library' : '♡ Add to library'}</button>
          {work?.subjects.length > 0 && (
            <div className="chips subjects">{work.subjects.slice(0, 8).map(s => <span key={s} className="pill ghost static">{s}</span>)}</div>
          )}
        </div>
      </div>
    </div>
  )
}
