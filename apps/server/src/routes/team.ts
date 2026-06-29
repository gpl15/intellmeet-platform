import { Router } from "express";
import { memoryStore } from "../data/memoryStore.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler, sendOk } from "../utils/http.js";

const router = Router();

router.use(requireAuth);

router.get(
  "/workspaces",
  asyncHandler(async (_req, res) => {
    const users = [...memoryStore.users.values()].map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      avatarUrl: user.avatarUrl,
      teamName: user.teamName
    }));

    return sendOk(res, {
      workspaces: [
        {
          id: "product-operations",
          name: "Product Operations",
          members: users,
          projects: [
            { id: "launch", name: "Launch Readiness", health: "On track" },
            { id: "analytics", name: "Activation Analytics", health: "At risk" }
          ]
        }
      ]
    });
  })
);

export { router as teamRouter };
