import { useEffect, useRef, useState } from 'react'
import { searchBooks, imgReady, coverUrl } from './api.js'
import { useScrollMotion } from './motion.js'
import Card from './Card.jsx'
import Loader from './Loader.jsx'

// "The Gallery of the Most Beloved": on tablet/desktop the section pins and vertical scroll
// glides the paintings sideways. Phones and reduced-motion users get a native swipeable row.
export default function Gallery() {
  const [books, setBooks] = useState([])
  const section = useRef(null)
  const track = useRef(null)
  const st = useRef(null)

  useEffect(() => { searchBooks().then(d => d.books.slice(0, 12)).then(b => Promise.all(b.map(x => imgReady(coverUrl(x), 3000))).then(() => setBooks(b))).catch(() => {}) }, [])

  const dist = () => Math.max(0, track.current.scrollWidth - track.current.parentNode.clientWidth)

  useScrollMotion('(min-width: 768px) and (prefers-reduced-motion: no-preference)', gsap => {
    if (!track.current || !books.length) return
    const tween = gsap.to(track.current, {
      x: () => -dist(),
      ease: 'none',
      scrollTrigger: { trigger: section.current, start: 'top top', end: () => `+=${dist()}`, pin: true, scrub: 1, invalidateOnRefresh: true },
    })
    st.current = tween.scrollTrigger
    return () => { st.current = null }
  }, [books.length])

  // Keyboard users tabbing through the pinned row: scroll the page so the focused card glides in.
  const onFocus = e => {
    const s = st.current
    const card = e.target.closest('.card')
    // Mouse/touch focus (not :focus-visible) must never move the page mid-click; skip cards already in view.
    if (!s || !card || !card.matches(':focus-visible')) return
    const r = card.getBoundingClientRect()
    if (r.left >= 0 && r.right <= innerWidth) return
    track.current.parentNode.scrollLeft = 0
    const p = Math.min(1, Math.max(0, (card.offsetLeft - 80) / (dist() || 1)))
    window.scrollTo({ top: s.start + p * (s.end - s.start), behavior: 'instant' })
  }

  // Outer div stays React-owned: GSAP wraps the pinned <section> in a pin-spacer.
  return (
    <div>
      <section className="gallery" ref={section} aria-labelledby="gallery-title">
        <div className="gallery-viewport">
          <div className="gallery-track" ref={track} onFocus={onFocus}>
            <div className="gallery-intro">
              <p className="eyebrow">The permanent collection</p>
              <h2 id="gallery-title">The Gallery of the Most Beloved</h2>
              <p>Twelve works the world returns to most this month. Stroll the hall →</p>
            </div>
            {books.length
              ? books.map(b => <Card key={b.id} book={b} />)
              // Card-row-sized stage (see .gallery-wait) so nothing jumps when the paintings arrive.
              : <div className="gallery-wait"><Loader label="Hanging the paintings…" /></div>}
          </div>
        </div>
      </section>
    </div>
  )
}
