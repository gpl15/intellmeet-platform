import { Router } from "express";
import { z } from "zod";
import { isDatabaseConnected } from "../config/db.js";
import { memoryStore } from "../data/memoryStore.js";
import { requireAuth } from "../middleware/auth.js";
import { Meeting } from "../models/Meeting.js";
import { Message } from "../models/Message.js";
import { Task } from "../models/Task.js";
import { User } from "../models/User.js";
import { generateMeetingIntelligence } from "../services/aiService.js";
import { meetingFromDoc, messageFromDoc, publicUserFromDoc } from "../services/serializers.js";
import type { PublicUser } from "../types/index.js";
import { asyncHandler, HttpError, sendCreated, sendOk } from "../utils/http.js";

const router = Router();

router.use(requireAuth);

const createMeetingSchema = z.object({
  title: z.string().min(3),
  agenda: z.string().optional(),
  scheduledAt: z.string().datetime().or(z.string().min(4))
});

const messageSchema = z.object({
  body: z.string().min(1).max(2000),
  type: z.enum(["message", "system", "note"]).optional()
});

const transcriptSchema = z.object({
  line: z.string().min(1).max(4000)
});

function routeParam(value: string | string[]) {
  return Array.isArray(value) ? value[0] ?? "" : value;
}

async function getCurrentUser(reqUser: Express.Request["user"]): Promise<PublicUser> {
  if (!reqUser) throw new HttpError(401, "Authentication required");

  if (isDatabaseConnected()) {
    const found = await User.findById(reqUser.id);
    if (found) return publicUserFromDoc(found);
  } else {
    const found = memoryStore.findUserById(reqUser.id);
    if (found) return found;
  }

  return reqUser;
}

router.get(
  "/",
  asyncHandler(async (_req, res) => {
    if (isDatabaseConnected()) {
      const meetings = await Meeting.find()
        .populate("host", "name email role avatarUrl teamName")
        .sort({ scheduledAt: 1 });
      return sendOk(res, { meetings: meetings.map(meetingFromDoc) });
    }

    return sendOk(res, { meetings: [...memoryStore.meetings.values()] });
  })
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const input = createMeetingSchema.parse(req.body);
    const user = await getCurrentUser(req.user);

    if (isDatabaseConnected()) {
      const created = await Meeting.create({
        title: input.title,
        agenda: input.agenda,
        scheduledAt: new Date(input.scheduledAt),
        host: user.id,
        participants: [
          {
            user: user.id,
            name: user.name,
            email: user.email,
            role: user.role
          }
        ]
      });
      await created.populate("host", "name email role avatarUrl teamName");
      return sendCreated(res, { meeting: meetingFromDoc(created) });
    }

    const meeting = memoryStore.createMeeting({
      title: input.title,
      agenda: input.agenda,
      scheduledAt: new Date(input.scheduledAt).toISOString(),
      host: user
    });
    return sendCreated(res, { meeting });
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const meetingId = routeParam(req.params.id);

    if (isDatabaseConnected()) {
      const meeting = await Meeting.findById(meetingId).populate(
        "host",
        "name email role avatarUrl teamName"
      );
      if (!meeting) throw new HttpError(404, "Meeting not found");
      return sendOk(res, { meeting: meetingFromDoc(meeting) });
    }

    const meeting = memoryStore.meetings.get(meetingId);
    if (!meeting) throw new HttpError(404, "Meeting not found");
    return sendOk(res, { meeting });
  })
);

router.post(
  "/:id/join",
  asyncHandler(async (req, res) => {
    const meetingId = routeParam(req.params.id);
    const user = await getCurrentUser(req.user);

    if (isDatabaseConnected()) {
      const meeting = await Meeting.findById(meetingId);
      if (!meeting) throw new HttpError(404, "Meeting not found");

      const alreadyParticipant = meeting.participants.some(
        (participant) => participant.user?.toString() === user.id || participant.email === user.email
      );

      if (!alreadyParticipant) {
        meeting.participants.push({
          user: user.id as never,
          name: user.name,
          email: user.email,
          role: user.role,
          joinedAt: new Date()
        });
      }
      meeting.status = "live";
      await meeting.save();
      await meeting.populate("host", "name email role avatarUrl teamName");
      return sendOk(res, { meeting: meetingFromDoc(meeting) });
    }

    const meeting = memoryStore.addParticipant(meetingId, user);
    if (!meeting) throw new HttpError(404, "Meeting not found");
    return sendOk(res, { meeting });
  })
);

router.get(
  "/:id/messages",
  asyncHandler(async (req, res) => {
    const meetingId = routeParam(req.params.id);

    if (isDatabaseConnected()) {
      const messages = await Message.find({ meeting: meetingId }).sort({ createdAt: 1 });
      return sendOk(res, { messages: messages.map(messageFromDoc) });
    }

    return sendOk(res, { messages: memoryStore.messages.get(meetingId) ?? [] });
  })
);

