import { useCallback, useEffect, useRef, useState, type HTMLAttributes } from 'react'
import { ChevronRight, Pause, Play } from 'lucide-react'
import { BrowserFrame, VideoSlot, videoControlCls } from './VideoSlot'
import { HERO_DEMOS } from './demos'
import { prefersReducedMotion, revealCls, useInView } from '../../hooks/useReveal'
import { cn } from '../../lib/cn'

const HOLD = 6000 // ms a card sits at the front, playing, before it is dropped off the deck
const DROP = 720 // ms the front card takes to fall away — and the deck to close up behind it
const FADE = 200 // ms the falling card takes to vanish, once it has fallen far enough to read
const FADE_AT = 320 // ms of the fall that happen at FULL opacity before that
const RETURN = 220 // ms the fallen card takes to get back to the bottom of the deck, unseen

/** A slot a card can occupy: where it sits, how solid it is, and how it moves to get there. The
 *  easing belongs here rather than in one shared string because the exit is a FALL and the rest of
 *  the deck is not — a card released off the front should accelerate, and a card sliding forward to
 *  take its place should decelerate. One curve for both makes the drop look floated.
 *
 *  The transform is held in PIECES rather than as a finished string because two things have a say
 *  in the rotation — the slot, and the card's own lean (see `TILT`) — and they add. */
type Slot = {
  lift: string
  rotate: number
  scale: number
  opacity: number
  zIndex: number
  transition: string
}

/** A slot's transform, with the occupying card's own lean folded into the rotation.
 *
 *  All three functions are always named, even where they are identity. A transition between two
 *  `transform` values only interpolates when the function LISTS match — emit `rotate` only when a
 *  card happens to be leaning and the browser falls back to matrix interpolation, which takes a
 *  different path through the rotation and makes the drop's tilt snap rather than turn. Building
 *  every transform through here is what makes that impossible to get wrong one slot at a time. */
const transformOf = (slot: Slot, tilt: number) =>
  `translateY(${slot.lift}) rotate(${slot.rotate + tilt}deg) scale(${slot.scale})`

/** The angle a demo lands at WHEN IT REACHES THE FRONT, by its index in `HERO_DEMOS`. Signs
 *  alternate down the list, so the deck rarely throws the same lean twice running.
 *
 *  ONLY THE FRONT CARD LEANS. The stack behind it stays square, and that is what makes the whole
 *  thing work rather than a compromise on the way to something better. The two back cards exist to
 *  be READ — they clear the card in front by about half a title bar (see `DEPTH`), which is a very
 *  small budget, and tilting them spends it instantly: a lean of a few degrees moves the label end
 *  of a bar further than the entire reveal, so one card's name rides high and the next one's tucks
 *  in behind the card in front. Leaving them square keeps the three bars an even, legible stagger,
 *  and spends the lean where there is room for it — on the card with nothing in front of it.
 *
 *  It also sidesteps a parity problem that has no solution. Three cards rotate through each other,
 *  so over a full cycle every PAIR of demos is adjacent at some point — (0,1), (1,2), (2,0) — and
 *  demanding opposite leans on all three is demanding a two-colouring of an odd cycle, which does
 *  not exist. Any three fixed angles show two neighbours leaning together one rotation in three.
 *  With only the front card leaning there are no neighbours to clash, and the alternation that is
 *  left is between one front card and the next. That is still an odd cycle, so the third handover
 *  of each lap repeats a direction; it is a far quieter tell than two cards visibly parallel.
 *
 *  THE ANGLE IS THE CARD'S AND IS NEVER RECOMPUTED — not on a respawn, not on a lap. A demo takes
 *  the same lean every time it comes round, so the deck a visitor sees after a minute is the deck
 *  they arrived at, and the only rotation on screen is a card turning into its own angle as it
 *  arrives, plus the drop's own turn (see `DROPPED`) on the way out.
 *
 *  3° was walked DOWN to, not guessed. Rotation is about the card's centre, so on a ~900px frame
 *  every degree throws a corner ~8px: 15° tore the stack apart, and 6° was still enough to lift the
 *  front card's edge over the back labels. At 3° the front card's top edge moves ~18px where those
 *  labels sit, against their ~17px of clearance — so this is the ceiling for the current stagger,
 *  and going higher means growing `DEPTH`'s lift, which comes out of the gap above the deck. */
const TILT = [-3, 3, -3]

