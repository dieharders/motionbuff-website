import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

/** Top padding for a page with no marketing header (the legal pages), so its content does not
 *  start flush against the top of the window.
 *
 *  Pair with an explicit `pb-*`, not `py-*`: a `py-*` after this wins through `cn` and takes the
 *  top clearance with it, because the shorthand displaces the longhand it covers. */
export const cornerNavClearance = 'pt-18'

/** The reading measure — the width a page of prose/cards is laid out on. */
export const readingMeasure = 'max-w-5xl'

/** The measure the marketing header is laid out against: centred, capped, with the page gutter.
 *  Its own cap, wider than either page measure, because the header is a full-width band carrying
 *  a lockup and the anchor nav: a row that reads as the top of the site rather than as chrome
 *  floating over a document. */
export const navMeasure = 'mx-auto flex w-full max-w-[90rem] items-center px-6'

/** The tool measure — see `wide` below. Two values (the cap and its 3xl step) that only ever
 *  make sense together. */
export const toolMeasure = 'max-w-[100rem] 3xl:max-w-[132rem]'

export function Container({
  children,
  className = '',
  wide = false,
}: {
  children: ReactNode
  className?: string
  /** Widen from the reading measure to the tool measure, for the bands that lay out a grid of
   *  previews (the mosaic, the gallery, pricing, the footer). A PROP rather than a raw
   *  `max-w-*` through `className` because the tool measure is two values (the 100rem cap and
   *  its 3xl step) that have to move together; a call site passing one would override the cap
   *  and silently keep the step. */
  wide?: boolean
}) {
  return (
    <div className={cn('mx-auto w-full px-6', wide ? toolMeasure : readingMeasure, className)}>
      {children}
    </div>
  )
}
