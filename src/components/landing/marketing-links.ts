/**
 * The non-component half of `MarketingLink` — the shape of a nav destination, and the scroll
 * handler for the ones that are bands on the landing page.
 *
 * In its own module rather than exported from `MarketingLink.tsx` for the reason `button-styles.ts`
 * already exists: react-refresh only keeps its fast path when a component file
 * exports nothing but components. `MarketingLink` is a consumer like any other.
 */

import { prefersReducedMotion } from '../../hooks/useReveal'

/**
 * A nav destination that is either a band on the landing page or a route.
 *
 * `href` is an in-page anchor (`#pricing`); `to` is a route (`/solutions`). Exactly one of them,
 * and they need different elements: a route rendered as `<a onClick={jumpTo}>` never navigates,
 * and an anchor rendered as `<Link>` pushes a history entry for a scroll.
 */
export interface MarketingTarget {
  label: string
  href?: string
  to?: string
}

/**
 * Scroll to a band on the current page. Only ever attached on `/`, where the band exists — see
 * `MarketingLink`.
 *
 * `getElementById`, NOT `querySelector`, for the reason `useHashScroll` spells out at length: a
 * fragment like `#5-minute-rule` is a legal id and an illegal CSS selector, and `querySelector`
 * THROWS on it rather than returning null. Uncaught inside a click handler, with no error boundary
 * above `App`, that unmounts the root and blanks the page. The two helpers scroll to the same
 * anchors from the same nav data, so they have to agree about what a legal fragment is.
 *
 * `prefersReducedMotion` is read here rather than left to CSS for the same reason it is read
 * there: the global `scroll-behavior: auto !important` guard in index.css does NOT override a
 * `behavior` passed to `scrollIntoView`, so a reduced-motion reader clicking Pricing in the banner
 * or any of the Product links in the footer still got the full-page smooth glide the setting
 * exists to suppress.
 */
export const jumpTo = (href: string) => (event: React.MouseEvent) => {
  event.preventDefault()
  document
    .getElementById(href.replace(/^#/, ''))
    ?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
}

/**
 * The top of the landing page — what the brand lockup in the header points at.
 *
 * A target rather than a hand-rolled branch in `LandingHeader` so the mark and the wordmark get
 * the same off-landing behaviour as every other link in the nav: `/#top`, which `useHashScroll`
 * then lands, rather than a bare `/` that leaves the reader wherever the route happens to open.
 */
export const HOME: MarketingTarget = { href: '#top', label: 'MotionBuff' }

/**
 * The one link in the bar that isn't a menu, and the one row in the mobile sheet that isn't
 * either. `href` is a band on the landing page; off `/`, `MarketingLink` turns it into `/#pricing`
 * and `useHashScroll` lands it on the band.
 *
 * HERE rather than in `LandingHeader`, which is where it started: `MobileNav` renders the same
 * destination, and a component file that also exports data loses react-refresh's fast path — so
 * the copy in the sheet could not import the copy in the bar, and renaming the anchor or the label
 * would have updated one of the two. This module exists for exactly that (see the note above).
 *
 * Demos and Analytics used to sit beside it, and both went to keep the bar to four items beside
 * three chevrons. Demos had the weaker case of the two up here: `DemoGallery` is commented out of
 * `Landing`, so `#demos` is the hero's own video frame, and a banner link that scrolls a reader
 * from the top of the page to just below the top of the page is not worth a slot.
 *
 * IT IS STILL IN THE FOOTER, deliberately — see the note there. The trip is worth making from the
 * foot of the page, which is the one place a reader can ask for the demo without already looking
 * at it.
 */
export const PRICING: MarketingTarget = { href: '#pricing', label: 'Pricing' }

/**
 * The landing page's platform list (in `FinalCta`) — where every "Download" CTA on the site
 * points. Off `/`, `MarketingLink` turns it into `/#download`, so the article CTA lands here too.
 */
export const DOWNLOAD_SECTION: MarketingTarget = { href: '#download', label: 'Download' }
