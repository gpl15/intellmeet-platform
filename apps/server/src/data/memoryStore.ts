import bcrypt from "bcryptjs";
import { nanoid } from "nanoid";
import type {
  ActionItem,
  MeetingDto,
  MessageDto,
  PublicUser,
  Role,
  TaskDto
} from "../types/index.js";

type MemoryUser = PublicUser & {
  passwordHash: string;
  refreshTokenHash?: string;
};

const now = () => new Date().toISOString();

class MemoryStore {
  users = new Map<string, MemoryUser>();
  meetings = new Map<string, MeetingDto>();
  messages = new Map<string, MessageDto[]>();
  tasks = new Map<string, TaskDto>();

  async seed() {
    if (this.users.size > 0) return;

    const admin = await this.createUser({
      name: "Aarav Sharma",
      email: "admin@intellmeet.dev",
      password: "Password123!",
      role: "admin",
      teamName: "Product Operations"
    });

    const member = await this.createUser({
      name: "Maya Chen",
      email: "maya@intellmeet.dev",
      password: "Password123!",
      role: "member",
      teamName: "Product Operations"
    });

    const meeting = this.createMeeting({
      title: "Q2 Product Launch Sync",
      agenda:
        "Finalize launch owners, confirm analytics milestones, and unblock customer success enablement.",
      scheduledAt: new Date(Date.now() + 1000 * 60 * 30).toISOString(),
      host: admin
    });

    meeting.participants.push({
      id: member.id,
      name: member.name,
      email: member.email,
      role: member.role,
      joinedAt: now()
    });
    meeting.status = "live";
    meeting.transcript = [
      "Aarav: We need customer success to finish the launch checklist by Friday.",
      "Maya: I will prepare the enablement deck and share it with sales tomorrow.",
      "Aarav: Analytics needs a dashboard for activation, retention, and support tickets."
    ];
    meeting.summary =
      "The team aligned on product launch readiness, customer success enablement, and analytics reporting. Launch owners were clarified and the activation dashboard remains the main dependency.";
    meeting.actionItems = [
      {
        id: nanoid(),
        title: "Finish customer success launch checklist",
        assignee: "Customer Success",
        dueDate: "Friday",
        status: "todo",
        priority: "high"
      },
      {
        id: nanoid(),
        title: "Prepare enablement deck for sales",
        assignee: "Maya Chen",
        dueDate: "Tomorrow",
        status: "in-progress",
        priority: "medium"
      }
    ];
    meeting.updatedAt = now();
    this.meetings.set(meeting.id, meeting);

    this.addMessage({
      meetingId: meeting.id,
      authorId: admin.id,
      authorName: admin.name,
      body: "Welcome in. Add blockers here as they come up.",
      type: "message"
    });

    this.createTask({
      title: "Prepare enablement deck for sales",
      assignee: "Maya Chen",
      description: "Export launch messaging, objection handling, and timeline slides.",
      sourceMeetingId: meeting.id,
      dueDate: "Tomorrow",
      status: "in-progress",
      priority: "medium"
    });
    this.createTask({
      title: "Publish activation analytics dashboard",
      assignee: "Data Platform",
      description: "Track activation, retention, and support ticket volume.",
      sourceMeetingId: meeting.id,
      dueDate: "Friday",
      status: "todo",
      priority: "high"
    });
  }

  async createUser(input: {
    name: string;
    email: string;
    password: string;
    role?: Role;
    teamName?: string;
  }) {
    const id = nanoid();
    const user: MemoryUser = {
      id,
      name: input.name,
      email: input.email.toLowerCase(),
      role: input.role ?? "member",
      teamName: input.teamName ?? "Product Operations",
      avatarUrl: `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(input.name)}`,
      passwordHash: await bcrypt.hash(input.password, 12)
    };
    this.users.set(id, user);
    return this.toPublicUser(user);
  }

  findUserByEmail(email: string) {
    return [...this.users.values()].find((user) => user.email === email.toLowerCase());
  }

  findUserById(id: string) {
    const user = this.users.get(id);
    return user ? this.toPublicUser(user) : undefined;
  }

  async validateUser(email: string, password: string) {
    const user = this.findUserByEmail(email);
    if (!user) return undefined;
    const valid = await bcrypt.compare(password, user.passwordHash);
    return valid ? this.toPublicUser(user) : undefined;
  }

  toPublicUser(user: MemoryUser): PublicUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      avatarUrl: user.avatarUrl,
      teamName: user.teamName
    };
  }

  createMeeting(input: { title: string; agenda?: string; scheduledAt: string; host: PublicUser }) {
    const timestamp = now();
    const meeting: MeetingDto = {
      id: nanoid(),
      title: input.title,
      agenda: input.agenda ?? "",
      scheduledAt: input.scheduledAt,
      status: "scheduled",
      host: input.host,
      participants: [
        {
          id: input.host.id,
          name: input.host.name,
          email: input.host.email,
          role: input.host.role,
          joinedAt: timestamp
        }
      ],
      transcript: [],
      actionItems: [],
      createdAt: timestamp,
      updatedAt: timestamp
    };

    this.meetings.set(meeting.id, meeting);
    return meeting;
  }

  addParticipant(meetingId: string, user: PublicUser) {
    const meeting = this.meetings.get(meetingId);
    if (!meeting) return undefined;

    const exists = meeting.participants.some((participant) => participant.id === user.id);
    if (!exists) {
      meeting.participants.push({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        joinedAt: now()
      });
    }
    meeting.status = "live";
    meeting.updatedAt = now();
    return meeting;
  }

  updateMeetingIntelligence(meetingId: string, summary: string, actionItems: ActionItem[]) {
    const meeting = this.meetings.get(meetingId);
    if (!meeting) return undefined;
    meeting.summary = summary;
    meeting.actionItems = actionItems;
    meeting.status = "completed";
    meeting.updatedAt = now();
    return meeting;
  }

  appendTranscript(meetingId: string, line: string) {
    const meeting = this.meetings.get(meetingId);
    if (!meeting) return undefined;
    meeting.transcript.push(line);
    meeting.updatedAt = now();
    return meeting;
  }

  addMessage(input: Omit<MessageDto, "id" | "createdAt">) {
    const message: MessageDto = {
      ...input,
      id: nanoid(),
      createdAt: now()
    };
    const messages = this.messages.get(input.meetingId) ?? [];
    messages.push(message);
    this.messages.set(input.meetingId, messages);
    return message;
  }

  createTask(input: Omit<TaskDto, "id" | "createdAt" | "updatedAt">) {
    const timestamp = now();
    const task: TaskDto = {
      ...input,
      id: nanoid(),
      createdAt: timestamp,
      updatedAt: timestamp
    };
    this.tasks.set(task.id, task);
    return task;
  }

  updateTask(taskId: string, patch: Partial<Pick<TaskDto, "status" | "assignee" | "priority">>) {
    const task = this.tasks.get(taskId);
    if (!task) return undefined;
    Object.assign(task, patch, { updatedAt: now() });
    return task;
  }
}

export const memoryStore = new MemoryStore();
