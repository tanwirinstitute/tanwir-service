import { Button, IconCheck, Table } from "@/components/ui";
import { courseLabelParts } from "@tanwir/shared/courseDisplay";
import { enrolleeNames } from "@/lib/enrolleeNames";
import { formatDate, formatDateTime } from "@/lib/format";
import { courseDetail, pickupKey, type SessionEntry, type StudentView } from "../_lib/dashboard";

function pickupLabel(entry: SessionEntry, isPending: boolean): string {
  if (isPending) return "Saving…";
  if (!entry.pickedUp) return "Mark picked up";
  const pickedUpAt = formatDateTime(entry.pickedUpAt, {}, "");
  return `Picked up${pickedUpAt ? ` · ${pickedUpAt}` : ""}`;
}

function CourseSessionRow({
  entry,
  isPending,
  onTogglePickup,
}: {
  entry: SessionEntry;
  isPending: boolean;
  onTogglePickup: () => void;
}) {
  const { course } = entry;
  const registeredNames = enrolleeNames(course.formResponses);
  const parts = courseLabelParts(course.productName, course.variantOptions);

  return (
    <tr>
      <td className="col-academic-year" data-label="Academic year">{course.academicYear}</td>
      <td className="col-course-name" data-label="Course">
        {parts.course}
        {registeredNames.length > 0 && (
          <div className="course-enrollees" title="Names entered at checkout — may differ from the purchasing account">
            {registeredNames.length > 1 ? "Registered: " : "For: "}
            {registeredNames.join(", ")}
          </div>
        )}
      </td>
      <td className="col-section" data-label="Section">{parts.section ?? "—"}</td>
      <td className="col-session" data-label="Session">
        {entry.semester}
        {entry.derived && (
          <span
            className="term-derived-badge"
            title="Split from a single Full Year purchase — separate Fall and Spring materials/attendance, tracked independently"
          >
            Full Year
          </span>
        )}
      </td>
      <td className="col-detail" data-label="Details">{courseDetail(course) || "—"}</td>
      <td className="col-purchased" data-label="Purchased">{formatDate(course.purchasedOn)}</td>
      <td className="col-materials" data-label="Materials">
        <Button
          size="sm"
          pressed={entry.pickedUp}
          loading={isPending}
          icon={entry.pickedUp ? <IconCheck /> : undefined}
          onClick={(event) => {
            event.stopPropagation();
            onTogglePickup();
          }}
        >
          {pickupLabel(entry, isPending)}
        </Button>
      </td>
    </tr>
  );
}

export function CourseDetail({
  student,
  pending,
  onTogglePickup,
}: {
  student: StudentView;
  pending: ReadonlySet<string>;
  onTogglePickup: (studentId: string, entry: SessionEntry) => void;
}) {
  return (
    <tr className="course-detail-row">
      <td colSpan={7}>
        <Table nested>
          <thead>
            <tr>
              <th>Academic year</th>
              <th>Course</th>
              <th>Section</th>
              <th>Session</th>
              <th>Details</th>
              <th>Purchased</th>
              <th>Materials</th>
            </tr>
          </thead>
          <tbody>
            {student.matchingSessions.map((entry) => {
              const key = pickupKey(student.id, entry);
              return (
                <CourseSessionRow
                  key={key}
                  entry={entry}
                  isPending={pending.has(key)}
                  onTogglePickup={() => onTogglePickup(student.id, entry)}
                />
              );
            })}
          </tbody>
        </Table>
      </td>
    </tr>
  );
}
