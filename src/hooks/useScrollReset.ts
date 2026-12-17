import { useEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

/**
 * Start a new page at the top of it.
 *
 * A browser scrolls to the top on a document LOAD. `history.pushState` — which is what react-router
 * does on every `<Link>` click — does not, and `<ScrollRestoration/>`, which would, only exists in a
 * data router; `main.tsx` mounts a plain `BrowserRouter` (see the same trade in `useHashScroll`).
 * So without this the reader keeps whatever scroll offset they were at when they clicked.
 *
 * That was survivable while the only client-side navigations were between app screens of similar
 * height. It is not survivable for a cross-linked content library: the articles link to each other
 * from the middle of the prose, and both article routes render through the same
 * `<Route path="/:section/:slug">` element, so `ArticlePage` RE-RENDERS with a new article rather
 * than remounting — nothing about the transition touches the scroll position. A reader two-thirds
 * of the way down one article arrived two-thirds of the way down the next one, headline, lede and
 * lead image all above the viewport.
 *
 * TWO NAVIGATIONS ARE DELIBERATELY LEFT ALONE:
 *
 *   - ONE CARRYING A HASH belongs to `useHashScroll`, which is about to scroll somewhere specific.
 *     Jumping to the top first would either fight it or produce a visible bounce, and every band
 *     link in the header and footer resolves to `/#something` when clicked from an article.
 *   - A POP — the back and forward buttons. The browser restores the previous offset itself
 *     (`history.scrollRestoration` defaults to `auto`), and that restoration is the whole point of
 *     going back: a reader returning to an index expects the place they left, not the top.
 *
 * `window.scrollTo` rather than `scrollIntoView`: there is no element to name, and no smooth
 * behaviour is wanted or possible here — nothing sets `scroll-behavior: smooth` globally in
 * `index.css`, so this is an instant jump, which is what a page change should look like.
 */
export function useScrollReset() {
  const { pathname, hash } = useLocation()
  const navigationType = useNavigationType()

  useEffect(() => {
    if (hash) return
    if (navigationType === 'POP') return
    window.scrollTo(0, 0)
  }, [pathname, hash, navigationType])
}
