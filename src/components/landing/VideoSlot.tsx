import { useEffect, useRef, useState } from 'react'
import { Film, Pause, Play, type LucideIcon } from 'lucide-react'
import type { Demo } from './demos'
import { cn } from '../../lib/cn'

/** The look of a control sitting on top of a demo frame. Shared so the slot's own Pause button and
 *  a caller that hoists its controls out of the frame (the hero deck) can't drift apart — they are
 *  the same affordance in the same corner, and a visitor has no way to know one of them is drawn by
 *  a different component. Low-contrast enough at rest to stay out of the shot.
 *
 *  Deliberately NO `backdrop-blur`. A backdrop filter has to re-read the pixels underneath it every
 *  time they change, and what is underneath this is a playing video — so the blur was being
 *  recomputed at the video's frame rate, for the whole life of the page, on a control that is
 *  invisible until hover on every device that has a pointer. A slightly heavier flat fill reads the
 *  same over footage this dark and costs nothing per frame. */
export const videoControlCls =
  'grid size-9 place-items-center rounded-full border border-white/15 bg-black/65 text-white/80 transition hover:bg-black/85 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60'

/** A 16:9 demo video, or a deliberate placeholder for one that hasn't been recorded yet.
 *
 *  The placeholder is the point. Every slot on this page ships empty and gets filled in later
 *  (see demos.ts), so the empty state has to read as "reserved", never as a broken <video> or a
 *  missing image — which is why it's a styled frame with the demo's own title in it rather than
 *  a grey box. The filename hint underneath is DEV-only: it's a note to whoever is adding the
 *  file, not copy for a visitor.
 *
 *  `ambient` is for the small in-band loops: muted, looping, no chrome, plays itself. Those are
 *  decoration, so they also carry `preload="none"` — four autoplaying loops on one page is a
 *  real bandwidth decision, and none of them are why anyone came.
 *
 *  The hero and gallery slots also play themselves, but they're the content, so they `preload`
 *  and stay interactive. Autoplay only survives if the video is muted — that's a browser rule,
 *  not a taste call — so every slot starts silent.
 *
 *  Pausing is a real `<button>` in the corner, and ONLY that button. The video surface itself is
 *  not a control: it has no click handler, no `cursor-pointer`, and nothing about it invites a
 *  press.
 *
 *  Both halves of that were arrived at the hard way, in opposite directions. The video used to
 *  carry `role="button"` with a click/keydown handler, which overrides the element's own role, so
 *  assistive tech announced a *button* named "MotionBuff in 60 seconds" — no indication it was a
 *  video, and none that activating it would pause anything. It also left the only pause mechanism
 *  invisible, which is the thin end of WCAG 2.2.2: content that moves for more than five seconds
 *  needs a way to stop it, and a way nobody can find is not much of one.
 *
 *  Adding the button fixed that, and the bare click was then kept on as a redundant pointer
 *  affordance. It had to go too. A 16:9 panel is the largest thing on the screen and the least
 *  button-shaped, so the press it catches is almost never a press AT it — a stray click while
 *  reading, a mis-aimed one at the Pause beside it, a tap to scroll on a touchscreen. What the
 *  viewer gets for that is a video that stops for no stated reason, with the thing that stopped it
 *  invisible on any device with a pointer, because these controls only surface on hover. A
 *  mechanism nobody can find and a mechanism everybody trips over are the same bug twice.
 *
 *  So the rule is that the only pixels that do anything are the ones drawn to look like they do.
 *
 *  A caller that has motion of its own to stop can take the button over instead; see `paused`. */
