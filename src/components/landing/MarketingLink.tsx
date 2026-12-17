import { type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { jumpTo, type MarketingTarget } from './marketing-links'

/**
 * One nav link, in the marketing header or the footer.
 *
 * It exists because that header and footer now render on the content pages as well as on `/`, and
 * there an anchor like `#pricing` names nothing in the document: `jumpTo` would query for a band
 * that isn't present and silently do nothing, leaving half the nav dead on every article. Off the
 * landing page the anchors become links to `/#pricing`, which navigates home and lands on the
 * section.
 *
 * Shared rather than written twice because the header and the footer had the same `jump` helper
 * copied between them already — and this branch would have turned two copies of three harmless
 * lines into two copies of something with a real failure mode.
 */
export function MarketingLink({
  item,
  className,
  onClick,
  children,
  label,
}: {
  item: MarketingTarget
  className?: string
  /** Runs after the link's own behaviour, on every one of the three shapes below. `MobileNav`
   *  needs it to close the sheet — and a same-page anchor jump changes no path, so an effect on
   *  the location would never fire for it. */
  onClick?: () => void
  /** What sits inside the link, when that isn't the label. The header's brand slot and the mobile
   *  sheet's home row are the callers: they want this component's landing/off-landing branch and
   *  their own child. `item.label` is the default when this is absent. */
  children?: ReactNode
  /**
   * The accessible name, for children that carry none.
   *
   * NOT derived from `item.label` automatically, though it used to look like it was — the doc on
   * `children` claimed the label "is what the accessible name falls back to" and nothing in the
   * code did that, so the header's mark-only home link (its child is `<Mark />`, a decorative
   * `alt=""` image with no text) computed an EMPTY name: a screen reader announced a bare "link"
   * and Tab
   * landed on an unlabelled control.
   *
   * Explicit rather than automatic because the other children-caller has the opposite problem.
   * `MobileNav`'s row renders the word "Home" against `HOME`, whose label is "MotionBuff"; naming
   * it from the target would give it an accessible name that does not contain its visible one,
   * which is WCAG 2.5.3 broken in the other direction. A caller whose children are text needs
   * nothing here; a caller whose children are a picture passes the name.
   */
  label?: string
}) {
  const onLanding = useLocation().pathname === '/'
  const content = children ?? item.label

  if (item.to)
    return (
      <Link to={item.to} className={className} onClick={onClick} aria-label={label}>
        {content}
      </Link>
    )

  const href = item.href ?? '#top'

  if (!onLanding)
    return (
      <Link to={`/${href}`} className={className} onClick={onClick} aria-label={label}>
        {content}
      </Link>
    )

  return (
    <a
      href={href}
      onClick={(event) => {
        jumpTo(href)(event)
        onClick?.()
      }}
      className={className}
      aria-label={label}
    >
      {content}
    </a>
  )
}
