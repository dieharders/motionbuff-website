/** Outbound destinations the marketing page sends people to.
 *
 *  Here rather than inline at the call sites because more than one CTA points at the same
 *  place — the hero's "Book now" and pricing's "Book a demo" are the same meeting, and a
 *  rescheduled calendar shouldn't have to be found twice. */

// Microsoft Bookings "book with me" page for the openbrew.ai calendar. `anonymous` lets a
// visitor book without signing in, which is the whole point of a landing-page CTA.
export const BOOKING_URL =
  'https://outlook.office.com/bookwithme/user/b4d366c2632b473bbe75780b3c7c7d67@openbrew.ai/meetingtype/qRhE-JQXvEqmmUDmnQX8EA2?anonymous&ismsaljsauthenabled&ep=mLinkFromTile'

/** Checkout for the paid plan. Reached from the pricing band's "Buy early access" AND from
 *  inside the app, where a locked option offers it — the second is the only place someone
 *  meets the paywall while actually trying to use the thing, so both must point at one page. */
export const UPGRADE_URL = 'https://www.openbrew.ai/buy'
