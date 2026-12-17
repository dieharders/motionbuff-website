import { extendTailwindMerge, type ClassNameValue } from 'tailwind-merge'

/** tailwind-merge groups a class by parsing its name, so it only knows the utilities Tailwind
 *  itself ships. Ours from index.css have to be declared. The gradients and the wave backdrop all
 *  set `background-image`, so they join the `bg-image` group: they displace `bg-linear-*` and are
 *  displaced by it, and coexist with a background colour the way the CSS actually does. The
 *  dangerous ones are `bg-gradient-*`: they MATCH the stock `bg-*` prefix, so left unregistered
 *  they'd be filed as a background colour and a later `bg-white/5` would silently delete the
 *  primary Button's fill. `text-gradient` sets `color: transparent`, so it trades with text colours.
 *
 *  `bg-accent` / `text-accent` need nothing here: they are stock colour utilities generated
 *  from the `--color-accent` theme token, so tailwind-merge already files them correctly. */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'bg-image': ['bg-gradient-brand', 'bg-gradient-cta', 'wave-overlay', 'wave-column', 'radial-glow'],
      'text-color': ['text-gradient'],
    },
  },
})

/** Join Tailwind classes so that a LATER one beats an earlier one on the same CSS property.
 *
 *  Plain template concatenation does not do that, which is the trap this exists to close.
 *  Two utilities for one property are two single-class rules of equal specificity, so the
 *  winner is decided by their order in the generated stylesheet — never by their order in the
 *  `class` attribute. Tailwind emits a property's utilities in ascending numeric order, so
 *  `.px-2` is written before `.px-4` and `px-4` wins wherever both are present. That is how
 *  `<Button className="px-2">` used to be a silent no-op against the size's own `px-4`: the
 *  override was in the attribute, just never in the cascade. `py-2` over a base `py-1` DID
 *  work, purely because 2 sorts after 1 — the same code, right by accident.
 *
 *  Responsive overrides were never affected: every variant is emitted after every base
 *  utility, so `sm:px-2.5` over a base `p-1.5` has always resolved the way it reads. Only
 *  same-variant collisions were broken, which is what made this so quiet — the pattern
 *  looks fine until someone overrides a utility at the breakpoint it was set at.
 *
 *  Use this in any component that accepts a `className` and merges it into its own classes.
 *  Note that it merges by PROPERTY GROUP, not by exact class: `py-*` displaces a `pt-*`
 *  before it, since the shorthand covers the longhand.
 *
 *  Adding a custom utility to index.css means adding it to `classGroups` above — anything
 *  sharing a prefix with a stock utility is grouped by guess until it does. */
export function cn(...classes: ClassNameValue[]): string {
  return twMerge(...classes)
}