const EASE_OUT = 'cubic-bezier(0.22,1,0.36,1)' // arriving: quick, then settles
const EASE_FALL = 'cubic-bezier(0.36,0,0.9,0.35)' // leaving: slow, then gone — gravity
const SETTLE = `transform ${DROP}ms ${EASE_OUT}, opacity ${DROP}ms ease-out`

/** Where a card sits at each depth. The index is its distance behind the front card, so `DEPTH[0]`
 *  is the card being watched. Back cards ride UP and narrow, so what peeks above the front card is
 *  the top edge of its own chrome — the physical read of a stack of windows, and the reason each
 *  card's title bar is what identifies it.
 *
 *  The lift bleeds into the `mt-20` gap Hero leaves above this, so the deck costs the front card no
 *  height: it is exactly as large as the single frame that used to be here. That gap is the whole
 *  budget — a card lifted further than it overlaps the buttons above — and it is what caps the
 *  stagger below at three cards' worth.
 *
 *  HOW FAR EACH CARD RIDES UP is worth the arithmetic, because the obvious reading of these numbers
 *  is wrong. `scale` is about the card's CENTRE, so shrinking one also pushes its top edge back
 *  DOWN by half the height it lost — `H(1-s)/2`, against a frame height `H` that is fluid. The
 *  translate is fighting that, not just clearing the card in front, and what a bar actually shows
 *  is the difference between the two:
 *
 *      exposed = -t(d) - H(1-s(d))/2
 *
 *  At the original `-1.6rem` / `-2.9rem`, with `H` around 520-570px, that came to roughly 13px and
 *  8px of a 41px title bar. The bars were on screen and neither could be read — the deck looked
 *  like one frame with a couple of hairlines above it rather than a stack of three named windows.
 *
 *  Stepping BOTH the translate and the scale by a constant is what makes the three expose EVENLY,
 *  and it falls out of the same expression: each step adds a fixed 30.4px of translate and a fixed
 *  `H*0.025` of scale-centring, so consecutive gaps are both `30.4 - 0.025H` whatever the viewport
 *  does. That lands at 16-19px — deliberately about HALF a bar, not a whole one.
 *
 *  Half is the target rather than an accident of fitting. A fully cleared bar spaces the deck out
 *  until it stops reading as a stack: three separated strips, no longer one thing seen edge-on. At
 *  half, the name is still legible — it is the first line of a left-aligned label, and the glyphs
 *  are all above the cut — while the cards stay visibly collapsed into each other. Two thirds of
 *  the lift also goes back to the gap above, which is where the room for the buttons comes from.
 *
 *  Every card at rest is FULLY OPAQUE, back ones included. The recession they used to get from a
 *  0.55 / 0.28 `opacity` here is drawn instead in flat colour by `BrowserFrame`'s own depth table,
 *  which has the same picture and none of the cost: an opacity below 1 on a card makes the browser
 *  render that card — its `<video>` and its shadow with it — into an offscreen buffer and blend the
 *  whole thing, for as long as it sits there, and takes the video off the compositor's direct path
 *  on the way. Only the exit still animates opacity, and only while it is in flight.
 *
 *  `rotate` is 0 at every resting depth: the deck itself does not turn a card, it only lifts and
 *  narrows it. The lean a card has is its own, and `transformOf` adds it — see `TILT`. */
const DEPTH: Slot[] = [
  { lift: '0', rotate: 0, scale: 1, opacity: 1, zIndex: 30, transition: SETTLE },
  {
    // -1.9rem, not the -1.5rem that "half of -3rem" suggests: half the GAP is the goal, and the
    // scale-centring term above is subtracted from the translate rather than scaled with it, so
    // halving the translate would have taken the gap down to about a third.
    lift: '-1.9rem',
    rotate: 0,
    scale: 0.95,
    opacity: 1,
    zIndex: 20,
    transition: SETTLE,
  },
  { lift: '-3.8rem', rotate: 0, scale: 0.9, opacity: 1, zIndex: 10, transition: SETTLE },
]
const BOTTOM = DEPTH.length - 1

/** The exit: the card is let go of and falls off the front of the deck — down, tilting, and very
 *  slightly toward the viewer, which is what a card does when a thumb stops holding it.
 *
 *  The fade is DELAYED, not merely short. A card that starts dissolving the instant it is released
 *  never reads as falling — it reads as fading, with a bit of drift. So it holds full opacity for
 *  `FADE_AT`, which under this easing is far enough down to have visibly cleared the deck, and only
 *  then goes in `FADE`. Quick, at the end, is what sells the drop.
 *
 *  There is a ceiling on how long that can be held. `h-svh` plus `overflow-hidden` on the hero
 *  section leaves almost no slack under the frame on a full-height window, so the last stretch of
 *  this fall happens outside the section. The numbers are set so the card is at zero a little
 *  before it reaches that edge, rather than being sheared off against a hard clip line.
 *
 *  The 20° is the fall's OWN turn, and `transformOf` ADDS it to whatever the card was already
 *  leaning at rather than replacing it — so every card tumbles through the same arc, out of its
 *  own resting angle and back to it on the way round. */
