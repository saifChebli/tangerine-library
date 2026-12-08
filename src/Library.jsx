import { useState } from 'react'
import { useStored, useMeta, KEYS } from './store.js'
import Card from './Card.jsx'
import Logo from './Logo.jsx'

// Recently read + listened books, newest first. Used on the home page and in the library.
export function Continue() {
  const [reading] = useStored(KEYS.reading, {})
  const [heard] = useStored(KEYS.heard, {})
  const items = [
    ...Object.values(reading).map(r => ({ ...r, kind: 'read', label: `page ${r.page + 1}` })),
    ...Object.values(heard).map(r => ({ ...r, kind: 'listen', label: `movement ${r.chapter + 1}` })),
  ].sort((a, b) => b.at - a.at).slice(0, 8)
  if (!items.length) return null
  return (
    <section className="shelf continue">
      <h2>Pick up where you left off</h2>
      <div className="chips">
        {items.map(r => (
          <a key={r.kind + r.id} className="pill wide" href={`/${r.kind}/${r.id}`}>
            <span aria-hidden="true">{r.kind === 'read' ? '¶' : '♫'}</span>
            <span className="sr-only">{r.kind === 'read' ? 'Continue reading' : 'Continue listening to'}</span> {r.title} <small>· {r.label}</small>
          </a>
        ))}
      </div>
    </section>
  )
}

const SORTS = { added: 'Recently added', title: 'Title', author: 'Author' }
const BY = { title: b => b.title, author: b => b.authors[0]?.split(' ').pop() ?? '' } // author: by surname

export default function Library() {
  useMeta({ title: 'My Library', noindex: true }) // personal (localStorage) shelf: nothing to index
  const [favs, setFavs] = useStored(KEYS.shelf, [])
  const [sort, setSort] = useState('added')
  const key = BY[sort]
  const books = key ? [...favs].sort((a, b) => key(a).localeCompare(key(b))) : favs
  const remove = id => setFavs(f => f.filter(b => b.id !== id))

  return (
    <div className="wrap library">
        <div className="library-head">
          <p className="eyebrow">Ex libris</p>
          <h1>Your Library</h1>
          <p className="lede">{favs.length ? `${favs.length} volume${favs.length > 1 ? 's' : ''} on your shelves` : 'Your shelves are waiting.'}</p>
        </div>
        <Continue />
        {favs.length ? (
          <section className="shelf" aria-labelledby="shelves-title">
            <div className="shelf-head">
              <h2 id="shelves-title">On your shelves</h2>
              <label className="sort">Arrange by
                <select value={sort} onChange={e => setSort(e.target.value)}>
                  {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
            </div>
            <ul className="bookcase">
              {books.map(b => (
                <li key={b.id}>
                  <Card book={b} />
                  <button className="remove" onClick={() => remove(b.id)} aria-label={`Remove ${b.title} from your library`}>Remove</button>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <div className="empty">
            <Logo size={72} />
            <p>Nothing here yet. Open any book and choose <strong>Add to library</strong> — it will wait for you on these shelves.</p>
            <a className="btn" href="/">Browse the salon</a>
          </div>
        )}
    </div>
  )
}
