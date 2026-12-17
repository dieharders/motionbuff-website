import { createElement, type ComponentType } from 'react'
import { isContentPath, isSectionHub } from './lib/content-routes'

/**
 * EVERY ROUTE BODY IS LAZY, and this is the one table of them.
 *
 * Nothing below is reachable from more than one URL, so nothing below belongs in a bundle that
 * every URL downloads: an article should not ship the landing page, and the landing page should
 * not ship the article renderer.
 *
 * What stays eager is the shell the router itself needs — `AppBackground` and the route
 * fallback. That is what is on screen no matter which route wins.
 *
 * THEY LIVE HERE RATHER THAN IN `App.tsx` because three other places have to agree with them and
 * one of them cannot import `App`:
 *
 *   - `src/main.tsx` awaits a PRERENDERED route's chunk before it calls `createRoot`.
 *   - `src/prerender/entry.tsx` decides which routes ship a prerendered body, and takes each
 *     one's manifest key from `PRERENDERED` below rather than restating it.
 *   - `scripts/prerender.mjs` turns that key into `<link rel="modulepreload">` tags.
 *
 * Keeping the components and the tier-1 table in one module is what lets `entry.tsx` ASSERT the
 * contract (prerendered body ⇔ registered chunk) instead of three files hand-mirroring it.
 */

/** Any component, whatever its props. `never` rather than `any` because props are contravariant:
 *  a component taking `{ onStart }` IS one that could be called with `never`, and the lint rules
 *  here (rightly) do not allow `any`. */
type AnyComponent = ComponentType<never>

/**
 * A lazily-loaded route component — the component's own type, so props still check at the JSX call
 * site — plus the handle that starts its fetch early.
 *
 * `preload` STARTS OR JOINS the chunk's fetch. Idempotent: the promise is memoised, so a second
 * caller gets the first caller's request. IT NEVER REJECTS — it resolves to the loaded component,
 * or to `null` if the import failed. `main.tsx` branches on exactly that, and a rejecting promise
 * handed to a render-phase caller that ignores the result would be an unhandled rejection.
 */
export type RouteComponent<T extends AnyComponent> = T & {
  preload: () => Promise<T | null>
}

/**
 * `React.lazy`, with the one property `React.lazy` does not have: once the module is in hand it
 * renders SYNCHRONOUSLY.
 *
 * WHY THAT MATTERS, and why `lazy()` could not do this job. `lazy` calls its factory for the first
 * time DURING RENDER — `lazyInitializer` runs `ctor()`, gets back a promise that cannot settle
 * before the current render pass ends, and throws it. Having already awaited the same `import()`
 * outside React changes nothing: React 18.3.1 has no resolved-thenable fast path (that landed in
 * 19), and an initial mount commits its Suspense fallback rather than throttling it. On the
 * prerendered routes that commit CLEARS `#root` — a screen of readable text replaced by a spinner,
 * which is the exact failure `main.tsx` waits to avoid.
 *
 * So the resolved module is kept in a closure and read on the render path. A first render with
 * nothing loaded still throws the pending promise, which is ordinary Suspense and what the
 * `RouteFallback` in `App.tsx` is for. A render after `preload()` has settled does not suspend at
 * all.
 *
 * A FAILED IMPORT REPLAYS, like `lazy`'s does: the promise resolves (so React retries the render),
 * the retry finds `failure` set and throws it. There is no error boundary above `App`, so that
 * unmounts the root — which is why `main.tsx` declines to boot at all when there is prerendered
 * markup worth keeping. See the note there.
 */
function lazyRoute<T extends AnyComponent>(load: () => Promise<{ default: T }>): RouteComponent<T> {
  let pending: Promise<T | null> | null = null
  let loaded: T | null = null
  let failure: unknown = null

  const preload = () => {
    pending ??= load().then(
      (module) => {
        loaded = module.default
        return loaded
      },
      (error: unknown) => {
        failure = error
        return null
      },
    )
    return pending
  }

  const Route = (props: never) => {
    if (loaded) return createElement(loaded, props)
    if (failure) throw failure
    throw preload()
  }

  // The one assertion in the file, and it is the same one `React.lazy`'s own typings make: the
  // wrapper accepts whatever props the module's component accepts, which is a fact about a module
  // that has not loaded yet and so is not a fact the checker can have. Contained here; every call
  // site below and every `<Route>` element in `App.tsx` is checked normally against it.
  return Object.assign(Route, { preload }) as unknown as RouteComponent<T>
}

