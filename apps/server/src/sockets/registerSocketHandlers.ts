import type { Server, Socket } from "socket.io";
import { verifyAccessToken } from "../utils/tokens.js";

interface SocketUser {
  id: string;
  name: string;
  email: string;
  role: "admin" | "member";
}

interface PresenceUser extends SocketUser {
  socketId: string;
  muted: boolean;
  camera: boolean;
  screenSharing: boolean;
}

const roomParticipants = new Map<string, Map<string, PresenceUser>>();
const roomNotes = new Map<string, string>();

function authenticate(socket: Socket): SocketUser | undefined {
  const token = socket.handshake.auth?.token;
  if (!token || typeof token !== "string") return undefined;

  try {
    const payload = verifyAccessToken(token);
    return {
      id: payload.sub ?? payload.id,
      name: payload.name,
      email: payload.email,
      role: payload.role
    };
  } catch {
    return undefined;
  }
}

function emitPresence(io: Server, meetingId: string) {
  const participants = [...(roomParticipants.get(meetingId)?.values() ?? [])];
  io.to(meetingId).emit("presence:update", participants);
}

export function registerSocketHandlers(io: Server) {
  io.on("connection", (socket) => {
    const user = authenticate(socket);
    socket.data.user = user;

    socket.emit("socket:ready", {
      id: socket.id,
      authenticated: Boolean(user)
    });

    socket.on("meeting:join", ({ meetingId, guestName }: { meetingId: string; guestName?: string }) => {
      if (!meetingId) return;

      const participant: PresenceUser = {
        id: user?.id ?? socket.id,
        name: user?.name ?? guestName ?? "Guest",
        email: user?.email ?? "",
        role: user?.role ?? "member",
        socketId: socket.id,
        muted: false,
        camera: true,
        screenSharing: false
      };

      socket.join(meetingId);
      const participants = roomParticipants.get(meetingId) ?? new Map<string, PresenceUser>();
      participants.set(socket.id, participant);
      roomParticipants.set(meetingId, participants);

      socket.emit("notes:update", roomNotes.get(meetingId) ?? "");
      socket.to(meetingId).emit("meeting:user-joined", participant);
      emitPresence(io, meetingId);
    });

    socket.on("meeting:leave", ({ meetingId }: { meetingId: string }) => {
      if (!meetingId) return;
      socket.leave(meetingId);
      roomParticipants.get(meetingId)?.delete(socket.id);
      socket.to(meetingId).emit("meeting:user-left", socket.id);
      emitPresence(io, meetingId);
    });

    socket.on(
      "presence:status",
      ({
        meetingId,
        muted,
        camera,
        screenSharing
      }: {
        meetingId: string;
        muted?: boolean;
        camera?: boolean;
        screenSharing?: boolean;
      }) => {
        const participant = roomParticipants.get(meetingId)?.get(socket.id);
        if (!participant) return;
        if (typeof muted === "boolean") participant.muted = muted;
        if (typeof camera === "boolean") participant.camera = camera;
        if (typeof screenSharing === "boolean") participant.screenSharing = screenSharing;
        emitPresence(io, meetingId);
      }
    );

    socket.on(
      "chat:message",
      ({
        meetingId,
        message
      }: {
        meetingId: string;
        message: {
          id: string;
          authorName: string;
          body: string;
          createdAt: string;
        };
      }) => {
        if (!meetingId || !message?.body) return;
        io.to(meetingId).emit("chat:message", message);
      }
    );

    socket.on("notes:update", ({ meetingId, notes }: { meetingId: string; notes: string }) => {
      if (!meetingId) return;
      roomNotes.set(meetingId, notes ?? "");
      socket.to(meetingId).emit("notes:update", notes ?? "");
    });

    socket.on("ai:transcript", ({ meetingId, line }: { meetingId: string; line: string }) => {
      if (!meetingId || !line) return;
      io.to(meetingId).emit("ai:transcript", {
        line,
        createdAt: new Date().toISOString()
      });
    });

    socket.on("webrtc:signal", ({ meetingId, signal, target }: { meetingId: string; signal: unknown; target?: string }) => {
      if (!meetingId || !signal) return;
      if (target) {
        socket.to(target).emit("webrtc:signal", { from: socket.id, signal });
      } else {
        socket.to(meetingId).emit("webrtc:signal", { from: socket.id, signal });
      }
    });

    socket.on("disconnecting", () => {
      socket.rooms.forEach((room) => {
        if (room === socket.id) return;
        roomParticipants.get(room)?.delete(socket.id);
        socket.to(room).emit("meeting:user-left", socket.id);
        emitPresence(io, room);
      });
    });
  });
}
