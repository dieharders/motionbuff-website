import { cn } from '../../lib/cn'

/** Brand lockup: the favicon's gradient play-mark plus the wordmark.
 *
 *  Was the page's `<h1>` — a 8xl "MotionBuff" was the whole hero. In a headline-first layout the
 *  h1 is the value proposition, so the brand demotes to a mark in the nav.
 *
 *  Exported as `Mark`, `Wordmark` and the combined `Lockup` below. */
export function Mark({ className = '' }: { className?: string }) {
  // POINTS AT public/favicon.svg RATHER THAN REDRAWING IT. This was an inline <svg> — a hand copy
  // of the favicon's shape — which is fine while the mark is a rounded square and a triangle and
  // a liability the moment it isn't: the extruded mark is ~40 lines of tilts, extrusion vectors
  // and wall gradients whose whole premise is that every piece shares one light source, and a
  // copy that drifts from the original is a mark that is lit wrong. One file, both uses, no drift.
  //
  // The costs of the swap, both accepted: one more request (6.5 KB, cached, and the header is
  // prerendered so nothing waits on it), and the tile gradient is now the favicon's literal hex
  // rather than a CSS variable. The site accent (`--color-accent` in index.css) no longer matches
  // the mark's purple ramp — the mark is the logo and was deliberately left as drawn — so a
  // retheme would have to move both files, which is the honest constraint anyway: the tab icon is
  // a static file that cannot read a CSS variable.
  //
  // `?v=` matches index.html's icon link and busts the same cache; bump both when the mark is
  // redrawn, since `public/` assets keep their filename and get no build hash.
  return (
    <img
      src="/favicon.svg?v=2"
      alt=""
      aria-hidden
      className={cn('size-7 shrink-0', className)}
    />
  )
}

export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={cn('text-lg font-bold tracking-tight text-white', className)}>MotionBuff</span>
  )
}

/** The two together. `LandingHeader` composes `Mark` and `Wordmark` itself so the pair can sit
 *  directly inside its home link. */
export function Lockup({ className = '' }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <Mark />
      <Wordmark />
    </span>
  )
}
