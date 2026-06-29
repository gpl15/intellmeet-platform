import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { generateMeetingIntelligence } from "../services/aiService.js";
import { asyncHandler, sendOk } from "../utils/http.js";

const router = Router();

router.use(requireAuth);

router.post(
  "/summarize",
  asyncHandler(async (req, res) => {
    const input = z
      .object({
        title: z.string().optional(),
        transcript: z.array(z.string()).min(1)
      })
      .parse(req.body);

    const intelligence = await generateMeetingIntelligence(input.transcript, input.title);
    return sendOk(res, { intelligence });
  })
);

export { router as aiRouter };
