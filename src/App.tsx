import { Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { AppBackground } from './components/layout/AppBackground'
import { HUB_SECTIONS, SECTIONS } from './lib/content-routes'
import { useHashScroll } from './hooks/useHashScroll'
import { useScrollReset } from './hooks/useScrollReset'
import { useRouteHead } from './hooks/useDocumentMeta'
import { Spinner } from './components/ui/Spinner'
import { ArticlePage, Landing, LegalPage, SectionIndexPage } from './routes'

/** Every route body is lazy; the components, and the note on why, live in `src/routes.tsx`. This
 *  file is the router over them. */

/** Shown while a lazy route chunk loads. On the prerendered routes it is never seen: `main.tsx`
 *  waits for that route's chunk before it mounts anything at all, and `lazyRoute` renders
 *  synchronously once it has the module. */
function RouteFallback() {
  return (
    <div className="grid min-h-screen place-items-center">
      <Spinner className="size-6 text-accent" />
    </div>
  )
}

export default function App() {
  // Makes `/#pricing` land on the pricing band instead of the top of the page — from an article,
  // and on a cold load. See the hook; nothing else in the app reads location.hash.
  useHashScroll()

  // And starts every OTHER navigation at the top, which `pushState` does not do on its own. The
  // two are complementary rather than competing: this one stands down whenever there is a hash,
  // which is precisely when the hook above has somewhere better to go.
  useScrollReset()

  // Title, description, canonical and robots for every route but the content pages, which
  // `ArticlePage` owns because only it has the article. See `useRouteHead`.
  useRouteHead()

  return (
    <AppBackground>
      <Routes>
        <Route
          path="/"
          element={
            <Suspense fallback={<RouteFallback />}>
              <Landing />
            </Suspense>
          }
        />
        {/* Marketing content, one route per section. Adding a page is dropping a markdown file in
            `src/content/<section>/` — no route, no sitemap entry, no rewrite.

            ONE ROUTE PER SEGMENT rather than a single `/:section/:slug`: a two-segment wildcard
            would match every URL on the site that isn't already claimed, which is exactly the
            shadowing the static first segment is here to prevent. Spelled out this way each path
            still begins with a literal string and can't collide with the legal routes. */}
        {SECTIONS.map(({ segment }) => (
          <Route
            key={segment}
            path={`/${segment}/:slug`}
            element={
              <Suspense fallback={<RouteFallback />}>
                <ArticlePage section={segment} />
              </Suspense>
            }
          />
        ))}
        {/* The section indexes — `/resources`. One route per section that carries `hub` in
            `SECTIONS`, which is the same flag the prerenderer, the sitemap and the banner's link
            all read, so a hub cannot exist in one of those places and not the others.

            BARE SEGMENT, no `:slug`, so these can't shadow the article routes above and the article
            routes can't shadow these — `/resources` and `/resources/:slug` are different lengths
            and react-router ranks a static segment over a dynamic one either way.

            Only the sections that HAVE a hub, rather than all of `SECTIONS`: a hub over a section
            with nothing published is an indexable page with an empty list on it. See the note on
            `ContentSection.hub`. */}
        {HUB_SECTIONS.map(({ segment }) => (
          <Route
            key={`${segment}-index`}
            path={`/${segment}`}
            element={
              <Suspense fallback={<RouteFallback />}>
                <SectionIndexPage section={segment} />
              </Suspense>
            }
          />
        ))}
        {/* The policy TEXT is imported by `LegalPage`, not passed to it. Handing it down from here
            would put ~10 kB of legal prose in the entry chunk — downloaded on `/` and on every
            article — for two routes almost nobody opens, which is the one thing this whole file
            is arranged to avoid. */}
        <Route
          path="/privacy"
          element={
            <Suspense fallback={<RouteFallback />}>
              <LegalPage document="privacy" />
            </Suspense>
          }
        />
        <Route
          path="/terms"
          element={
            <Suspense fallback={<RouteFallback />}>
              <LegalPage document="terms" />
            </Suspense>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppBackground>
  )
}
