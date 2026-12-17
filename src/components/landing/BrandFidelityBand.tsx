import { Lock, Palette } from 'lucide-react'
import { Band, BandHeading, BandPoints, SplitBody } from './Band'
import { BrandKitGraphic } from './BrandKitGraphic'

const POINTS = [
  {
    icon: Palette,
    title: 'Paste a URL, get a theme',
    body: 'Upload a brand kit or point to your site. Colors, type and logo are extracted into a theme your team can use.',
  },
  {
    icon: Lock,
    title: 'On-brand by construction',
    body: 'The design rules are enforced by the agent, not left to a checklist. No more shipping off-brand results.',
  },
]

export function BrandFidelityBand() {
  return (
    // `#brand`, not `#platform`. The footer names this band for what it is, and "platform" is now
    // a content section (`/platform/<slug>`) and the banner dropdown that lists it — one word for
    // two destinations was the ambiguity.
    <Band id="brand" tint>
      <SplitBody
        flip
        glow
        text={
          <>
            <BandHeading
              align="left"
              eyebrow="Brand fidelity"
              title="Enforce your brand"
              sub="Every video sent is a brand risk. We provide you tools out of the box to manage your assets."
            />
            <BandPoints points={POINTS} />
          </>
        }
        graphic={<BrandKitGraphic />}
      />
    </Band>
  )
}
