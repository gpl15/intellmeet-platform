import bcrypt from "bcryptjs";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { isDatabaseConnected } from "../config/db.js";
import { memoryStore } from "../data/memoryStore.js";
import { requireAuth } from "../middleware/auth.js";
import { User } from "../models/User.js";
import { publicUserFromDoc } from "../services/serializers.js";
import type { PublicUser } from "../types/index.js";
import { asyncHandler, HttpError, sendCreated, sendOk } from "../utils/http.js";
import { createTokens, verifyRefreshToken } from "../utils/tokens.js";

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  standardHeaders: "draft-8",
  legacyHeaders: false
});

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum(["admin", "member"]).optional(),
  teamName: z.string().min(2).optional()
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

router.post(
  "/register",
  authLimiter,
  asyncHandler(async (req, res) => {
    const input = registerSchema.parse(req.body);
    let user: PublicUser;

    if (isDatabaseConnected()) {
      const existing = await User.findOne({ email: input.email.toLowerCase() });
      if (existing) throw new HttpError(409, "A user with this email already exists");

      const passwordHash = await bcrypt.hash(input.password, 12);
      const created = await User.create({
        name: input.name,
        email: input.email,
        passwordHash,
        role: input.role ?? "member",
        teamName: input.teamName
      });
      user = publicUserFromDoc(created);
    } else {
      const existing = memoryStore.findUserByEmail(input.email);
      if (existing) throw new HttpError(409, "A user with this email already exists");
      user = await memoryStore.createUser(input);
    }

    return sendCreated(res, { user, tokens: createTokens(user) });
  })
);

router.post(
  "/login",
  authLimiter,
  asyncHandler(async (req, res) => {
    const input = loginSchema.parse(req.body);
    let user: PublicUser | undefined;

    if (isDatabaseConnected()) {
      const found = await User.findOne({ email: input.email.toLowerCase() });
      if (found && (await bcrypt.compare(input.password, String(found.passwordHash)))) {
        user = publicUserFromDoc(found);
      }
    } else {
      user = await memoryStore.validateUser(input.email, input.password);
    }

    if (!user) throw new HttpError(401, "Invalid email or password");

    return sendOk(res, { user, tokens: createTokens(user) });
  })
);

router.post(
  "/refresh",
  asyncHandler(async (req, res) => {
    const schema = z.object({ refreshToken: z.string().min(10) });
    const { refreshToken } = schema.parse(req.body);
    const payload = verifyRefreshToken(refreshToken);
    const userId = payload.sub ?? payload.id;

    let user: PublicUser | undefined;
    if (isDatabaseConnected()) {
      const found = await User.findById(userId);
      user = found ? publicUserFromDoc(found) : undefined;
    } else {
      user = memoryStore.findUserById(userId);
    }

    if (!user) throw new HttpError(401, "Refresh token user no longer exists");
    return sendOk(res, { user, tokens: createTokens(user) });
  })
);

router.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) throw new HttpError(401, "Authentication required");

    let user: PublicUser | undefined;
    if (isDatabaseConnected()) {
      const found = await User.findById(req.user.id);
      user = found ? publicUserFromDoc(found) : undefined;
    } else {
      user = memoryStore.findUserById(req.user.id);
    }

    if (!user) throw new HttpError(404, "User not found");
    return sendOk(res, { user });
  })
);

router.post("/logout", requireAuth, (_req, res) => sendOk(res, { ok: true }));

export { router as authRouter };
