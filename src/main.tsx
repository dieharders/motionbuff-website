import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App'
import { prerenderedRoute } from './routes'

const root = document.getElementById('root')!

const boot = () =>
  createRoot(root).render(
    <StrictMode>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </StrictMode>,
  )

/**
 * On a prerendered URL, resolve that route's chunk BEFORE mounting.
 *
 * The tier-1 routes are the ones that ship their body prerendered into the served HTML (see
 * `src/prerender/entry.tsx`). `createRoot` REPLACES that markup rather than hydrating it, so
 * mounting while the route's chunk is still in flight blanks a screen of real text and puts a
 * spinner where it was — for exactly the reader who arrived on that text from a search result. It
 * is the same "text → spinner → text" flicker that keeps `/privacy` and `/terms` metadata-only.
 *
 * WHICH ROUTES THOSE ARE COMES FROM `src/routes.tsx`, which is also where the components live and
 * where `src/prerender/entry.tsx` reads the manifest key it hands the preload writer. One table,
 * three readers — the alternative was this function restating a list that had to agree with two
 * other files and could not be checked against either.
 *
 * WAITING IS NOT ENOUGH ON ITS OWN, which is why these are `lazyRoute` and not `React.lazy`:
 * `lazy` calls its factory for the first time during render and throws the promise it gets back,
 * having already-resolved or not, so the fallback commits and clears `#root` regardless of what
 * was awaited out here. `lazyRoute` keeps the resolved module in a closure and renders it
 * synchronously. See the note there.
 *
 * The wait itself costs nothing: `scripts/prerender.mjs` writes a `<link rel="modulepreload">` for
 * this exact chunk into the route's HTML, so the fetch is in flight before this module parses, and
 * until it lands the prerendered HTML is simply still on screen — which is the correct thing to be
 * looking at.
 *
 * A FAILED CHUNK DOES NOT BOOT — as long as there is prerendered markup to protect. This used to
 * be `.catch(() => {}).finally(boot)`, on the reasoning that a broken article route beats a blank
 * page; it produced the blank page instead. `App` reaches the article through a lazy component,
 * which REPLAYS the failure during render, and a module the browser has already failed to fetch
 * stays failed — so the retry fails too. There is no error boundary above `App`, so that throw
 * propagates past Suspense and React unmounts the root, taking the complete, readable article that
 * was on screen with it. Leaving it alone is strictly better: the text, the header links and the
 * footer are all in that markup and all still work as ordinary anchors. (`preload()` resolves to
 * null rather than rejecting — the branch below is the whole reason it reports failure that way.)
 *
 * The `childElementCount` guard is what keeps that from turning INTO the blank page it avoids.
 * `#root` is empty on the SPA shell, so if a prerendered URL ever gets served that (a rewrite added
 * without a matching prerender), not booting would leave nothing at all — there, the degraded app
 * really is the better half of the trade and the original reasoning holds.
 *
 * Every other route — `/privacy`, `/terms` — mounts immediately. Those ship an empty `#root`, so
 * there is nothing on screen for a Suspense fallback to replace and nothing to protect from a
 * failed chunk.
 */
const prerendered = prerenderedRoute(location.pathname)

if (prerendered) {
  void prerendered.preload().then((loaded) => {
    if (loaded || !root.childElementCount) boot()
  })
} else {
  boot()
}
