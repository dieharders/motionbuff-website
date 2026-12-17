import { useEffect, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { cn } from '../../lib/cn'
import { hubPathForLabel } from '../../lib/content-routes'
import { MarketingLink } from './MarketingLink'
import { DOWNLOADS } from './downloads'
import { HOME, PRICING } from './marketing-links'
import { MENUS } from './nav-menus'

/**
 * The nav for widths where the banner has none.
 *
 * `LandingHeader`'s links are `hidden lg:flex`, so below 1024px the site had no navigation at all:
 * the dropdowns weren't there, and at the time no page listed the content library either. A phone
 * could reach an article only by already knowing its URL. `/resources` now indexes that section,
 * and this sheet is what gets a phone TO it — and to Platform and Solutions, which have no index.
 *
 * SHAPE: a full-height sheet under the fixed header, one row per destination, with the two-level
 * menus as accordions rather than as a drill-down. An accordion keeps the whole map on one screen
 * and needs no back affordance or transition between panels — and at four menus totalling
 * eighteen items, there is nothing here worth paginating.
 *
 * The TRIGGER lives in the header, where it has replaced the brand mark at these widths, and it
 * doesn't move when the sheet opens — it just becomes an X. A close button that appears somewhere
 * other than where the open button was is the small annoyance every drawer with a corner X has.
 */
export function MobileNav({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { pathname } = useLocation()
  const [expanded, setExpanded] = useState<string | null>(null)

  // Escape closes, matching the dropdowns and `Modal`.
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  // Widening past `lg` closes it. The sheet is `lg:hidden` and so is the button that opened it,
  // so without this, opening at phone width and then widening leaves `open` true behind a
  // `display: none` — and narrowing again drops the sheet back over the page unasked, from a
  // control the reader last touched two window sizes ago.
  //
  // `64rem` is Tailwind's own `lg`; only `3xl` is overridden in the theme (see index.css). It has
  // to agree with the `lg:hidden` below, which is the one thing here that could quietly drift.
  useEffect(() => {
    if (!open) return
    const wide = window.matchMedia('(min-width: 64rem)')
    if (wide.matches) onClose()
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) onClose()
    }
    wide.addEventListener('change', onChange)
    return () => wide.removeEventListener('change', onChange)
  }, [open, onClose])

  // NO BODY SCROLL LOCK, deliberately. `overflow: hidden` on the body takes the scrollbar away
  // with it, and on a platform with classic scrollbars (Windows, Linux) that hands ~15px back to
  // the viewport — so the header's centred content and the page behind both jumped sideways the
  // instant the sheet opened. Reserving the gutter up front (`scrollbar-gutter: stable`) fixed the
  // jump but taxed every page on the site for one overlay's benefit.
  //
  // The wheel is handled where it actually happens instead: `overscroll-contain` on the panel
  // below stops a scroll over the sheet from chaining into the document. Dragging the scrollbar
  // itself still scrolls the page, and that is fine — the sheet is frosted, not modal, so the page
  // moving behind it is a backdrop rather than a lost place.

  // Navigating closes the sheet AND collapses the accordion, so the next open starts clean rather
  // than on whatever section was being browsed two pages ago.
  useEffect(() => {
    onClose()
    setExpanded(null)
    // Deliberately keyed on the path alone: `onClose` is a fresh closure on every header render,
    // and including it would slam the sheet shut on every scroll (the header re-renders on scroll
    // to swap its backdrop).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname])

  const rowCls =
    'flex w-full items-center justify-between gap-3 border-b border-white/10 py-4 text-left text-xl font-semibold text-white'
  // The nested row inside an expanded accordion. Named once because a route item and a download
  // item are the same row in different elements — see the anchor below.
  const subRowCls = 'block py-2.5 pl-4 text-base text-slate-300'

  return (
    // TWO BOXES, and both are doing work.
    //
    // The OUTER one is the window: fixed under the h-16 header, `overflow-hidden` so the panel
    // sliding inside it is clipped rather than sailing up over the header (they share a stacking
    // context, and this renders after it, so an unclipped panel would paint on top of the very
    // button that opened it). `invisible` when closed is what takes the whole sheet — links
    // included — out of hit-testing and out of the tab order while it is off screen, and putting
    // `visibility` in the transition is what keeps it on screen for the length of the slide OUT:
    // per spec it holds the visible end for the whole duration and flips at the finish.
    //
    // The INNER one is the panel that moves, from `-translate-y-full` (parked above the window,
    // i.e. behind the header) down to nothing. Sliding the panel and clipping with the parent —
    // rather than animating a height — means the rows never reflow: it is one composited
    // transform, and the text inside it doesn't move relative to its own box on the way down.
    <div
      id="mobile-nav"
      className={cn(
        // `z-30`, under the header's `z-40`. They don't overlap — this starts at `top-16`, where
        // the header ends — but the order is what guarantees the X stays on top and clickable if
        // either ever grows.
        'fixed inset-x-0 top-16 bottom-0 z-30 overflow-hidden lg:hidden',
        'transition-[visibility]',
        open ? 'visible duration-300' : 'invisible duration-200',
      )}
      aria-hidden={!open}
    >
      {/* FROSTED, not opaque — the page stays legible-ish behind it, so the sheet reads as drawn
          over the page rather than as a different screen.
          THE BLUR IS WHY THIS COMPONENT IS RENDERED OUTSIDE `<header>`. A `backdrop-filter`
          element is a backdrop root, and the header becomes one (`backdrop-blur-md`) the moment
          the page scrolls; nested inside it this would sample nothing and blur nothing, leaving
          the fill's alpha to show the page straight through. The same trap is the reason
          `NavDropdown`'s panel — which IS inside the header — is opaque.

          `overscroll-contain`: a scroll that reaches the end of this list must not chain into the
          document behind it. With no body lock, this is the only thing stopping a wheel over the
          sheet from moving the page. */}
      <nav
        aria-label="Main"
        className={cn(
          // Lighter at the top, deepening to the foot — so the sheet reads as lit from where it
          // came down rather than as a flat slab, and the rows nearest the header sit on the
          // brightest part of it.
          //
          // The alpha climbs with the darkness on purpose: the top is the most transparent as well
          // as the lightest, which is where the frost has the most to show, and the foot closes up
          // where there is only the page's own dark ground behind it anyway.
          //
          // It does NOT scroll with the list. A background on a scroll container is painted
          // against the border box by default (`background-attachment: scroll`, which despite the
          // name means exactly that), so the gradient stays put while the rows move over it —
          // which is what stops a long menu from scrolling into a black hole.
          'h-full overflow-y-auto overscroll-contain px-6 pb-10',
          'bg-linear-to-b from-navy-800/75 via-navy-900/85 to-navy-950/95 backdrop-blur-2xl',
          'transition-transform ease-in-out',
          open ? 'translate-y-0 duration-300' : '-translate-y-full duration-200',
        )}
      >
        {/* Through `MarketingLink` like every other home affordance on the site, not a bare
            `<Link to="/">`. On `/` that link changes no path, so the `[pathname]` effect above
            never fires and the sheet simply closed onto the same scroll position the reader
            opened it from — the one nav destination here that did nothing. `HOME` resolves to
            `#top` on the landing page and `/#top` off it, which `useHashScroll` then lands.
            Its own text, because the sheet is a list of destinations and this row is "Home"
            where the header's is the brand lockup. */}
        <MarketingLink item={HOME} className={rowCls} onClick={onClose}>
          Home
        </MarketingLink>

        {/* Downloads rides along as one more accordion, in the banner's own order — it is a menu
            of the same shape, it is just not a CONTENT menu, which is why it is a separate table.
            See the note at the top of `downloads.ts`. */}
        {[...MENUS, DOWNLOADS].map((menu) => {
          const isOpen = expanded === menu.label
          // The section's index page, for the sections that have one. Same source as the banner's
          // — see `hubPathForLabel` — so the two cannot offer different sets of links.
          const hub = hubPathForLabel(menu.label)
          return (
            <div key={menu.label}>
              <button
                type="button"
                onClick={() => setExpanded(isOpen ? null : menu.label)}
                aria-expanded={isOpen}
                className={cn(rowCls, isOpen && 'border-transparent')}
              >
                {menu.label}
                <ChevronRight
                  className={cn(
                    'size-5 shrink-0 text-slate-500 transition-transform duration-200',
                    isOpen && 'rotate-90',
                  )}
                  aria-hidden
                />
              </button>

              {isOpen && (
                <ul className="border-b border-white/10 pb-3">
                  {/* THE INDEX FIRST, where the desktop trigger itself is the link to it. The row
                      here stays a plain accordion toggle rather than becoming a link with a
                      separate chevron button beside it: this sheet's rows are full-width tap
                      targets, and splitting one into "navigate" and "expand" halves is the
                      ambiguity every mobile menu with a chevron on the right has. An explicit
                      first item says the same thing with nothing to aim at.

                      `All <label>` rather than the bare label, so it doesn't read as a repeat of
                      the row that was just tapped. */}
                  {hub && (
                    <li>
                      <Link to={hub} onClick={onClose} className={cn(subRowCls, 'text-white')}>
                        All {menu.label}
                      </Link>
                    </li>
                  )}
                  {menu.items.map((item) => (
                    <li key={item.label}>
                      {item.to ? (
                        <Link to={item.to} onClick={onClose} className={subRowCls}>
                          {item.label}
                        </Link>
                      ) : item.href ? (
                        /* A real anchor, for the reason spelled out on `MenuItem.href` — a
                           `<Link>` here would be intercepted by the router and the edge redirect
                           would never run. `onClick` still closes the sheet: the navigation is a
                           download, so the page (and this sheet over it) is never unloaded. */
                        <a href={item.href} onClick={onClose} className={subRowCls}>
                          {item.label}
                        </a>
                      ) : (
                        /* Same roadmap slot the desktop dropdown renders — a span, so it is
                           neither tappable nor in the tab order. */
                        <span className="flex items-center justify-between gap-3 py-2.5 pl-4 text-base text-slate-600">
                          {item.label}
                          <span className="rounded-full border border-white/5 px-1.5 py-0.5 text-3xs tracking-wide uppercase">
                            Soon
                          </span>
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
        })}

        {/* A band on the landing page, not a route — so `MarketingLink` decides whether that's a
            scroll or a trip home, exactly as it does in the banner and the footer.
            `onClick` closes the sheet, and it has to: from `/` this is a same-document jump that
            changes no path, so the effect above never fires for it. */}
        <MarketingLink item={PRICING} className={rowCls} onClick={onClose} />
      </nav>
    </div>
  )
}
