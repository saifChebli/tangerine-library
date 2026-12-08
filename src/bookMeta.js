import { coverUrl } from './api.js'

// Shared by the book page (useMeta, in the browser) and api/book.js (Vercel, for link-preview bots),
// so what crawlers see before JS and what the app sets after are the same words.
export const clip = (s, n = 155) => (s.length > n ? s.slice(0, n).replace(/\s\S*$/, '') + '…' : s)
// Open Library descriptions often end with a markdown sources block: keep the prose.
export const prose = d => d?.split(/\n-{3,}|\n\*\*|\(\[source\]/)[0].trim() ?? ''

export function bookMeta(book, work, url) {
  const description = prose(work?.description)
  const by = book.authors.join(' & ') || 'Anonymous'
  const cover = coverUrl(book, 'L')
  return {
    by, description, cover,
    title: `${book.title} by ${by}${book.gutenberg ? ' — Read & Listen Free' : ''}`,
    summary: description || `${book.title} by ${by}${book.year ? ` (${book.year})` : ''}. ${book.gutenberg ? 'Read the full text free online and listen to the free audiobook' : 'Discover this classic and borrow it free'} at Tangerine Library.`,
    ld: {
      '@type': 'Book', name: book.title, url,
      author: book.authors.map(name => ({ '@type': 'Person', name })),
      ...(book.year && { datePublished: String(book.year) }),
      ...(cover && { image: cover }),
      ...(description && { description: clip(description, 300) }),
      ...(book.rating && book.ratings > 0 && { aggregateRating: { '@type': 'AggregateRating', ratingValue: book.rating.toFixed(1), bestRating: 5, ratingCount: book.ratings } }),
      isAccessibleForFree: !!book.gutenberg, inLanguage: 'en',
    },
  }
}
