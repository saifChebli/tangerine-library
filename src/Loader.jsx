import { useEffect, useState } from 'react'
import Logo from './Logo.jsx'

export default function Loader({ label = 'Peeling the pages…' }) {
  // Long texts and archive lookups can be slow; tell people why after a few seconds.
  const [slow, setSlow] = useState(false)
  useEffect(() => { const t = setTimeout(() => setSlow(true), 5000); return () => clearTimeout(t) }, [])
  return (
    <div className="loader" role="status">
      <div className="loader-mark"><Logo size={64} /></div>
      <p>{label}</p>
      {slow && <small>The archivist is fetching this from the vaults — rare shelves can take up to a minute.</small>}
    </div>
  )
}