router.post(
  "/:id/messages",
  asyncHandler(async (req, res) => {
    const meetingId = routeParam(req.params.id);
    const input = messageSchema.parse(req.body);
    const user = await getCurrentUser(req.user);

    if (isDatabaseConnected()) {
      const meeting = await Meeting.findById(meetingId);
      if (!meeting) throw new HttpError(404, "Meeting not found");
      const message = await Message.create({
        meeting: meetingId,
        author: user.id,
        authorName: user.name,
        body: input.body,
        type: input.type ?? "message"
      });
      return sendCreated(res, { message: messageFromDoc(message) });
    }

    const meeting = memoryStore.meetings.get(meetingId);
    if (!meeting) throw new HttpError(404, "Meeting not found");
    const message = memoryStore.addMessage({
      meetingId: meeting.id,
      authorId: user.id,
      authorName: user.name,
      body: input.body,
      type: input.type ?? "message"
    });
    return sendCreated(res, { message });
  })
);

router.post(
  "/:id/transcript",
  asyncHandler(async (req, res) => {
    const meetingId = routeParam(req.params.id);
    const input = transcriptSchema.parse(req.body);

    if (isDatabaseConnected()) {
      const meeting = await Meeting.findByIdAndUpdate(
        meetingId,
        { $push: { transcript: input.line }, $set: { status: "live" } },
        { new: true }
      ).populate("host", "name email role avatarUrl teamName");

      if (!meeting) throw new HttpError(404, "Meeting not found");
      return sendOk(res, { meeting: meetingFromDoc(meeting) });
    }

    const meeting = memoryStore.appendTranscript(meetingId, input.line);
    if (!meeting) throw new HttpError(404, "Meeting not found");
    return sendOk(res, { meeting });
  })
);

router.post(
  "/:id/complete",
  asyncHandler(async (req, res) => {
    const meetingId = routeParam(req.params.id);
    let title = "Untitled meeting";
    let transcript: string[] = [];

    if (isDatabaseConnected()) {
      const meeting = await Meeting.findById(meetingId);
      if (!meeting) throw new HttpError(404, "Meeting not found");
      title = String(meeting.title);
      transcript = meeting.transcript.map(String);
      const intelligence = await generateMeetingIntelligence(transcript, title);

      const updated = await Meeting.findByIdAndUpdate(
        meetingId,
        {
          summary: intelligence.summary,
          actionItems: intelligence.actionItems,
          status: "completed"
        },
        { new: true }
      ).populate("host", "name email role avatarUrl teamName");

      await Task.insertMany(
        intelligence.actionItems.map((item) => ({
          title: item.title,
          assignee: item.assignee,
          dueDate: item.dueDate,
          status: item.status,
          priority: item.priority,
          sourceMeeting: meetingId
        }))
      );

      return sendOk(res, {
        meeting: updated ? meetingFromDoc(updated) : undefined,
        intelligence
      });
    }

    const meeting = memoryStore.meetings.get(meetingId);
    if (!meeting) throw new HttpError(404, "Meeting not found");
    title = meeting.title;
    transcript = meeting.transcript;
    const intelligence = await generateMeetingIntelligence(transcript, title);
    const updated = memoryStore.updateMeetingIntelligence(
      meeting.id,
      intelligence.summary,
      intelligence.actionItems
    );

    intelligence.actionItems.forEach((item) => {
      memoryStore.createTask({
        title: item.title,
        assignee: item.assignee,
        sourceMeetingId: meeting.id,
        dueDate: item.dueDate,
        status: item.status,
        priority: item.priority
      });
    });

    return sendOk(res, { meeting: updated, intelligence });
  })
);

router.get(
  "/:id/export",
  asyncHandler(async (req, res) => {
    const meetingId = routeParam(req.params.id);
    let meeting;
    if (isDatabaseConnected()) {
      const found = await Meeting.findById(meetingId).populate(
        "host",
        "name email role avatarUrl teamName"
      );
      if (!found) throw new HttpError(404, "Meeting not found");
      meeting = meetingFromDoc(found);
    } else {
      meeting = memoryStore.meetings.get(meetingId);
    }

    if (!meeting) throw new HttpError(404, "Meeting not found");

    const markdown = [
      `# ${meeting.title}`,
      "",
      `Status: ${meeting.status}`,
      `Scheduled: ${meeting.scheduledAt}`,
      "",
      "## Summary",
      meeting.summary ?? "No summary generated yet.",
      "",
      "## Action Items",
      ...meeting.actionItems.map((item) => `- [${item.status}] ${item.title} — ${item.assignee}`),
      "",
      "## Transcript",
      ...meeting.transcript.map((line) => `- ${line}`)
    ].join("\n");

    res.setHeader("Content-Type", "text/markdown; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${meeting.id}-summary.md"`);
    return res.send(markdown);
  })
);

export { router as meetingRouter };
