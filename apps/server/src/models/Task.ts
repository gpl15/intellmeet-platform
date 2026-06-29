import { Schema, model, type InferSchemaType } from "mongoose";
import type { Priority, TaskStatus } from "../types/index.js";

const taskSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String },
    assignee: { type: String, default: "Unassigned" },
    sourceMeeting: { type: Schema.Types.ObjectId, ref: "Meeting" },
    dueDate: { type: String },
    status: {
      type: String,
      enum: ["todo", "in-progress", "done"] satisfies TaskStatus[],
      default: "todo"
    },
    priority: {
      type: String,
      enum: ["low", "medium", "high"] satisfies Priority[],
      default: "medium"
    }
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        const output = ret as Record<string, unknown>;
        output.id = output._id?.toString();
        output.sourceMeetingId = output.sourceMeeting?.toString();
        delete output._id;
        delete output.__v;
        delete output.sourceMeeting;
      }
    }
  }
);

export type TaskDocument = InferSchemaType<typeof taskSchema> & { _id: { toString(): string } };
export const Task = model("Task", taskSchema);
