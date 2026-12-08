import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { loadPage, canLoad } from './api.js'
import App from './App.jsx'
import Book from './Book.jsx'
import Reader from './Reader.jsx'
import Listen from './Listen.jsx'
import Library from './Library.jsx'

// Real paths (/book/OL…W), not #/ hashes: search engines ignore everything after '#'.
// All views are eager (~5KB gz together) so a prefetched page renders in its very first frame,
// which is also what lets the View Transition morph a card's cover into the book page.
const VIEWS = { book: Book, read: Reader, listen: Listen, library: Library }
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const parts = path => path.split('/') // ['', view, id]

// Same-origin <a href="/…"> handled in place; new tabs, modified clicks and downloads left to the browser.
const ours = e => {
  const a = e.target.closest?.('a[href^="/"]:not([target]):not([download])')
  return a && !a.getAttribute('href').startsWith('//') ? a : null
}

function Root() {
  const [path, setPath] = useState(location.pathname)
  useEffect(() => {
    const swap = () => {
      flushSync(() => setPath(location.pathname))
      // Static parts of the page (hero, catalogue, masthead while reading) key off this; see index.html.
      document.documentElement.dataset.view = parts(location.pathname)[1] || 'home'
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
    const go = () => (document.startViewTransition && !calm.matches ? document.startViewTransition(swap) : swap())
    const click = e => {
      const a = ours(e)
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      e.preventDefault()
      if (a.pathname + a.search === location.pathname + location.search) return window.scrollTo({ top: 0, behavior: 'smooth' })
      history.pushState(null, '', a.pathname + a.search)
      go()
    }
    // Prefetch: a short hover (or focus/touch) starts loading the page, so its loader is brief or never shows.
    let timer, pending
    const warm = e => {
      const a = ours(e)
      if (a === pending) return
      clearTimeout(timer); pending = a
      if (!a) return
      timer = setTimeout(() => {
        const [, view, id] = parts(a.pathname)
        if (id && canLoad(view)) loadPage(view, id).catch(() => {})
      }, e.type === 'pointerover' ? 120 : 0)
    }
    document.addEventListener('click', click)
    document.addEventListener('pointerover', warm)
    document.addEventListener('focusin', warm)
    document.addEventListener('touchstart', warm, { passive: true })
    addEventListener('popstate', go)
    return () => {
      document.removeEventListener('click', click)
      document.removeEventListener('pointerover', warm)
      document.removeEventListener('focusin', warm)
      document.removeEventListener('touchstart', warm)
      removeEventListener('popstate', go)
    }
  }, [])
  const [, view, id] = parts(path)
  const View = VIEWS[view] ?? App
  return <View key={path} id={id} />
}

createRoot(document.getElementById('root')).render(<StrictMode><Root /></StrictMode>)

// App is up: lift the tangerine splash (kept ≥700ms after navigation so it never just flickers).
setTimeout(() => document.querySelector('.splash')?.classList.add('done'), Math.max(0, 700 - performance.now()))
