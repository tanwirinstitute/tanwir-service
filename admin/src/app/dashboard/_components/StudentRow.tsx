import { IconChevronRight } from "@/components/ui";
import { displayName, initials } from "@/lib/people";
import { studentSummary, type SessionEntry, type StudentView } from "../_lib/dashboard";
import { CourseDetail } from "./CourseDetail";

export function StudentRow({
  student,
  expanded,
  onToggleExpanded,
  pending,
  onTogglePickup,
}: {
  student: StudentView;
  expanded: boolean;
  onToggleExpanded: () => void;
  pending: ReadonlySet<string>;
  onTogglePickup: (studentId: string, entry: SessionEntry) => void;
}) {
  const { needsPickup, gender, studentType } = studentSummary(student);

  return (
    <>
      <tr className={expanded ? "student-tr expanded" : "student-tr"} onClick={onToggleExpanded}>
        <td className="col-status">
          <span className={needsPickup ? "status-pill warn" : "status-pill ok"}>
            <span className="status-dot" aria-hidden="true" />
            {needsPickup ? "Needs pickup" : "All set"}
          </span>
        </td>
        <td className="col-student">
          <div className="student-identity">
            <span className="avatar" aria-hidden="true">
              {initials(student)}
            </span>
            <div>
              <div className="student-name">{displayName(student)}</div>
              <div className="student-email">{student.email}</div>
            </div>
          </div>
        </td>
        <td className="col-phone" data-label="Phone">{student.phone || "—"}</td>
        <td className="col-meta col-gender" data-label="Gender">{gender || "—"}</td>
        <td className="col-meta col-student-type" data-label="Student type">{studentType || "—"}</td>
        <td className="col-courses" data-label="Courses">
          <span className="course-badge">{student.matchingSessions.length}</span>
        </td>
        <td className="col-chevron">
          <IconChevronRight className="chevron-icon" />
        </td>
      </tr>

      {expanded && <CourseDetail student={student} pending={pending} onTogglePickup={onTogglePickup} />}
    </>
  );
}
