import { Navigate, useParams } from 'react-router-dom'
import { getArticle } from '../../lib/articles'
import { articleDocumentTitle, SITE_META } from '../../lib/content-routes'
import { useDocumentMeta } from '../../hooks/useDocumentMeta'
import { ArticleView } from './ArticleView'

/**
 * The route wrapper for `/<section>/:slug`.
 *
 * Everything this does is resolve the slug, which is exactly why it's separate from
 * `ArticleView`: the prerenderer has the article already and can't run `useParams`.
 *
 * `section` arrives as a prop rather than as a route param because `App.tsx` registers one static
 * route per section — see the note there. It is also half the lookup key: slugs are unique within
 * a folder, not across the library.
 *
 * An unknown slug redirects home. In production a slug with no page is served Vercel's 404 before
 * React ever boots — `vercel.json` rewrites `/<section>/:slug` to a directory that doesn't exist —
 * so this is the dev and client-side-navigation path. It used to land on the section hub; there
 * are no hubs any more, and the banner's menus are the index.
 */
export function ArticlePage({ section }: { section: string }) {
  const { slug } = useParams<{ slug: string }>()
  const article = slug ? getArticle(section, slug) : undefined

  // HERE rather than in `ArticleView`, and unconditionally rather than after the redirect below.
  // `ArticleView` is what the prerenderer renders, where an effect never runs and the head is
  // written into the file instead — so this belongs to the wrapper that only ever runs in a
  // browser, alongside the other thing that needs a router. The unresolved case falls back to the
  // landing page's pair, which is where `<Navigate>` is about to send the reader anyway.
  // The BREADCRUMBED title — `Resources | <headline> | MotionBuff` — which is the tab label only,
  // and has to be built here as well as in the prerenderer because this is the head after a
  // client-side navigation. See `articleDocumentTitle`.
  useDocumentMeta({
    title: article
      ? articleDocumentTitle(article.section, article.title)
      : SITE_META['/'].title,
    description: article?.description ?? SITE_META['/'].description,
    canonicalPath: article?.path ?? '/',
  })

  if (!article) return <Navigate to="/" replace />
  return <ArticleView article={article} />
}
