import { FormEvent, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis
} from "recharts";
import {
  ArrowRight,
  BriefcaseBusiness,
  CalendarPlus,
  CheckCircle2,
  Clock3,
  FileText,
  ListTodo,
  Plus,
  Radio,
  Sparkles,
  Video
} from "lucide-react";
import { Link } from "react-router-dom";
import { EmptyState } from "../components/EmptyState";
import { StatusPill } from "../components/StatusPill";
import { api } from "../lib/api";
import type { TaskStatus } from "../types";

const statusColumns: Array<{ status: TaskStatus; title: string }> = [
  { status: "todo", title: "To do" },
  { status: "in-progress", title: "In progress" },
  { status: "done", title: "Done" }
];

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(value));
}

export function Dashboard() {
  const queryClient = useQueryClient();
  const defaultMeetingDate = useMemo(() => {
    const date = new Date(Date.now() + 1000 * 60 * 45);
    return date.toISOString().slice(0, 16);
  }, []);

  const [title, setTitle] = useState("Customer Success Weekly Sync");
  const [agenda, setAgenda] = useState("Review blockers, decisions, owners, and next customer follow-ups.");
  const [scheduledAt, setScheduledAt] = useState(defaultMeetingDate);
  const [taskTitle, setTaskTitle] = useState("Review renewal-risk accounts");
  const [taskAssignee, setTaskAssignee] = useState("Customer Success");

  const meetingsQuery = useQuery({
    queryKey: ["meetings"],
    queryFn: api.meetings
  });

  const tasksQuery = useQuery({
    queryKey: ["tasks"],
    queryFn: api.tasks
  });

  const analyticsQuery = useQuery({
    queryKey: ["analytics"],
    queryFn: api.analytics
  });

  const createMeeting = useMutation({
    mutationFn: api.createMeeting,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["meetings"] });
      queryClient.invalidateQueries({ queryKey: ["analytics"] });
      setTitle("");
      setAgenda("");
    }
  });

  const createTask = useMutation({
    mutationFn: api.createTask,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["analytics"] });
      setTaskTitle("");
    }
  });

  const updateTask = useMutation({
    mutationFn: ({ id, status }: { id: string; status: TaskStatus }) => api.updateTask(id, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["analytics"] });
    }
  });

  const meetings = meetingsQuery.data?.meetings ?? [];
  const tasks = tasksQuery.data?.tasks ?? [];
  const metrics = analyticsQuery.data?.metrics;

  function onCreateMeeting(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    createMeeting.mutate({
      title,
      agenda,
      scheduledAt: new Date(scheduledAt).toISOString()
    });
  }

  function onCreateTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    createTask.mutate({
      title: taskTitle,
      assignee: taskAssignee,
      priority: "medium",
      status: "todo"
    });
  }

  return (
    <div className="dashboard-grid">
      <section className="metrics-row" aria-label="Workspace metrics">
        <MetricCard icon={<Video size={20} />} label="Meetings" value={metrics?.totalMeetings ?? 0} />
        <MetricCard icon={<Radio size={20} />} label="Live now" value={metrics?.liveMeetings ?? 0} tone="green" />
        <MetricCard icon={<ListTodo size={20} />} label="Open tasks" value={metrics?.openTasks ?? 0} tone="amber" />
        <MetricCard
          icon={<Sparkles size={20} />}
          label="AI coverage"
          value={`${metrics?.aiCoverage ?? 0}%`}
          tone="violet"
        />
      </section>

      <section className="panel span-12 project-brief">
        <div className="brief-main">
          <div className="brief-tags">
            <span>Month 1</span>
            <span>Web Development</span>
            <span>1-Month Project</span>
          </div>
          <div className="section-heading tight">
            <div>
              <span className="eyebrow">
                <BriefcaseBusiness size={14} />
                Zidio Development assignment
              </span>
              <h2>IntellMeet AI-Powered Enterprise Meeting & Collaboration Platform</h2>
            </div>
            <strong className="date-window">6 Jun 2026 - 6 Jul 2026</strong>
          </div>
          <p>
            Portal brief: build an AI-powered enterprise meeting and collaboration platform for
            modern remote and hybrid teams, combining real-time video conferencing, live chat,
            screen sharing, automatic transcription, AI-generated summaries, smart action item
            extraction, and collaborative team workflows.
          </p>
        </div>
        <div className="document-pills" aria-label="Project documents">
          <span>
            <FileText size={16} />
            Instructions.pdf
          </span>
          <span>
            <FileText size={16} />
            Zidio Web.pdf
          </span>
        </div>
      </section>

      <section className="panel span-7" id="meetings">
        <div className="section-heading">
          <div>
            <span className="eyebrow">
              <Clock3 size={14} />
              Meeting queue
            </span>
            <h2>Upcoming and live meetings</h2>
          </div>
          <span className="count-badge">{meetings.length}</span>
        </div>

        <div className="meeting-list">
          {meetings.length === 0 && <EmptyState>No meetings yet.</EmptyState>}
          {meetings.map((meeting) => (
            <article className="meeting-card" key={meeting.id}>
              <div>
                <StatusPill value={meeting.status} />
                <h3>{meeting.title}</h3>
                <p>{meeting.agenda || "No agenda added."}</p>
              </div>
              <div className="meeting-card-footer">
                <span>{formatDate(meeting.scheduledAt)}</span>
                <span>{meeting.participants.length} participants</span>
                <Link className="icon-button" to={`/meetings/${meeting.id}`}>
                  <Video size={17} />
                  Join
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="panel span-5">
        <div className="section-heading">
          <div>
            <span className="eyebrow">
              <CalendarPlus size={14} />
              Schedule
            </span>
            <h2>Create meeting</h2>
          </div>
        </div>
        <form className="stack-form" onSubmit={onCreateMeeting}>
          <label className="field">
            <span>Title</span>
            <input value={title} onChange={(event) => setTitle(event.target.value)} required />
          </label>
          <label className="field">
            <span>Agenda</span>
            <textarea value={agenda} onChange={(event) => setAgenda(event.target.value)} rows={4} />
          </label>
          <label className="field">
            <span>Time</span>
            <input
              type="datetime-local"
              value={scheduledAt}
              onChange={(event) => setScheduledAt(event.target.value)}
              required
            />
          </label>
          <button className="primary-button" type="submit" disabled={createMeeting.isPending}>
            <Plus size={18} />
            {createMeeting.isPending ? "Creating..." : "Create meeting"}
          </button>
        </form>
      </section>

      <section className="panel span-7" id="tasks">
        <div className="section-heading">
          <div>
            <span className="eyebrow">
              <CheckCircle2 size={14} />
              Action board
            </span>
            <h2>Meeting-driven work</h2>
          </div>
        </div>

        <div className="kanban">
          {statusColumns.map((column) => (
            <div className="kanban-column" key={column.status}>
              <div className="kanban-title">
                <strong>{column.title}</strong>
                <span>{tasks.filter((task) => task.status === column.status).length}</span>
              </div>
              {tasks
                .filter((task) => task.status === column.status)
                .map((task) => (
                  <article className="task-card" key={task.id}>
                    <div className="task-card-top">
                      <StatusPill value={task.priority} />
                      {task.dueDate && <span>{task.dueDate}</span>}
                    </div>
                    <h3>{task.title}</h3>
                    <p>{task.description || task.assignee}</p>
                    <div className="task-actions">
                      {column.status !== "done" && (
                        <button
                          className="ghost-button"
                          type="button"
                          onClick={() =>
                            updateTask.mutate({
                              id: task.id,
                              status: column.status === "todo" ? "in-progress" : "done"
                            })
                          }
                        >
                          <ArrowRight size={16} />
                          Move
                        </button>
                      )}
                    </div>
                  </article>
                ))}
            </div>
          ))}
        </div>
      </section>

      <section className="panel span-5">
        <div className="section-heading">
          <div>
            <span className="eyebrow">
              <Plus size={14} />
              New task
            </span>
            <h2>Add follow-up</h2>
          </div>
        </div>
        <form className="stack-form" onSubmit={onCreateTask}>
          <label className="field">
            <span>Task</span>
            <input value={taskTitle} onChange={(event) => setTaskTitle(event.target.value)} required />
          </label>
          <label className="field">
            <span>Owner</span>
            <input value={taskAssignee} onChange={(event) => setTaskAssignee(event.target.value)} required />
          </label>
          <button className="primary-button" type="submit" disabled={createTask.isPending}>
            <Plus size={18} />
            {createTask.isPending ? "Adding..." : "Add task"}
          </button>
        </form>
      </section>

      <section className="panel span-7" id="analytics">
        <div className="section-heading">
          <div>
            <span className="eyebrow">
              <Sparkles size={14} />
              Productivity
            </span>
            <h2>Weekly meeting intelligence</h2>
          </div>
        </div>
        <div className="chart-frame">
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={analyticsQuery.data?.trend ?? []}>
              <defs>
                <linearGradient id="meetingFill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="5%" stopColor="#0f766e" stopOpacity={0.32} />
                  <stop offset="95%" stopColor="#0f766e" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" />
              <Tooltip />
              <Area type="monotone" dataKey="meetings" stroke="#0f766e" fill="url(#meetingFill)" />
              <Area type="monotone" dataKey="actions" stroke="#b45309" fill="#fef3c7" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="panel span-5">
        <div className="section-heading">
          <div>
            <span className="eyebrow">
              <Radio size={14} />
              Engagement
            </span>
            <h2>Collaboration mix</h2>
          </div>
        </div>
        <div className="chart-frame compact">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={analyticsQuery.data?.engagement ?? []}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" />
              <Tooltip />
              <Bar dataKey="value" fill="#2563eb" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}

function MetricCard({
  icon,
  label,
  value,
  tone = "blue"
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  tone?: "blue" | "green" | "amber" | "violet";
}) {
  return (
    <article className={`metric-card ${tone}`}>
      <div className="metric-icon">{icon}</div>
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}
