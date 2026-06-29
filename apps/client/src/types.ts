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

export interface Meeting {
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

export interface Message {
  id: string;
  meetingId: string;
  authorId?: string;
  authorName: string;
  body: string;
  type: "message" | "system" | "note";
  createdAt: string;
}

export interface Task {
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

export interface AnalyticsOverview {
  metrics: {
    totalMeetings: number;
    liveMeetings: number;
    completedMeetings: number;
    openTasks: number;
    doneTasks: number;
    totalActionItems: number;
    followUpTimeSavedHours: number;
    aiCoverage: number;
  };
  trend: Array<{ label: string; meetings: number; actions: number }>;
  engagement: Array<{ name: string; value: number }>;
}

export interface PresenceUser extends PublicUser {
  socketId: string;
  muted: boolean;
  camera: boolean;
  screenSharing: boolean;
}
