import { CalendarDays, Download } from 'lucide-react'
import { buttonCls } from '../ui/button-styles'
import { Container } from '../layout/Container'
import { HeroDemo } from './HeroDemo'
import { HeadlineSwap } from './HeadlineSwap'
import { MarketingLink } from './MarketingLink'
import { DOWNLOAD_SECTION } from './marketing-links'
import { BOOKING_URL } from '../../config/links'

export function Hero() {
  return (
    // pt clears the fixed 64px header with room to spare — the eyebrow pill sitting directly
    // under the nav bar reads as part of it.
    // `h-svh`, not `min-h-`: the whole section has to land inside the window on any device, so its
    // height is the window's and the CONTENT adapts to it. `svh` rather than `vh` or `dvh` is the
    // small-viewport height — the one measured with mobile browser chrome EXPANDED — so the
    // section still fits when the toolbars are showing, instead of being cropped until you scroll.
    // The layout below is a flex column: the copy keeps its natural height and the demo takes
    // whatever is left, so a short landscape window shrinks the mockup rather than overflowing.
    <section
      id="top"
      className="relative isolate flex h-svh w-full flex-col overflow-hidden pt-24 pb-10 sm:pt-28 sm:pb-14 short:pt-20 short:pb-6 shorter:pt-18 shorter:pb-4"
    >
      {/* The backdrop's full-width pass lives HERE rather than in AppBackground, because it has to
          be exactly as tall as this section and nothing else knows that height — when it was a
          fixed `h-svh` band up there it ended partway down the section and the page layer showed
          through below it as a separate band. `inset-0` on the section can't be wrong, and now
          that the section IS the window height the two happen to agree anyway.
          `isolate` + `-z-10` keeps it behind this section's own content without escaping into
          AppBackground's stacking context. */}
      <div className="wave-overlay pointer-events-none absolute inset-0 -z-10" aria-hidden />
      <Container className="flex shrink-0 flex-col items-center gap-6 text-center sm:gap-10 short:gap-4 shorter:gap-2">
        <div className="flex flex-col items-center gap-6 short:gap-3 shorter:gap-2">
          {/* One line that swaps between the two halves — the problem and the payoff occupy the
              same slot, so the second reads as the answer to the first rather than as a sequel
              sitting under it. */}
          <HeadlineSwap />
          <p className="max-w-2xl text-lg/relaxed text-pretty text-slate-400 sm:text-xl short:text-base">
            Make video content from a prompt or files.
            <br />
            <span className="text-slate-200">A free video creation app</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <MarketingLink item={DOWNLOAD_SECTION} className={buttonCls({ size: 'lg' })}>
            <Download className="size-4" />
            Download
          </MarketingLink>
          {/* A real link, not a button with an onClick — the booking page is a different site, so
              middle-click and "open in new tab" have to work. New tab keeps the landing page (and
              any in-progress session) alive behind it. */}
          <a
            href={BOOKING_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonCls({ variant: 'outline', size: 'lg' })}
          >
            <CalendarDays className="size-4" />
            Book a demo
          </a>
        </div>
      </Container>

      {/* `min-h-0` is the load-bearing half of this: a flex item's default `min-height:auto`
          refuses to shrink below its content, so without it `flex-1` can only ever GROW the demo
          and a short window pushes the mockup off the bottom. With it, the demo is what gives.

          The top margin is not decoration — it is HeroDemo's stagger budget. The deck's two back
          cards are lifted above their own box so their title bars clear the card in front, and
          this gap is the only place that lift has to go; spend it all and the top card's chrome
          runs into the buttons above. The deck asks about 38px of it at the worst viewport size
          (see `DEPTH`), so the rest of this is the breathing room between the two. */}
      <Container className="mt-20 flex min-h-0 flex-1 tiny:hidden">
        <HeroDemo />
      </Container>
    </section>
  )
}
