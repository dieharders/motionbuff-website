/**
 * The desktop app downloads — the banner's fourth dropdown, and a footer column.
 *
 * DATA ONLY, no components, for the reason `nav-menus.ts` and `marketing-links.ts` are also their
 * own modules: react-refresh only keeps its fast path when a component file exports nothing but
 * components. Three components render this one (`LandingHeader`, `MobileNav`, `Footer`), so it
 * could not have lived in any of them anyway.
 *
 * WHY IT IS NOT A FOURTH ENTRY IN `MENUS`, which is the obvious place for a fourth dropdown:
 *
 *   - `nav-menus.test.ts` asserts `MENUS.map(label)` equals `SECTIONS.map(label)`. The menus and
 *     the URL sections are deliberately the same three things named the same way, and downloads
 *     are not a content section.
 *   - It also asserts every `to` in `MENUS` is a PUBLISHED ARTICLE path, in both directions. These
 *     paths are not articles and never will be.
 *
 * Both would have had to be loosened to make room, and each one exists to catch a real mistake.
 * A separate table costs one import at three call sites and keeps them all sharp.
 *
 * `href`, NOT `to` — the reason is in `nav-menus.ts` on the field itself, and it is the whole
 * reason this file's items look different from every other nav item on the site.
 */

import type { NavMenu } from './nav-menus'

/**
 * ONE INSTALLER PER PLATFORM, and the ARCHITECTURE IS IN THE LABEL rather than in a second field.
 *
 * The two Mac rows are the only place a reader has to choose, so the choice is spelled out in the
 * words they read instead of in a subtitle the dropdown has no slot for. Apple Silicon is first
 * because it is every Mac sold since 2020; `/download/mac` is the unqualified one for the same
 * reason, and `/download/mac-intel` is the deliberate opt-out.
 *
 * The Linux row names the FORMAT (`.deb`) rather than the distro, because that is what decides
 * whether the file is usable — Debian, Ubuntu, Mint and Pop!_OS all take it and listing them would
 * be a longer and less complete answer than the extension.
 *
 * These paths are 302 redirects configured in `vercel.json`, pointing at the installers attached to
 * this repo's latest GitHub release. `downloads.test.ts` is what proves each one is actually
 * configured there — nothing else connects this file to that one.
 */
export const DOWNLOADS: NavMenu = {
  label: 'Download',
  items: [
    { label: 'Windows', href: '/download/windows' },
    { label: 'macOS (Apple Silicon)', href: '/download/mac' },
    { label: 'macOS (Intel)', href: '/download/mac-intel' },
    { label: 'Linux (Debian)', href: '/download/linux' },
  ],
}
