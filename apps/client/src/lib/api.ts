import type {
  AnalyticsOverview,
  AuthTokens,
  Meeting,
  Message,
  PublicUser,
  Task
} from "../types";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:5001/api";
const TOKEN_KEY = "intellmeet.tokens";

interface ApiEnvelope<T> {
  data: T;
}

export interface StoredAuth {
  user: PublicUser;
  tokens: AuthTokens;
}

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function getStoredAuth(): StoredAuth | null {
  const raw = localStorage.getItem(TOKEN_KEY);
  if (!raw) return null;

  try {
    return JSON.parse(raw) as StoredAuth;
  } catch {
    localStorage.removeItem(TOKEN_KEY);
    return null;
  }
}

export function setStoredAuth(auth: StoredAuth | null) {
  if (!auth) {
    localStorage.removeItem(TOKEN_KEY);
    return;
  }

  localStorage.setItem(TOKEN_KEY, JSON.stringify(auth));
}

export function getAccessToken() {
  return getStoredAuth()?.tokens.accessToken;
}

async function request<T>(path: string, options: RequestInit = {}) {
  const headers = new Headers(options.headers);
  const token = getAccessToken();

  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;

  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers
    });
  } catch (error) {
    const hint =
      API_URL.includes("localhost") && window.location.hostname !== "localhost"
        ? `Cannot reach ${API_URL}. If you opened the app with a network URL, set VITE_API_URL to your machine IP instead of localhost.`
        : `Cannot reach ${API_URL}. Make sure the API server is running and allowed by CORS.`;

    throw new ApiError(
      0,
      error instanceof Error && error.message ? `${hint} (${error.message})` : hint
    );
  }

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(response.status, payload?.error ?? "Request failed");
  }

  if (response.headers.get("Content-Type")?.includes("application/json")) {
    const payload = (await response.json()) as ApiEnvelope<T>;
    return payload.data;
  }

  return (await response.blob()) as T;
}

export const api = {
  login: (email: string, password: string) =>
    request<{ user: PublicUser; tokens: AuthTokens }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password })
    }),
  register: (input: { name: string; email: string; password: string; role?: "admin" | "member" }) =>
    request<{ user: PublicUser; tokens: AuthTokens }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(input)
    }),
  me: () => request<{ user: PublicUser }>("/auth/me"),
  meetings: () => request<{ meetings: Meeting[] }>("/meetings"),
  createMeeting: (input: { title: string; agenda: string; scheduledAt: string }) =>
    request<{ meeting: Meeting }>("/meetings", {
      method: "POST",
      body: JSON.stringify(input)
    }),
  meeting: (id: string) => request<{ meeting: Meeting }>(`/meetings/${id}`),
  joinMeeting: (id: string) => request<{ meeting: Meeting }>(`/meetings/${id}/join`, { method: "POST" }),
  messages: (meetingId: string) => request<{ messages: Message[] }>(`/meetings/${meetingId}/messages`),
  postMessage: (meetingId: string, body: string) =>
    request<{ message: Message }>(`/meetings/${meetingId}/messages`, {
      method: "POST",
      body: JSON.stringify({ body })
    }),
  addTranscript: (meetingId: string, line: string) =>
    request<{ meeting: Meeting }>(`/meetings/${meetingId}/transcript`, {
      method: "POST",
      body: JSON.stringify({ line })
    }),
  completeMeeting: (meetingId: string) =>
    request<{ meeting: Meeting; intelligence: { model: "openai" | "local-demo" } }>(
      `/meetings/${meetingId}/complete`,
      {
        method: "POST"
      }
    ),
  exportMeeting: (meetingId: string) => request<Blob>(`/meetings/${meetingId}/export`),
  tasks: () => request<{ tasks: Task[] }>("/tasks"),
  createTask: (input: {
    title: string;
    description?: string;
    assignee: string;
    dueDate?: string;
    priority: "low" | "medium" | "high";
    status?: "todo" | "in-progress" | "done";
  }) =>
    request<{ task: Task }>("/tasks", {
      method: "POST",
      body: JSON.stringify(input)
    }),
  updateTask: (id: string, patch: Partial<Pick<Task, "status" | "assignee" | "priority">>) =>
    request<{ task: Task }>(`/tasks/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch)
    }),
  analytics: () => request<AnalyticsOverview>("/analytics/overview")
};
