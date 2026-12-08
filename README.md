<p align="center">
  <img src="public/og-image.jpg" alt="Tangerine Library: Fragonard's The Reader beside the words Read & listen to the classics, free" width="720" />
</p>

<h1 align="center">🍊 Tangerine Library</h1>

<p align="center"><em>Pull up a chair, read &amp; listen to the classics — free.</em></p>

Tangerine Library is a cosy, candlelit web app for **reading classic books online** and **listening to free audiobooks**. It feels like an 18th-century salon: tangerine and walnut tones, gilded frames, Fragonard and Chardin on the walls, and a gramophone for the audiobooks.

It runs on open, public-domain sources and needs no API keys or accounts:

| Source | Used for |
|---|---|
| [Open Library](https://openlibrary.org/developers/api) | Catalogue, search, popularity, covers, descriptions |
| [Project Gutenberg](https://www.gutenberg.org/) | Full texts of public-domain books |
| [LibriVox](https://librivox.org/) | Free audiobooks read by volunteers |

---

## Screenshots

| Home: the salon | The Gallery of the Most Beloved |
|---|---|
| ![Home page with Fragonard's The Reader and a rotating quote](docs/home.png) | ![Horizontally scrolling gallery of book covers in gilded frames](docs/gallery.png) |

| A book | The reading room |
|---|---|
| ![Book page for Pride and Prejudice with Read and Listen doors](docs/book.png) | ![Paginated reader with a chapter title and drop cap](docs/reader.png) |

| The listening room (candlelight mode) | Reading on a phone |
|---|---|
| ![Gramophone audiobook player with the programme of chapters](docs/listen.png) | <img src="docs/mobile-reader.png" alt="Reader on a phone" width="260" /> |

---

## Features

### Discover
- **Browse** thousands of classics (first published before 1955, with an English edition), ranked by how many people have them on their reading shelves.
- **Search** by title or author (ranked by relevance), filter by **shelf** (fiction, poetry, philosophy, drama, science fiction…) or by **author** with one tap.
- **Sort** by Most beloved, Highest rated, Oldest or Newest.
- **"Free to read" toggle.** On by default, it shows only books with a free text. Turn it off to see books still under US copyright (Orwell's *1984*, for example), which link to a free loan on Open Library.
- **The Gallery of the Most Beloved:** on tablets and desktops, scrolling down moves a pinned row of gilded covers sideways (GSAP ScrollTrigger). Phones get a native swipeable row.

### Read
- **Paginated reader** with chapter titles, drop caps, a chapter menu and an estimate of minutes left in the chapter.
- **Three papers:** Parchment (follows the light/dark theme), Linen and Night. Each tints the whole room.
- **Comfort controls:** adjustable font size, swipe or arrow-key page turns with a soft page-turn animation, and a toolbar that tucks away while you read.
- **Remembers your page** for every book.

### Listen
- **Gramophone player.** The book's cover spins as the record label, and the tonearm swings in when you press play.
- **Controls:** back 15 seconds / forward 30 seconds, previous/next chapter, speed (0.75×–2×) and a **sleep timer** (15, 30 or 60 minutes, or the end of the chapter).
- **Lock-screen and headphone controls** through the Media Session API.
- **Resumes** at the exact second you stopped.

### Your library
- **♥ favourites** on a wooden bookcase, sortable by title or author.
- **"Pick up where you left off":** books you're reading or listening to.
- Everything is stored in your browser (localStorage); no account needed.

### Feel
- **Tangerine loader.** Every screen that waits on the network shows the tangerine until *everything* has arrived, cover image included, then fades the content in. Nothing appears half-painted.
- **Prefetch on intent.** Hovering over, focusing or touching a link starts loading that page, so most pages open instantly.
- **Smooth page transitions.** Native View Transitions crossfade between pages, and a book's cover morphs from its card into the book page.
- **Day and candlelight themes.** Light/dark follows your system and can be toggled.
- **Responsive and accessible.** It works on phones, tablets and desktops; it is keyboard-friendly, works with screen readers, and respects `prefers-reduced-motion`.

---

## Tech stack

- **[Vite](https://vite.dev/) + [React 19](https://react.dev/)**: no router library, no state library, no UI kit.
- **[GSAP](https://gsap.com/) ScrollTrigger** for the pinned gallery and scroll reveals. It is lazy-loaded, and only on tablets and desktops.
- **Fonts** (self-hosted via Fontsource): *Sacramento* (logo), *Playfair Display* (headings), *Cormorant Garamond* (accents) and *EB Garamond* (body).
- **[Vercel](https://vercel.com/)** for hosting, proxies and one serverless function.

## How it's built

```
index.html        Static shell: masthead, hero gallery, catalogue, footer (paints before any JS)
api/book.js       Vercel function: /book/:id with that book's meta tags, for link previews
src/
  main.jsx        Tiny entry: loads fonts + CSS, defers the app until after first paint
  boot.jsx        Router (History API), View Transitions, hover/focus/touch prefetch
  api.js          Open Library / Gutenberg / LibriVox clients, page-data loaders, caching
  store.js        localStorage state, usePage (loader until ready), useMeta (per-page SEO)
  bookMeta.js     Book title/description/JSON-LD, shared by the app and api/book.js
  App.jsx         Home: search, shelves, sorting, author chips, grid
  Gallery.jsx     The pinned horizontal gallery
  Book.jsx        Book page: Read / Listen / Borrow doors, add to library
  Reader.jsx      The reading room
  Listen.jsx      The listening room
  Library.jsx     Favourites + "pick up where you left off"
  text.js         Gutenberg text cleanup, pagination, chapter detection (tested)
  styles.css      The whole theme
vite.config.js    Proxies, sitemap/robots/catalogue generation, inlined CSS
vercel.json       Rewrites (proxies, SPA, book previews), headers, caching
```

**Notes on a few decisions:**

- **Fast first paint.** The masthead, hero and footer are plain HTML in `index.html`, the CSS is inlined at build, and React loads after the first paint. The hero painting is the largest element on screen and paints without waiting for any JavaScript.
- **Proxies.** Gutenberg and LibriVox don't send CORS headers, so they go through same-origin rewrites (`/gutenberg/*`, `/librivox/*`), mirrored in `vite.config.js` for development. Open Library supports CORS and is called directly.
- **One request per page.** `api.loadPage(kind, id)` gathers everything a page needs into one promise. Prefetch and render share it, so a hovered link never fetches twice.
- **SEO without server rendering:**
  - Real URLs (`/book/OL66554W`, not `#/`). Each page sets its own title, description, canonical URL and Book structured data.
  - The build fetches the 500 most-read classics to generate `sitemap.xml`, `robots.txt` and a static, crawlable catalogue on the home page.
  - Every non-home path is served `spa.html`, a copy of the shell without the home page's canonical tag, so book pages never declare `/` as canonical.
  - `/book/:id` is rendered by `api/book.js` with the book's tags already in `<head>`, for crawlers and link previews that don't run JavaScript. Results are cached at the CDN for a day.

## Getting started

Requires **Node 20+**.

```bash
npm install
npm run dev       # http://localhost:5173
npm test          # checks for the Gutenberg text helpers
npm run build     # production build in dist/ (fetches the top 500 books for the sitemap)
npm run preview   # serve the build locally
```

The dev server proxies Gutenberg and LibriVox like production does. `api/book.js` runs only on Vercel; locally, book pages work without it.

## Deploying

The project is ready for Vercel with zero configuration:

1. Import the repository in Vercel. The framework is detected as **Vite**, with build command `npm run build` and output directory `dist`.
2. Deploy. `vercel.json` sets up:
   - the proxies;
   - the SPA fallback;
   - the `/book/:id` preview function;
   - security headers;
   - long-lived caching for hashed assets.
3. **Domain:** attach your custom domain. The site URL used in the sitemap, canonical tags and social previews comes from Vercel's `VERCEL_PROJECT_PRODUCTION_URL`, so redeploy once after adding the domain. To pin it yourself, set the `SITE_URL` environment variable (for example `https://example.com`).
4. Submit `https://your-domain/sitemap.xml` in [Google Search Console](https://search.google.com/search-console).

## Lighthouse

Measured on a local production build:

| Page | Performance | Accessibility | Best Practices | SEO |
|---|---|---|---|---|
| Home, desktop | 99 | 100 | 100 | 100 |
| Home, mobile | 90–96 | 100 | 100 | 100 |
| Book page, mobile | 97 | 100 | 100 | 100 |

Best Practices can drop to 96 when Open Library briefly resets a connection during a run.

## Known limits

- **Data stays in one browser.** Favourites and progress live in localStorage, with no accounts yet, so they don't sync between devices.
- **Some readable books are missed.** A work is readable only when Open Library links it to a Gutenberg text, and a few classics lack that link (Kafka's *The Trial*, for example).
- **Cold book pages can be slow.** Open Library can take a few seconds for books nobody has opened recently. The tangerine loader covers it, and prefetching usually hides it.

## Credits

- Texts: [Project Gutenberg](https://www.gutenberg.org/), public domain in the USA.
- Recordings: [LibriVox](https://librivox.org/) volunteers, public domain.
- Catalogue, covers and descriptions: [Open Library](https://openlibrary.org/), Internet Archive.
- Paintings, all public domain:
  - Jean-Honoré Fragonard, *The Reader* (c. 1770)
  - Jean-Siméon Chardin, *The Philosopher Reading* (1734) and *The Young Schoolmistress* (c. 1736)
  - François Boucher, *Madame de Pompadour* (c. 1758)
  - Jean-Baptiste Greuze, *Girl with a Book*
- Quotes: Jane Austen, Socrates (via Plato), Immanuel Kant, William Shakespeare, Emily Dickinson.
