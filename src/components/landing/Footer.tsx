import { Link } from 'react-router-dom'
import { Container } from '../layout/Container'
import { DOWNLOADS } from './downloads'
import { MarketingLink } from './MarketingLink'
import { type MarketingTarget } from './marketing-links'
import { VersionPill } from './VersionPill'
import { Lockup } from './Wordmark'

/** `href` is a band on the landing page; `to` is a route. This footer renders on the content
 *  pages too, where the anchors point at nothing — `MarketingLink` is what handles that.
 *
 *  The band anchors the banner dropped still live here — the footer is where the long-form index
 *  of the landing page belongs. Only the Solutions hub link went, because the hub itself did. */
const PRODUCT: MarketingTarget[] = [
  // `#demos` is the hero's own video frame (`HeroDemo`), NOT the `DemoGallery` band — that one is
  // commented out of `Landing`. Sending the reader there is the intent rather than an oversight:
  // the video is the demo on this page, and someone who has read to the foot of it asking for
  // "Demos" wants to watch the thing, even though the trip is upward. It carries `scroll-mt-24`,
  // so it lands under the fixed header rather than behind it, and from an article `MarketingLink`
  // turns this into `/#demos` for `useHashScroll` to land.
  //
  // The banner dropped this item for an unrelated reason — bar space — and `marketing-links.ts`
  // records that. Uncommenting `DemoGallery` would give the id two owners on one page; move the
  // id to the band at that point, since the gallery would then be the better answer.
  { label: 'Demos', href: '#demos' },
  { label: 'Branding', href: '#brand' },
  { label: 'Narrative', href: '#narrative' },
  { label: 'Assets', href: '#assets' },
  { label: 'Pricing', href: '#pricing' },
]

export function Footer() {
  const linkCls = 'transition-colors hover:text-white'

  // The three column blocks are the same shape three times over, so the classes are named once.
  // Heading and list scale TOGETHER — a heading that grew while its links stayed at `text-xs`
  // would read as a label floating over unrelated fine print rather than as the head of a column.
  const headingCls = 'text-xl font-semibold text-white'
  const listCls = 'mt-4 flex flex-col gap-2.5 text-base text-slate-400'

  return (
    // A two-tone gradient, lifting from the page's own navy at the top edge to a lighter base — so
    // the site ends on a deliberate floor rather than just running out of content. Both fills are
    // translucent, which is what lets `AppBackground`'s wave column still read faintly through the
    // whole band instead of the footer stamping a flat rectangle over the artwork.
    <footer className="relative isolate w-full overflow-clip border-t border-white/5 bg-linear-to-b from-navy-900/60 to-navy-700/80 py-14">
      {/* One orb bleeding in from the bottom corner, so that side of the band is lit and the rest
          stays even. Faint enough to read as depth rather than as a colour, and `blur-3xl` is what
          turns it into a wash with no visible edge. `-left-24` lights the other corner instead.

          `-z-10` UNDER `isolate`: the footer's own stacking context is what puts a negative-z child
          above the footer's background but below its content, which is the one layer this belongs
          on. Without `isolate` it would slide behind the background and disappear entirely.

          `overflow-clip`, not `overflow-hidden` — identical clipping here, but `hidden` would make
          this a scroll container (see the note in `AppBackground`), and all this needs is a
          boundary for the orb. */}
      <div
        aria-hidden
        className="bg-gradient-brand pointer-events-none absolute -right-32 -bottom-40 -z-10 size-112 rounded-full opacity-[0.08] blur-3xl"
      />

      <Container wide>
        {/* FIVE across at `lg` — the brand cell plus four nav columns, and the brand cell gives up
            the width rather than the nav columns splitting a fixed three-quarters four ways. The
            blurb is capped at `max-w-56` regardless, so the cell it sits in narrowing from a
            quarter to a fifth costs it nothing. */}
        <div className="grid gap-10 lg:grid-cols-5">
          <div className="flex flex-col items-start gap-3">
            <Lockup />
            <p className="max-w-56 text-xs/relaxed text-slate-500">
              Custom, on-brand video. Free tools, premium smart assets.
            </p>
            <VersionPill />
          </div>

          {/* Never one across, even on the narrowest viewport — stacked, these lists ate a full
              screen of scroll. Two-up below `sm` rather than the four they sit in above it: a
              column at a quarter of a phone's width is a column of single words. */}
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-4 lg:col-span-4 lg:gap-10">
            <nav aria-labelledby="footer-product">
              <p id="footer-product" className={headingCls}>
                Product
              </p>
              <ul className={listCls}>
                {PRODUCT.map((link) => (
                  <li key={link.to ?? link.href}>
                    <MarketingLink item={link} className={linkCls} />
                  </li>
                ))}
              </ul>
            </nav>

            {/* THE ONLY PLACE THE INSTALLERS ARE LINKED OUTSIDE A DROPDOWN: the banner's copy of
                these sits inside `hidden lg:flex` and then inside a closed `invisible opacity-0`
                panel, so a crawler rendering mobile-first sees no visible anchor to any of them,
                and the mobile sheet's are behind `{isOpen && …}` and not in the document at all.
                Here they are plain, visible anchors on every page.

                Plain `<a>`, NOT `<Link>` — same reason as everywhere else these render; the note
                is on `MenuItem.href` in `nav-menus.ts`.

                The heading is `DOWNLOADS.label`, not the literal it used to be. It is the same
                thing the banner dropdown and the mobile accordion are named after, and this was
                the one of the three that would not have followed a rename — a footer column
                still saying "Download" under a menu now called something else is invisible in
                review, because nothing type-checks or tests the pair. */}
            <nav aria-labelledby="footer-download">
              <p id="footer-download" className={headingCls}>
                {DOWNLOADS.label}
              </p>
              <ul className={listCls}>
                {DOWNLOADS.items.map((item) => (
                  <li key={item.href}>
                    <a href={item.href} className={linkCls}>
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>

            <nav aria-labelledby="footer-company">
              <p id="footer-company" className={headingCls}>
                Company
              </p>
              <ul className={listCls}>
                <li>
                  <a
                    href="mailto:sorob+sales@openbrew.ai"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkCls}
                  >
                    Contact sales
                  </a>
                </li>
                <li>
                  <a
                    href="https://www.openbrew.ai/jobs"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkCls}
                  >
                    Jobs
                  </a>
                </li>
              </ul>
            </nav>

            <nav aria-labelledby="footer-legal">
              <p id="footer-legal" className={headingCls}>
                Legal
              </p>
              <ul className={listCls}>
                <li>
                  <Link to="/privacy" className={linkCls}>
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link to="/terms" className={linkCls}>
                    Terms of Service
                  </Link>
                </li>
              </ul>
            </nav>
          </div>
        </div>

        <p className="mt-12 border-t border-white/5 pt-6 text-xs text-slate-600">
          © 2026{' '}
          <a href="https://www.openbrew.ai" target="_blank" rel="noopener noreferrer">
            OpenBrew.ai
          </a>
        </p>
      </Container>
    </footer>
  )
}
