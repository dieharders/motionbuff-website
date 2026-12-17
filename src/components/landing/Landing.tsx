import { LandingHeader } from './LandingHeader'
import { Hero } from './Hero'
// import { DemoGallery } from './DemoGallery'
import { BrandFidelityBand } from './BrandFidelityBand'
import { NarrativeBand } from './NarrativeBand'
import { AssetRegistryBand } from './AssetRegistryBand'
import { CapabilityMosaic } from './CapabilityMosaic'
import { FounderStory } from './FounderStory'
import { PricingBand } from './PricingBand'
import { FinalCta } from './FinalCta'
import { Footer } from './Footer'

/** The marketing page at `/`.
 *
 *  A column of FULL-BLEED sections, not one Container holding everything: each band owns the
 *  window width and renders its own Container inside (see Band.tsx), which is what lets the
 *  tinted bands run edge to edge and the theme rail scroll past the reading measure.
 *
 *  Section order is the argument: hook (Hero) → proof that WE do it (DemoGallery) → the three
 *  moats → the outcome loop that makes it a system rather than a tool → capabilities → our own
 *  case study → price → ask + download.
 *
 *  Every "Download" CTA on this page (and the article CTA) jumps to `#download` — the platform
 *  list in `FinalCta` — rather than into the web app. */
export function Landing() {
  return (
    <>
      <LandingHeader />
      <main className="flex flex-col items-center">
        <Hero />
        {/* <DemoGallery /> */}
        <BrandFidelityBand />
        <NarrativeBand />
        <AssetRegistryBand />
        <CapabilityMosaic />
        <FounderStory />
        <PricingBand />
        <FinalCta />
      </main>
      <Footer />
    </>
  )
}
