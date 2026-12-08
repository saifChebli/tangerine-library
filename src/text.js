// Pure text helpers — kept dependency-free so node can self-check them (npm test).
export function stripGutenberg(txt) {
  const start = txt.search(/\*\*\* ?START OF (THE|THIS) PROJECT GUTENBERG[^\n]*\n/i)
  const end = txt.search(/\*\*\* ?END OF (THE|THIS) PROJECT GUTENBERG/i)
  const body = txt.slice(start < 0 ? 0 : txt.indexOf('\n', start) + 1, end < 0 ? undefined : end)
  return body.replace(/\r/g, '').trim()
}

// "CHAPTER I.", "Chapter 12", "BOOK II", "ACT III", "XIV." — short lines that open a section.
export const isHeading = p => p.length < 60 && (/^(chapter|book|part|act|scene|letter|canto|stave)\b/i.test(p) || /^[IVXLC]+\.?$/.test(p))

// Split into pages at paragraph boundaries, ~size chars each. A chapter starts a fresh page
// (unless the current one is nearly empty, e.g. a table of contents listing headings).
export function paginate(body, size = 3200) {
  const paras = body.split(/\n\s*\n/).map(p => p.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean)
  const pages = []
  let cur = []
  let len = 0
  for (const p of paras) {
    if (cur.length && (len + p.length > size || (isHeading(p) && len > 800))) { pages.push(cur); cur = []; len = 0 }
    cur.push(p); len += p.length
  }
  if (cur.length) pages.push(cur)
  return pages
}

// Chapter index for the contents menu. The last occurrence of a heading wins, so entries in a
// table of contents point at the real chapter, not at the contents page.
export function chapters(pages) {
  const at = new Map()
  pages.forEach((pg, i) => pg.forEach(p => { if (isHeading(p)) { at.delete(p); at.set(p, i) } }))
  return [...at].map(([title, page]) => ({ title, page })).sort((a, b) => a.page - b.page)
}
