import type { SectionBackground, SectionContent, SectionType } from "@/lib/content/sections";
import type { AVAILABILITY, CTA_TYPES, FORMATS, LEVELS, PROGRAMME_TYPES } from "@/lib/validation/options";

export interface NavLink {
  label: string;
  href: string;
  /** Dropdown entries (public menu: only visible, live destinations). */
  children?: NavLink[];
}

export interface FooterColumn {
  title: string;
  links: (NavLink & { external?: boolean })[];
}

export interface Feature {
  title: string;
  description: string;
}

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "gold" | "outline-light";
export type ButtonSize = "sm" | "md" | "lg";

export interface ApiResponse<T> {
  ok: boolean;
  data?: T;
  error?: string;
  fieldErrors?: Record<string, string>;
  status: number;
}

export interface ImageRef {
  src: string;
  alt: string;
}

export interface CategorySummary {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  course_count: number;
}

export interface CourseCardData {
  id: number;
  slug: string;
  title: string;
  summary: string;
  level: keyof typeof LEVELS;
  format: keyof typeof FORMATS;
  durationText: string | null;
  availability: keyof typeof AVAILABILITY;
  fee: { amount: number; currency: string } | null;
  startDate: string | null;
  featured: boolean;
  programmeType: keyof typeof PROGRAMME_TYPES;
  category: { name: string; slug: string } | null;
  image: ImageRef | null;
}

export interface CourseModule {
  title: string;
  description: string | null;
  durationText: string | null;
}

export interface CourseDetail extends CourseCardData {
  description: string | null;
  /** From the course tags (comma separated). */
  skills: string[];
  audience: string | null;
  durationHours: number | null;
  location: string | null;
  timezone: string | null;
  scheduleText: string | null;
  endDate: string | null;
  seatLimit: number | null;
  tools: string | null;
  prerequisites: string | null;
  eligibility: string | null;
  learningOutcomes: string[];
  assessmentInfo: string | null;
  completionCriteria: string | null;
  certificateWording: string | null;
  affiliationText: string | null;
  trainerDetails: string | null;
  supportDetails: string | null;
  feeTaxNote: string | null;
  feeIncludes: string | null;
  cancellationTerms: string | null;
  ctaType: keyof typeof CTA_TYPES;
  seoTitle: string | null;
  seoDescription: string | null;
  canonicalUrl: string | null;
  lastReviewedAt: string | null;
  updatedAt: Date;
  modules: CourseModule[];
}

export interface ArticleCardData {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  categoryLabel: string;
  author: string;
  publishedAt: Date | null;
  updatedAt: Date;
  image: ImageRef | null;
}

export interface ArticleDetail extends ArticleCardData {
  body: string;
  seoTitle: string | null;
  seoDescription: string | null;
  relatedCourse: { slug: string; title: string } | null;
  related: ArticleCardData[];
}

export interface CmsSection {
  id: number | string;
  type: SectionType;
  anchor: string | null;
  eyebrow: string | null;
  heading: string | null;
  body: string | null;
  ctaLabel: string | null;
  ctaHref: string | null;
  image: ImageRef | null;
  background: SectionBackground;
  content: SectionContent;
}

export interface CmsPage {
  id: number;
  slug: string;
  kind: "system" | "custom";
  title: string;
  /** Small heading above the hero title (migration 007; null before it). */
  heroEyebrow: string | null;
  heroHeading: string | null;
  heroBody: string | null;
  heroCtaLabel: string | null;
  heroCtaHref: string | null;
  heroSecondaryLabel: string | null;
  heroSecondaryHref: string | null;
  heroImage: ImageRef | null;
  seoTitle: string | null;
  seoDescription: string | null;
  updatedAt: Date;
  publishedAt: Date | null;
  sections: CmsSection[];
}
