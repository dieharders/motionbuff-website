import type { ReactNode } from 'react'
import { useLocation } from 'react-router-dom'

/** Shared full-bleed backdrop: deep navy, layered waves, and a soft top glow. */
export function AppBackground({ children }: { children: ReactNode }) {
  // ONLY the landing takes the document-tall treatment. `wave-column` is the artwork cropped to a
  // 160x800 slice and stretched to the element's box, so a page that is tall but not landing-tall
  // splays its bands out sideways — which is how it read on the article pages, a smear rather than
  // the diagonal wash. Articles take a bounded pass instead: the full artwork
  // at `cover` across the first viewport, exactly what sits behind the hero at the top of `/`.
  // Below the fold it runs out into the container's navy-900, which is also the artwork's last
  // band, so the prose scrolls onto flat navy with no seam.
  const { pathname } = useLocation()
  const longPage = pathname === '/'

  return (
    // `overflow-x-clip`, not `overflow-hidden`. Both clip the artwork below — which is all this
    // ever needed, since every layer is `inset-x-0 top-0` with a bounded height — but `hidden`
    // makes this box a SCROLL CONTAINER, and it is one that never scrolls: its height grows with
    // its content. Any `position: sticky` inside the whole app therefore stuck to a scrollport
    // with a permanently-zero offset, i.e. didn't stick at all (see the note in LandingHeader,
    // which reached for `fixed` because of this). `clip` doesn't establish a scroll container,
    // and unlike `hidden` it doesn't force the other axis to `auto` — so the document stays the
    // scrollport and sticky children can pin.
    // `marketing-type` sets every page in the MotionBuff app's faces and type scale. It is set
    // here because this is the one element wrapping every route, in the prerendered HTML as well
    // as on the client, so the first paint already has the right type.
    <div className="relative min-h-screen overflow-x-clip bg-navy-900 marketing-type">
      {longPage ? (
        /* The landing: the column crop carries the ramp from the top of the document to the foot
           of it. Its full-width pass is NOT here — it lives in Hero, because it has to match that
           section's height exactly and only the section knows it (see the note there). */
        <div className="wave-column pointer-events-none absolute inset-0" aria-hidden />
      ) : (
        /* Everything else: the full artwork at `cover`, the same treatment the hero gets, bounded
           to one viewport. `h-svh` rather than `inset-0` is not cosmetic — `cover` on a page-tall
           element preserves the 2:1 and scales the WIDTH to ~9x the window, which is the
           ~20000px-wide raster that seamed in Firefox. Below the fold this runs out into the
           container's navy-900, which is also the artwork's last band, so there is no edge. */
        <div
          className="wave-overlay pointer-events-none absolute inset-x-0 top-0 h-svh"
          aria-hidden
        />
      )}
      <div
        className="radial-glow pointer-events-none absolute inset-x-0 top-0 h-[60vh]"
        aria-hidden
      />
      <div className="relative z-10">{children}</div>
    </div>
  )
}
