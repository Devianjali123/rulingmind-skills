import { describe, expect, it } from "vitest";
import { courseSchema, navigationSchema, safeHref, slugSchema } from "@/lib/validation/admin";
import { changePasswordSchema, passwordPolicy } from "@/lib/validation/auth";
import { dataRequestSchema, enquirySchema, learnerEnquirySchema } from "@/lib/validation/enquiry";

const meta = { submissionKey: "3b241101-e2bb-4255-8caf-4136c566a962", website: "", startedAt: 1 };

describe("public enquiry validation", () => {
  it("accepts a minimal learner enquiry and defaults the programme", () => {
    const r = learnerEnquirySchema.parse({ formType: "learner", name: " Asha ", email: "ASHA@Example.com", privacyAck: true, ...meta });
    expect(r.name).toBe("Asha");
    expect(r.email).toBe("asha@example.com");
    expect(r.programme).toBe("not_sure");
    expect(r.marketingConsent).toBe(false);
  });

  it("requires the privacy acknowledgement", () => {
    const r = learnerEnquirySchema.safeParse({ formType: "learner", name: "A", email: "a@b.co", privacyAck: false, ...meta });
    expect(r.success).toBe(false);
  });

  it("requires a phone number when a callback is requested", () => {
    const r = learnerEnquirySchema.safeParse({ formType: "learner", name: "A", email: "a@b.co", privacyAck: true, callbackRequested: true, ...meta });
    expect(r.success).toBe(false);
    expect(r.error!.issues[0].path).toEqual(["phone"]);
  });

  it("rejects invalid emails, phones and over-long text", () => {
    expect(learnerEnquirySchema.safeParse({ formType: "learner", name: "A", email: "nope", privacyAck: true, ...meta }).success).toBe(false);
    expect(learnerEnquirySchema.safeParse({ formType: "learner", name: "A", email: "a@b.co", phone: "<script>", privacyAck: true, ...meta }).success).toBe(false);
    expect(learnerEnquirySchema.safeParse({ formType: "learner", name: "A".repeat(121), email: "a@b.co", privacyAck: true, ...meta }).success).toBe(false);
  });

  it("validates corporate team sizes against the allowed list", () => {
    const base = { formType: "corporate", contactName: "R", workEmail: "r@co.in", organisation: "Co", topics: "Data", privacyAck: true, ...meta };
    expect(enquirySchema.safeParse({ ...base, teamSize: "11-25" }).success).toBe(true);
    expect(enquirySchema.safeParse({ ...base, teamSize: "lots" }).success).toBe(false);
  });

  it("requires a submission key (idempotency)", () => {
    expect(dataRequestSchema.safeParse({ requestType: "access", name: "A", email: "a@b.co", submissionKey: "x" }).success).toBe(false);
  });
});

describe("admin validation", () => {
  it("slugs are lowercase hyphenated", () => {
    expect(slugSchema.parse("  Data-Analytics ")).toBe("data-analytics");
    expect(slugSchema.safeParse("bad slug").success).toBe(false);
    expect(slugSchema.safeParse("a--b").success).toBe(false);
  });

  it("links block javascript:, data: and protocol-relative URLs", () => {
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "//evil.example", "/\\evil"]) expect(safeHref.safeParse(bad).success, bad).toBe(false);
    for (const good of ["/courses", "https://learn.rulingmind.com", "mailto:hello@example.com"]) expect(safeHref.safeParse(good).success, good).toBe(true);
    expect(navigationSchema.safeParse({ items: [{ label: "X", href: "javascript:void(0)" }] }).success).toBe(false);
  });

  const course = {
    title: "T", slug: "t", programmeType: "course", summary: "S", level: "beginner", deliveryFormat: "online_live",
    feeMode: "request", availability: "open", ctaType: "enquire",
  };

  it("a fixed fee needs an approved amount", () => {
    expect(courseSchema.safeParse({ ...course, feeMode: "fixed", feeAmount: "" }).success).toBe(false);
    expect(courseSchema.safeParse({ ...course, feeMode: "fixed", feeAmount: "15000" }).success).toBe(true);
  });

  it("end date must not be before the start date", () => {
    expect(courseSchema.safeParse({ ...course, startDate: "2027-02-01", endDate: "2027-01-01" }).success).toBe(false);
  });

  it("limits learning outcomes to eight", () => {
    expect(courseSchema.safeParse({ ...course, learningOutcomes: Array(9).fill("x") }).success).toBe(false);
  });

  it("password policy prefers length", () => {
    expect(passwordPolicy.safeParse("short").success).toBe(false);
    expect(passwordPolicy.safeParse("aaaaaaaaaaaaaaa").success).toBe(false);
    expect(passwordPolicy.safeParse("correct horse battery").success).toBe(true);
    expect(changePasswordSchema.safeParse({ currentPassword: "same password 1", newPassword: "same password 1", confirm: "same password 1" }).success).toBe(false);
  });
});

describe("admin number fields", () => {
  const course = { title: "T", slug: "t", programmeType: "course", summary: "S", level: "beginner", deliveryFormat: "online_live", feeMode: "request", availability: "open", ctaType: "enquire" };
  it("treats blank numbers and ids as empty, not zero", () => {
    const r = courseSchema.parse({ ...course, feeAmount: "", durationHours: "", seatLimit: "", categoryId: "", imageMediaId: null });
    expect(r.feeAmount).toBeNull();
    expect(r.durationHours).toBeNull();
    expect(r.seatLimit).toBeNull();
    expect(r.categoryId).toBeNull();
    expect(r.imageMediaId).toBeNull();
  });
  it("coerces numeric strings", () => {
    const r = courseSchema.parse({ ...course, durationHours: "40", seatLimit: "30", categoryId: "3" });
    expect([r.durationHours, r.seatLimit, r.categoryId]).toEqual([40, 30, 3]);
  });
});
