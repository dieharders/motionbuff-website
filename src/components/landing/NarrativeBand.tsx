import { ListTree, Replace, Waypoints } from 'lucide-react'
import { Band, BandHeading, BandPoints, SplitBody } from './Band'
import { OutlineGraphic } from './OutlineGraphic'

const POINTS = [
  {
    icon: ListTree,
    title: 'Steer by outline',
    body: 'Edit the beats (hook, problem, proof, offer, close) before a single frame renders. Review then export.',
  },
  {
    icon: Waypoints,
    title: 'Motion that carries meaning',
    body: 'Every movement happens for a narrative reason. Draw attention to detail or hold for dramatic effect.',
  },
  {
    icon: Replace,
    title: 'Change the beat, the scene updates',
    body: 'Make an edit and the video updates automatically. VO, captions, animations and transitions all follow the narrative, instead of keyframed by hand.',
  },
]

export function NarrativeBand() {
  return (
    // `id` so the footer can link here. `Band` already carries `scroll-mt-24`, which is what
    // clears the fixed header when `useHashScroll` lands on it.
    <Band id="narrative">
      <SplitBody
        glow
        text={
          <>
            <BandHeading
              align="left"
              eyebrow="Narrative structure"
              title="Structure sells, motion that means something"
              sub="Control the story and deliver ideas tailored to your audience."
            />
            <BandPoints points={POINTS} />
          </>
        }
        graphic={<OutlineGraphic />}
      />
    </Band>
  )
}
