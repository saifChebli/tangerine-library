import { useEffect, useState } from 'react'
import { loadPage, peekPage } from './api.js'
import { clip } from './bookMeta.js'

// localStorage-backed state. ponytail: per-browser only; move to user profile once auth lands.
export function useStored(key, initial) {
  const [v, setV] = useState(() => {
    try { return JSON.parse(localStorage.getItem(key)) ?? initial } catch { return initial }
  })
  const set = next => setV(prev => {
    const val = typeof next === 'function' ? next(prev) : next
    localStorage.setItem(key, JSON.stringify(val))
    return val
  })
  return [v, set]
}

// Minimal book snapshot kept in the library so it renders without refetching.
export const snap = b => ({ id: b.id, title: b.title, authors: b.authors, cover: b.cover, gutenberg: b.gutenberg, added: Date.now() })

// Storage keys. Bumped from the Gutendex era (ids changed from Gutenberg numbers to Open Library works).
export const KEYS = { shelf: 'shelf', reading: 'reading', heard: 'heard' }

// A page's data via api.loadPage. Already prefetched (hover/focus) → rendered in the first frame;
// otherwise the caller shows the tangerine loader until everything has arrived.
export function usePage(kind, id) {
  const [state, setState] = useState(() => { const data = peekPage(kind, id); return data ? { data } : {} })
  useEffect(() => {
    if (state.data) return
    let live = true
    loadPage(kind, id).then(data => live && setState({ data, arrived: true }), error => live && setState({ error }))
    return () => { live = false }
  }, [kind, id]) // eslint-disable-line react-hooks/exhaustive-deps
  return state
}

// Per-page SEO tags. Google renders JS, so it indexes these; the static defaults in index.html cover the home page.
const SITE_NAME = 'Tangerine Library'
const HOME = { title: document.title, description: document.querySelector('meta[name="description"]').content }
const tag = (sel, name, attrs) => {
  let e = document.head.querySelector(sel)
  if (!e) { e = document.createElement(name); Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v)); document.head.append(e) }
  return e
}
const meta = (key, content, attr = 'name') => { tag(`meta[${attr}="${key}"]`, 'meta', { [attr]: key }).content = content }

export function useMeta({ title, description, path = location.pathname, noindex = false, ld = null } = {}) {
  const ldJson = ld && JSON.stringify({ '@context': 'https://schema.org', ...ld })
  useEffect(() => {
    // Brand suffix only when it fits Google's ~60-character title display.
    const t = !title ? HOME.title : title.length + SITE_NAME.length + 3 <= 60 ? `${title} · ${SITE_NAME}` : title
    const d = description ? clip(description) : HOME.description
    const url = location.origin + path
    document.title = t
    meta('description', d)
    meta('robots', noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large')
    meta('og:title', t, 'property'); meta('og:description', d, 'property'); meta('og:url', url, 'property')
    meta('twitter:title', t); meta('twitter:description', d)
    tag('link[rel="canonical"]', 'link', { rel: 'canonical' }).href = url
    const s = document.getElementById('ld-page')
    if (ldJson) tag('#ld-page', 'script', { id: 'ld-page', type: 'application/ld+json' }).textContent = ldJson
    else s?.remove()
  }, [title, description, path, noindex, ldJson])
}
