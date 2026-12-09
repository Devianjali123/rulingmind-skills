import { Newspaper, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import ArticleCard from "@/components/ArticleCard";
import Reveal from "@/components/motion/Reveal";
import PageSections from "@/components/sections/PageSections";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import PageHero from "@/components/ui/PageHero";
import Pagination from "@/components/ui/Pagination";
import { cn } from "@/lib/utils";
import { pageMetadata } from "@/lib/seo";
import { INSIGHT_CATEGORIES } from "@/lib/validation/options";
import { getPublishedPage } from "@/services/cms-pages";
import { listArticles } from "@/services/insights";
import { pageView } from "@/services/page-view";
import { getPublicSettings } from "@/services/settings";
import type { ArticleCardData } from "@/types";
import LinkPendingIndicator from "@/components/ui/LinkPendingIndicator";

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const page = await getPublishedPage("insights");
  const sp = await searchParams;
  return pageMetadata({
    title: page?.seoTitle ?? "Insights",
    description: page?.seoDescription ?? "Reviewed articles, guides and approved programme updates from RULINGMIND Skills.",
    path: "/insights",
    noindex: Boolean(sp.page || sp.category || sp.q), // filtered/paged views; canonical is /insights
  });
}

export default async function InsightsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const category = one(sp.category);
  const pageNo = Number(one(sp.page) ?? 1) || 1;
  const q = one(sp.q)?.trim().slice(0, 100) || undefined;
  const [cms, settings] = await Promise.all([getPublishedPage("insights"), getPublicSettings()]);
  const v = pageView("insights", cms, settings);
  let result: { items: ArticleCardData[]; page: number; pageCount: number; total: number } | null = null;
  try {
    result = await listArticles({ category, page: pageNo, q });
  } catch {
    result = null;
  }

  const chip = (active: boolean) =>
    cn(
      "relative",
      "inline-flex h-9 items-center rounded-full border px-4 text-sm font-medium transition-all duration-300 hover:-translate-y-0.5",
      active ? "border-navy-900 bg-navy-900 text-white shadow-md shadow-navy-900/20" : "border-slate-300 bg-white text-navy-900 hover:border-navy-900 hover:shadow-sm"
    );

  return (
    <>
      <PageHero
        breadcrumbs={[{ label: "Insights" }]}
        eyebrow={v.eyebrow ?? undefined}
        icon={Newspaper}
        title={v.heading}
        lede={v.body}
        cta={v.cta}
        secondaryCta={v.secondaryCta}
        image={v.heroImage}
      />
      <section className="bg-brand-soft py-12" aria-labelledby="articles-heading">
        <div className="container-page">
          <form role="search" action="/insights" method="get" className="mb-6 flex max-w-xl gap-2">
            {category && <input type="hidden" name="category" value={category} />}
            <label htmlFor="insights-q" className="sr-only">
              Search insights
            </label>
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                id="insights-q"
                name="q"
                type="search"
                defaultValue={q}
                maxLength={100}
                placeholder="Search articles"
                className="h-11 w-full rounded-full border border-slate-300 bg-white pl-10 pr-4 text-base shadow-sm transition-[border-color,box-shadow] duration-200 hover:border-navy-300 focus:border-navy-600 focus:outline-none focus:ring-4 focus:ring-azure-100"
              />
            </div>
            <Button type="submit">Search</Button>
          </form>
          <nav aria-label="Insight categories">
            <ul className="flex flex-wrap gap-2">
              <li>
                <Link href={q ? `/insights?q=${encodeURIComponent(q)}` : "/insights"} className={chip(!category)} aria-current={!category ? "page" : undefined}>
                  All
                  <LinkPendingIndicator />
                </Link>
              </li>
              {Object.entries(INSIGHT_CATEGORIES).map(([slug, label]) => (
                <li key={slug}>
                  <Link href={`/insights?category=${slug}${q ? `&q=${encodeURIComponent(q)}` : ""}`} className={chip(category === slug)} aria-current={category === slug ? "page" : undefined}>
                    {label}
                    <LinkPendingIndicator />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <h2 id="articles-heading" className="sr-only">
            Articles
          </h2>
          <div className="mt-10">
            {!result ? (
              <EmptyState title="Insights are temporarily unavailable" tone="error">
                Please try again shortly.
              </EmptyState>
            ) : result.items.length ? (
              <>
                <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {result.items.map((a, i) => (
                    <Reveal as="li" key={a.id} delay={i % 3}>
                      <ArticleCard article={a} />
                    </Reveal>
                  ))}
                </ul>
                <Pagination page={result.page} pageCount={result.pageCount} basePath="/insights" params={{ category, q }} />
              </>
            ) : q || category ? (
              <EmptyState title="No articles match your search" action={<Button href="/insights">Show all insights</Button>}>
                Try a different word or category.
              </EmptyState>
            ) : (
              <EmptyState title="No articles published yet" action={<Button href="/courses">Explore Courses</Button>}>
                Reviewed articles and programme updates will appear here.
              </EmptyState>
            )}
          </div>
        </div>
      </section>
      <PageSections sections={v.sections} settings={settings} offset={1} />
    </>
  );
}
