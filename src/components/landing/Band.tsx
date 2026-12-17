import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Container } from '../layout/Container'
import { cn } from '../../lib/cn'
import { useReveal, revealCls } from '../../hooks/useReveal'

/** Eyebrow → heading → sub, as its own piece so a band can place the heading itself
 *  (two-column bands put it in the text column, not above the whole section). */
export function BandHeading({
  eyebrow,
  title,
  sub,
  align = 'center',
  className = '',
}: {
  eyebrow?: string
  title: ReactNode
  sub?: ReactNode
  align?: 'center' | 'left'
  className?: string
}) {
  const centred = align === 'center'
  return (
    <div className={cn(centred && 'mx-auto max-w-2xl text-center', className)}>
      {eyebrow && (
        <p className="text-xs font-semibold tracking-[0.2em] text-accent/80 uppercase">
          {eyebrow}
        </p>
      )}
      <h2
        className={cn(
          'text-3xl font-bold tracking-tight text-balance text-white sm:text-4xl',
          eyebrow && 'mt-3',
        )}
      >
        {title}
      </h2>
      {sub && <p className="mt-4 text-base/relaxed text-pretty text-slate-400">{sub}</p>}
    </div>
  )
}

/** Full-bleed landing section.
 *
 *  The landing used to be one `max-w-5xl` Container holding every section, which meant no band
 *  could own the full window width — no edge-to-edge tint, no marquee bleeding past the reading
 *  measure. So the <section> is the full-width element and the Container moves INSIDE it, once
 *  per band. `wide` opts a band up to the tool measure for the mosaic and gallery, which are
 *  grids rather than prose.
 *
 *  `tint` paints a hairline-bordered band a half-step lighter than the page. Alternating it down
 *  the page is what gives the sections edges without drawing a divider between each one. */
export function Band({
  id,
  children,
  tint = false,
  wide = false,
  className = '',
}: {
  id?: string
  children: ReactNode
  tint?: boolean
  wide?: boolean
  className?: string
}) {
  const { ref, shown } = useReveal<HTMLDivElement>()

  return (
    <section
      id={id}
      className={cn(
        'w-full scroll-mt-24 py-20 sm:py-28',
        tint && 'border-y border-white/5 bg-navy-950/40',
      )}
    >
      <Container wide={wide}>
        <div ref={ref} className={cn(revealCls(shown), className)}>
          {children}
        </div>
      </Container>
    </section>
  )
}

/** The supporting points under a band heading.
 *
 *  Icon + bolded lead-in + explanation, rather than the check-mark bullets this page used to run
 *  on. A row of eleven identical green ticks says "we have a feature list"; naming each point and
 *  saying what it does for you is the difference between a spec sheet and an argument. */
export function BandPoints({
  points,
}: {
  points: { icon: LucideIcon; title: string; body: string }[]
}) {
  return (
    <ul className="mt-8 flex flex-col gap-5">
      {points.map((p) => (
        <li key={p.title} className="flex gap-4">
          <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/5">
            <p.icon className="size-4 text-accent" aria-hidden />
          </span>
          <div>
            <p className="text-sm font-semibold text-white">{p.title}</p>
            <p className="mt-1 text-sm/relaxed text-pretty text-slate-400">{p.body}</p>
          </div>
        </li>
      ))}
    </ul>
  )
}

/** Two-column band body: text on one side, graphic on the other. Below `lg` it always stacks
 *  text-then-graphic regardless of `flip`, because a graphic arriving before the sentence that
 *  explains it is only ever a desktop affordance.
 *
 *  `glow` puts a blurred brand wash behind the graphic column — the same treatment the founder
 *  story's card carries. It lifts the graphic off the page without a border or a tint, so it's
 *  opt-in per band rather than automatic: a band whose graphic already sits on a lit surface
 *  doesn't need it. */
export function SplitBody({
  text,
  graphic,
  flip = false,
  glow = false,
}: {
  text: ReactNode
  graphic: ReactNode
  flip?: boolean
  glow?: boolean
}) {
  return (
    <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
      <div className={cn(flip && 'lg:order-2')}>{text}</div>
      <div className={cn('min-w-0', flip && 'lg:order-1', glow && 'relative')}>
        {glow && (
          <div
            className="bg-gradient-brand pointer-events-none absolute -inset-x-6 -top-6 bottom-0 opacity-15 blur-3xl"
            aria-hidden
          />
        )}
        {/* Positioned only when there's a glow to sit above — these graphics contain their own
            absolutely-positioned parts, and an extra containing block they didn't ask for is
            worth avoiding when it buys nothing. */}
        <div className={cn(glow && 'relative')}>{graphic}</div>
      </div>
    </div>
  )
}
