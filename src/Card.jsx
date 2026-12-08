import { coverUrl } from './api.js'

// Book card. Clicking names its frame "cover" so the View Transition morphs it into the book page.
export default function Card({ book }) {
  const img = coverUrl(book)
  return (
    <a className="card" href={`/book/${book.id}`} onClick={e => { e.currentTarget.querySelector('.frame').style.viewTransitionName = 'cover' }}>
      <div className="frame">
        {img ? <img src={img} alt={`Cover of ${book.title}`} width="180" height="270" loading="lazy" decoding="async" /> : <div className="nocover">{book.title}</div>}
        {book.gutenberg && <span className="badge" title="Free to read and listen"><span aria-hidden="true">¶</span><span className="sr-only">Free to read</span></span>}
      </div>
      <h3>{book.title}</h3>
      <p>{book.authors.join(', ') || 'Anonymous'}</p>
    </a>
  )
}
