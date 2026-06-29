import { Schema, model, type InferSchemaType } from "mongoose";

const messageSchema = new Schema(
  {
    meeting: { type: Schema.Types.ObjectId, ref: "Meeting", required: true },
    author: { type: Schema.Types.ObjectId, ref: "User" },
    authorName: { type: String, required: true },
    body: { type: String, required: true },
    type: { type: String, enum: ["message", "system", "note"], default: "message" }
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        const output = ret as Record<string, unknown>;
        output.id = output._id?.toString();
        output.meetingId = output.meeting?.toString();
        output.authorId = output.author?.toString();
        delete output._id;
        delete output.__v;
        delete output.meeting;
        delete output.author;
      }
    }
  }
);

export type MessageDocument = InferSchemaType<typeof messageSchema> & { _id: { toString(): string } };
export const Message = model("Message", messageSchema);
