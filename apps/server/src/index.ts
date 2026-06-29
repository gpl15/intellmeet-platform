import http from "node:http";
import { Server } from "socket.io";
import { connectDatabase } from "./config/db.js";
import { env } from "./config/env.js";
import { memoryStore } from "./data/memoryStore.js";
import { createApp } from "./app.js";
import { registerSocketHandlers } from "./sockets/registerSocketHandlers.js";

async function bootstrap() {
  await connectDatabase();
  await memoryStore.seed();

  const app = createApp();
  const server = http.createServer(app);
  const io = new Server(server, {
    cors: {
      origin: env.CLIENT_URL,
      credentials: true
    }
  });

  registerSocketHandlers(io);

  server.listen(env.PORT, () => {
    console.info(`[server] IntellMeet API running on http://localhost:${env.PORT}`);
    console.info("[server] Demo user: admin@intellmeet.dev / Password123!");
  });

  const shutdown = () => {
    console.info("[server] Shutting down...");
    io.close();
    server.close(() => process.exit(0));
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

bootstrap().catch((error) => {
  console.error(error);
  process.exit(1);
});
