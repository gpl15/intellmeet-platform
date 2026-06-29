export type Role = "admin" | "member";
export type MeetingStatus = "scheduled" | "live" | "completed";
export type TaskStatus = "todo" | "in-progress" | "done";
export type Priority = "low" | "medium" | "high";

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  avatarUrl?: string;
  teamName?: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface ActionItem {
  id: string;
  title: string;
  assignee: string;
  dueDate?: string;
  status: TaskStatus;
  priority: Priority;
}

export interface MeetingDto {
  id: string;
  title: string;
  agenda: string;
  scheduledAt: string;
  status: MeetingStatus;
  host: PublicUser | string;
  participants: Array<{
    id?: string;
    name: string;
    email?: string;
    role?: Role;
    joinedAt?: string;
  }>;
  transcript: string[];
  summary?: string;
  actionItems: ActionItem[];
  recordingUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MessageDto {
  id: string;
  meetingId: string;
  authorId?: string;
  authorName: string;
  body: string;
  type: "message" | "system" | "note";
  createdAt: string;
}

export interface TaskDto {
  id: string;
  title: string;
  description?: string;
  assignee: string;
  sourceMeetingId?: string;
  dueDate?: string;
  status: TaskStatus;
  priority: Priority;
  createdAt: string;
  updatedAt: string;
}
