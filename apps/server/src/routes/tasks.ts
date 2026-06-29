import { Router } from "express";
import { z } from "zod";
import { isDatabaseConnected } from "../config/db.js";
import { memoryStore } from "../data/memoryStore.js";
import { requireAuth } from "../middleware/auth.js";
import { Task } from "../models/Task.js";
import { taskFromDoc } from "../services/serializers.js";
import { asyncHandler, HttpError, sendCreated, sendOk } from "../utils/http.js";

const router = Router();

router.use(requireAuth);

const taskSchema = z.object({
  title: z.string().min(2),
  description: z.string().optional(),
  assignee: z.string().min(1).default("Unassigned"),
  sourceMeetingId: z.string().optional(),
  dueDate: z.string().optional(),
  status: z.enum(["todo", "in-progress", "done"]).default("todo"),
  priority: z.enum(["low", "medium", "high"]).default("medium")
});

const taskPatchSchema = taskSchema
  .pick({ assignee: true, status: true, priority: true })
  .partial()
  .refine((value) => Object.keys(value).length > 0, "At least one field is required");

function routeParam(value: string | string[]) {
  return Array.isArray(value) ? value[0] ?? "" : value;
}

router.get(
  "/",
  asyncHandler(async (_req, res) => {
    if (isDatabaseConnected()) {
      const tasks = await Task.find().sort({ createdAt: -1 });
      return sendOk(res, { tasks: tasks.map(taskFromDoc) });
    }

    return sendOk(res, { tasks: [...memoryStore.tasks.values()] });
  })
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const input = taskSchema.parse(req.body);

    if (isDatabaseConnected()) {
      const task = await Task.create({
        ...input,
        sourceMeeting: input.sourceMeetingId
      });
      return sendCreated(res, { task: taskFromDoc(task) });
    }

    const task = memoryStore.createTask(input);
    return sendCreated(res, { task });
  })
);

router.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const taskId = routeParam(req.params.id);
    const input = taskPatchSchema.parse(req.body);

    if (isDatabaseConnected()) {
      const task = await Task.findByIdAndUpdate(taskId, input, { new: true });
      if (!task) throw new HttpError(404, "Task not found");
      return sendOk(res, { task: taskFromDoc(task) });
    }

    const task = memoryStore.updateTask(taskId, input);
    if (!task) throw new HttpError(404, "Task not found");
    return sendOk(res, { task });
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const taskId = routeParam(req.params.id);

    if (isDatabaseConnected()) {
      await Task.findByIdAndDelete(taskId);
    } else {
      memoryStore.tasks.delete(taskId);
    }

    return sendOk(res, { ok: true });
  })
);

export { router as taskRouter };
