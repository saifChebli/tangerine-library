import { coverUrl, peekPage } from './api.js'

// Book card. Clicking names its frame "cover" so the View Transition morphs it into the book page,
// but only when that page is already loaded: otherwise the loader shows, there's nothing to morph into,
// and the orphaned cover would linger where the card was (often low on screen) before the page rises in.
export default function Card({ book }) {
  const img = coverUrl(book)
  return (
    <a className="card" href={`/book/${book.id}`} onClick={e => { if (peekPage('book', book.id)) e.currentTarget.querySelector('.frame').style.viewTransitionName = 'cover' }}>
      <div className="frame">
        {img ? <img src={img} alt={`Cover of ${book.title}`} width="180" height="270" loading="lazy" decoding="async" /> : <div className="nocover">{book.title}</div>}
        {book.gutenberg && <span className="badge" title="Free to read and listen"><span aria-hidden="true">¶</span><span className="sr-only">Free to read</span></span>}
      </div>
      <h3>{book.title}</h3>
      <p>{book.authors.join(', ') || 'Anonymous'}</p>
    </a>
  )
}
