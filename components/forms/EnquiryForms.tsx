"use client";

import FormEngine, { PrivacyAckLabel, type FieldDef } from "@/components/forms/FormEngine";
import {
  collegeEnquirySchema,
  corporateEnquirySchema,
  dataRequestSchema,
  generalEnquirySchema,
  learnerEnquirySchema,
} from "@/lib/validation/enquiry";
import { options } from "@/lib/validation/options";

const privacyAck: FieldDef = { name: "privacyAck", label: "Privacy acknowledgement", type: "checkbox", required: true, labelNode: <PrivacyAckLabel /> };
const marketing: FieldDef = {
  name: "marketingConsent",
  label: "Optional: send me occasional updates about RULINGMIND Skills programmes and events. I can withdraw this at any time.",
  type: "checkbox",
  hint: "Optional and separate from your enquiry. Leaving this unticked does not affect your enquiry.",
};

const successBody = (kind: string) =>
  function SuccessBody(reference: string, duplicate: boolean) {
    return (
  <>
    <p>
      {duplicate ? `We had already received this ${kind}.` : `Thank you — we have received your ${kind}.`} Your reference is{" "}
      <strong className="font-mono text-navy-900">{reference}</strong>.
    </p>
    <p className="mt-2 text-sm">A member of our team will review it. Please quote the reference if you contact us about it.</p>
  </>
    );
  };

export function LearnerEnquiryForm({ programmeOptions, defaultProgramme }: { programmeOptions: { value: string; label: string }[]; defaultProgramme?: string }) {
  const fields: FieldDef[] = [
    { name: "name", label: "Name", type: "text", required: true, autoComplete: "name", maxLength: 120, span: "half" },
    { name: "email", label: "Email", type: "email", required: true, autoComplete: "email", maxLength: 254, span: "half" },
    { name: "phone", label: "Phone", type: "tel", autoComplete: "tel", maxLength: 20, span: "half", hint: "Optional — needed only if you would like a call back." },
    {
      name: "programme",
      label: "Programme",
      type: "select",
      span: "half",
      placeholderOption: "Not sure yet",
      options: programmeOptions,
    },
    { name: "experienceLevel", label: "Experience level", type: "select", span: "half", placeholderOption: "Prefer not to say", options: options.experienceLevels },
    { name: "preferredMode", label: "Preferred mode", type: "select", span: "half", placeholderOption: "No preference", options: options.preferredModes },
    { name: "message", label: "Message", type: "textarea", maxLength: 2000, hint: "What would you like to learn or ask? (max 2,000 characters)" },
    { name: "callbackRequested", label: "Please call me back on the number above.", type: "checkbox" },
    privacyAck,
    marketing,
  ];
  return (
    <FormEngine
      endpoint="/api/enquiries"
      schema={learnerEnquirySchema}
      fields={fields}
      fixed={{ formType: "learner" }}
      initialValues={defaultProgramme ? { programme: defaultProgramme } : undefined}
      submitLabel="Send enquiry"
      successTitle="Enquiry received"
      successBody={successBody("enquiry")}
      ariaLabel="Learner enquiry"
    />
  );
}

export function CorporateEnquiryForm() {
  const fields: FieldDef[] = [
    { name: "contactName", label: "Contact name", type: "text", required: true, autoComplete: "name", maxLength: 120, span: "half" },
    { name: "workEmail", label: "Work email", type: "email", required: true, autoComplete: "email", maxLength: 254, span: "half" },
    { name: "organisation", label: "Organisation", type: "text", required: true, autoComplete: "organization", maxLength: 200, span: "half" },
    { name: "teamSize", label: "Team size range", type: "select", required: true, span: "half", options: options.teamSizes },
    { name: "topics", label: "Training topic or roles", type: "textarea", required: true, rows: 4, maxLength: 1000, hint: "Which roles need training and in which skills?" },
    { name: "desiredOutcomes", label: "Desired outcomes", type: "textarea", rows: 3, maxLength: 1000 },
    { name: "preferredMode", label: "Delivery mode", type: "select", span: "half", placeholderOption: "No preference", options: options.preferredModes },
    { name: "preferredPeriod", label: "Preferred period", type: "text", span: "half", maxLength: 200, hint: "e.g. Q2 2027, or March–April" },
    {
      name: "businessContext",
      label: "Additional context",
      type: "textarea",
      rows: 4,
      maxLength: 2000,
      hint: "Please do not include employee lists, client names or other confidential information.",
    },
    privacyAck,
    marketing,
  ];
  return (
    <FormEngine
      endpoint="/api/enquiries"
      schema={corporateEnquirySchema}
      fields={fields}
      fixed={{ formType: "corporate" }}
      submitLabel="Request a Training Discussion"
      successTitle="Request received"
      successBody={successBody("training request")}
      ariaLabel="Corporate training enquiry"
    />
  );
}

