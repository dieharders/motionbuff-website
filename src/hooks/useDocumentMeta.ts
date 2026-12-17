import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { isContentPath, ORIGIN, SITE_META, siteMetaFor } from '../lib/content-routes'

/**
 * The head a route wants.
 *
 * `canonicalPath` IS THE INDEXABILITY SWITCH, rather than a separate flag that could contradict it.
 * A route either has a canonical URL — in which case it is a public page and must not carry
 * `noindex` — or it has none, in which case it is an app surface and must. Those are the same
 * decision stated once, and every route on this site falls cleanly on one side of it.
 */
export interface DocumentMeta {
  title: string
  description: string
  /** Root-relative path this page canonically lives at, e.g. `/resources/foo`. Omitted for a
   *  route that is `noindex` and canonically nowhere. */
  canonicalPath?: string
}

/**
 * Keep `<title>`, the meta description, the canonical link and the robots tag in step with the
 * route.
 *
 * WHAT THIS IS NOT FOR. It is not how a crawler learns what a page is, and it is not what keeps
 * an unknown URL out of the index. Every indexable route is prerendered with its own head, and every other
 * URL is served `shell.html` carrying `noindex` (see `scripts/prerender.mjs`). Crawlers fetch each
 * URL in its own right rather than clicking through the SPA, so they only ever see those served
 * files. Nothing below changes what gets indexed.
 *
 * WHAT IT IS FOR is the document AFTER a client-side navigation, which a served head cannot follow.
 * The head at boot describes whichever page was requested, and react-router then swaps the body
 * under it — so a reader who arrives on an article from a search result and clicks the wordmark
 * home is looking at the landing page under the article's title. That title is what lands in the tab, the bookmark, the history
 * entry, whatever a share sheet reads, and the page-view every analytics script derives from
 * `document.title` — which is the practical cost: in-session views all file under whichever page
 * the session happened to start on.
 *
 * The canonical and robots tags are kept honest for consistency rather than for effect: a document
 * that says it is canonically an article while showing the landing page, or one still carrying the
 * shell's `noindex` while showing a published article, is wrong in a way that costs nothing to
 * avoid and reliably confuses whoever opens devtools on it next. Do not read them as the mechanism
 * that governs indexing — that is the served HTML, upstream of any of this.
 *
 * PASSING `null` IS A NO-OP, so a caller that only handles some routes can say so without breaking
 * the rules of hooks. `useRouteHead` below is the one caller that does.
 */
export function useDocumentMeta(meta: DocumentMeta | null) {
  const title = meta?.title
  const description = meta?.description
  const canonicalPath = meta?.canonicalPath

  useEffect(() => {
    if (title === undefined || description === undefined) return

    document.title = title
    setMeta('description', description)

    if (canonicalPath === undefined) {
      // An app surface. Drop any canonical the previous route left behind, and say `noindex` — the
      // same thing `shell.html` says, so a client-side arrival matches a cold one.
      removeTag('link[rel="canonical"]')
      setMeta('robots', 'noindex')
    } else {
      setCanonical(`${ORIGIN}${canonicalPath}`)
      // A public page. Clear the shell's `noindex` rather than writing `index, follow` over it:
      // absent is the default, and the prerendered pages deliberately don't state it either.
      removeTag('meta[name="robots"][content="noindex"]')
    }
  }, [title, description, canonicalPath])
}

/**
 * The head for every route the pathname alone can describe — which is all of them except the
 * content pages.
 *
 * ONE CALL IN `App`, rather than a call in each route component: those pages have nothing to say
 * about their own metadata that `SITE_META` doesn't already say.
 *
 * IT BAILS ON A CONTENT PATH, and that hand-off is what keeps the two callers from fighting.
 * `ArticlePage` owns those routes because only it has resolved the article, and React flushes child
 * effects BEFORE parent ones — so without the bail this hook would run second and overwrite the
 * article's title with the landing page's on every article view. `isContentPath` is the same test
 * `main.tsx` branches on, so the three cannot drift apart.
 */
export function useRouteHead() {
  const { pathname } = useLocation()
  useDocumentMeta(isContentPath(pathname) ? null : headFor(pathname))
}

/** The head for a non-content route: its `SITE_META` entry, or the landing page's for a URL
 *  App's `*` route is about to redirect to `/`. */
function headFor(pathname: string): DocumentMeta {
  const site = siteMetaFor(pathname)
  if (site) return { ...site, canonicalPath: pathname }

  // Anything else is about to be redirected to `/` by App's `*` route, so describe where the
  // reader is going rather than the URL they mistyped.
  return { ...SITE_META['/'], canonicalPath: '/' }
}

/** Update the named meta tag, creating it if the document lacks it. `index.html` ships a
 *  description; `robots` exists only on the SPA shell, so that one is often created here. */
function setMeta(name: string, content: string) {
  let tag = document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)
  if (!tag) {
    tag = document.createElement('meta')
    tag.name = name
    document.head.appendChild(tag)
  }
  tag.content = content
}

/** Same, for `<link rel="canonical">`. Absent in dev and on the SPA fallback shell — neither
 *  carries one, deliberately (see `writeFallbackShell`) — so the create branch is the normal path
 *  there rather than a fallback. */
function setCanonical(href: string) {
  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!link) {
    link = document.createElement('link')
    link.rel = 'canonical'
    document.head.appendChild(link)
  }
  link.href = href
}

const removeTag = (selector: string) => document.querySelector(selector)?.remove()
