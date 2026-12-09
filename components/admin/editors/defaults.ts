/** Blank form values for new content (shared by server pages and client editors). */

export function emptyCourse(): Record<string, unknown> {
  return {
    title: "", slug: "", categoryId: "", programmeType: "course", summary: "", description: "", audience: "", level: "beginner",
    deliveryFormat: "online_live", durationText: "", durationHours: "", location: "", timezone: "Asia/Kolkata", scheduleText: "",
    startDate: "", endDate: "", seatLimit: "", tools: "", prerequisites: "", eligibility: "", learningOutcomes: [],
    assessmentInfo: "", completionCriteria: "", certificateWording: "", affiliationText: "", trainerDetails: "", supportDetails: "",
    feeMode: "request", feeAmount: "", feeCurrency: "INR", feeTaxNote: "", feeIncludes: "", cancellationTerms: "",
    availability: "interest_only", ctaType: "register_interest", isFeatured: false, tags: "", imageMediaId: "", seoTitle: "",
    seoDescription: "", canonicalUrl: "", lastReviewedAt: "", nextReviewDate: "", ownerId: "", modules: [],
  };
}

export function emptyArticle(): Record<string, unknown> {
  return { title: "", slug: "", excerpt: "", body: "", category: "skills-guides", authorName: "", coverMediaId: "", relatedCourseId: "", seoTitle: "", seoDescription: "", nextReviewDate: "", ownerId: "" };
}
