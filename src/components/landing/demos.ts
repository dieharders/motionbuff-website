import type { LucideIcon } from 'lucide-react'
import { FlaskConical, Presentation, Rocket } from 'lucide-react'

/** The landing page's demo videos.
 *
 *  THIS IS THE ONLY FILE YOU NEED TO EDIT TO ADD A REAL VIDEO.
 *
 *    1. Drop the .mp4 in `public/demos/` (e.g. `public/demos/outreach.mp4`)
 *    2. Set `src: '/demos/outreach.mp4'` on the matching entry below
 *    3. Optionally add a poster still: `public/demos/outreach.webp` → `poster: '/demos/outreach.webp'`
 *
 *  Anything left without a `src` renders as a labelled placeholder frame (see VideoSlot) — the
 *  page is designed to look finished with zero videos in place, so slots can be filled one at a
 *  time without the layout ever looking broken.
 *
 *  Paths are absolute-from-root, NOT Vite imports: files in `public/` are copied verbatim and
 *  served at `/`, so a video can be swapped without a rebuild. (`src/assets` imports — the way
 *  the theme stills are loaded in src/lib/themes.ts — are for content that ships with the bundle
 *  and benefits from hashing. A 30 MB demo reel is not that.) */
export interface Demo {
  /** Stable key; also the filename the DEV-only placeholder hint suggests. */
  id: string
  /** Short label: the gallery tab, and the title bar of the hero deck's browser chrome. */
  tab: string
  /** The glyph beside `tab` in the hero deck's title bar. Name the CONTENT, not the medium: two
   *  thirds of that deck is title bars, and they are the only thing distinguishing three otherwise
   *  identical windows stacked on top of each other. A play triangle on all three says "these are
   *  videos" three times, which the frames have already said — a rocket, a pitch board and a flask
   *  say a launch, a sales deck and a study, which is the RANGE this deck exists to argue.
   *
   *  Optional because not every `Demo` is drawn in chrome: the gallery renders its tabs as text and
   *  `ArticleBody` builds one of these on the fly for an inline video with no title bar at all.
   *  `BrowserFrame` falls back to a play glyph, which is the honest default for a frame whose
   *  content nobody has described. */
  icon?: LucideIcon
  /** Shown on the placeholder and as the panel heading. */
  title: string
  /** One line on what the viewer is looking at, and the outcome it produced. */
  caption: string
  /** e.g. '/demos/outreach.mp4'. Leave undefined for a placeholder. */
  src?: string
  /** e.g. '/demos/outreach.webp'. Poster still shown before playback. */
  poster?: string
}

/** Slot 1 — the hero. A DECK of three, thumbed through on a loop; see HeroDemo for the motion.
 *
 *  Order is the order they are flipped through, and `tab` is what the chrome above each one says,
 *  so this list is the script for the hero: three different jobs, not three takes of one.
 *
 *  Three deliberately unalike decks — a launch reel, a B2B SaaS pitch, a research write-up — because
 *  the claim the deck is making is RANGE. Three takes on one subject would read as a shuffle of one
 *  video; three different jobs in three different visual registers is the argument.
 *
 *  All three play continuously and never restart — they are mounted once and keep their position as
 *  they move through the deck, so a card that comes back to the front picks up where it was rather
 *  than replaying its title card every twenty seconds. They are also different lengths (60s, 29s,
 *  59s), which is fine and slightly to the good: the three loops drift out of phase, so the deck
 *  does not settle into one repeating twenty-second arrangement a visitor can predict.
 *
 *  Posters are pulled from the first fully-SETTLED frame of each title card, never frame 0 — all
 *  three open on an empty card and fade their titles in, so frame 0 is literally blank and anything
 *  mid-fade catches a subtitle or a lower-third caption at half opacity. The timestamps used:
 *  hero 5.5s, hero-b2b 3.0s, hero-research 5.0s (the last is the beat after its caption clears).
 *  What the poster covers is first paint, before any of the three has decoded a frame — the deck is
 *  the first thing under the headline, so that gap is on the critical path, not a detail. */
export const HERO_DEMOS: Demo[] = [
  {
    id: 'hero',
    tab: 'Product Launch',
    icon: Rocket,
    title: 'MotionBuff in 60 seconds',
    caption: 'Prompt to on-brand video, start to finish.',
    src: '/demos/hero.mp4',
    poster: '/demos/hero.webp',
  },
  {
    id: 'hero-b2b',
    tab: 'B2B Pitch',
    icon: Presentation,
    title: 'A SaaS pitch, rendered',
    caption: 'The product story in five slides, on brand, without a designer in the loop.',
    src: '/demos/hero-b2b.mp4',
    poster: '/demos/hero-b2b.webp',
  },
  {
    id: 'hero-research',
    tab: 'Research Presentation',
    icon: FlaskConical,
    title: 'Research, presented',
    caption:
      'Findings and charts turned into a narrated walkthrough colleagues will actually watch.',
    src: '/demos/hero-research.mp4',
    poster: '/demos/hero-research.webp',
  },
]

/** Slots 2–5 — the use-case gallery. One per go-to-market motion. */
export const GALLERY_DEMOS: Demo[] = [
  {
    id: 'outreach',
    tab: 'Outreach',
    title: 'Prospecting video, on brand',
    caption: 'A short, narrated pitch for each account, made from the brief you already wrote.',
  },
  {
    id: 'proposal',
    tab: 'Proposal',
    title: 'The proposal that talks back',
    caption:
      'A pitch deck rebuilt as a narrated walkthrough, so the story survives being forwarded internally.',
  },
  {
    id: 'reporting',
    tab: 'Reporting',
    title: 'Quarterly numbers, narrated',
    caption: 'Your quarterly report turned into a short video with charts, voice-over and captions.',
  },
  {
    id: 'internal',
    tab: 'Internal comms',
    title: 'Async enablement and training',
    caption: 'On-brand internal video without booking a studio, a designer, or anybody’s calendar.',
  },
]
