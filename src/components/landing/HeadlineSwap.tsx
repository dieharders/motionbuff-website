import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '../../hooks/useReveal'

/** The two halves of the headline, shown one at a time in the same slot. Index 0 keeps the
 *  white "problem" styling, index 1 the gradient "payoff" styling — the swap is the point, so
 *  neither line may quietly inherit the other's colour. */
const LINES = ['Stop editing timelines.', 'Start shipping video.'] as const

const HOLD = 2400 // ms a line sits still and readable before it starts leaving
const CHAR = 520 // ms one character takes to leave or arrive
const SPREAD = 380 // ms window the per-character random stagger is drawn from
const LAG = 180 // ms the incoming character waits after its outgoing twin starts
const SWAP = SPREAD + LAG + CHAR // total length of one full exchange

const N = Math.max(...LINES.map((l) => l.length))

/** Words carry the index each one starts at, so a character can look up its own stagger by its
 *  position in the WHOLE line rather than within its word — the scatter has to read as one
 *  shuffle across the headline, not three restarts. */
const WORDS = LINES.map((text) => {
  let at = 0
  return text.split(' ').map((word) => {
    const start = at
    at += word.length + 1 // + the space that split() consumed
    return { word, start }
  })
})

/** Per-character delays: an even ladder from 0..SPREAD handed out in RANDOM order.
 *  Drawing each delay independently clumps — three characters land on the same millisecond and
 *  a quarter of the line sits idle — which reads as jitter rather than as a deliberate scatter.
 *  Shuffling a uniform ladder keeps the swap evenly paced while making the ORDER unpredictable,
 *  which is the part the eye actually reads as random. Re-drawn every cycle so a viewer who
 *  watches two loops never sees the same sequence twice. */
function scatter(): number[] {
  const order = [...Array(N).keys()]
  for (let i = N - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order.map((rank) => (rank / (N - 1)) * SPREAD)
}

type Phase = 'in' | 'out' | 'idle'

/** Where a character sits in each phase. `idle` parks it BELOW the slot so its next entrance
 *  rises; `out` sends it UP and away. Both hidden states are needed — a single one would make a
 *  retiring line reverse back down through the line replacing it. */
const TRANSFORM: Record<Phase, string> = {
  in: 'translateY(0) scale(1)',
  out: 'translateY(-0.62em) scale(0.92)',
  idle: 'translateY(0.62em) scale(0.92)',
}

/** Measured geometry of one line, used to stitch the gradient back together across characters.
 *  `background-clip: text` clips to the glyphs of the element it's set on, so a line split into
 *  N spans would otherwise get N full ramps instead of one. Each character paints
 *  a gradient sized to the WHOLE line and offset by its own position, so the slices line up
 *  seam-free — and because the offset lives on the character, its slice travels with it as it
 *  animates. The y offset matters as much as x: the gradient runs at 35deg, and the line wraps to
 *  two rows on a phone. */
type Slices = { w: number; h: number; at: { x: number; y: number }[] }

function Line({
  index,
  phase,
  delays,
  gradient,
}: {
  index: number
  phase: Phase
  delays: number[]
  gradient: boolean
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const [slices, setSlices] = useState<Slices | null>(null)

  // offsetLeft/offsetTop rather than getBoundingClientRect: these report LAYOUT position and so
  // are unaffected by the transforms running on the characters at the moment we measure. The word
  // wrappers aren't positioned, so the offsets stay relative to this layer.
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !gradient) return
    const measure = () => {
      const chars = Array.from(el.querySelectorAll<HTMLElement>('[data-char]'))
      setSlices({
        w: el.offsetWidth,
        h: el.offsetHeight,
        at: chars.map((c) => ({ x: c.offsetLeft, y: c.offsetTop })),
      })
    }
    measure()
    // Catches the responsive font-size steps and the reflow when the line wraps; the font load is
    // a separate beat because a metric swap moves every character without necessarily resizing
    // the box it sits in.
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    // `fonts.ready` is a promise, so unlike the observer it can't be disconnected — it will
    // resolve whether or not this line is still mounted. The flag is the cancellation: without
    // it a reader who navigates away before the webfont lands gets a setState on a dead
    // component, and the closure holds every measured node alive until then.
    let live = true
    document.fonts?.ready
      .then(() => {
        if (live) measure()
      })
      .catch(() => {})
    return () => {
      live = false
      ro.disconnect()
    }
  }, [gradient])

  let seen = -1 // running character count, so slices[] lines up with the measured order

  return (
    // Grid-stacked with its sibling (both in cell 1/1), so the slot is as wide and tall as the
    // LONGER line and nothing reflows mid-swap. `relative` also makes this the offsetParent the
    // measurement above reads against. Wrapping is per WORD — characters are flex items, and
    // without the word wrappers a narrow phone would break the line mid-word. The negative margin
    // hands back the descender padding the characters carry.
    <span
      ref={ref}
      className="relative col-start-1 row-start-1 mb-[-0.2em] flex flex-wrap justify-center gap-x-[0.26em]"
      aria-hidden
    >
      {WORDS[index].map(({ word, start }, w) => (
        <Fragment key={start}>
          {/* A real space between the words, for readers that get the MARKUP rather than the
              layout. The gap between words is `gap-x` on the flex parent, so the DOM had the
              line as `<span>S</span><span>t</span>…` with nothing between one word and the
              next — and `textContent` on that is "Stopeditingtimelines.", which is what a crawler,
              a text extractor or an LLM reads. This is the h1 of the marketing page, so that
              mattered more than it looks.
              It costs nothing visually: per the flexbox spec a sequence of child text runs
              containing only white space is not rendered, so this never becomes a flex item and
              the gap stays the one `gap-x-[0.26em]` sets. The per-character stagger is indexed
              off `start`, which counts the consumed space already, so nothing here shifts. */}
          {w > 0 ? ' ' : null}
          <span className="flex">
            {[...word].map((ch, k) => {
              const slice = slices?.at[(seen += 1)]
              // Baked into the `transition` shorthand rather than set as a separate
              // `transitionDelay`: the shorthand resets the delay to 0s whenever it is written,
              // so the two together are order-dependent and React warns about the mix.
              const delay = delays[start + k] + (phase === 'in' ? LAG : 0)
              return (
                <span
                  key={k}
                  data-char
                  // pb covers the descender: `background-clip: text` paints inside the border box
                  // only, so without it the tail of the "g" in "shipping" gets no gradient at all.
                  className={`inline-block pb-[0.2em] ${gradient ? 'text-gradient' : ''}`}
                  style={{
                    transform: TRANSFORM[phase],
                    opacity: phase === 'in' ? 1 : 0,
                    transition:
                      phase === 'idle'
                        ? 'none'
                        : `transform ${CHAR}ms cubic-bezier(0.22,1,0.36,1) ${delay}ms, opacity ${CHAR}ms ease-out ${delay}ms`,
                    ...(slices &&
                      slice && {
                        backgroundSize: `${slices.w}px ${slices.h}px`,
                        backgroundPosition: `${-slice.x}px ${-slice.y}px`,
                      }),
                  }}
                >
                  {ch}
                </span>
              )
            })}
          </span>
        </Fragment>
      ))}
    </span>
  )
}

