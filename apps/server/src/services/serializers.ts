import type { Types } from "mongoose";
import type { MeetingDto, MessageDto, PublicUser, TaskDto } from "../types/index.js";

function normalizeId(value: unknown) {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (typeof value === "object" && "_id" in value && value._id) {
    return normalizeId(value._id);
  }
  if (typeof value === "object" && "toString" in value) {
    return (value as { toString(): string }).toString();
  }
  return String(value);
}

function toIso(value: unknown) {
  if (!value) return new Date().toISOString();
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

export function publicUserFromDoc(doc: unknown): PublicUser {
  const user = typeof doc === "object" && doc !== null && "toJSON" in doc
    ? (doc as { toJSON(): Record<string, unknown> }).toJSON()
    : (doc as Record<string, unknown>);

  return {
    id: normalizeId(user.id ?? user._id),
    name: String(user.name ?? ""),
    email: String(user.email ?? ""),
    role: user.role === "admin" ? "admin" : "member",
    avatarUrl: user.avatarUrl ? String(user.avatarUrl) : undefined,
    teamName: user.teamName ? String(user.teamName) : undefined
  };
}

export function meetingFromDoc(doc: unknown): MeetingDto {
  const raw = typeof doc === "object" && doc !== null && "toJSON" in doc
    ? (doc as { toJSON(): Record<string, unknown> }).toJSON()
    : (doc as Record<string, unknown>);

  const host = raw.host && typeof raw.host === "object" && ("email" in raw.host || "name" in raw.host)
    ? publicUserFromDoc(raw.host)
    : normalizeId(raw.host);

  return {
    id: normalizeId(raw.id ?? raw._id),
    title: String(raw.title ?? ""),
    agenda: String(raw.agenda ?? ""),
    scheduledAt: toIso(raw.scheduledAt),
    status: raw.status === "live" || raw.status === "completed" ? raw.status : "scheduled",
    host,
    participants: Array.isArray(raw.participants)
      ? raw.participants.map((participant) => {
          const item = participant as Record<string, unknown>;
          return {
            id: item.user ? normalizeId(item.user) : item.id ? normalizeId(item.id) : undefined,
            name: String(item.name ?? ""),
            email: item.email ? String(item.email) : undefined,
            role: item.role === "admin" ? "admin" : item.role === "member" ? "member" : undefined,
            joinedAt: item.joinedAt ? toIso(item.joinedAt) : undefined
          };
        })
      : [],
    transcript: Array.isArray(raw.transcript) ? raw.transcript.map(String) : [],
    summary: raw.summary ? String(raw.summary) : undefined,
    actionItems: Array.isArray(raw.actionItems)
      ? raw.actionItems.map((item) => {
          const action = item as Record<string, unknown>;
          return {
            id: normalizeId(action.id ?? action._id),
            title: String(action.title ?? ""),
            assignee: String(action.assignee ?? "Unassigned"),
            dueDate: action.dueDate ? String(action.dueDate) : undefined,
            status:
              action.status === "in-progress" || action.status === "done" ? action.status : "todo",
            priority:
              action.priority === "high" || action.priority === "low" ? action.priority : "medium"
          };
        })
      : [],
    recordingUrl: raw.recordingUrl ? String(raw.recordingUrl) : undefined,
    createdAt: toIso(raw.createdAt),
    updatedAt: toIso(raw.updatedAt)
  };
}

export function messageFromDoc(doc: unknown): MessageDto {
  const raw = typeof doc === "object" && doc !== null && "toJSON" in doc
    ? (doc as { toJSON(): Record<string, unknown> }).toJSON()
    : (doc as Record<string, unknown>);

  return {
    id: normalizeId(raw.id ?? raw._id),
    meetingId: normalizeId(raw.meetingId ?? raw.meeting),
    authorId: raw.authorId || raw.author ? normalizeId(raw.authorId ?? raw.author) : undefined,
    authorName: String(raw.authorName ?? "Unknown"),
    body: String(raw.body ?? ""),
    type: raw.type === "system" || raw.type === "note" ? raw.type : "message",
    createdAt: toIso(raw.createdAt)
  };
}

export function taskFromDoc(doc: unknown): TaskDto {
  const raw = typeof doc === "object" && doc !== null && "toJSON" in doc
    ? (doc as { toJSON(): Record<string, unknown> }).toJSON()
    : (doc as Record<string, unknown>);

  const sourceMeeting =
    raw.sourceMeetingId ?? raw.sourceMeeting ?? (raw.sourceMeeting as Types.ObjectId | undefined);

  return {
    id: normalizeId(raw.id ?? raw._id),
    title: String(raw.title ?? ""),
    description: raw.description ? String(raw.description) : undefined,
    assignee: String(raw.assignee ?? "Unassigned"),
    sourceMeetingId: sourceMeeting ? normalizeId(sourceMeeting) : undefined,
    dueDate: raw.dueDate ? String(raw.dueDate) : undefined,
    status: raw.status === "in-progress" || raw.status === "done" ? raw.status : "todo",
    priority: raw.priority === "high" || raw.priority === "low" ? raw.priority : "medium",
    createdAt: toIso(raw.createdAt),
    updatedAt: toIso(raw.updatedAt)
  };
}
