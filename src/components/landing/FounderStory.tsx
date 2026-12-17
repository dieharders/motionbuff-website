import { Quote } from 'lucide-react'
import { Band, SplitBody } from './Band'
import { FounderStoryGraphic } from './FounderStoryGraphic'

/* Keep this band free of figures. It is the only place on the page that claims a real outcome
   about us, so it is also the only place where an invented number would be a lie rather than an
   obviously illustrative stand-in — which is why the graphic column is a chronology and not a
   stat row. If real, checkable numbers ever exist, they belong here; nothing else does. */

export function FounderStory() {
  return (
    <Band tint>
      <SplitBody
        text={
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-accent/80 uppercase">
              Case study
            </p>
            <Quote className="mt-5 size-7 text-accent/50" aria-hidden />
            <blockquote className="mt-3 text-2xl/snug font-semibold text-balance text-white sm:text-3xl">
              We won our bid because our story sold the vision and survived scrutiny.
            </blockquote>
            <p className="mt-5 text-base/relaxed text-pretty text-slate-400">
              MotionBuff was built because our funding submissions had to be a video, not a slide
              deck. The same tools we used to get funded are now at your fingertips.
            </p>
          </div>
        }
        graphic={
          <div className="flex flex-col gap-3">
            <FounderStoryGraphic />
          </div>
        }
      />
    </Band>
  )
}
