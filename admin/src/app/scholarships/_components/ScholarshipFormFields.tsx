import { isOneOf } from "@tanwir/shared/guards";
import type { ScholarshipTextKey } from "@tanwir/shared/types/scholarship";
import { Field, Label, Select, TextArea, TextInput } from "@/components/ui";
import {
  CONSENT_VALUES,
  CUTOFF_LABEL,
  STATUS_VALUES,
  ZAKAT_VALUES,
  type ScholarshipFormState,
} from "../_lib/scholarshipForm";
import type { ScholarshipEditor } from "../_lib/useScholarshipEditor";

type TextOptions = { hint?: string; wide?: boolean; type?: string; autoFocus?: boolean };

export default function ScholarshipFormFields({
  form,
  setText,
  setField,
  reviewOutOfScope,
}: {
  form: ScholarshipFormState;
  setText: ScholarshipEditor["setText"];
  setField: ScholarshipEditor["setField"];
  reviewOutOfScope: boolean;
}) {
  const renderText = (key: ScholarshipTextKey, label: string, options: TextOptions = {}) => (
    <Field
      label={label}
      htmlFor={`sch-${key}`}
      hint={options.hint}
      className={options.wide ? "sch-field sch-field-wide" : "sch-field"}
    >
      <TextInput
        id={`sch-${key}`}
        type={options.type ?? "text"}
        value={form.text[key]}
        autoFocus={options.autoFocus}
        onValueChange={(value) => setText(key, value)}
      />
    </Field>
  );

  const renderTextarea = (key: ScholarshipTextKey, label: string) => (
    <Field label={label} htmlFor={`sch-${key}`} className="sch-field sch-field-wide">
      <TextArea id={`sch-${key}`} value={form.text[key]} onValueChange={(value) => setText(key, value)} />
    </Field>
  );

  return (
    <>
      <Label className="sch-section-label">Applicant</Label>
      <div className="sch-grid">
        {renderText("firstName", "First name", { autoFocus: true })}
        {renderText("lastName", "Last name")}
        {renderText("email", "Email", {
          type: "email",
          wide: true,
          hint: "Also the key the redeemed FAID discount is matched on — a typo here empties the award columns.",
        })}
        {renderText("phone", "Phone", { type: "tel" })}
        {renderText("age", "Age")}
        {renderText("gender", "Gender")}
        {renderText("employment", "Employment")}
        {renderText("details", "Employment details", {
          wide: true,
          hint: "Free text on the employment question — unrelated to Zakat consent, despite the field name.",
        })}
      </div>

      <Label className="sch-section-label">Review</Label>
      <div className="sch-grid">
        {renderText("course", "Program", {
          wide: true,
          hint: 'The program applied to, e.g. "Associates Program - Year 2" — also what the purchased product is matched against.',
        })}

        <Field label="Status" htmlFor="sch-status" className="sch-field">
          <Select
            id="sch-status"
            value={form.status}
            onValueChange={(status) => {
              if (isOneOf(STATUS_VALUES, status)) setField("status", status);
            }}
            options={[
              { value: "", label: "Unset" },
              { value: "approved", label: "Approved" },
              { value: "denied", label: "Denied" },
            ]}
          />
        </Field>

        {renderText("need", "Award", { hint: 'e.g. "75%" — the first number in it is read as the award percentage.' })}

        <Field
          label="Zakat-eligible"
          htmlFor="sch-zakat"
          hint="Whether they qualify for Zakat funding — not their consent to it."
          className="sch-field"
        >
          <Select
            id="sch-zakat"
            value={form.zakat}
            onValueChange={(zakat) => {
              if (isOneOf(ZAKAT_VALUES, zakat)) setField("zakat", zakat);
            }}
            options={[
              { value: "", label: "Unset" },
              { value: "Yes", label: "Yes" },
              { value: "No", label: "No" },
            ]}
          />
        </Field>

        <Field
          label="Zakat consent"
          htmlFor="sch-consent"
          hint={
            <>
              Only record this once the applicant has actually agreed. Setting it back to &quot;not recorded&quot;
              clears their consent and its timestamp.
            </>
          }
          className="sch-field"
        >
          <Select
            id="sch-consent"
            value={form.consent}
            onValueChange={(consent) => {
              if (isOneOf(CONSENT_VALUES, consent)) setField("consent", consent);
            }}
            options={[
              { value: "not-recorded", label: "Not recorded" },
              { value: "recorded", label: "Recorded" },
            ]}
          />
        </Field>

        <Field
          label="Reviewed on"
          htmlFor="sch-reviewDate"
          hint={
            reviewOutOfScope ? (
              <span className="sch-hint-warn">
                Before the {CUTOFF_LABEL} cutoff — saving this drops the application off the list.
              </span>
            ) : (
              "Left blank, the list falls back to the submitted date."
            )
          }
          className="sch-field"
        >
          <TextInput
            id="sch-reviewDate"
            type="date"
            value={form.reviewDate}
            onValueChange={(reviewDate) => setField("reviewDate", reviewDate)}
          />
        </Field>

        {renderText("reviewedBy", "Reviewed by")}
      </div>

      <Label className="sch-section-label">Notes</Label>
      <div className="sch-grid">
        {renderTextarea("reason", "Reason")}
        {renderTextarea("interest", "Interest")}
        {renderTextarea("comments", "Comments")}
      </div>
    </>
  );
}