const DROPPED: Slot = {
  lift: '64rem',
  rotate: 20,
  scale: 1.25,
  opacity: 0,
  zIndex: 40,
  transition: `transform ${DROP}ms ${EASE_FALL}, opacity ${FADE}ms ease-in ${FADE_AT}ms`,
}

/** The leg nobody sees: the fallen card's own resting slot, but still invisible. Getting back there
 *  is a jump straight through the middle of the stack, so the move is made WHILE the card is at
 *  opacity 0 — held there by this — with the transform animating the whole way.
 *
 *  That is what keeps this honest. The usual way to hide a teleport is `transition: none` for one
 *  frame and back on the next, which in React means a double-`requestAnimationFrame` and a visible
 *  flash any time the timing slips. Animating an invisible card has no frame to get wrong: opacity
 *  is 0 at both ends, so there is nothing on screen to catch out. The card reappears only once this
 *  lands and the card's ordinary slot — the same position, so nothing moves — fades it back in.
 *
 *  It is derived from that resting slot rather than hard-coded to `DEPTH[BOTTOM]` so the two agree
 *  by construction: with only two demos in the list the bottom of the deck is `DEPTH[1]`, and a
 *  constant would land the card a slot too deep and then visibly slide it forward. */
const returning = (rest: Slot): Slot => ({
  ...rest,
  opacity: 0,
  transition: `transform ${RETURN}ms ease-in-out, opacity 0ms`,
})

/** What every card that isn't the one being watched gets.
 *
 *  `aria-hidden` keeps the deck to ONE announced video: all three carry a real, playing, labelled
 *  `<video>`, and three slots introducing themselves is three copies of the same pitch. `inert`
 *  backs it up for the pointer, so the 20px of a back card that is on screen can't take a press or
 *  a text selection meant for the card in front of it.
 *
 *  Neither can strand a keyboard user, because the cards hold nothing focusable: the deck's
 *  controls are drawn once, below, outside the wrappers this goes on. That is the point of putting
 *  them there. Making an element inert BLURS anything focused inside it, so a Pause button in the
 *  card would have thrown focus back to `<body>` every six seconds, on the rotation's own clock.
 *
 *  It goes through a cast because @types/react 18 predates the attribute; React passes unknown
 *  string-valued attributes straight through to the DOM, where every browser we target honours it. */
const HIDDEN = { inert: '', 'aria-hidden': true } as unknown as HTMLAttributes<HTMLDivElement>

/** Which card is on its way out, and how far along. `drop` is the visible fall; `return` is the
 *  invisible trip back to the bottom of the deck. Null between cycles. */
type Exit = { card: number; stage: 'drop' | 'return' }

/** The hero's demo deck: three frames stacked, thumbed through on a loop. Fill them in demos.ts.
 *
 *  All three videos are mounted and playing the whole time, and a card keeps its position in its
 *  own reel as it moves through the deck — it is never remounted, so nothing restarts when a card
 *  comes back to the front. Three decoding videos is a real cost, but they are the content here,
 *  and the alternative (a poster still on the back cards) buys it back by cutting each reel to its
 *  own first six seconds, forever.
 *
 *  The ROTATION stops in three cases, all the same rule — never animate at somebody. Off screen
 *  (`inView`), because six seconds is long enough to scroll well past this and a timer driving
 *  React re-renders behind you is a battery cost with nothing on screen to show for it. Under
 *  reduced motion, where the deck renders as a static stack. And when the viewer presses Pause.
 *
 *  That Pause, and the Next beside it, are the deck's OWN — one pair, drawn here rather than three
 *  pairs drawn one per card, and the reason the cards themselves hold nothing focusable (see
 *  HIDDEN). Pause is the deck's state, not a reading of whether the front video happens to be
 *  playing: a video can stop for reasons the viewer had no part in — a refused autoplay, a
 *  backgrounded tab — and a deck that took those for a pause request would either rotate on with
 *  nothing able to stop it, or freeze for the rest of the session. It is the one mechanism WCAG
 *  2.2.2 asks for, so it has to work in cases where nothing is playing at all.
 *
 *  Next is what makes the other two cards REACHABLE. Auto-rotation is the only thing that brings a
 *  card forward, and under reduced motion there isn't any — without a manual advance, two of the
 *  three demos would be inert, aria-hidden and 95% covered for the whole visit, downloaded and
 *  never watchable. */
