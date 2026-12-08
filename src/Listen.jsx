import { useEffect, useRef, useState } from 'react'
import { coverUrl } from './api.js'
import { useStored, usePage, useMeta, KEYS } from './store.js'
import Loader from './Loader.jsx'

const clock = s => { s = Math.floor(s || 0); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}` }
const fmt = s => { const m = Math.round(s / 60); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m` }
const SPEEDS = [0.75, 1, 1.25, 1.5, 2]
const SLEEP = { off: 'Off', 15: '15 min', 30: '30 min', 60: '1 hour', end: 'End of movement' }

export default function Listen({ id }) {
  const { data, error, arrived } = usePage('listen', id)
  const book = data?.book
  const audio = error ? null : data?.audio
  const [heard, setHeard] = useStored(KEYS.heard, {})
  const [speed, setSpeed] = useStored('speed', 1)
  const saved = heard[id]
  const [idx, setIdx] = useState(saved?.chapter ?? 0)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(saved?.time ?? 0)
  const [duration, setDuration] = useState(0)
  const [sleep, setSleep] = useState('off')
  const autoplay = useRef(false) // only after the listener presses something
  const resume = useRef(saved?.time ?? 0)
  const lastSave = useRef(0)
  const el = useRef(null)
  useMeta({
    title: book ? `${book.title} free audiobook — ${book.authors[0] ?? 'Anonymous'}` : 'Listen',
    description: book && `Listen to ${book.title} by ${book.authors.join(' & ') || 'an anonymous author'} as a free audiobook, read by LibriVox volunteers. Sleep timer, speeds and resume included.`,
    path: `/book/${id}`,
  })

  const sections = audio?.sections ?? []
  const track = sections[idx]

  const save = (chapter, t) => setHeard(h => ({ ...h, [id]: { id, title: book.title, chapter, time: t, at: Date.now() } }))
  const pick = i => {
    if (i < 0 || i >= sections.length) return
    autoplay.current = true; resume.current = 0; lastSave.current = 0
    setIdx(i); setTime(0); save(i, 0)
  }
  const toggle = () => { const a = el.current; a.paused ? a.play() : a.pause() }
  const skip = s => { el.current.currentTime = Math.max(0, Math.min(duration, el.current.currentTime + s)) }

  // Sleep timer: pause after N minutes ("end" is handled in onEnded).
  useEffect(() => {
    if (sleep === 'off' || sleep === 'end') return
    const t = setTimeout(() => { el.current?.pause(); setSleep('off') }, sleep * 60000)
    return () => clearTimeout(t)
  }, [sleep])

  // Lock-screen / headphone controls.
  useEffect(() => {
    if (!track || !book || !('mediaSession' in navigator)) return
    const art = coverUrl(book, 'L')
    navigator.mediaSession.metadata = new MediaMetadata({ title: track.title || `Movement ${idx + 1}`, artist: book.authors.join(', '), album: book.title, artwork: art ? [{ src: art, sizes: '500x750', type: 'image/jpeg' }] : [] })
    const h = { play: toggle, pause: toggle, previoustrack: () => pick(idx - 1), nexttrack: () => pick(idx + 1), seekbackward: () => skip(-15), seekforward: () => skip(30) }
    Object.entries(h).forEach(([k, fn]) => { try { navigator.mediaSession.setActionHandler(k, fn) } catch {} })
  }) // re-bind every render: handlers close over the current track

  if (audio === undefined) return <div className="wrap"><Loader label="Tuning the orchestra…" /></div>
  if (!audio) return <div className="wrap"><p className="note">No recording of this work yet. {book?.gutenberg && <a href={`/read/${id}`}>Read it instead</a>}</p></div>

  const img = coverUrl(book)

  return (
    <div className={`wrap listen-page ${arrived ? 'arrive' : ''}`}>
      <a href={`/book/${id}`} className="back">← {book.title}</a>
      <div className="listen-grid">
        <section className="now-playing" aria-label="Now playing">
          <div className={`gramophone ${playing ? 'playing' : ''}`} aria-hidden="true">
            <div className="record">
              <div className="record-label">{img ? <img src={img} alt="" width="120" height="120" /> : <span>♫</span>}</div>
            </div>
            <div className="tonearm" />
          </div>

          <div className="np-text">
            <p className="eyebrow">Movement {idx + 1} of {sections.length}</p>
            <h1>{track.title || `Section ${track.section_number}`}</h1>
            <p className="byline">{book.authors.join(', ')} · read by {track.readers?.[0]?.display_name ?? 'a LibriVox volunteer'}</p>
          </div>

          <audio
            key={track.listen_url}
            ref={el}
            src={track.listen_url}
            autoPlay={autoplay.current}
            preload="metadata"
            onLoadedMetadata={e => { const a = e.target; a.playbackRate = speed; setDuration(a.duration); if (resume.current) { a.currentTime = resume.current; resume.current = 0 } }}
            onTimeUpdate={e => { const t = e.target.currentTime; setTime(t); if (Math.abs(t - lastSave.current) > 10) { lastSave.current = t; save(idx, t) } }}
            onPlay={() => setPlaying(true)}
            onPause={e => { setPlaying(false); save(idx, e.target.currentTime) }}
            onEnded={() => { setPlaying(false); if (sleep === 'end') setSleep('off'); else pick(idx + 1) }}
          />

          <div className="scrubber">
            <input
              type="range" min="0" max={duration || 0} step="1" value={Math.min(time, duration || 0)}
              onChange={e => { el.current.currentTime = +e.target.value; setTime(+e.target.value) }}
              aria-label="Position in movement" aria-valuetext={`${clock(time)} of ${clock(duration)}`}
              style={{ '--pct': `${duration ? (time / duration) * 100 : 0}%` }}
            />
            <div className="times"><span>{clock(time)}</span><span>−{clock(duration - time)}</span></div>
          </div>

          <div className="transport">
            <button onClick={() => pick(idx - 1)} disabled={idx === 0} aria-label="Previous movement">⏮</button>
            <button onClick={() => skip(-15)} aria-label="Back 15 seconds">↺<small>15</small></button>
            <button className="play" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>{playing ? '❚❚' : '▶'}</button>
            <button onClick={() => skip(30)} aria-label="Forward 30 seconds">↻<small>30</small></button>
            <button onClick={() => pick(idx + 1)} disabled={idx >= sections.length - 1} aria-label="Next movement">⏭</button>
          </div>

          <div className="np-options">
            <label>Speed
              <select value={speed} onChange={e => { setSpeed(+e.target.value); el.current.playbackRate = +e.target.value }}>
                {SPEEDS.map(s => <option key={s} value={s}>{s}×</option>)}
              </select>
            </label>
            <label>Sleep
              <select value={sleep} onChange={e => setSleep(e.target.value === 'off' || e.target.value === 'end' ? e.target.value : +e.target.value)}>
                {Object.entries(SLEEP).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
          </div>
          {book.gutenberg && <a className="switch" href={`/read/${id}`}>¶ Prefer to read? Open the text</a>}
        </section>

        <section className="programme" aria-labelledby="programme-title">
          <h2 id="programme-title">The programme</h2>
          <p className="meta">{audio.totaltime} in total · read by LibriVox volunteers</p>
          <ol className="tracks">
            {sections.map((s, i) => (
              <li key={s.id}>
                <button className={i === idx ? 'on' : ''} aria-current={i === idx ? 'true' : undefined} onClick={() => pick(i)}>
                  <span>{s.title || `Section ${s.section_number}`}</span>
                  <small>{s.readers?.[0]?.display_name} · {fmt(+s.playtime)}</small>
                </button>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  )
}
