import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import { env } from "./config/env.js";
import { aiRouter } from "./routes/ai.js";
import { analyticsRouter } from "./routes/analytics.js";
import { authRouter } from "./routes/auth.js";
import { meetingRouter } from "./routes/meetings.js";
import { taskRouter } from "./routes/tasks.js";
import { teamRouter } from "./routes/team.js";
import { errorHandler, notFound } from "./middleware/error.js";
import { sendOk } from "./utils/http.js";

function isAllowedDevOrigin(origin: string) {
  return /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+):5173$/.test(
    origin
  );
}

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" }
    })
  );
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }

        if (origin === env.CLIENT_URL) {
          callback(null, true);
          return;
        }

        if (env.NODE_ENV !== "production" && isAllowedDevOrigin(origin)) {
          callback(null, true);
          return;
        }

        callback(new Error(`CORS blocked for origin ${origin}`));
      },
      credentials: true
    })
  );
  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());
  app.use(morgan(env.NODE_ENV === "production" ? "combined" : "dev"));

  app.get("/health", (_req, res) => {
    sendOk(res, {
      status: "ok",
      service: "intellmeet-api",
      timestamp: new Date().toISOString()
    });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/meetings", meetingRouter);
  app.use("/api/ai", aiRouter);
  app.use("/api/tasks", taskRouter);
  app.use("/api/analytics", analyticsRouter);
  app.use("/api/team", teamRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
