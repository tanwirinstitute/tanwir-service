import { Field, SegmentedControl, Select, type Segment } from "@/components/ui";
import { courseOptionLabel, sectionKeyOf, type AudienceType } from "../_lib/audience";
import type { AudienceModel } from "../_lib/useAudience";

const AUDIENCE_OPTIONS: readonly Segment<AudienceType>[] = [
  { value: "all", label: "All students" },
  { value: "course", label: "Course / term" },
  { value: "event", label: "Event" },
];

export default function AudiencePicker({ audience }: { audience: AudienceModel }) {
  const { selection, events, courseGroups, termGroups, selectedCourse } = audience;
  return (
    <>
      <Field label="Audience">
        <SegmentedControl label="Audience" value={selection.type} options={AUDIENCE_OPTIONS} onChange={audience.setType} />
      </Field>

      {selection.type === "event" && (
        <Field label="Event" htmlFor="ec-event" hint="Emails everyone who registered, once per email address.">
          <Select
            id="ec-event"
            value={selection.productId ?? ""}
            onValueChange={audience.setEvent}
            options={[
              { value: "", label: "Choose an event…" },
              ...events.map((ev) => ({
                value: ev.productId,
                label: `${ev.productName} (${ev.registrations} registrations)`,
              })),
            ]}
          />
        </Field>
      )}

      {selection.type === "course" && (
        <>
          <Select label="Course" id="ec-course" value={selection.courseKey ?? ""} onValueChange={audience.setCourse}>
            <option value="">All courses</option>
            {courseGroups.map((group) => (
              <optgroup key={group.academicYear} label={group.academicYear}>
                {group.items.map((c) => (
                  <option key={c.key} value={c.key}>
                    {courseOptionLabel(c)}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>

          <Field
            label="Term"
            htmlFor="ec-section"
            hint="Pick a course, a term, or both (for example Foundations Year 1, Fall). Full-year registrations count in both Fall and Spring."
          >
            <Select id="ec-section" value={selection.sectionKey ?? ""} onValueChange={audience.setSection}>
              <option value="">{selectedCourse ? "All terms of this course" : "All terms"}</option>
              {termGroups.map((group) => (
                <optgroup key={group.academicYear} label={group.academicYear}>
                  {group.items.map((s) => (
                    <option key={sectionKeyOf(s)} value={sectionKeyOf(s)}>
                      {s.semester}
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
          </Field>
        </>
      )}
    </>
  );
}