export function VideoSlot({
  demo,
  ambient = false,
  className = '',
  active = true,
  paused,
}: {
  demo: Demo
  ambient?: boolean
  className?: string
  /** Whether this slot is ON SCREEN. False stops the element and takes it out of the paint
   *  entirely; the frame stays exactly where it was, drawn as its own solid backing.
   *
   *  This is a performance control, not a playback one, and it is separate from `paused` because it
   *  is not the viewer's decision — it is the caller saying nobody can see this right now. The hero
   *  deck passes its own viewport visibility, so its three videos stop decoding once the reader has
   *  scrolled past the fold instead of running for the whole visit.
   *
   *  It is NOT for hiding something merely covered up. A caller tempted to pass `false` for content
   *  that is occluded rather than off screen should check what happens on the way in and out of
   *  that state: the hero deck's covered cards are also the ones that fall across the page when
   *  they rotate out, and a video stopped on the frame it was covered on is a still image falling
   *  down the hero. Off screen has no such edge — there is no transition into view that anybody
   *  watches.
   *
   *  Pausing rather than unmounting is what keeps the deck's promise that a card never restarts:
   *  the element keeps its buffer and its `currentTime`, so scrolling back picks up on the frame
   *  it left on.
   *
   *  Resuming is only wired up for CONTROLLED slots (see `paused`). Uncontrolled, this component
   *  has no way to tell a stop it made itself from one the viewer asked for, and guessing wrong
   *  means overriding a viewer's pause. */
  active?: boolean
  /** CONTROLLED mode. Pass it and this slot stops owning its playback: it follows the value, and it
   *  renders no button, because the caller is drawing the one that does. That is for a caller with
   *  motion of its own that has to stop alongside the video — the hero deck's rotation. One visible
   *  Pause has to stop everything moving in the frame, or it isn't the mechanism WCAG 2.2.2 asks
   *  for, and the alternative is a second control beside the first with the same name on it.
   *
   *  Strictly one-way: nothing here ever reports back up. There was a `onPausedChange` companion
   *  for exactly one channel — a click on the video surface, which a controlled caller could not
   *  see — and with that click gone there is nothing left inside this component that can change a
   *  controlled slot's playback, so the callback could only ever have fired never.
   *
   *  Reporting the ELEMENT's state up would be the wrong thing to put in its place, which is why
   *  this direction is the one that was dropped. A backgrounded tab, Low Power Mode and a blocked
   *  autoplay all pause a video without anyone asking, and a caller that treats those as a pause
   *  request stops its own motion for the rest of the session over something the viewer never
   *  did. */
  paused?: boolean
}) {
  const frame = cn('relative aspect-video w-full overflow-hidden rounded-xl', className)
  const videoRef = useRef<HTMLVideoElement>(null)
  // Starts TRUE because it is true: nothing is playing until the element says `play`. Starting it
  // false labels the button "Pause" over a poster still, and where autoplay is refused outright —
  // Safari's per-site Never Auto-Play, iOS Low Power Mode — no event ever arrives to correct it,
  // so the label stays wrong for the life of the page.
  const [selfPaused, setSelfPaused] = useState(true)

  const controlled = paused !== undefined
  const isPaused = paused ?? selfPaused

  // Every reason this element should be stopped, in one boolean, readable from an event listener
  // without re-subscribing it: the viewer's own pause, and the caller saying nobody can see it.
  const stopped = useRef(isPaused || !active)
  useEffect(() => {
    stopped.current = isPaused || !active
  }, [isPaused, active])

  // Push those decisions onto the element. `el.paused` rather than the previous prop value, so this
  // also recovers a video the browser stopped on its own — the caller still thinks it is playing,
  // and it is the only thing that can put it back.
  //
  // The stop half runs in BOTH modes: an uncontrolled slot the caller says is unwatched still has
  // to stop. Only the restart is controlled-only — see `active`.
  useEffect(() => {
    const el = videoRef.current
    if (!el) return
    if (!active || paused) el.pause()
    else if (paused === false && el.paused) void el.play().catch(() => {})
  }, [active, paused])

  // Backgrounding a tab pauses the video, and iOS in particular does not resume it on the way back.
  // Anything the viewer didn't stop gets restarted, so returning to the page doesn't leave a frame
  // frozen on whatever it happened to be showing when they left.
  useEffect(() => {
    const resume = () => {
      const el = videoRef.current
      if (!el || document.hidden || stopped.current || !el.paused) return
      void el.play().catch(() => {})
    }
    document.addEventListener('visibilitychange', resume)
    return () => document.removeEventListener('visibilitychange', resume)
  }, [])

  if (demo.src) {
    // Reads the ELEMENT, not the last state we set, so the button always does the thing the frame
    // in front of the viewer needs — including after a pause nothing here initiated.
    //
    // Only ever wired to this slot's OWN button, which only exists uncontrolled — a controlled
    // caller drives the element through `paused` instead, and never comes through here.
    const toggle = () => {
      const el = videoRef.current
      if (!el) return
      if (el.paused) void el.play().catch(() => {})
      else el.pause()
    }

    const video = (
      <video
        ref={videoRef}
        src={demo.src}
        poster={demo.poster}
        // Off for a slot that starts unwatched, so the browser never spins a decoder up just for
        // the effect above to stop it a frame later. A slot that becomes watched is started by
        // that effect instead.
        autoPlay={active}
        loop
        muted
        playsInline
        preload={ambient ? 'none' : 'metadata'}
        // Track the ELEMENT's state rather than what we last asked for. Autoplay policy, a
        // backgrounded tab and Low Power Mode all stop a video without going through `toggle`,
        // and a control captioned "Pause" sitting over a stopped video is worse than none.
        // (Ignored in controlled mode, where the caller's value is the label — see `paused`.)
        onPlay={() => setSelfPaused(false)}
        onPause={() => setSelfPaused(true)}
        {...(ambient ? { 'aria-hidden': true } : { 'aria-label': demo.title })}
        className={cn(
          ambient
            ? cn(frame, 'border border-white/10 bg-black object-cover')
            : 'size-full object-cover',
          // `visibility`, not `display`: the box keeps its place in layout, so nothing reflows on
          // the way in or out, and the element is never detached from its decoder — but the
          // compositor has no video texture to upload or scale, on top of the decoder having
          // nothing to feed it. Only ever reached with the slot off screen, so the flat
          // `bg-black` it exposes underneath is not something anybody sees.
          !active && 'invisible',
        )}
      />
    )

    // Decoration. No control, because there is nothing here a reader needs to be able to stop
    // that the reduced-motion pass and `preload="none"` don't already deal with.
    if (ambient) return video

    return (
      <div className={cn(frame, 'border border-white/10 bg-black')}>
        {video}
        {/* Always visible, not hover-only: hover doesn't exist on a phone, and a control that
            only appears once you've already touched the thing you were trying to stop isn't a
            mechanism. Absent in controlled mode — the caller draws it, in this same corner, and
            two Pause buttons on one frame is worse than either of them. */}
        {!controlled && (
          <button
            type="button"
            onClick={toggle}
            className={cn(videoControlCls, 'absolute right-3 bottom-3')}
          >
            {isPaused ? (
              <Play className="size-4" aria-hidden />
            ) : (
              <Pause className="size-4" aria-hidden />
            )}
            {/* The name carries the state AND the subject: the gallery and the hero can both be
                on screen, and two controls both called "Pause video" are a coin toss. */}
            <span className="sr-only">
              {isPaused ? 'Play' : 'Pause'} {demo.title}
            </span>
          </button>
        )}
      </div>
    )
  }

  return (
    <div
      className={cn(frame, 'border border-dashed border-white/15 bg-navy-950/60')}
      role="img"
      aria-label={`Demo video placeholder: ${demo.title}`}
    >
      <div
        className="bg-gradient-brand pointer-events-none absolute inset-0 opacity-[0.07]"
        aria-hidden
      />
      <div className="wave-overlay pointer-events-none absolute inset-0 opacity-40" aria-hidden />
      <div className="relative flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
        <span className="grid size-11 place-items-center rounded-full border border-white/10 bg-white/5">
          <Film className="size-5 text-slate-400" aria-hidden />
        </span>
        <p className="text-sm font-medium text-slate-300">{demo.title}</p>
        <p className="text-xs text-slate-500">Demo video coming soon</p>
        {import.meta.env.DEV && (
          <code className="mt-1 rounded-sm bg-white/5 px-2 py-1 font-mono text-3xs text-slate-500">
            public/demos/{demo.id}.mp4
          </code>
        )}
      </div>
    </div>
  )
}

