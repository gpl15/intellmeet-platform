import type { MeetingStatus, Priority, TaskStatus } from "../types";

type Variant = MeetingStatus | TaskStatus | Priority | "open" | "closed";

export function StatusPill({ value }: { value: Variant }) {
  return <span className={`status-pill ${value}`}>{value.replace("-", " ")}</span>;
}
