/**
 * Allowed values (with display labels) shared by forms, validation, the admin
 * and the public site. Client-safe.
 */
export type Option<T extends string = string> = { value: T; label: string };

export const toOptions = <T extends string>(o: Record<T, string>): Option<T>[] =>
  (Object.entries(o) as [T, string][]).map(([value, label]) => ({ value, label }));

export const LEVELS = { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced", all_levels: "All levels" } as const;
export const FORMATS = { online_live: "Online (live)", self_paced: "Self-paced online", in_person: "In person", blended: "Blended" } as const;
export const AVAILABILITY = { open: "Open for enquiries", closed: "Closed", interest_only: "Register interest" } as const;
export const PROGRAMME_TYPES = { course: "Course", workshop: "Workshop", project: "Guided project", corporate_programme: "Corporate programme" } as const;
export const CTA_TYPES = { enquire: "Enquire", register_interest: "Register interest", corporate_cohort: "Request corporate cohort" } as const;
export const FEE_MODES = { request: "Request details (no public fee)", fixed: "Show approved fee" } as const;

export const EXPERIENCE_LEVELS = {
  new: "New to the topic",
  some: "Some experience",
  experienced: "Experienced practitioner",
  not_sure: "Not sure",
} as const;

export const PREFERRED_MODES = {
  online_live: "Online (live)",
  self_paced: "Self-paced online",
  in_person: "In person",
  blended: "Blended",
  no_preference: "No preference",
} as const;

export const TEAM_SIZES = { "1-10": "1–10", "11-25": "11–25", "26-50": "26–50", "51-100": "51–100", "101-250": "101–250", "250+": "More than 250" } as const;
export const GROUP_SIZES = { "1-30": "Up to 30", "31-60": "31–60", "61-120": "61–120", "121-250": "121–250", "250+": "More than 250" } as const;

export const COLLEGE_ENQUIRY_TYPES = {
  workshop: "Technical workshop",
  final_year_project: "B.Tech final-year project",
  guided_project: "Guided project",
  faculty_session: "Faculty session",
  student_development: "Student development programme",
  other: "Other",
} as const;

export const GENERAL_ENQUIRY_TYPES = {
  general: "General question",
  courses: "Courses and programmes",
  corporate: "Training for teams",
  college: "College programmes",
  projects: "Projects and workshops",
  media: "Media",
  accessibility: "Accessibility",
  feedback: "Feedback",
  other: "Other",
} as const;

export const ENQUIRY_FORM_TYPES = { learner: "Learner", corporate: "Corporate training", college: "College partnership", general: "General contact" } as const;
export const ENQUIRY_STATUSES = {
  new: "New",
  contacted: "Contacted",
  in_progress: "In progress",
  converted: "Converted",
  closed: "Closed",
  responded: "Responded (earlier status)",
  spam: "Spam",
} as const;
/** Statuses offered when updating an enquiry ("responded" remains only for older records). */
export const ENQUIRY_STATUS_CHOICES = ["new", "contacted", "in_progress", "converted", "closed", "spam"] as const;

export const DATA_REQUEST_TYPES = {
  access: "Access my personal data",
  correction: "Correct or update my data",
  erasure: "Erase my data",
  withdraw_consent: "Withdraw marketing consent",
  grievance: "Raise a grievance",
  nomination: "Nominate a person to act for me",
} as const;
export const DATA_REQUEST_STATUSES = {
  received: "Received",
  verifying: "Verifying identity",
  in_progress: "In progress",
  completed: "Completed",
  rejected: "Rejected",
} as const;

export const CONTENT_STATUSES = {
  draft: "Draft",
  in_review: "In review",
  approved: "Approved",
  scheduled: "Scheduled",
  published: "Published",
  archived: "Archived",
} as const;

/** Insight categories suggested by the developer handoff. */
export const INSIGHT_CATEGORIES = {
  "cloud-euc": "Cloud and EUC",
  "it-operations": "IT Operations",
  "ai-software": "AI and Software",
  cybersecurity: "Cybersecurity Basics",
  "career-learning": "Career Learning",
  "programme-news": "Programme News",
} as const;

export const options = {
  levels: toOptions(LEVELS),
  formats: toOptions(FORMATS),
  availability: toOptions(AVAILABILITY),
  programmeTypes: toOptions(PROGRAMME_TYPES),
  ctaTypes: toOptions(CTA_TYPES),
  feeModes: toOptions(FEE_MODES),
  experienceLevels: toOptions(EXPERIENCE_LEVELS),
  preferredModes: toOptions(PREFERRED_MODES),
  teamSizes: toOptions(TEAM_SIZES),
  groupSizes: toOptions(GROUP_SIZES),
  collegeEnquiryTypes: toOptions(COLLEGE_ENQUIRY_TYPES),
  generalEnquiryTypes: toOptions(GENERAL_ENQUIRY_TYPES),
  dataRequestTypes: toOptions(DATA_REQUEST_TYPES),
  insightCategories: toOptions(INSIGHT_CATEGORIES),
};

export const keysOf = <T extends Record<string, string>>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

export function labelFor<T extends Record<string, string>>(map: T, value: string | null | undefined): string {
  return (value && (map as Record<string, string>)[value]) || "";
}