export function CollegeEnquiryForm() {
  const fields: FieldDef[] = [
    { name: "coordinatorName", label: "Coordinator name", type: "text", required: true, autoComplete: "name", maxLength: 120, span: "half" },
    { name: "institution", label: "Institution name", type: "text", required: true, autoComplete: "organization", maxLength: 200, span: "half" },
    { name: "workEmail", label: "Official work email", type: "email", required: true, autoComplete: "email", maxLength: 254, span: "half" },
    { name: "phone", label: "Phone number", type: "tel", autoComplete: "tel", maxLength: 20, span: "half", hint: "Optional" },
    { name: "learnerGroup", label: "Department or learner group", type: "text", required: true, maxLength: 200, span: "half", hint: "e.g. Final-year B.Tech, Computer Science" },
    { name: "groupSize", label: "Approximate learner group size", type: "select", required: true, span: "half", options: options.groupSizes },
    { name: "enquiryType", label: "Enquiry type", type: "select", required: true, span: "half", options: options.collegeEnquiryTypes },
    { name: "topic", label: "Preferred topic", type: "text", required: true, maxLength: 300, span: "half" },
    { name: "preferredDates", label: "Preferred term or date", type: "text", maxLength: 200 },
    { name: "message", label: "Message", type: "textarea", maxLength: 2000 },
    privacyAck,
    marketing,
  ];
  return (
    <FormEngine
      endpoint="/api/enquiries"
      schema={collegeEnquirySchema}
      fields={fields}
      fixed={{ formType: "college" }}
      submitLabel="Send partnership enquiry"
      successTitle="Enquiry received"
      successBody={successBody("enquiry")}
      ariaLabel="College partnership enquiry"
    />
  );
}

export function ContactForm({ defaultType }: { defaultType?: string }) {
  const fields: FieldDef[] = [
    { name: "name", label: "Name", type: "text", required: true, autoComplete: "name", maxLength: 120, span: "half" },
    { name: "email", label: "Email", type: "email", required: true, autoComplete: "email", maxLength: 254, span: "half" },
    { name: "enquiryType", label: "Enquiry type", type: "select", required: true, options: options.generalEnquiryTypes },
    { name: "message", label: "Message", type: "textarea", required: true, maxLength: 2000, rows: 6 },
    privacyAck,
  ];
  return (
    <FormEngine
      endpoint="/api/enquiries"
      schema={generalEnquirySchema}
      fields={fields}
      fixed={{ formType: "general" }}
      initialValues={defaultType ? { enquiryType: defaultType } : undefined}
      submitLabel="Send message"
      successTitle="Message received"
      successBody={successBody("message")}
      ariaLabel="General contact"
    />
  );
}

export function PrivacyRequestForm() {
  const fields: FieldDef[] = [
    { name: "requestType", label: "What would you like to do?", type: "select", required: true, options: options.dataRequestTypes },
    { name: "name", label: "Name", type: "text", required: true, autoComplete: "name", maxLength: 120, span: "half" },
    {
      name: "email",
      label: "Email you used with us",
      type: "email",
      required: true,
      autoComplete: "email",
      maxLength: 254,
      span: "half",
      hint: "We use this to find your records and may contact you to verify your identity.",
    },
    { name: "details", label: "Details", type: "textarea", maxLength: 2000, hint: "For corrections, tell us what should change. For grievances, describe the issue." },
  ];
  return (
    <FormEngine
      endpoint="/api/privacy-requests"
      schema={dataRequestSchema}
      fields={fields}
      submitLabel="Submit request"
      successTitle="Request received"
      successBody={(reference, duplicate) => (
        <>
          <p>
            {duplicate ? "We had already received this request." : "Thank you — we have recorded your request."} Your reference is{" "}
            <strong className="font-mono text-navy-900">{reference}</strong>.
          </p>
          <p className="mt-2 text-sm">
            If you asked to withdraw marketing consent, that has been applied to the email address you gave. For other requests we may contact you to
            verify your identity before acting.
          </p>
        </>
      )}
      ariaLabel="Privacy rights request"
    />
  );
}
