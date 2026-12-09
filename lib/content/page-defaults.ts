import type { SectionDefault } from "@/lib/content/sections";
import { SITE } from "@/utils/constants";

/**
 * Built-in content for the fixed site pages. Each page renders these sections
 * until an editor publishes its own sections in Admin → Pages ("Start from the
 * built-in sections" copies them into the editor).
 *
 * Wording is limited to how the service and enquiry process work. It names no
 * partners, clients, results, prices or trainers. Those must come from
 * approved content.
 */

export interface SystemPageDef {
  path: string;
  label: string;
  /** Hero eyebrow and decorative icon (the heading, text and button are editable). */
  eyebrow: string;
  icon: string;
  hero: { heading: string; body: string; ctaLabel?: string; ctaHref?: string; secondaryLabel?: string; secondaryHref?: string };
  sections: SectionDefault[];
  /** Fixed functional parts that stay in code, explained to editors. */
  fixed?: string;
}

const LEARNING_AREA_ITEMS = [
  { icon: "cloud", title: "Cloud and end-user computing", body: "Cloud platforms, virtual desktops and the everyday tools organisations run on.", href: "/courses?q=cloud", cta: "Find programmes" },
  { icon: "server", title: "IT operations", body: "Keeping systems, networks and services reliable, monitored and supported.", href: "/courses?q=operations", cta: "Find programmes" },
  { icon: "brain", title: "AI and software", body: "Building software and applying AI tools thoughtfully in real work.", href: "/courses?q=AI", cta: "Find programmes" },
  { icon: "shield-check", title: "Cybersecurity", body: "Protecting people, data and systems with sound security practice.", href: "/courses?q=security", cta: "Find programmes" },
  { icon: "code", title: "Web and digital skills", body: "Creating for the web and working confidently with digital tools.", href: "/courses?q=web", cta: "Find programmes" },
] as const;