export function HeroDemo() {
  const { ref, inView, seen, reported } = useInView<HTMLDivElement>()
  const [reduced] = useState(prefersReducedMotion)
  const [front, setFront] = useState(0)
  const [exit, setExit] = useState<Exit | null>(null)
  const [paused, setPaused] = useState(false)

  const n = HERO_DEMOS.length
  // A one-demo deck has nothing to rotate TO. Worth stating rather than leaving to the arithmetic:
  // `(f + 1) % 1` is 0, so the state never changes, React bails out of the re-render, and the
  // effect below — keyed on `front` — is never re-run to schedule the next tick. The deck would
  // drop its only card, bring it back, and then sit dead.
  const rotatable = n > 1
  const running = rotatable && inView && !reduced && !paused

  // Whether the deck is worth decoding video for. `inView` once the observer has reported, and
  // optimistically TRUE before it ever has — which is the state the prerendered HTML is generated
  // in, and the state the client mounts in for the frame before the observer's first callback
  // lands. Without that optimistic half, the front card's `autoPlay` would be absent from the
  // shipped markup and the hero video could not start until hydration.
  //
  // It is `reported`, NOT `seen`, and the difference is the whole point of the flag: `seen` latches
  // only when the element is VISIBLE, so a hero that is off screen at mount — a back-button POP
  // with the scroll position restored, a cold load of `/#pricing` — never latches it, and reading
  // "nobody has told us yet" off `seen` would leave all three videos autoplaying and decoding for
  // the entire session inside a container `revealCls` is still holding at opacity 0. Invisible AND
  // expensive, which is exactly the cost `active` exists to cut. `reported` latches on the first
  // callback whatever it says, so the unknown state ends the moment the answer arrives.
  const onScreen = inView || !reported

  // Whether a card is mid-exit, as a REF rather than read off `exit` directly. `advance` must not
  // depend on that state: the rotation effect below is keyed on `advance`, so a new identity part
  // way through a cycle would restart the six-second timer and the deck would visibly slow down
  // every time a card finished its trip back. A ref never changes identity.
  const exiting = useRef(false)
  useEffect(() => {
    exiting.current = exit !== null
  }, [exit])

  // Shared by the timer and the Next button, so a manual advance is the same move as an automatic
  // one and can't drift from it. Under reduced motion the choreography is skipped outright rather
  // than left to the global 0.01ms transition guard: with it, the card would still spend the drop
  // and return legs at opacity 0, blinking out for a second on a press meant to be instant.
  //
  // Dropped while an exit is already in flight. The timer can't collide — HOLD is far longer than
  // the trip — but a viewer leaning on Next can, and starting a second exit hands the first card
  // back its resting slot mid-fall, so it sails back UP into the deck from below the frame.
  const advance = useCallback(() => {
    if (!rotatable || exiting.current) return
    if (!reduced) {
      exiting.current = true
      setExit({ card: front, stage: 'drop' })
    }
    setFront((f) => (f + 1) % n)
  }, [front, n, reduced, rotatable])

  useEffect(() => {
    if (!running) return
    const t = window.setTimeout(advance, HOLD)
    return () => window.clearTimeout(t)
  }, [running, advance])

  // Deliberately NOT gated on `running`: a card halfway through its fall when the viewer hits pause
  // or scrolls away still has to land, or it is stranded below the frame for as long as the deck
  // stays stopped. This lets the exit in flight finish; the next one never starts.
  useEffect(() => {
    if (!exit) return
    const t = window.setTimeout(
      () => setExit(exit.stage === 'drop' ? { ...exit, stage: 'return' } : null),
      exit.stage === 'drop' ? DROP : RETURN,
    )
    return () => window.clearTimeout(t)
  }, [exit])

  return (
    // #demos lives here rather
    // than on a section of its own, and scrollIntoView top-aligns it, so without the scroll margin
    // the fixed 64px header lands on top of the frame's chrome.
    // The slot keeps VideoSlot's own `aspect-video w-full` — nothing here overrides it, so 16:9 is
    // enforced by construction and the frame's height is always a pure function of its width.
    // Fitting is done by capping that WIDTH against both axes at once, which is what the two
    // earlier attempts got wrong: sizing by height and clamping with `max-w-full` leaves the
    // height definite, so the clamp breaks the ratio and `object-cover` crops the video.
    //
    // `container-type: size` makes this box a query container, so `cqw`/`cqh` below are its own
    // width and height — the leftover space the hero handed us. The frame is then the narrower of:
    //   100cqw                        — all the width there is
    //   (100cqh - 4.25rem) * 16/9     — the width whose 16:9 body fits the height that's left
    // 4.25rem is the chrome the video does NOT get: the title bar (~41px) plus the content
    // padding (~24px). Rounded UP, so the frame lands a hair small rather than overflowing.
    <div
      id="demos"
      ref={ref}
      className={`@container-size mx-auto flex size-full max-w-4xl scroll-mt-24 items-start justify-center ${revealCls(seen)}`}
    >
      {/* The deck is a one-cell grid with every card in it, so the stack is as tall as one frame and
          the sizing above stays a single decision. The transforms below are what separate them, and
          a transform is not layout — nothing here reflows when a card moves. Grid items honour
          `z-index` without being positioned, which is what lets the stacking order be part of the
          slot rather than a second mechanism. */}
      <div className="group relative grid w-[min(100cqw,calc((100cqh-4.25rem)*16/9))]">
        <div
          className="bg-gradient-brand pointer-events-none absolute -inset-x-8 -top-8 bottom-4 opacity-35 blur-3xl"
          aria-hidden
        />
        {HERO_DEMOS.map((demo, i) => {
          // Where this card belongs right now, and how deep it is drawn. A demo deeper than the
          // deck has slots for — a fourth entry in demos.ts, say — parks on the bottom card rather
          // than reading off the end.
          const depth = Math.min((i - front + n) % n, BOTTOM)
          const rest = DEPTH[depth]
          const dropping = exit?.card === i && exit.stage === 'drop'
          const slot = exit?.card === i ? (dropping ? DROPPED : returning(rest)) : rest

          // The lean, and the two moments a card is entitled to one: while it is the card being
          // watched, and while it is FALLING, because a card is only ever falling straight out of
          // the front and unwinding at the top of the drop would read as a flinch.
          //
          // The return leg is deliberately excluded. That is the invisible leg — the card is held
          // at opacity 0 for the whole of it (see `returning`) — so straightening happens there for
          // free, and the card is square again by the time it fades back in at the bottom of the
          // deck. Getting this wrong is not subtle: leave the lean on and the card unwinds to
          // square in full view, at the back, a beat after it reappears.
          const leaning = i === front || dropping

          // The chrome the card is PAINTED in, which is not the same question as where it sits.
          // `advance` bumps `front` in the same batch as it sets the exit, so by the next render
          // the falling card is already at the arithmetic's bottom depth — and `CHROME` would draw
          // it as a card nobody can see: dimmer body, grey traffic lights, a near-unreadable label,
          // no shadow. It is at full opacity for `FADE_AT` of that fall, in clear view, at the top
          // of the stack, and colours are not in `DROPPED`'s transition list — so the front card
          // would visibly pop dim and lose its shadow the instant it was let go of. `CHROME`'s own
          // reasoning ("only the top ~40px of a back frame is ever on screen") is exactly what does
          // not hold for this card. It keeps the front card's chrome for the whole drop, and takes
          // its place at the back on the return leg, where it is invisible — the same distinction
          // `leaning` makes, for the same reason.
          const chrome = dropping ? 0 : depth
          return (
            <div
              key={demo.id}
              className={cn('col-start-1 row-start-1', i === front ? '' : 'pointer-events-none')}
              // Reduced motion needs nothing here: index.css already pins every transition to
              // 0.01ms with !important, so these become instant repositions rather than moves —
              // and the deck is not rotating in that mode anyway.
              //
              // The angle is read off the CARD's index, never the depth, which is the whole of what
              // makes it fixed: a demo is handed the same lean on every pass, so a card that has
              // dropped and come back round arrives at exactly the angle it left with, and the deck
              // a visitor sees after a minute is the deck they saw on arrival.
              style={{
                transform: transformOf(slot, leaning ? TILT[i % TILT.length] : 0),
                opacity: slot.opacity,
                zIndex: slot.zIndex,
                transition: slot.transition,
              }}
              {...(i === front ? null : HIDDEN)}
            >
              <BrowserFrame label={demo.tab} depth={chrome} icon={demo.icon}>
                {/* Controlled, so all three stop together and none of them draws a button. Pause
                    has to mean "nothing in this frame is moving", and a card two deep still
                    decoding is still costing a battery.

                    `active` is the deck's OWN stop, and it is deliberately the same for all three
                    cards rather than one per depth. Gating it on being the front card looks like
                    the obvious saving — the two behind are covered edge to edge, so their decoded
                    frames are painted over — but the card that is on its way OUT is not behind
                    anything: it spends the whole drop in clear view, falling across the hero, and
                    stopping it the instant it stopped being front is a black rectangle tumbling
                    down the page. Keeping the whole deck on one switch is what makes that
                    impossible to reintroduce a depth at a time. What it still buys is the case
                    with nothing on screen at all: three videos used to decode for the entire
                    visit, however far down the page the reader had scrolled. */}
                <VideoSlot demo={demo} className="rounded-lg" active={onScreen} paused={paused} />
              </BrowserFrame>
            </div>
          )
        })}

        {/* The deck's controls. A SIBLING of the cards, never a child of one: a card is inert two
            thirds of the time and moves every six seconds, and neither is survivable for something
            holding focus. The offsets land them exactly where VideoSlot's own button sits — its
            `right-3 bottom-3` plus the frame's `p-2 sm:p-3` — so hoisting them out of the frame
            costs nothing visually. `z-50` clears the falling card's 40.

            They stay out of the shot until the pointer is on the deck, but ONLY where there is a
            pointer to put there. The hide is written as its own `@media (hover: hover)` because
            that is the exact query Tailwind already wraps `group-hover` in — one condition governs
            both, so there is no device that can hide these without being able to reveal them, which
            is the failure mode of hiding on a width breakpoint instead. A phone matches neither and
            keeps them on screen permanently, as it must: hover isn't a gesture there, and a Pause
            you have to touch the video to find is not a mechanism (see VideoSlot).

            The keyboard reveal is the same idea and is not media-gated — tabbing to a control
            nobody can see is the other way to fail this — but it asks for `:focus-VISIBLE`, not
            `:focus-within`. Clicking a button focuses it, so `focus-within` stayed true after the
            press and pinned these on screen: the pointer left the deck, hover ended, and the
            controls sat there lit until something else took focus. Advancing the deck with Next is
            exactly the gesture that triggers it, so it was the common case, not an edge one.
            `:focus-visible` is the distinction that was wanted all along — browsers set it for a
            keyboard, and deliberately not for a mouse press on a button — so this now reveals for
            the reader who cannot see the pointer cue and stays quiet for the one who can. Written
            as `group-has-focus-visible` because the focus lands on a CHILD button — there is no
            `group-focus-visible-within`, and `:has()` is what stands in for it.

            While PAUSED the hide is dropped outright rather than fought with a competing opacity,
            so the resume control and the deck's one state indicator can't be hidden behind the
            gesture that would restart the very motion the viewer just stopped. */}
        <div
          className={cn(
            'absolute right-5 bottom-5 z-50 flex items-center gap-2 transition-opacity duration-200 sm:right-6 sm:bottom-6',
            !paused &&
            // Source order is the linter's, not the cascade's. Both reveals outrank the hide either
            // way: each compiles to its own class plus `:is(:where(.group):<state> *)`, and while
            // `:where()` contributes nothing, `:hover` and `:has(:focus-visible)` each add a
            // pseudo-class — so both land at (0,2,0) against the bare `opacity-0`'s (0,1,0).
            'group-hover:opacity-100 group-has-focus-visible:opacity-100 [@media(hover:hover)]:opacity-0',
          )}
        >
          {rotatable && (
            <button type="button" onClick={advance} className={videoControlCls}>
              <ChevronRight className="size-4" aria-hidden />
              {/* Names the destination, not the gesture: the deck announces one video at a time,
                  so "Next" alone gives no clue what is about to replace it. */}
              <span className="sr-only">Show {HERO_DEMOS[(front + 1) % n].title}</span>
            </button>
          )}
          <button type="button" onClick={() => setPaused((p) => !p)} className={videoControlCls}>
            {paused ? (
              <Play className="size-4" aria-hidden />
            ) : (
              <Pause className="size-4" aria-hidden />
            )}
            {/* Subject as well as state — the gallery's controls have the same two verbs on them,
                and the two can be on screen together. */}
            <span className="sr-only">{paused ? 'Play' : 'Pause'} the hero demos</span>
          </button>
        </div>
      </div>
    </div>
  )
}
