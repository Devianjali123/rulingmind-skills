import Image from "next/image";
import Link from "next/link";
import ArticleCard from "@/components/ArticleCard";
import Reveal from "@/components/motion/Reveal";
import Breadcrumbs from "@/components/ui/Breadcrumbs";
import LinkPendingIndicator from "@/components/ui/LinkPendingIndicator";
import RichText from "@/components/ui/RichText";
import { formatDate, isoDate } from "@/lib/format";
import type { ArticleDetail } from "@/types";

/**
 * Header, body and related articles of an insight article. Shared by the
 * public page (/insights/[slug]) and the admin preview (/preview/articles/[id]).
 */
export default function ArticleDetailView({ a }: { a: ArticleDetail }) {
  const updated = a.publishedAt && new Date(a.updatedAt).getTime() - new Date(a.publishedAt).getTime() > 86_400_000;
  return (
    <>
      <header className="bg-brand-deep relative isolate overflow-hidden">
        <div aria-hidden="true" className="pattern-grid grid-fade absolute inset-0 -z-10" />
        <div aria-hidden="true" className="absolute -right-32 -top-48 -z-10 h-[30rem] w-[30rem] animate-drift rounded-full bg-azure-500/20 blur-3xl" />
        <div className="container-page max-w-4xl py-14 sm:py-20">
          <Breadcrumbs items={[{ label: "Insights", href: "/insights" }, { label: a.title }]} tone="light" />
          <p className="eyebrow eyebrow-light mt-6">
            <Link href={`/insights?category=${a.category}`} className="relative hover:text-white">
              {a.categoryLabel}
              <LinkPendingIndicator className="inset-x-0 -bottom-1" />
            </Link>
          </p>
          <h1 className="mt-4 text-3xl font-extrabold leading-tight text-white sm:text-4xl lg:text-5xl">{a.title}</h1>
          <p className="mt-5 animate-enter text-lg text-navy-100">{a.excerpt}</p>
          <p className="mt-6 text-sm text-navy-200">
            By {a.author}
            {a.publishedAt && (
              <>
                {" · "}Published <time dateTime={isoDate(a.publishedAt)}>{formatDate(a.publishedAt)}</time>
              </>
            )}
            {updated && (
              <>
                {" · "}Updated <time dateTime={isoDate(a.updatedAt)}>{formatDate(a.updatedAt)}</time>
              </>
            )}
          </p>
        </div>
      </header>
      <div className="container-page max-w-3xl py-14">
        {a.image && <Image src={a.image.src} alt={a.image.alt} width={1200} height={675} priority sizes="(min-width: 768px) 768px, 100vw" className="mb-10 h-auto w-full rounded-xl" />}
        <RichText text={a.body} className="text-lg" />
        {a.relatedCourse && (
          <aside className="card-lift group mt-12 rounded-2xl border border-slate-200 border-l-4 border-l-gold-500 bg-navy-50 p-6" aria-label="Related programme">
            <p className="text-sm text-slate-600">Related programme</p>
            <Link href={`/courses/${a.relatedCourse.slug}`} className="relative mt-1 block font-display text-lg font-bold text-navy-900 hover:underline">
              {a.relatedCourse.title} →
              <LinkPendingIndicator className="inset-x-0 -bottom-1" />
            </Link>
          </aside>
        )}
      </div>
      {a.related.length > 0 && (
        <section className="bg-brand-soft py-16" aria-labelledby="related-heading">
          <div className="container-page">
            <h2 id="related-heading" className="text-2xl font-bold">
              More in {a.categoryLabel}
            </h2>
            <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {a.related.map((r, i) => (
                <Reveal as="li" key={r.id} delay={i}>
                  <ArticleCard article={r} />
                </Reveal>
              ))}
            </ul>
          </div>
        </section>
      )}
    </>
  );
}
