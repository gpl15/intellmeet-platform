import { Router } from "express";
import { isDatabaseConnected } from "../config/db.js";
import { memoryStore } from "../data/memoryStore.js";
import { requireAuth } from "../middleware/auth.js";
import { Meeting } from "../models/Meeting.js";
import { Task } from "../models/Task.js";
import { asyncHandler, sendOk } from "../utils/http.js";

const router = Router();

router.use(requireAuth);

router.get(
  "/overview",
  asyncHandler(async (_req, res) => {
    let meetings;
    let tasks;

    if (isDatabaseConnected()) {
      meetings = await Meeting.find();
      tasks = await Task.find();
    } else {
      meetings = [...memoryStore.meetings.values()];
      tasks = [...memoryStore.tasks.values()];
    }

    const completedMeetings = meetings.filter((meeting) => meeting.status === "completed").length;
    const liveMeetings = meetings.filter((meeting) => meeting.status === "live").length;
    const openTasks = tasks.filter((task) => task.status !== "done").length;
    const doneTasks = tasks.filter((task) => task.status === "done").length;
    const totalActionItems = meetings.reduce(
      (count, meeting) => count + (meeting.actionItems?.length ?? 0),
      0
    );

    return sendOk(res, {
      metrics: {
        totalMeetings: meetings.length,
        liveMeetings,
        completedMeetings,
        openTasks,
        doneTasks,
        totalActionItems,
        followUpTimeSavedHours: Math.max(1, Math.round(totalActionItems * 0.75)),
        aiCoverage:
          meetings.length === 0
            ? 0
            : Math.round((meetings.filter((meeting) => Boolean(meeting.summary)).length / meetings.length) * 100)
      },
      trend: [
        { label: "Mon", meetings: 8, actions: 18 },
        { label: "Tue", meetings: 11, actions: 22 },
        { label: "Wed", meetings: 7, actions: 17 },
        { label: "Thu", meetings: 13, actions: 29 },
        { label: "Fri", meetings: 6, actions: 14 }
      ],
      engagement: [
        { name: "Video", value: 82 },
        { name: "Chat", value: 64 },
        { name: "Notes", value: 71 },
        { name: "Actions", value: 58 }
      ]
    });
  })
);

export { router as analyticsRouter };
