import type { NavLink } from "@/types";

/**
 * Site-wide constants. Business details that need approval (contact
 * details, legal entity, social channels…) are NOT hard-coded here — they
 * are site settings managed in the admin.
 */
export const SITE = {
  name: "RULINGMIND Skills",
  masterBrand: "RULINGMIND",
  tagline: "Building Intelligent Businesses",
  /** Handoff: “Explore hands-on learning in cloud, IT operations, AI and software, cybersecurity, and digital technology.” */
  description:
    "Explore hands-on learning in cloud, IT operations, AI and software, cybersecurity, and digital technology.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
} as const;

/** From the developer handoff. Also editable as site settings. */
export const LMS_URL_DEFAULT = "https://learn.rulingmind.com";
export const INTERNSHIPS_URL_DEFAULT = "https://rulingmind.in";

/** Main navigation used until a menu is published in Admin → Navigation. The logo links home; Learner Login is a separate button. */
export const DEFAULT_NAVIGATION: NavLink[] = [
  { label: "Courses", href: "/courses" },
  { label: "For Business", href: "/corporate-training" },
  { label: "For Colleges", href: "/college-partnerships" },
  { label: "Projects & Workshops", href: "/projects-workshops" },
  { label: "About", href: "/about" },
  { label: "Insights", href: "/insights" },
  { label: "Contact", href: "/contact" },
];

/** Home page audience routes (handoff §3). */
export const AUDIENCE_ROUTES = [
  {
    title: "Learn as an Individual",
    description: "Find a programme that matches your goals, level and preferred format, then send us an enquiry.",
    href: "/courses",
    cta: "Explore Courses",
  },
  {
    title: "Train Your Team",
    description: "Tell us the roles, skill goals, preferred format and target dates for your team.",
    href: "/corporate-training",
    cta: "Training for Teams",
  },
  {
    title: "Partner with a College",
    description: "Explore practical workshops, guided projects and technology learning programmes for your learners.",
    href: "/college-partnerships",
    cta: "Discuss a College Programme",
  },
] as const;

/** Learning areas named in the handoff's initial scope (subject to confirmed programmes). */
export const LEARNING_AREAS = [
  "Cloud and end-user computing",
  "IT operations",
  "AI and software",
  "Cybersecurity",
  "Web and digital skills",
] as const;
