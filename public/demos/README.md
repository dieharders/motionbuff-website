# Landing-page demo videos

Drop `.mp4` files here, then point at them from
[`src/components/landing/demos.ts`](../../src/components/landing/demos.ts).

| Slot            | Suggested filename  | Where it appears                    |
| --------------- | ------------------- | ----------------------------------- |
| `hero`          | `hero.mp4`          | Hero deck, card 1 (under the headline) |
| `hero-b2b`      | `hero-b2b.mp4`      | Hero deck, card 2                   |
| `hero-research` | `hero-research.mp4` | Hero deck, card 3                   |
| `outreach`      | `outreach.mp4`      | Demo gallery, "Outreach" tab        |
| `proposal`      | `proposal.mp4`      | Demo gallery, "Proposal" tab        |
| `reporting`     | `reporting.mp4`     | Demo gallery, "Reporting" tab       |
| `internal`      | `internal.mp4`      | Demo gallery, "Internal comms" tab  |

The founder-story band takes no video — it renders a submission timeline
([`FounderStoryGraphic.tsx`](../../src/components/landing/FounderStoryGraphic.tsx)) instead.

Files in `public/` are served verbatim at `/` and are **not** hashed or bundled, so a video can
be replaced without a rebuild — set `src: '/demos/hero.mp4'` and it resolves at runtime.

A poster still (`poster: '/demos/hero.webp'`) is optional but worth adding: without one the
browser shows a black frame until the first keyframe decodes.

**The three hero cards want one.** All three play at once, under the headline, so their posters are
what the top of the page shows until the first frames decode. Pull one from the first fully-settled
frame of the title card, never frame 0 — these reels open on an empty card and fade the title in:

```sh
ffmpeg -ss 3.0 -i hero-b2b.mp4 -frames:v 1 -vf scale=1280:-1 -c:v libwebp -quality 72 hero-b2b.webp
```

Keep the hero three small. They are three simultaneous decodes and three downloads on the landing
page's critical path; ~500 KB each is the budget the current set sticks to.

Any slot left without a `src` renders a labelled placeholder frame, so the page looks finished
with none of these files present.
