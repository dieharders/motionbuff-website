import { useEffect, useState } from 'react'
import { useInView, prefersReducedMotion } from '../../hooks/useReveal'
import { cn } from '../../lib/cn'

/** The narrative beats a sales video is actually made of, each carrying the motion it drives.
 *
 *  The mapping IS the argument. This used to be three stacked cards — an outline, a strip of four
 *  transition swatches, and a typography specimen — which showed the ingredients and left the
 *  reader to believe they were connected. Here the outline drives a single stage: pick a beat and
 *  the copy, the transition and the accent all change together, which is the actual claim
 *  ("transitions mapped to narrative function") rather than an assertion of it.
 *
 *  `plane` and `text` are separate so an entrance can be built from two moves — `contrast` reads
 *  as a comparison because the ground and the words arrive from the same unexpected side, against
 *  the left-to-right of every other beat.
 *
 *  Plane tints are baked into the COLOUR (`bg-accent/25`), never an `opacity-*` utility.
 *  Three of these entrances animate opacity to 1 and hold it with `fill-mode: both`, and an
 *  animation's filled value beats a normal declaration in the cascade — so `opacity-15` on a
 *  faded-in plane silently resolved to full strength and buried the headline under a solid
 *  gradient. Alpha in the colour has nothing for the animation to overwrite. */
const BEATS = [
  {
    name: 'Hook',
    line: 'Your renewals team is guessing',
    fn: 'reveal',
    note: 'Introduce',
    pre: 'Your renewals are',
    accent: 'slipping.',
    post: '',
    plane:
      'bg-accent/25 animate-enter-wipe',
    text: 'animate-enter-wipe',
  },
  {
    name: 'Problem',
    line: 'Slides don’t survive the forward',
    fn: 'contrast',
    note: 'Compare',
    pre: 'Slides don’t survive',
    accent: 'the forward.',
    post: '',
    plane: 'bg-white/8 animate-enter-wipe-r',
    text: 'animate-enter-wipe-r',
  },
  {
    name: 'Proof',
    line: '41% higher close rate with video',
    fn: 'zoom-to-detail',
    note: 'Focus',
    pre: '',
    accent: '41%',
    post: ' higher close rate.',
    plane:
      'bg-accent/15 animate-enter-fade',
    text: 'animate-enter-zoom',
  },
  {
    name: 'Offer',
    line: 'One template, every account',
    fn: 'rise',
    note: 'Land it',
    pre: 'One template,',
    accent: 'every account.',
    post: '',
    plane: 'bg-accent/18 animate-enter-rise',
    text: 'animate-enter-rise',
  },
  {
    name: 'Close',
    line: 'Book 20 minutes',
    fn: 'resolve',
    note: 'Come to rest',
    pre: 'Book',
    accent: '20 minutes.',
    post: '',
    plane:
      'bg-accent/30 animate-enter-fade',
    text: 'animate-enter-settle',
  },
]

export function OutlineGraphic() {
  const { ref, inView } = useInView<HTMLDivElement>()
  const [beat, setBeat] = useState(0)
  // Once someone picks a beat themselves, the carousel stops. An auto-advance that keeps firing
  // under a reader who has taken control moves the thing they were reading out from under them.
  const [driven, setDriven] = useState(false)

  // `inView` too: the stage replays a one-shot entrance on every beat, so left unattended this
  // was remounting a subtree and restarting a CSS animation every 3s for the whole session.
  useEffect(() => {
    if (driven || !inView || prefersReducedMotion()) return
    const id = setInterval(() => setBeat((b) => (b + 1) % BEATS.length), 3000)
    return () => clearInterval(id)
  }, [driven, inView])

  const b = BEATS[beat]

  return (
    <div ref={ref} className="flex flex-col gap-4">
      {/* The outline — editable in the product, drivable here */}
      <div className="rounded-xl border border-white/10 bg-navy-850 p-4">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-2xs font-semibold tracking-[0.16em] text-slate-500 uppercase">
            Narrative outline
          </p>
          <p className="text-3xs text-slate-600">Pick a beat</p>
        </div>
        <ol className="mt-3 flex flex-col gap-1.5">
          {BEATS.map((x, i) => (
            <li key={x.name}>
              <button
                type="button"
                onClick={() => {
                  setDriven(true)
                  setBeat(i)
                }}
                aria-current={i === beat ? 'step' : undefined}
                className={cn(
                  'flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors duration-300',
                  'focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60',
                  i === beat
                    ? 'border-accent/40 bg-accent/10'
                    : 'border-transparent bg-white/2 hover:bg-white/5',
                )}
              >
                <span
                  className={cn(
                    'shrink-0 font-mono text-3xs tabular-nums',
                    i === beat ? 'text-accent' : 'text-slate-600',
                  )}
                >
                  0{i + 1}
                </span>
                <span
                  className={cn(
                    'w-14 shrink-0 text-xs font-semibold',
                    i === beat ? 'text-accent' : 'text-slate-400',
                  )}
                >
                  {x.name}
                </span>
                <span className="truncate text-xs text-slate-500">{x.line}</span>
                <span
                  className={cn(
                    'ml-auto shrink-0 font-mono text-3xs transition-opacity',
                    i === beat ? 'text-accent/90 opacity-100' : 'text-slate-600 opacity-0',
                  )}
                >
                  {x.fn}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>

      {/* The stage. Keyed on the beat so the whole subtree remounts and every one-shot entrance
          restarts — a CSS animation won't replay just because the class it's on changed. */}
      <div className="rounded-xl border border-white/10 bg-navy-850 p-4">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-2xs font-semibold tracking-[0.16em] text-slate-500 uppercase">
            On screen
          </p>
          <p className="font-mono text-3xs text-accent/90">
            {b.name} → {b.fn}
          </p>
        </div>

        <div
          key={beat}
          className="relative mt-3 aspect-video overflow-hidden rounded-lg border border-white/10 bg-navy-950"
        >
          <div className={cn('absolute inset-0', b.plane)} aria-hidden />
          <div className="relative flex h-full flex-col justify-center gap-2 px-6">
            <p className="animate-enter-fade text-3xs tracking-[0.16em] text-slate-400 uppercase">
              {b.note}
            </p>
            {/* pb/-mb, not spacing: `background-clip: text` on the accent paints only inside the
                element's box, so a descender that hangs below it goes unpainted (same reason the
                hero headline carries it). */}
            <p className={cn('text-2xl font-black tracking-tight text-white sm:text-3xl', b.text)}>
              {/* The Proof beat opens ON its number, so `pre` is empty there — emitting the
                  separating space unconditionally would indent that line by a space. Trailing
                  punctuation belongs to `accent`, not `post`: the accent is an inline-block that
                  zooms, so a full stop left outside it sits in its own box and reads as a gap. */}
              {b.pre && <>{b.pre} </>}
              <span
                className="text-gradient mb-[-0.2em] inline-block animate-enter-zoom pb-[0.2em]"
                style={{ animationDelay: '240ms' }}
              >
                {b.accent}
              </span>
              {b.post}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
