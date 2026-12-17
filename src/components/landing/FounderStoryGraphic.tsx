import { useState } from 'react'
import { Check, Clapperboard, FileText, ListOrdered, Send } from 'lucide-react'
import { useReveal, prefersReducedMotion } from '../../hooks/useReveal'
import { cn } from '../../lib/cn'

/** The founder story's graphic column — the funding submission as a chronology, not a video.
 *
 *  This slot used to hold a `VideoSlot` placeholder waiting on `tradewinds.mp4`. That file is
 *  never going to exist, and a permanently dashed "coming soon" frame in the one band that
 *  claims a real outcome undercuts the claim it sits next to. So the evidence here is the
 *  process instead: what the submission had to be, what we did, and how it ended.
 *
 *  Every line is derived from the copy in the text column — the video-only brief, the story
 *  surviving re-watching, the win. Nothing here asserts a number, a date or a funder's name,
 *  which is deliberate: an invented figure in a founder story is the one thing on this page
 *  that would actually be worth catching.
 *
 *  Distinct from OutlineGraphic on purpose. That one is the beats INSIDE a video and it's
 *  drivable; this is the arc AROUND one and it plays itself once. The page already carries
 *  three interactive graphics — a quiet one this far down is variety, not a missing feature. */
const STEPS = [
  {
    icon: FileText,
    label: 'The brief',
    body: 'A video submission. A slide deck was not an option.',
  },
  {
    icon: ListOrdered,
    label: 'The outline',
    body: 'We wrote the story first: hook, problem, proof, ask.',
  },
  {
    icon: Clapperboard,
    label: 'The render',
    body: 'Built on brand in MotionBuff. No studio, no editor, nobody’s calendar.',
  },
  {
    icon: Send,
    label: 'The submission',
    body: 'One link. Played anywhere, at any hour, as many times as they wanted.',
  },
  {
    icon: Check,
    label: 'The outcome',
    body: 'We won the bid.',
    pill: 'Funded',
  },
]

export function FounderStoryGraphic() {
  const { ref, shown } = useReveal<HTMLDivElement>()
  // Read once at mount: the global reduced-motion guard collapses transition *durations* but not
  // delays, so without this the card would sit blank for a second and then snap in — the one
  // thing a reduced-motion reader is least likely to want.
  const [stagger] = useState(() => (prefersReducedMotion() ? 0 : 200))

  return (
    <div ref={ref} className="relative">
      <div
        className="bg-gradient-brand absolute -inset-x-6 -top-6 bottom-0 opacity-15 blur-3xl"
        aria-hidden
      />
      <div className="relative rounded-2xl border border-white/10 bg-navy-850 p-5 shadow-2xl shadow-black/40 sm:p-6">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-2xs font-semibold tracking-[0.16em] text-slate-500 uppercase">
            Funding submission journey
          </p>
        </div>

        <ol className="mt-5 flex flex-col">
          {STEPS.map((s, i) => {
            const last = i === STEPS.length - 1
            const delay = i * stagger
            return (
              <li key={s.label} className="relative flex gap-4 pb-6 last:pb-0">
                {/* Rail segment. Fills on a scaleY from the dot above, one beat behind it, so the
                    column reads as being drawn downwards rather than appearing all at once. */}
                {!last && (
                  <span
                    className="absolute top-10 bottom-0 left-[17px] w-px bg-white/10"
                    aria-hidden
                  >
                    <span
                      className={cn(
                        'block size-full origin-top bg-accent/70 transition-transform duration-500 ease-out',
                        shown ? 'scale-y-100' : 'scale-y-0',
                      )}
                      style={{ transitionDelay: `${delay + 120}ms` }}
                    />
                  </span>
                )}

                <span
                  className={cn(
                    'z-1 grid size-9 shrink-0 place-items-center rounded-full border transition-all duration-500',
                    shown
                      ? last
                        ? 'border-emerald-400/30 bg-emerald-400/10'
                        : 'border-white/10 bg-white/5'
                      : 'border-white/5 bg-transparent',
                  )}
                  style={{ transitionDelay: `${delay}ms` }}
                >
                  <s.icon
                    className={cn(
                      'size-4 transition-colors duration-500',
                      shown ? (last ? 'text-emerald-300' : 'text-accent') : 'text-slate-700',
                    )}
                    aria-hidden
                  />
                </span>

                <div
                  className={cn(
                    'min-w-0 pt-1 transition-all duration-500 ease-out',
                    shown ? 'translate-y-0 opacity-100' : 'translate-y-1 opacity-0',
                  )}
                  style={{ transitionDelay: `${delay}ms` }}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-white">{s.label}</p>
                    {s.pill && (
                      <span className="inline-flex items-center rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2 py-0.5 text-3xs font-semibold text-emerald-300">
                        {s.pill}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm/relaxed text-pretty text-slate-400">{s.body}</p>
                </div>
              </li>
            )
          })}
        </ol>
      </div>
    </div>
  )
}
