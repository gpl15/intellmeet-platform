import bcrypt from "bcryptjs";
import { connectDatabase, isDatabaseConnected } from "./config/db.js";
import { memoryStore } from "./data/memoryStore.js";
import { Meeting } from "./models/Meeting.js";
import { Task } from "./models/Task.js";
import { User } from "./models/User.js";

async function seed() {
  await connectDatabase();

  if (!isDatabaseConnected()) {
    await memoryStore.seed();
    console.info("Seeded the in-memory demo store.");
    return;
  }

  const passwordHash = await bcrypt.hash("Password123!", 12);
  const admin = await User.findOneAndUpdate(
    { email: "admin@intellmeet.dev" },
    {
      name: "Aarav Sharma",
      email: "admin@intellmeet.dev",
      passwordHash,
      role: "admin",
      teamName: "Product Operations"
    },
    { upsert: true, new: true }
  );

  const meeting = await Meeting.findOneAndUpdate(
    { title: "Q2 Product Launch Sync" },
    {
      title: "Q2 Product Launch Sync",
      agenda:
        "Finalize launch owners, confirm analytics milestones, and unblock customer success enablement.",
      scheduledAt: new Date(Date.now() + 1000 * 60 * 30),
      status: "live",
      host: admin.id,
      participants: [
        {
          user: admin.id,
          name: admin.name,
          email: admin.email,
          role: admin.role
        }
      ],
      transcript: [
        "Aarav: We need customer success to finish the launch checklist by Friday.",
        "Maya: I will prepare the enablement deck and share it with sales tomorrow.",
        "Aarav: Analytics needs a dashboard for activation, retention, and support tickets."
      ],
      summary:
        "The team aligned on launch readiness, enablement, and analytics reporting. The activation dashboard remains the key dependency.",
      actionItems: [
        {
          id: "demo-action-1",
          title: "Finish customer success launch checklist",
          assignee: "Customer Success",
          dueDate: "Friday",
          status: "todo",
          priority: "high"
        }
      ]
    },
    { upsert: true, new: true }
  );

  await Task.findOneAndUpdate(
    { title: "Publish activation analytics dashboard" },
    {
      title: "Publish activation analytics dashboard",
      assignee: "Data Platform",
      description: "Track activation, retention, and support ticket volume.",
      sourceMeeting: meeting.id,
      dueDate: "Friday",
      status: "todo",
      priority: "high"
    },
    { upsert: true, new: true }
  );

  console.info("Seeded MongoDB demo data.");
}

seed()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