export const SYSTEM_PAGES: Record<string, SystemPageDef> = {
  home: {
    path: "/",
    label: "Home",
    eyebrow: `${SITE.name} · ${SITE.tagline}`,
    icon: "sparkles",
    hero: { heading: "Build practical skills for the work ahead.", body: SITE.description, ctaLabel: "Explore Courses", ctaHref: "/courses", secondaryLabel: "Training for Teams", secondaryHref: "/corporate-training" },
    sections: [
      {
        type: "features",
        heading: "Choose your route",
        content: {
          layout: "overlap",
          columns: 3,
          items: [
            { icon: "user", title: "Learn as an Individual", body: "Find a programme that matches your goals, level and preferred format, then send us an enquiry.", href: "/courses", cta: "Explore Courses" },
            { icon: "users", title: "Train Your Team", body: "Tell us the roles, skill goals, preferred format and target dates for your team.", href: "/corporate-training", cta: "Training for Teams" },
            { icon: "graduation-cap", title: "Partner with a College", body: "Explore practical workshops, guided projects and technology learning programmes for your learners.", href: "/college-partnerships", cta: "Discuss a College Programme" },
          ],
        },
      },
      {
        type: "features",
        eyebrow: "Learning areas",
        heading: "Practical technology skills, organised by area",
        body: "Our focus areas. Programmes appear in the catalogue once their outcomes, format and details are confirmed.",
        background: "white",
        content: { layout: "tiles", columns: 5, items: [...LEARNING_AREA_ITEMS] },
      },
      { type: "courses", eyebrow: "Featured programmes", heading: "Current programmes", ctaLabel: "View all courses", ctaHref: "/courses", background: "soft", content: { source: "featured", limit: 6 } },
      {
        type: "steps",
        eyebrow: "How it works",
        heading: "From choosing a programme to learning",
        body: "This website helps you find and ask about programmes. Course access, progress and certificates are provided on RULINGMIND Learn.",
        background: "navy",
        content: {
          columns: 4,
          items: [
            { icon: "compass", title: "Explore programmes", body: "Compare published outcomes, level, format, duration and availability." },
            { icon: "message-square", title: "Send an enquiry", body: "Tell us what you want to learn. There is no payment on this website." },
            { icon: "user-check", title: "Our team responds", body: "We review your enquiry and confirm the programme details with you." },
            { icon: "log-in", title: "Learn on RULINGMIND Learn", body: "Enrolled learners access courses through Learner Login." },
          ],
        },
      },
      {
        type: "features",
        eyebrow: "Clear expectations",
        heading: "Know what a programme involves before you enquire",
        body: "For each programme we publish the intended audience, prerequisites, format, duration and completion requirements, so you can make an informed choice.",
        ctaLabel: "Browse the catalogue",
        ctaHref: "/courses",
        background: "white",
        content: {
          layout: "split",
          items: [
            { icon: "users", title: "Audience and level", body: "Who the programme is designed for." },
            { icon: "list-checks", title: "Prerequisites", body: "Knowledge, tools and equipment you will need." },
            { icon: "calendar", title: "Format and duration", body: "How, where and for how long it is delivered." },
            { icon: "badge-check", title: "Completion", body: "Attendance or assessment criteria, stated precisely." },
          ],
        },
      },
      {
        type: "panels",
        content: {
          items: [
            { icon: "building", value: "For business", title: "Build capability across your team", body: "Practical technology training shaped around your business context. Tell us the roles, skill goals, preferred format and target dates.", href: "/corporate-training", cta: "Request a Training Discussion" },
            { icon: "graduation-cap", value: "For colleges", title: "Workshops, guided projects and programmes", body: "Share your institution, learner group, topic interests and preferred dates so our team can discuss a suitable format.", href: "/college-partnerships", cta: "Discuss a College Programme" },
          ],
        },
      },
      {
        type: "features",
        heading: "Already learning with us?",
        background: "white",
        content: {
          columns: 2,
          items: [
            { icon: "log-in", title: "Already enrolled? Go to Learner Login", body: "Course access, progress, assessments and certificates are on RULINGMIND Learn.", href: "@learner-login", cta: "Open RULINGMIND Learn" },
            { icon: "clipboard", title: "Looking for an internship?", body: "Internship opportunities and applications are handled on a separate RULINGMIND website.", href: "@internships", cta: "Visit the internships website" },
          ],
        },
      },
      { type: "cta", heading: "Tell us what you want to learn.", body: "Send us a short enquiry and our team will review it.", ctaLabel: "Make an enquiry", ctaHref: "/contact#enquiry", content: { secondaryLabel: "Explore Courses", secondaryHref: "/courses" } },
    ],
  },

  courses: {
    path: "/courses",
    label: "Courses",
    eyebrow: "Course catalogue",
    icon: "book-open",
    hero: { heading: "Courses and programmes", body: "Search current programmes by topic, level, format and availability. Each programme page explains outcomes, prerequisites, format, duration and how to enquire." },
    fixed: "The search, filters and course list come from Admin → Courses and always appear first. Sections below appear after the list.",
    sections: [
      { type: "cta", heading: "Not sure which programme fits?", body: "Tell us what you want to learn and our team will review your enquiry.", ctaLabel: "Make an enquiry", ctaHref: "/contact?form=learner#enquiry", content: { secondaryLabel: "Training for teams", secondaryHref: "/corporate-training" } },
    ],
  },

  "corporate-training": {
    path: "/corporate-training",
    label: "For Business",
    eyebrow: "For business",
    icon: "building",
    hero: {
      heading: "Practical technology training for your team",
      body: "Build capability across your team with practical technology training shaped around your business context. Tell us the roles, skill goals, preferred format and target dates, and our team will discuss a suitable programme.",
      ctaLabel: "Request a Training Discussion",
      ctaHref: "#enquiry",
    },
    sections: [
      {
        type: "features",
        eyebrow: "Before you enquire",
        heading: "What helps us prepare a useful discussion",
        body: "You do not need everything decided. A rough idea of these four points is enough to start.",
        content: {
          columns: 4,
          items: [
            { icon: "users", title: "Roles and team size", body: "Who will take part and what they do today." },
            { icon: "target", title: "Skill goals", body: "What your team should be able to do afterwards." },
            { icon: "route", title: "Preferred format", body: "Online, on-site or blended, and session lengths." },
            { icon: "calendar", title: "Target dates", body: "When you would like training to start and finish." },
          ],
        },
      },
      {
        type: "features",
        eyebrow: "Technology training areas",
        heading: "Areas we can discuss for your team",
        body: "Programmes are shaped around these learning areas. Specific programmes are listed in the catalogue once confirmed.",
        content: { layout: "tiles", columns: 5, items: [...LEARNING_AREA_ITEMS] },
      },
      {
        type: "steps",
        eyebrow: "How we work",
        heading: "A clear engagement process",
        body: "Every team engagement follows the same transparent steps.",
        background: "navy",
        content: {
          columns: 3,
          items: [
            { icon: "messages", title: "Discovery", body: "We discuss your team’s roles, current skills, goals and constraints." },
            { icon: "file-text", title: "Proposed outline", body: "We share a proposed programme outline for your review." },
            { icon: "calendar", title: "Delivery plan", body: "We agree format, schedule, locations and logistics." },
            { icon: "presentation", title: "Training", body: "Delivery as agreed, with guided practice." },
            { icon: "users", title: "Feedback", body: "We gather participant and stakeholder feedback." },
            { icon: "clipboard", title: "Completion summary", body: "An agreed summary of what was delivered and completed." },
          ],
        },
      },
      { type: "courses", eyebrow: "Programmes", heading: "Programmes available for teams", content: { source: "corporate", limit: 6 } },
      {
        type: "form",
        sectionKey: "enquiry",
        eyebrow: "Training enquiry",
        heading: "Request a Training Discussion",
        body: "Share your requirements and our team will be in touch to discuss them. Submitting this form does not commit you to anything.",
        content: { form: "corporate", note: "Please do not send employee lists or confidential business or client information through this form." },
      },
      {
        type: "faq",
        eyebrow: "Questions",
        heading: "Frequently asked questions",
        content: {
          items: [
            { title: "What can team training cover?", body: "Training is shaped around our learning areas: cloud and end-user computing, IT operations, AI and software, cybersecurity, and web and digital skills. Tell us your team’s roles and goals and we will discuss what is suitable." },
            { title: "Can training be delivered online or in person?", body: "Tell us your preferred delivery mode in the enquiry form. The format, schedule and logistics are agreed with you before any training takes place." },
            { title: "Do we need to have every detail decided?", body: "No. A rough idea of the roles, skill goals, preferred format and target dates is enough to start the discussion." },
            { title: "Does submitting the form commit us to anything?", body: "No. The enquiry only starts a conversation with our team." },
            { title: "What should we not include in the form?", body: "Please do not send employee lists or confidential business or client information. We will ask for anything else we need during the discussion." },
          ],
        },
      },
      { type: "cta", heading: "Ready to discuss your team’s training?", body: "Share your requirements and our team will review them.", ctaLabel: "Request a Training Discussion", ctaHref: "#enquiry", content: { secondaryLabel: "Explore Courses", secondaryHref: "/courses" } },
    ],
  },

  "college-partnerships": {
    path: "/college-partnerships",
    label: "For Colleges",
    eyebrow: "For colleges",
    icon: "graduation-cap",
    hero: {
      heading: "Build Industry-Ready Skills with Your Institution",
      body: "RULINGMIND Skills works with colleges and universities to explore practical workshops, guided projects and technology learning programmes. Share your institution, learner group, topic interests and preferred dates so our team can discuss a suitable format.",
      ctaLabel: "Start a partnership enquiry",
      ctaHref: "#enquiry",
    },
    sections: [
      {
        type: "features",
        eyebrow: "Why partner with us",
        heading: "Why Partner With RULINGMIND Skills",
        body: "For college coordinators, faculty members and academic administrators planning practical learning for their students.",
        content: {
          columns: 5,
          items: [
            { icon: "laptop", title: "Practical technology learning", body: "Hands-on sessions built around current tools and real tasks." },
            { icon: "users", title: "Student skill development", body: "Learning planned around what your students should be able to do." },
            { icon: "presentation", title: "Faculty engagement opportunities", body: "Ways for faculty members to take part, discussed with your institution." },
            { icon: "folder-git", title: "Project-based learning", body: "Structured project work with guidance at agreed checkpoints." },
            { icon: "wrench", title: "Technology workshops", body: "Focused sessions on a single technology topic." },
          ],
        },
      },
      {
        type: "services",
        eyebrow: "Opportunities",
        heading: "College Collaboration Opportunities",
        body: "Formats we can discuss with your institution. Scope, schedule and delivery are confirmed with you before anything begins.",
        ctaLabel: "Discuss an opportunity",
        ctaHref: "#enquiry",
        content: {
          items: [
            { icon: "wrench", title: "Technical workshops", body: "Hands-on sessions on a focused technology topic." },
            { icon: "graduation-cap", title: "B.Tech final-year projects", body: "Guided project work for final-year students, with agreed checkpoints." },
            { icon: "brain", title: "AI and software development learning", body: "Building software and applying AI tools thoughtfully." },
            { icon: "cloud", title: "Cloud and IT operations", body: "Cloud platforms, systems and the operations that keep them running." },
            { icon: "shield-check", title: "Cybersecurity workshops", body: "Sound security practice for people, data and systems." },
            { icon: "presentation", title: "Faculty development", body: "Sessions for faculty members, subject to confirmed availability." },
          ],
        },
      },
      {
        type: "checklist",
        eyebrow: "Student development",
        heading: "Learning that prepares students for practical work",
        body: "Each programme is planned with your institution so that students know what they will practise and what is expected of them.",
        content: {
          items: [
            { title: "Hands-on practice", body: "Students work with tools and tasks rather than theory alone." },
            { title: "Clear outcomes", body: "What students should be able to do is agreed before the programme starts." },
            { title: "Guided project work", body: "Projects are structured, with guidance at agreed checkpoints." },
            { title: "Responsible technology use", body: "Learning that encourages safe, ethical and responsible use of technology." },
          ],
        },
      },
      {
        type: "steps",
        eyebrow: "How it works",
        heading: "How College Collaboration Works",
        body: "From the first conversation to a review of outcomes.",
        background: "navy",
        content: {
          columns: 3,
          items: [
            { icon: "messages", title: "Initial discussion", body: "We talk about your institution, learners and what you are looking for." },
            { icon: "list-checks", title: "Identify requirements", body: "Learner group, topics, preferred term and practical constraints." },
            { icon: "lightbulb", title: "Propose suitable programmes", body: "We suggest formats and topics that fit your requirements." },
            { icon: "calendar", title: "Confirm scope and schedule", body: "Scope, schedule and logistics are agreed before delivery." },
            { icon: "presentation", title: "Deliver the approved programme", body: "Delivery as agreed with your institution." },
            { icon: "refresh", title: "Review outcomes", body: "We review what was delivered and gather feedback together." },
          ],
        },
      },
      {
        type: "features",
        eyebrow: "Technology learning areas",
        heading: "Areas we can build programmes around",
        content: { layout: "tiles", columns: 5, items: [...LEARNING_AREA_ITEMS] },
      },
      { type: "courses", eyebrow: "Current options", heading: "Workshops and guided projects", content: { source: "workshops_projects", limit: 6 } },
      {
        type: "faq",
        eyebrow: "Questions",
        heading: "Frequently asked questions",
        content: {
          items: [
            { title: "What kinds of collaboration can we discuss?", body: "Technical workshops, guided final-year projects, multi-session student programmes and, subject to confirmed availability, faculty sessions. Tell us what you have in mind in the enquiry form." },
            { title: "Who should send the enquiry?", body: "A college coordinator, faculty member or academic administrator who can share the learner group, topic interests and preferred dates." },
            { title: "Do we need to have every detail decided?", body: "No. An approximate group size, a preferred topic and a preferred term or date are enough to start the discussion." },
            { title: "How are the scope and schedule agreed?", body: "They are discussed with your institution and confirmed before any programme is delivered." },
            { title: "What happens after we submit the form?", body: "Our team reviews your enquiry and contacts you to arrange an initial discussion." },
          ],
        },
      },
      {
        type: "form",
        sectionKey: "enquiry",
        eyebrow: "College partnership enquiry",
        heading: "Tell us about your institution",
        body: "Share your learners and what you are looking for. We will review your enquiry and get in touch to discuss options.",
        content: { form: "college" },
      },
      { type: "cta", heading: "Let’s Explore a Learning Partnership", body: "Start with a short enquiry. There is no commitment.", ctaLabel: "Start the conversation", ctaHref: "#enquiry", content: { secondaryLabel: "Explore Courses", secondaryHref: "/courses" } },
    ],
  },

  "projects-workshops": {
    path: "/projects-workshops",
    label: "Projects & Workshops",
    eyebrow: "Hands-on learning",
    icon: "wrench",
    hero: {
      heading: "Projects & Workshops",
      body: "Short-format and hands-on programmes. Each listing explains what you will build or practise, prerequisites, tools, dates, format, fees and terms. Where dates are not yet confirmed, you can register interest.",
    },
    fixed: "The list of published workshops and guided projects from Admin → Courses appears after the first section.",
    sections: [
      {
        type: "features",
        eyebrow: "Practical learning",
        heading: "What each listing explains",
        content: {
          columns: 3,
          items: [
            { icon: "hammer", title: "What you will build or practise", body: "The hands-on work at the centre of each project or workshop." },
            { icon: "list-checks", title: "Prerequisites and tools", body: "What you should know and the software or equipment you need." },
            { icon: "calendar", title: "Dates, format and terms", body: "When and how it runs, fees where approved, and the terms that apply." },
          ],
        },
      },
      {
        type: "form",
        sectionKey: "enquiry",
        eyebrow: "Project and workshop enquiry",
        heading: "Tell us what you would like to practise",
        body: "Interested in a project or workshop, or one that is not listed yet? Send us a message and our team will review it.",
        content: { form: "projects" },
      },
    ],
  },

  about: {
    path: "/about",
    label: "About",
    eyebrow: "About Skills",
    icon: "compass",
    hero: {
      heading: "Practical capabilities for changing technology and business needs",
      body: "RULINGMIND Skills helps learners and organizations build practical capabilities for changing technology and business needs. Our learning programmes connect clear instruction with guided practice. We publish the audience, prerequisites, format, duration and completion requirements for each programme so learners can make an informed choice.",
    },
    sections: [
      {
        type: "features",
        eyebrow: "Our approach",
        heading: "Principles",
        content: {
          columns: 4,
          items: [
            { icon: "wrench", title: "Practical learning", body: "Clear instruction combined with guided practice." },
            { icon: "list-checks", title: "Clear expectations", body: "Audience, prerequisites, format, duration and completion requirements published for every programme." },
            { icon: "shield-check", title: "Responsible technology use", body: "Learning that encourages safe, ethical and responsible use of technology." },
            { icon: "refresh", title: "Continuous improvement", body: "We review feedback and update programmes over time." },
          ],
        },
      },
      {
        type: "services",
        eyebrow: `Part of ${SITE.masterBrand}`,
        heading: "Our place in the RULINGMIND family",
        body: `RULINGMIND Skills is an endorsed learning division within the ${SITE.masterBrand} brand family — ${SITE.tagline}.`,
        content: {
          items: [
            { icon: "graduation-cap", title: "RULINGMIND Skills", body: "Programme discovery, professional learning, training enquiries and college partnership information — this website." },
            { icon: "log-in", title: "RULINGMIND Learn", body: "Learner sign-in, course access, progress, assessments and certificates.", href: "@learner-login" },
            { icon: "book-open", title: "RULINGMIND Internships", body: "Internship opportunities and applications are handled on a separate internships website.", href: "@internships" },
          ],
        },
      },
      { type: "cta", heading: "Tell us what you want to learn.", ctaLabel: "Explore Courses", ctaHref: "/courses", content: { secondaryLabel: "Contact us", secondaryHref: "/contact" } },
    ],
  },

  insights: {
    path: "/insights",
    label: "Insights",
    eyebrow: "Insights",
    icon: "file-text",
    hero: { heading: "Insights", body: "Reviewed articles, practical guides and approved programme updates." },
    fixed: "Search, categories and the article list come from Admin → Insights and always appear first.",
    sections: [],
  },

  contact: {
    path: "/contact",
    label: "Contact",
    eyebrow: "Contact",
    icon: "message-square",
    hero: { heading: "Contact RULINGMIND Skills", body: "Questions about a programme, training for your team or a college collaboration? Send us a message and our team will review it." },
    fixed: "The enquiry forms (general and course enquiry) and the learner, internship and privacy links always appear first.",
    sections: [{ type: "contact", eyebrow: "Find us", heading: "Contact details and location", content: {} }],
  },

  privacy: {
    path: "/privacy",
    label: "Privacy notice",
    eyebrow: "Privacy",
    icon: "lock",
    hero: { heading: "Privacy notice", body: "" },
    fixed: "Until sections are published, the built-in DRAFT privacy notice is shown. Publish only text approved by a qualified legal reviewer.",
    sections: [],
  },

  terms: {
    path: "/terms",
    label: "Terms of use",
    eyebrow: "Legal",
    icon: "file-text",
    hero: { heading: "Terms of use", body: "" },
    fixed: "Until sections are published, the built-in DRAFT terms are shown. Publish only text approved by a qualified legal reviewer.",
    sections: [],
  },

  "course-detail": {
    path: "/courses/…",
    label: "Course detail pages",
    eyebrow: "",
    icon: "book-open",
    hero: { heading: "", body: "" },
    fixed: "Each course’s own details and enquiry form come from Admin → Courses. Sections here appear below every course.",
    sections: [],
  },

  "insight-detail": {
    path: "/insights/…",
    label: "Insight article pages",
    eyebrow: "",
    icon: "file-text",
    hero: { heading: "", body: "" },
    fixed: "Each article comes from Admin → Insights. Sections here appear below every article.",
    sections: [],
  },
};
