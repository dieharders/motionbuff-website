import { Library, Shuffle, SlidersHorizontal, Sparkles } from 'lucide-react'
import { Band, BandHeading, BandPoints, SplitBody } from './Band'
import { AssetRegistryGraphic } from './AssetRegistryGraphic'

const POINTS = [
  {
    icon: SlidersHorizontal,
    title: 'Edit',
    body: 'Every asset exposes its own parameters (copy, colour, timing), so it fits your video instead of the other way round.',
  },
  {
    icon: Shuffle,
    title: 'Remix',
    body: 'Start from a sting, a lower third or a b-roll clip and let the agent make the variant your scene needs.',
  },
  {
    icon: Sparkles,
    title: 'Generate',
    body: 'Nothing on the shelf fits? Generate a new asset in your brand and it lands in the registry, ready to reuse.',
  },
  {
    icon: Library,
    title: 'Catalogue',
    body: 'UI, sound, 3D, video and images in one searchable library your team and your agents share.',
  },
]

/** The Cosmix asset registry — the premium half of the business model. The tools are free; this
 *  is what Pro and Enterprise pay for (see PricingBand), so the copy here and the tiers there
 *  have to tell the same story. */
export function AssetRegistryBand() {
  return (
    <Band id="assets" tint>
      <SplitBody
        flip
        glow
        text={
          <>
            <BandHeading
              align="left"
              eyebrow="Cosmix asset registry"
              title="Smart assets, not stock files"
              sub="MotionBuff uses Cosmix, a library of smart assets that can be remixed. Free assets are included with MotionBuff. Premium assets come with Pro subscription."
            />
            <BandPoints points={POINTS} />
          </>
        }
        graphic={<AssetRegistryGraphic />}
      />
    </Band>
  )
}