/** Lazy so react-markdown (and its remark/micromark deps) ships in its own chunk instead of
 *  bloating the main bundle for the rarely-visited legal pages. The policy TEXT is imported by
 *  that component rather than passed to it, so it rides the same chunk — see `LegalPage`. */
export const LegalPage = lazyRoute(() =>
  import('./components/legal/LegalPage').then((m) => ({ default: m.LegalPage })),
)

/** Lazy for the same reason, and for a second one: `src/lib/articles.ts` globs every content
 *  markdown file EAGERLY, so whichever chunk imports it carries the whole library. Behind
 *  `lazyRoute` that chunk is the content one, and the landing page never downloads a word of it.
 *  Prerendered — see `PRERENDERED`. */
export const ArticlePage = lazyRoute(() =>
  import('./components/articles/ArticlePage').then((m) => ({ default: m.ArticlePage })),
)

/** A section index — `/resources`. Lazy for the same reason `ArticlePage` is: it reads
 *  `src/lib/articles.ts`, whose glob is eager, so the chunk that imports it carries the whole
 *  content library. Prerendered — see `PRERENDERED`.
 *
 *  ITS OWN CHUNK RATHER THAN `ArticlePage`'S. Both import the library, so Rollup hoists the
 *  markdown into a chunk they share and neither downloads it twice; what stays separate is the
 *  component code, which is what the `modulepreload` on each page names. Folding the two together
 *  to save a request would mean the index preloads react-markdown and the article renderer to
 *  print a list of headlines. */
export const SectionIndexPage = lazyRoute(() =>
  import('./components/articles/SectionIndex').then((m) => ({ default: m.SectionIndex })),
)

/** The marketing page. Prerendered — see `PRERENDERED`. */
export const Landing = lazyRoute(() =>
  import('./components/landing/Landing').then((m) => ({ default: m.Landing })),
)

/**
 * THE TIER-1 ROUTES: the ones that ship their body prerendered into the served HTML.
 *
 * Each row ties three things together that are only correct together — the paths the prerenderer
 * writes a body for, the component that renders that body on the client, and the manifest key of
 * the chunk it lives in:
 *
 *   - `src/prerender/entry.tsx` reads `chunk` (via `prerenderedChunk`) and ASSERTS that a page
 *     with an `element` has one and a page without an `element` has none.
 *   - `scripts/prerender.mjs` resolves that key to a built file and writes a
 *     `<link rel="modulepreload">` for it, and for everything it imports, into the route's HTML.
 *   - `src/main.tsx` awaits `preload()` before `createRoot`, so the mount never replaces readable
 *     text with a spinner. The preload tag above is what keeps that wait from costing a round
 *     trip.
 *
 * Adding a prerendered route is a row here. Forgetting one is a prerender-time error rather than
 * a page that silently loses its preload and flashes a spinner over its own text.
 */
interface PrerenderedRoute {
  match: (pathname: string) => boolean
  /** Resolves once the chunk is in hand — truthy on success, null if the fetch failed. Widened
   *  from the row's own component type so the table is one array rather than a union of two. */
  preload: () => Promise<unknown>
  /** A key of `dist/.vite/manifest.json`: the component's source path, root-relative and
   *  POSIX-separated. */
  chunk: string
}

const PRERENDERED: PrerenderedRoute[] = [
  {
    match: (pathname) => pathname === '/',
    preload: Landing.preload,
    chunk: 'src/components/landing/Landing.tsx',
  },
  {
    match: isContentPath,
    preload: ArticlePage.preload,
    chunk: 'src/components/articles/ArticlePage.tsx',
  },
  // `isSectionHub` and `isContentPath` are disjoint — a hub path has no slug after the segment and
  // an article path always does — so the `.find` below cannot return the wrong one of these two,
  // whichever order they sit in. The note on `isSectionHub` is where that invariant is stated.
  {
    match: isSectionHub,
    preload: SectionIndexPage.preload,
    chunk: 'src/components/articles/SectionIndex.tsx',
  },
]

/** The tier-1 route serving `pathname`, or null for a route that ships an empty `#root`. */
export const prerenderedRoute = (pathname: string) =>
  PRERENDERED.find((route) => route.match(pathname)) ?? null

/** The manifest key of the chunk `pathname`'s prerendered body lives in, or null if that path is
 *  not prerendered at all. `src/prerender/entry.tsx` derives every route's `chunk` from this. */
export const prerenderedChunk = (pathname: string): string | null =>
  prerenderedRoute(pathname)?.chunk ?? null
