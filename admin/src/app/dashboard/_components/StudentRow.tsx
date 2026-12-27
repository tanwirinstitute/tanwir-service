import styles from "./StudentRow.module.css";
import { IconButton, IconChevronRight } from "@/components/ui";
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

  const name = displayName(student);
  const count = student.matchingSessions.length;

  return (
    <>
      <tr className={`student-tr ${styles.registration}${expanded ? " expanded" : ""}`} onClick={onToggleExpanded}>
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
              <div className="student-name">{name}</div>
              {student.email && student.email !== name && <div className="student-email">{student.email}</div>}
            </div>
          </div>
        </td>
        <td className="col-phone" data-label="Phone" data-missing={!student.phone}>
          {student.phone || "—"}
        </td>
        <td className="col-meta col-gender" data-label="Gender" data-missing={!gender}>
          {gender || "—"}
        </td>
        <td className="col-meta col-student-type" data-label="Student type" data-missing={!studentType}>
          {studentType || "—"}
        </td>
        <td className="col-courses" data-label="Courses">
          <span className="course-badge">{count}</span>
          <span className={styles.unit}>{count === 1 ? "course" : "courses"}</span>
        </td>
        <td className="col-chevron">
          <IconButton variant="ghost" size="sm" label={`Registration details for ${name}`} aria-expanded={expanded}>
            <IconChevronRight className="chevron-icon" />
          </IconButton>
        </td>
      </tr>

      {expanded && <CourseDetail student={student} pending={pending} onTogglePickup={onTogglePickup} />}
    </>
  );
}