/** How the chrome is painted at each depth in a stack, indexed by distance behind the front frame —
 *  the same index `HeroDemo`'s `DEPTH` uses, so the two tables line up entry for entry.
 *
 *  This exists so a stacked frame can recede without the STACK being made see-through. Fading a
 *  whole card with `opacity` is one declaration and it is the expensive one: an opacity below 1 on
 *  an element with children forces the browser to render that whole subtree — the `<video>`
 *  included — into an offscreen buffer and blend the result, every frame, which also disqualifies
 *  the video from being composited directly. Baking the recession into flat colours instead gets
 *  the same picture out of ordinary opaque painting.
 *
 *  Only the top ~40px of a back frame is ever on screen (the front card covers the rest — see
 *  `DEPTH`), so this is the whole of what these values have to get right. The shadow is dropped at
 *  the bottom of the deck for the same reason: nothing of it is visible, and a large soft shadow is
 *  the one thing on a card that has to be re-rastered when the deck scales it. */
const CHROME = [
  {
    shell: 'border-white/10 bg-navy-850 shadow-2xl shadow-black/50',
    edge: 'border-white/10',
    lights: ['bg-red-400/80', 'bg-amber-400/80', 'bg-emerald-400/80'],
    label: 'text-slate-400',
  },
  {
    shell: 'border-white/10 bg-navy-900 shadow-xl shadow-black/40',
    edge: 'border-white/10',
    lights: ['bg-slate-700', 'bg-slate-700', 'bg-slate-700'],
    label: 'text-slate-600',
  },
  {
    shell: 'border-white/5 bg-navy-950',
    edge: 'border-white/5',
    lights: ['bg-slate-800', 'bg-slate-800', 'bg-slate-800'],
    label: 'text-slate-700',
  },
]

