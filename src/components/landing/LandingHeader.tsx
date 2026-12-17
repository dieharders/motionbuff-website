import { useEffect, useState } from 'react'
import { Menu, X } from 'lucide-react'
import { Mark, Wordmark } from './Wordmark'
import { navMeasure } from '../layout/Container'
import { MarketingLink } from './MarketingLink'
import { MobileNav } from './MobileNav'
import { NavDropdown } from './NavDropdown'
import { DOWNLOADS } from './downloads'
import { HOME, PRICING } from './marketing-links'
import { MENUS } from './nav-menus'
import { hubPathForLabel } from '../../lib/content-routes'
import { cn } from '../../lib/cn'

/** Marketing nav. Rendered on `/` and on the content pages, which is why the anchors below have
 *  to cope with not being on the landing page. */
export function LandingHeader() {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  // Transparent over the hero, plated once the page moves — so the header has no edge until
  // there is content to separate it from. `passive` because this never calls preventDefault
  // and a non-passive scroll listener blocks the compositor on touch.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const linkCls = cn(
    'rounded-3xl px-4 py-1.5 text-[1.05rem] text-slate-400 transition-colors hover:bg-white/10 hover:text-white',
  )

  return (
    <>
      <header
        className={cn(
          'fixed inset-x-0 top-0 z-40 transition-colors duration-300',
          scrolled && 'border-b border-white/10 bg-navy-900/80 backdrop-blur-md',
        )}
      >
        {/* The cap lives in `navMeasure` itself, not here — an override at this call site was the
          same value stated twice, and only one of the two would have moved when it changed. */}
        <div className={cn(navMeasure, 'h-16 gap-6')}>
          {/* The whole lockup (mark + wordmark) is the home link at every width. The mobile menu
            button lives at the far right of the bar instead — see the end of this row.
            `MarketingLink` owns the on-`/`-vs-off-`/` branch and resolves to `/#top`.
            `onClick` closes the mobile sheet, and it has to: the lockup is reachable WHILE the
            sheet is open, and on `/` it resolves to `#top`, a same-document jump that changes no
            path, so `MobileNav`'s `[pathname]` effect never fires and the sheet would stay open
            over the page it had just scrolled. `MobileNav` guards its own Home and Pricing rows
            for exactly this reason. */}
          <MarketingLink
            item={HOME}
            className="flex shrink-0 items-center gap-2.5"
            onClick={() => setMenuOpen(false)}
          >
            <Mark />
            <Wordmark />
          </MarketingLink>

          {/* `lg`, NOT `md`, and it moved here when Downloads landed. This was `md` on the
            reasoning that 768px is the narrowest the bar fits: the lockup and FOUR items came to
            roughly 750px. Downloads is a fifth, and at `px-4` on
            `text-[1.05rem]` it costs ~115px — so the same sum is now ~865px and `md` overflows
            for the whole 768–865px band. Widening the switch is the honest fix; squeezing the
            padding buys ~40px and still doesn't reach.

            The hamburger and `Mark` above and `MobileNav`'s own `lg:hidden` and matchMedia all
            have to name the same step, so the whole bar reorganises on one line.

            Below it these same menus render as the sheet in `MobileNav`, off the button in the
            brand slot above — hover dropdowns are a pointer affordance either way. */}
          <nav className="hidden flex-1 items-center justify-start gap-2 lg:flex">
            {/* `to` makes a trigger a LINK to that section's index page, for the sections that
                have one — Resources today. It comes from the `hub` flag in `SECTIONS` rather than
                from a field on the menu, so the banner's link, the route, the prerendered page and
                the sitemap entry all switch on together. See `hubPathForLabel`. */}
            {MENUS.map((menu) => (
              <NavDropdown
                key={menu.label}
                menu={menu}
                to={hubPathForLabel(menu.label)}
                className={linkCls}
              />
            ))}
            {/* After the content sections and before Pricing. A separate table rather than a
                fourth row in `MENUS` — see the note at the top of `downloads.ts`. */}
            <NavDropdown menu={DOWNLOADS} className={linkCls} />
            <MarketingLink item={PRICING} className={linkCls} />
          </nav>

          <div className="ml-auto flex items-center gap-2 lg:ml-0">
            {/* Below `lg` the nav links are `hidden`, so this button is the header's way into the
              site; it opens `MobileNav`. Far right, where the bar's trailing chrome sits. */}
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              className="-m-1 cursor-pointer rounded-lg p-1 text-white transition-colors hover:bg-white/10 lg:hidden"
            >
              {menuOpen ? <X className="size-7" /> : <Menu className="size-7" />}
            </button>
          </div>
        </div>
      </header>

      {/* A SIBLING of the header, not a child, and that placement is load-bearing: the sheet is
          frosted, and a `backdrop-filter` nested inside the header's own (`backdrop-blur-md`, once
          scrolled) would sample an empty backdrop and blur nothing. Out here it samples the page.
          It positions itself from `top-16` — the height of the row above — and sits at `z-30`, so
          the header and its X stay on top. */}
      <MobileNav open={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  )
}
