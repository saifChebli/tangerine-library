import { useEffect } from 'react'

// Lazy-loads GSAP + ScrollTrigger (off the critical path) and runs `setup` only while `query`
// matches; everything is reverted on unmount, on dep change, or when the media query flips.
export function useScrollMotion(query, setup, deps) {
  useEffect(() => {
    // Nothing would animate (phones, reduced motion): don't download or run GSAP at all.
    // ponytail: a window resized across the breakpoint gets motion on the next render/reload, not live.
    if (!matchMedia(query).matches) return
    let mm
    let dead = false
    // Wait for an idle moment so animation code never competes with the first paint.
    const idle = new Promise(r => (window.requestIdleCallback ?? setTimeout)(r))
    idle.then(() => Promise.all([import('gsap'), import('gsap/ScrollTrigger')])).then(([{ gsap }, { ScrollTrigger }]) => {
      if (dead) return
      gsap.registerPlugin(ScrollTrigger)
      mm = gsap.matchMedia()
      mm.add(query, () => setup(gsap, ScrollTrigger))
      // Triggers are created async from several components: recompute in page order.
      ScrollTrigger.sort()
      ScrollTrigger.refresh()
    })
    return () => { dead = true; mm?.revert() }
  }, deps) // eslint-disable-line react-hooks/exhaustive-deps
}
