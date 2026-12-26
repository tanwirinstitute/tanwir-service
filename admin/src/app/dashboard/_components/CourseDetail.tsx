import { Button, IconCheck, Table } from "@/components/ui";
import { courseLabel } from "@tanwir/shared/courseDisplay";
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

  return (
    <tr>
      <td className="col-course-name" data-label="Course">
        {courseLabel(course.productName, course.variantOptions, entry.semester, course.academicYear)}
        {entry.derived && (
          <span
            className="term-derived-badge"
            title="Split from a single Full Year purchase — separate Fall and Spring materials/attendance, tracked independently"
          >
            Full Year
          </span>
        )}
        {registeredNames.length > 0 && (
          <div className="course-enrollees" title="Names entered at checkout — may differ from the purchasing account">
            {registeredNames.length > 1 ? "Registered: " : "For: "}
            {registeredNames.join(", ")}
          </div>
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
              <th>Course</th>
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