/** The hero headline as ONE line that swaps between the two halves, character by character in a
 *  random order. Under reduced motion it falls back to both lines stacked and static — the copy
 *  is the argument, and a viewer who has asked for no motion still has to be able to read it. */
export function HeadlineSwap() {
  const [reduced] = useState(prefersReducedMotion)
  // `retiring` is the line currently animating out; it is null once that line has finished and
  // been parked below, ready to rise again.
  const [{ active, retiring }, setPhase] = useState<{ active: number; retiring: number | null }>({
    active: 0,
    retiring: null,
  })
  const [delays, setDelays] = useState(scatter)

  useEffect(() => {
    if (reduced) return
    const t = window.setTimeout(() => {
      setDelays(scatter())
      setPhase((p) => ({ active: 1 - p.active, retiring: p.active }))
    }, HOLD + SWAP)
    return () => window.clearTimeout(t)
  }, [active, reduced])

  useEffect(() => {
    if (retiring === null) return
    const t = window.setTimeout(() => setPhase((p) => ({ ...p, retiring: null })), SWAP)
    return () => window.clearTimeout(t)
  }, [retiring])

  if (reduced) {
    return (
      <h1 className="max-w-4xl text-5xl font-black tracking-tight text-balance sm:text-6xl md:text-7xl short:text-4xl shorter:text-3xl">
        <span className="block text-white">{LINES[0]}</span>
        <span className="text-gradient mb-[-0.2em] block pb-[0.2em]">{LINES[1]}</span>
      </h1>
    )
  }

  return (
    // The animated characters are aria-hidden; the heading carries both sentences as its label so
    // assistive tech gets the whole claim at once instead of half of a loop.
    <h1
      className="grid max-w-4xl text-5xl font-black tracking-tight text-white sm:text-6xl md:text-7xl short:text-4xl shorter:text-3xl"
      aria-label={`${LINES[0]} ${LINES[1]}`}
    >
      {LINES.map((text, i) => (
        <Line
          key={text}
          index={i}
          gradient={i === 1}
          delays={delays}
          phase={i === active ? 'in' : i === retiring ? 'out' : 'idle'}
        />
      ))}
    </h1>
  )
}
