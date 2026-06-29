import { Schema, model, type InferSchemaType } from "mongoose";
import type { MeetingStatus, Priority, Role, TaskStatus } from "../types/index.js";

const participantSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User" },
    name: { type: String, required: true },
    email: { type: String },
    role: { type: String, enum: ["admin", "member"] satisfies Role[] },
    joinedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const actionItemSchema = new Schema(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    assignee: { type: String, default: "Unassigned" },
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
  { _id: false }
);

const meetingSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    agenda: { type: String, default: "" },
    scheduledAt: { type: Date, required: true },
    status: {
      type: String,
      enum: ["scheduled", "live", "completed"] satisfies MeetingStatus[],
      default: "scheduled"
    },
    host: { type: Schema.Types.ObjectId, ref: "User", required: true },
    participants: { type: [participantSchema], default: [] },
    transcript: { type: [String], default: [] },
    summary: { type: String },
    actionItems: { type: [actionItemSchema], default: [] },
    recordingUrl: { type: String }
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        const output = ret as Record<string, unknown>;
        output.id = output._id?.toString();
        delete output._id;
        delete output.__v;
      }
    }
  }
);

export type MeetingDocument = InferSchemaType<typeof meetingSchema> & { _id: { toString(): string } };
export const Meeting = model("Meeting", meetingSchema);
