import { buttonCls } from '../ui/button-styles'
import { MarketingLink } from '../landing/MarketingLink'
import { DOWNLOAD_SECTION } from '../landing/marketing-links'
import { BOOKING_URL } from '../../config/links'

/**
 * The one call to action every content page ends on.
 *
 * Both halves are real `<a>`/`<Link>` elements wearing `buttonCls`, not `<button onClick>` — see
 * the note on that helper. Someone who has just read a page about the product is exactly the
 * person who middle-clicks the next step into a new tab, and a button can't be opened that way.
 *
 * "Download" goes to the landing page's `#download` band (via `MarketingLink`, which resolves
 * it to `/#download` off the landing page), not into the web app.
 */
export function ContentCta() {
  return (
    <aside className="mt-20 rounded-2xl border border-white/10 bg-navy-850/60 p-8 sm:p-10">
      <h2 className="text-2xl font-bold tracking-tight text-balance text-white">
        Draft, edit and export a video for free
      </h2>
      <p className="mt-3 max-w-prose text-base/relaxed text-pretty text-slate-400">
        No credit card. Describe the video, or upload the document you already wrote, and get a
        narrated render back with captions.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <MarketingLink item={DOWNLOAD_SECTION} className={buttonCls({ size: 'lg' })}>
          Download
        </MarketingLink>
        <a
          href={BOOKING_URL}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonCls({ variant: 'outline', size: 'lg' })}
        >
          Book a demo
        </a>
      </div>
    </aside>
  )
}
