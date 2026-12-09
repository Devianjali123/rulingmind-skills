import "@/lib/validation/zod-setup";
import { z } from "zod";
import {
  COLLEGE_ENQUIRY_TYPES,
  DATA_REQUEST_TYPES,
  EXPERIENCE_LEVELS,
  GENERAL_ENQUIRY_TYPES,
  GROUP_SIZES,
  PREFERRED_MODES,
  TEAM_SIZES,
  keysOf,
} from "@/lib/validation/options";

/**
 * Public form schemas — used by the browser for instant feedback AND by the
 * API for authoritative validation. Only the minimum personal data needed to
 * respond to an enquiry is collected.
 */
const required = (label: string, max: number) =>
  z.string({ error: `${label} is required` }).trim().min(1, `${label} is required`).max(max, `${label} must be at most ${max} characters`);

const optionalText = (max: number, label = "This field") =>
  z
    .string()
    .trim()
    .max(max, `${label} must be at most ${max} characters`)
    .optional()
    .transform((v) => (v ? v : undefined));

const email = (label = "Email") =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .toLowerCase()
    .min(1, `${label} is required`)
    .max(254, `${label} is too long`)
    .pipe(z.email(`Enter a valid ${label.toLowerCase()} address`));

const phone = z
  .string()
  .trim()
  .max(20, "Phone number is too long")
  .optional()
  .transform((v) => (v ? v : undefined))
  .refine((v) => v === undefined || /^\+?[0-9()\s-]{7,20}$/.test(v), "Enter a valid phone number");

const optionalEnum = <T extends Record<string, string>>(map: T) =>
  z
    .union([z.enum(keysOf(map)), z.literal("")])
    .optional()
    .transform((v) => (v ? v : undefined));

const requiredEnum = <T extends Record<string, string>>(map: T, label: string) =>
  z.enum(keysOf(map), { error: `Select ${label}` });

const privacyAck = z.literal(true, { error: "Please confirm you have read the privacy notice" });

/** Anti-abuse fields present on every public form. */
const meta = {
  submissionKey: z.uuid("Invalid form submission. Please reload the page."),
  website: z.string().max(500).optional(), // honeypot — must stay empty
  startedAt: z.number().int().nonnegative().optional(), // ms timestamp when the form was rendered
  sourcePath: z.string().max(255).optional(),
};

export const learnerEnquirySchema = z
  .object({
    formType: z.literal("learner"),
    name: required("Name", 120),
    email: email(),
    phone,
    callbackRequested: z.boolean().optional().default(false),
    programme: z.string().trim().max(160).optional().transform((v) => v || "not_sure"),
    experienceLevel: optionalEnum(EXPERIENCE_LEVELS),
    preferredMode: optionalEnum(PREFERRED_MODES),
    message: optionalText(2000, "Message"),
    privacyAck,
    marketingConsent: z.boolean().optional().default(false),
    ...meta,
  })
  .refine((d) => !d.callbackRequested || !!d.phone, {
    path: ["phone"],
    message: "Add a phone number so we can call you back",
  });

export const corporateEnquirySchema = z.object({
  formType: z.literal("corporate"),
  contactName: required("Contact name", 120),
  workEmail: email("Work email"),
  organisation: required("Organisation", 200),
  teamSize: requiredEnum(TEAM_SIZES, "a team size"),
  topics: required("Topics and skill requirements", 1000),
  desiredOutcomes: optionalText(1000, "Desired outcomes"),
  preferredMode: optionalEnum(PREFERRED_MODES),
  preferredPeriod: optionalText(200, "Preferred period"),
  businessContext: optionalText(2000, "Business context"),
  privacyAck,
  marketingConsent: z.boolean().optional().default(false),
  ...meta,
});

export const collegeEnquirySchema = z.object({
  formType: z.literal("college"),
  coordinatorName: required("Coordinator name", 120),
  institution: required("Institution", 200),
  workEmail: email("Work email"),
  phone,
  learnerGroup: required("Learner group", 200),
  groupSize: requiredEnum(GROUP_SIZES, "a group size"),
  enquiryType: requiredEnum(COLLEGE_ENQUIRY_TYPES, "an enquiry type"),
  topic: required("Topic", 300),
  preferredDates: optionalText(200, "Preferred dates"),
  message: optionalText(2000, "Message"),
  privacyAck,
  marketingConsent: z.boolean().optional().default(false),
  ...meta,
});

export const generalEnquirySchema = z.object({
  formType: z.literal("general"),
  name: required("Name", 120),
  email: email(),
  enquiryType: requiredEnum(GENERAL_ENQUIRY_TYPES, "an enquiry type"),
  message: required("Message", 2000),
  privacyAck,
  ...meta,
});

export const enquirySchema = z.discriminatedUnion("formType", [
  learnerEnquirySchema,
  corporateEnquirySchema,
  collegeEnquirySchema,
  generalEnquirySchema,
]);

export type LearnerEnquiry = z.infer<typeof learnerEnquirySchema>;
export type CorporateEnquiry = z.infer<typeof corporateEnquirySchema>;
export type CollegeEnquiry = z.infer<typeof collegeEnquirySchema>;
export type GeneralEnquiry = z.infer<typeof generalEnquirySchema>;
export type EnquiryInput = z.infer<typeof enquirySchema>;
export type EnquiryFormType = EnquiryInput["formType"];

export const schemaFor = {
  learner: learnerEnquirySchema,
  corporate: corporateEnquirySchema,
  college: collegeEnquirySchema,
  general: generalEnquirySchema,
} as const;

export const dataRequestSchema = z.object({
  requestType: requiredEnum(DATA_REQUEST_TYPES, "a request type"),
  name: required("Name", 120),
  email: email(),
  details: optionalText(2000, "Details"),
  ...meta,
});
export type DataRequestInput = z.infer<typeof dataRequestSchema>;