/** The faux-browser chrome the hero demo sits in — traffic lights and a title bar. Salvaged from
 *  the old MockupPreview, which was the one part of that decorative card worth keeping once it had
 *  real content to frame.
 *
 *  The brand glow that used to be drawn HERE now belongs to the caller. This frame is stacked three
 *  deep in the hero deck, so a glow per frame meant three large `blur-3xl` layers overlapping — and
 *  every one of them re-rasterised on the deck's transform, six seconds apart, on a machine that
 *  can barely afford one. HeroDemo draws a single static glow behind the whole stack instead. */
export function BrowserFrame({
  label,
  children,
  className = '',
  depth = 0,
  icon: Icon = Play,
}: {
  label: string
  children: React.ReactNode
  className?: string
  /** The glyph before `label`. Defaults to a play triangle, which is what a frame gets when nobody
   *  has said what is inside it; a caller that knows should say — see `Demo.icon`. */
  icon?: LucideIcon
  /** Distance behind the front frame in a stack. Picks a set of flat colours out of `CHROME`
   *  rather than a transparency, so a receded frame is still an opaque one. Deeper than the table
   *  goes gets the last entry — the same clamp `HeroDemo` applies to the positions. */
  depth?: number
}) {
  const chrome = CHROME[Math.min(depth, CHROME.length - 1)]
  return (
    <div className={cn('relative', className)}>
      <div className={cn('relative overflow-hidden rounded-2xl border', chrome.shell)}>
        <div className={cn('flex items-center gap-2 border-b px-4 py-3', chrome.edge)}>
          {/* `shrink-0` on the lights and `min-w-0` + `truncate` on the label: the hero deck's
              labels are document names, long enough to wrap the bar to two rows on a phone —
              which changes the chrome's height, and the frame is sized against a fixed 4.25rem
              allowance for it. Truncating keeps the bar one row tall at every width. */}
          {chrome.lights.map((light, i) => (
            <span key={i} className={cn('size-3 shrink-0 rounded-full', light)} />
          ))}
          <div className={cn('ml-3 flex min-w-0 items-center gap-2 text-xs', chrome.label)}>
            {/* Decorative: it restates the label it sits beside, and that label is already the
                frame's name. Announcing both would read the tab twice. */}
            <Icon className="size-3.5 shrink-0" aria-hidden />
            <span className="truncate">{label}</span>
          </div>
        </div>
        <div className="p-2 sm:p-3">{children}</div>
      </div>
    </div>
  )
}
