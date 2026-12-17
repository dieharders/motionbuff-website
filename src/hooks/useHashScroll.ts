import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { prefersReducedMotion } from './useReveal'
import { prerenderedRoute } from '../routes'

/**
 * The element id a fragment names, decoded — and never throwing.
 *
 * `decodeURIComponent` raises a URIError on a malformed escape, which both `#%` and `#100%` are.
 * Those arrive from truncated shared links and from hand-written anchors often enough to matter,
 * and uncaught the throw lands synchronously inside the effect below: React re-raises it, and with
 * no error boundary above `App` that unmounts the root — a blank page on EVERY route, not just the
 * one carrying the bad hash. The same class of failure as the `querySelector` note below.
 *
 * The raw fragment is the right fallback rather than a bail-out: `%` is legal in an id, so an
 * un-decodable hash is simply matched as written, and one naming nothing scrolls nowhere.
 */
function targetId(hash: string): string {
  const raw = hash.slice(1)
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

/**
 * Scroll to `location.hash` after a navigation, because nothing else will.
 *
 * WHY THIS EXISTS. `MarketingLink` renders `<Link to="/#pricing">` when the header or footer is on
 * a page that has no bands to scroll to — an article. React Router turns that into `pushState`,
 * and browsers only perform fragment scrolling on a document LOAD or a same-document `hashchange`.
 * `pushState` does neither, so the URL bar said `/#pricing` and the page sat at the top of the
 * landing page. Every band link in the nav and the footer was dead from an article.
 *
 * `<ScrollRestoration/>`, which would handle this, only works in a data router; `main.tsx` mounts a
 * plain `BrowserRouter`. This hook is the cheaper half of that trade.
 *
 * WHY IT WAITS FOR THE ROUTE'S CHUNK FIRST. Every band link in the header and footer resolves to
 * `/#something` when clicked from an article, and `Landing` is lazy — so on that navigation the
 * landing chunk has not been fetched at all (the article's HTML preloads the article chunk, not
 * this one) and `#pricing` cannot exist in the DOM yet, however many frames we spend looking for
 * it. `preload()` is the same memoised request React itself is suspended on, so joining it costs
 * nothing and the frame budget below then starts against a mount that is actually about to happen.
 * A route with no chunk of its own starts polling immediately, as before.
 *
 * WHY IT STILL RETRIES ACROSS FRAMES rather than reading the DOM once. The chunk landing is not
 * the element existing: React schedules its retry render as a separate task, and on a COLD LOAD of
 * `/#pricing` — a bookmark, a middle-click, a shared link — `vercel.json` serves `shell.html`,
 * whose `<div id="root">` is empty, so at first paint there is no `#pricing` element at all and the
 * browser's own fragment scroll finds nothing and never retries.
 *
 * ~20 frames (≈⅓s at 60Hz) covers a mount without a timer, and costs one `getElementById` per
 * frame until it lands. Giving up quietly is the right failure: a hash naming nothing is a stale
 * link, not a reason to keep polling.
 *
 * `getElementById`, NOT `querySelector`. A hash like `#2024` is a legal fragment and an illegal CSS
 * selector, and `querySelector` THROWS on it rather than returning null.
 */
export function useHashScroll() {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (!hash) return

    let cancelled = false
    let tries = 0

    const tick = () => {
      if (cancelled) return
      const target = document.getElementById(targetId(hash))
      if (target) {
        // The bands carry `scroll-mt-24`, which is what clears the fixed h-16 header.
        //
        // `prefersReducedMotion()` is read here rather than left to CSS: the global
        // `scroll-behavior: auto !important` guard in index.css does NOT override a `behavior`
        // passed to scrollIntoView, so a reduced-motion reader would still get the smooth glide.
        target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
        return
      }
      if (tries++ < 20) requestAnimationFrame(tick)
    }

    // `tick` bails on `cancelled` itself, so an unmount between here and the chunk landing is
    // already covered — this only decides when the budget starts running.
    const route = prerenderedRoute(pathname)
    if (route) void route.preload().then(tick)
    else tick()

    return () => {
      cancelled = true
    }
  }, [pathname, hash])
}
