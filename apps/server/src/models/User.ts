import { Schema, model, type InferSchemaType } from "mongoose";
import type { Role } from "../types/index.js";

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["admin", "member"] satisfies Role[], default: "member" },
    avatarUrl: { type: String },
    teamName: { type: String, default: "Product Operations" },
    refreshTokenHash: { type: String }
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        const output = ret as Record<string, unknown>;
        output.id = output._id?.toString();
        delete output._id;
        delete output.__v;
        delete output.passwordHash;
        delete output.refreshTokenHash;
      }
    }
  }
);

export type UserDocument = InferSchemaType<typeof userSchema> & { _id: { toString(): string } };
export const User = model("User", userSchema);
