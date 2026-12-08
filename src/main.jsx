// Styles stay in the entry so the build inlines them into index.html (see vite.config.js).
import '@fontsource/sacramento/400.css'
import '@fontsource/eb-garamond/400.css'
import '@fontsource/eb-garamond/400-italic.css'
import '@fontsource/eb-garamond/600.css'
import '@fontsource/playfair-display/700.css'
import '@fontsource/playfair-display/700-italic.css'
import '@fontsource/cormorant-garamond/500.css'
import '@fontsource/cormorant-garamond/500-italic.css'
import '@fontsource/cormorant-garamond/700.css'
import './styles.css'

// Tiny entry: let the static masthead + hero paint first, then fetch the React app.
requestAnimationFrame(() => setTimeout(() => import('./boot.jsx')))
