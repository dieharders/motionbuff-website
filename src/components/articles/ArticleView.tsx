import { type Article } from '../../lib/articles'
import { Container } from '../layout/Container'
import { Footer } from '../landing/Footer'
import { LandingHeader } from '../landing/LandingHeader'
import { ArticleBody, ArticleHero, InlineMarkdown } from './ArticleBody'
import { ContentCta } from './ContentCta'

/**
 * One content page, rendered from a resolved article.
 *
 * PURE, and no router hooks — that's the reason this is split from `ArticlePage`. The prerenderer
 * renders this directly with an article it already has (see `src/prerender/entry.tsx`), so the
 * component that reads `useParams` has to be the thin wrapper rather than this.
 *
 * It wears the marketing chrome (`LandingHeader` + `Footer`), so a visitor arriving from a search
 * result lands on something that reads as part of the site and has somewhere to go next.
 *
 * NO `useReveal` ANYWHERE ON THIS PAGE. The landing's bands ship at `opacity-0` and are faded in
 * by an intersection observer, which is fine there and wrong here: this page is prerendered
 * precisely so its text is readable without JavaScript, and hiding it behind an observer would
 * hand a crawler the text and a human a blank column.
 */
export function ArticleView({ article }: { article: Article }) {
  return (
    <>
      <LandingHeader />

      {/* Clears the fixed h-16 header with room to read as deliberate space rather than as a
          near-miss — the same judgement `cornerNavClearance` makes for the app pages. */}
      <main className="w-full pt-28 pb-24 sm:pt-32">
        <Container>
          <article className="mx-auto w-full max-w-3xl">
            {/* NO VISIBLE BREADCRUMB. There was a two-rung `Home › <title>` trail here; the
                fixed banner already carries the wordmark home and a menu per section, so the trail
                restated one link and the page's own `h1` and called it navigation. The
                `BreadcrumbList` JSON-LD in `src/prerender/entry.tsx` stays — it states the page's
                place in the hierarchy for search results, which the banner does not do. */}
            <header>
              {/* Kicker and tags in one row, above the headline. They are the same kind of thing —
                  labels placing the article — so they read as one row of chips rather than as a
                  category up here and a footnote a screen and a half down. The kicker keeps the
                  brand tint, which is what carries the category signal now the breadcrumb is gone.

                  NO DATE AND NO READING TIME. These are evergreen explainers: a date on one tells
                  a reader it has aged when nothing about it has, and a "2 min read" on a page
                  somebody arrived at from a search result answers a question they didn't ask. The
                  dates are still in the metadata — `published` and `updated` drive the sitemap's
                  `lastmod`, `article:published_time` and `datePublished` in the JSON-LD (see
                  `src/prerender/entry.tsx`), which is where a search engine reads them anyway.

                  One <ul>, not a span beside a list: every chip here is a label, kicker included,
                  so a single list wraps as one row instead of two groups that break separately. */}
              <ul className="flex flex-wrap items-center gap-2 text-xs">
                {article.kicker && (
                  <li className="rounded-full border border-accent/30 bg-accent/10 px-3 py-1 font-semibold tracking-[0.14em] text-accent uppercase">
                    {article.kicker}
                  </li>
                )}
                {article.tags.map((tag) => (
                  <li
                    key={tag}
                    className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-slate-400"
                  >
                    {tag}
                  </li>
                ))}
              </ul>

              <h1 className="mt-5 text-4xl font-bold tracking-tight text-white sm:text-5xl">
                {article.title}
              </h1>

              {/* Through the renderer, not printed as a string. The lede is a paragraph of the
                  article that `splitStandfirst` happens to have lifted out, so the inline markdown
                  in it — a `code` span, a bold word, a link — is authored expecting to be
                  rendered. The `<p>` is HERE rather than in `InlineMarkdown` because this is where
                  the lede's type scale is decided. */}
              {article.standfirst && (
                <p className="mt-5 text-lg/relaxed text-pretty text-slate-300">
                  <InlineMarkdown markdown={article.standfirst} />
                </p>
              )}
            </header>

            {/* THE LEAD IMAGE STANDS IN FOR THE RULE, rather than sitting under it. Both do the
                same job — close the masthead and hand the reader over to the prose — and a
                hairline drawn immediately above a full-width picture is a second full stop after
                the first. An article with no `hero:` in its frontmatter keeps the rule, which is
                what every page looked like before the artwork existed. */}
            <div className="mt-10">
              {article.hero ? (
                <ArticleHero src={article.hero} alt={article.heroAlt ?? ''} />
              ) : (
                <hr className="border-white/10" />
              )}
            </div>

            <ArticleBody markdown={article.body} />

            <ContentCta />
          </article>
        </Container>
      </main>

      <Footer />
    </>
  )
}
