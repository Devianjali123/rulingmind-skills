import { Newspaper } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import CourseCover from "@/components/visuals/CourseCover";
import { coverTone } from "@/components/visuals/topics";
import { formatDate, isoDate } from "@/lib/format";
import type { ArticleCardData } from "@/types";
import LinkPendingIndicator from "@/components/ui/LinkPendingIndicator";

export default function ArticleCard({ article }: { article: ArticleCardData }) {
  return (
    <article className="card-lift group relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[var(--shadow-card)]">
      {article.image ? (
        <div className="zoom-frame">
          <Image src={article.image.src} alt={article.image.alt} width={640} height={360} sizes="(min-width: 1024px) 33vw, 100vw" className="aspect-video w-full object-cover" />
        </div>
      ) : (
        <CourseCover icon={Newspaper} tone={coverTone(article.slug)} label={article.categoryLabel} />
      )}
      <div className="flex flex-1 flex-col p-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-600">{article.categoryLabel}</p>
        <h3 className="mt-2 text-lg font-bold leading-snug">
          <Link href={`/insights/${article.slug}`} className="after:absolute after:inset-0 hover:underline focus-visible:outline-none">
            {article.title}
            <LinkPendingIndicator className="inset-x-0 bottom-0 h-1 rounded-none" />
          </Link>
        </h3>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-slate-600">{article.excerpt}</p>
        <p className="mt-auto pt-5 text-xs text-slate-500">
          {article.author}
          {article.publishedAt && (
            <>
              {" · "}
              <time dateTime={isoDate(article.publishedAt)}>{formatDate(article.publishedAt)}</time>
            </>
          )}
        </p>
      </div>
    </article>
  );
}
