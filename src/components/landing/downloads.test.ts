import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { DOWNLOADS } from './downloads'

/**
 * The download guard — the same shape, and the same argument, as the `vercel.json` assertion in
 * `nav-menus.test.ts`.
 *
 * `downloads.ts` is a table of hand-written paths, and NOTHING connects it to the redirects that
 * make those paths work. The failure is silent in the worst way: a `/download/*` link with no
 * redirect behind it doesn't 404: it matches the SPA catch-all, so the reader gets the `noindex`
 * shell, the app boots, no route matches, and `App.tsx`'s `*` redirect drops them on the landing
 * page. A download button that quietly navigates home looks like a click that missed.
 *
 * So both directions are checked: no link in the nav without a redirect, and no redirect without a
 * link — the second catching a platform that was configured and then never surfaced.
 */

const config = JSON.parse(
  readFileSync(path.join(process.cwd(), 'vercel.json'), 'utf8'),
) as { redirects?: { source: string; destination: string; permanent?: boolean }[] }

const redirects = config.redirects ?? []
const bySource = new Map(redirects.map((rule) => [rule.source, rule]))

describe('the download menu', () => {
  it('links every item with `href`, never `to`', () => {
    for (const item of DOWNLOADS.items) {
      // `to` would render a react-router <Link>, which intercepts the click and never lets the
      // request reach the edge. See the note on `MenuItem.href` in `nav-menus.ts` — this is the
      // one mistake that looks completely correct in the source.
      expect(item.to, `${item.label} must not use \`to\``).toBeUndefined()
      expect(item.href, `${item.label} needs an href`).toMatch(/^\/download\//)
    }
  })

  it('has unique labels and paths', () => {
    const labels = DOWNLOADS.items.map((item) => item.label)
    const hrefs = DOWNLOADS.items.map((item) => item.href)
    expect(new Set(labels).size, 'duplicate labels').toBe(labels.length)
    expect(new Set(hrefs).size, 'duplicate paths').toBe(hrefs.length)
  })

  it('each have a redirect in vercel.json', () => {
    for (const item of DOWNLOADS.items)
      expect(bySource.has(item.href!), `no redirect for ${item.href}`).toBe(true)
  })

  it('reach every /download redirect that exists', () => {
    const linked = new Set(DOWNLOADS.items.map((item) => item.href))
    for (const rule of redirects)
      if (rule.source.startsWith('/download/'))
        expect(linked, `${rule.source} is configured but in no menu`).toContain(rule.source)
  })

  // 302, not 301. A permanent redirect is cached by browsers indefinitely, which would make
  // changing the download host later a change we could not actually deploy — see the README.
  it('are temporary redirects to this repo\'s latest release', () => {
    for (const item of DOWNLOADS.items) {
      const rule = bySource.get(item.href!)!
      expect(rule.permanent, `${item.href} must be a 302`).toBe(false)
      expect(rule.destination).toMatch(
        /^https:\/\/github\.com\/dieharders\/motionbuff-website\/releases\/latest\/download\/[^/]+$/,
      )
    }
  })
})
