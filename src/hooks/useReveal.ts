import { useEffect, useRef, useState } from 'react'

/** True when the OS asks for reduced motion. Read at call time rather than cached at module
 *  scope so a user who flips the setting only has to reload, not rebuild. */
export const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Reveal-on-scroll, shared by every landing band.
 *
 *  Fires ONCE and then unobserves: a band that re-hides when it leaves the viewport reads as a
 *  glitch on the way back up, and re-running a count-up every time it scrolled past was actively
 *  distracting. The negative bottom `rootMargin` delays the trigger until the band is ~10% into
 *  view, so the animation isn't already over by the time it's readable.
 *
 *  Under reduced motion it starts `true`, so the band renders in its final state and the
 *  opacity/translate classes are a no-op — the content is never gated on an animation that the
 *  global CSS guard has just collapsed to 0.01ms.
 *
 *  Returns a callback ref, not an object ref: bands mount their target conditionally (tab panels,
 *  lazy graphics) and a callback ref re-observes when the node swaps, where an effect keyed on
 *  `ref.current` would not. */
export function useReveal<T extends HTMLElement = HTMLDivElement>() {
  const [shown, setShown] = useState(prefersReducedMotion)
  const [node, setNode] = useState<T | null>(null)
  // Held so the observer can disconnect from inside its own callback without a stale closure.
  const observer = useRef<IntersectionObserver | null>(null)

  useEffect(() => {
    if (!node || shown) return
    // Fail OPEN, never closed. Every band on the landing page gates its content on `shown` and
    // `revealCls(false)` is `opacity-0`, so treating a missing IntersectionObserver as "not yet
    // revealed" would leave the whole page blank rather than merely un-animated.
    if (typeof IntersectionObserver === 'undefined') {
      setShown(true)
      return
    }
    observer.current = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        setShown(true)
        observer.current?.disconnect()
      },
      { threshold: 0.15, rootMargin: '0px 0px -10% 0px' },
    )
    observer.current.observe(node)
    return () => observer.current?.disconnect()
  }, [node, shown])

  return { ref: setNode, shown }
}

/** LIVE viewport visibility — stays observed and toggles both ways, where `useReveal` fires once
 *  and disconnects.
 *
 *  This is what the looping graphics gate their timers on. Six independent intervals driving
 *  React re-renders while the reader is three sections further down is a battery cost with
 *  nothing on screen to show for it, and `useReveal`'s sticky `shown` can't express "stop again"
 *  by design.
 *
 *  `seen` is the sticky form, for anything that should hold its final state once it has run (a
 *  count-up, a one-shot reveal) — so a graphic that needs both a run-once and a keep-running
 *  signal pays for one observer rather than two.
 *
 *  `reported` is a different question and is NOT a synonym for it: `seen` latches on the first
 *  VISIBLE report, `reported` on the first report of any kind. It is what "we do not know yet"
 *  should be read off, so an element that starts off screen — a back-button POP with the scroll
 *  position restored, a cold load of a `#hash` further down the page — flips out of the unknown
 *  state on the observer's first callback like any other. Read `seen` for that and the answer is
 *  "still unknown" for the rest of the session, because the element was never visible to latch it.
 *
 *  `threshold: 0` deliberately: the question here is "is any of this on screen", not "is enough
 *  of it on screen to be worth animating into", which is what `useReveal`'s 0.15 is for.
 *
 *  Same fail-open rule as `useReveal` — no IntersectionObserver means assume visible. */
export function useInView<T extends HTMLElement = HTMLDivElement>() {
  const [node, setNode] = useState<T | null>(null)
  const [inView, setInView] = useState(false)
  const [seen, setSeen] = useState(false)
  const [reported, setReported] = useState(false)

  useEffect(() => {
    if (!node) return
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true)
      setSeen(true)
      setReported(true)
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((e) => e.isIntersecting)
        setInView(visible)
        setReported(true)
        if (visible) setSeen(true)
      },
      { threshold: 0 },
    )
    io.observe(node)
    return () => io.disconnect()
  }, [node])

  return { ref: setNode, inView, seen, reported }
}

/** The class pair every band uses for its reveal. Kept here so the distance and easing are one
 *  decision rather than twelve, and so `duration-700` can't drift between sections. */
export const revealCls = (shown: boolean): string =>
  `transition-all duration-700 ease-out ${shown ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}`
