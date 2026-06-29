import { FormEvent, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Bot,
  Captions,
  CircleStop,
  ClipboardCheck,
  Download,
  FileText,
  MessageSquare,
  Mic,
  MicOff,
  Radio,
  ScreenShare,
  Send,
  Sparkles,
  UsersRound,
  Video,
  VideoOff
} from "lucide-react";
import { EmptyState } from "../components/EmptyState";
import { StatusPill } from "../components/StatusPill";
import { api } from "../lib/api";
import { getSocket } from "../lib/socket";
import { useAuthStore } from "../store/auth";
import type { Meeting, Message, PresenceUser } from "../types";

type RoomTab = "chat" | "notes" | "ai";

function timeOnly(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(value));
}

export function MeetingRoom() {
  const { id } = useParams();
  const meetingId = id ?? "";
  const user = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  const [messages, setMessages] = useState<Message[]>([]);
  const [chatBody, setChatBody] = useState("");
  const [presence, setPresence] = useState<PresenceUser[]>([]);
  const [notes, setNotes] = useState("Launch risks, customer blockers, decisions, and follow-up owners.");
  const [tab, setTab] = useState<RoomTab>("chat");
  const [transcriptLine, setTranscriptLine] = useState(
    "We need the analytics dashboard published by Friday."
  );
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [recording, setRecording] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);

  const meetingQuery = useQuery({
    queryKey: ["meeting", meetingId],
    queryFn: () => api.meeting(meetingId),
    enabled: Boolean(meetingId)
  });

  const messagesQuery = useQuery({
    queryKey: ["messages", meetingId],
    queryFn: () => api.messages(meetingId),
    enabled: Boolean(meetingId)
  });

  const meeting = meetingQuery.data?.meeting;

  useEffect(() => {
    if (messagesQuery.data?.messages) {
      setMessages(messagesQuery.data.messages);
    }
  }, [messagesQuery.data?.messages]);

  useEffect(() => {
    if (!meetingId) return;

    api.joinMeeting(meetingId).then(({ meeting: joinedMeeting }) => {
      queryClient.setQueryData(["meeting", meetingId], { meeting: joinedMeeting });
    });
  }, [meetingId, queryClient]);

  useEffect(() => {
    let disposed = false;

    async function startCamera() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setMediaError("Camera APIs are unavailable in this browser.");
          return;
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true
        });
        if (disposed) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        cameraStreamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch {
        setMediaError("Camera access was not granted.");
      }
    }

    startCamera();

    return () => {
      disposed = true;
      cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
      screenStreamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  useEffect(() => {
    if (!meetingId) return;

    const socket = getSocket();
    socket.emit("meeting:join", {
      meetingId,
      guestName: user?.name
    });

    const onPresence = (participants: PresenceUser[]) => setPresence(participants);
    const onMessage = (message: Message) => {
      setMessages((current) => {
        if (current.some((item) => item.id === message.id)) return current;
        return [...current, message];
      });
    };
    const onNotes = (nextNotes: string) => setNotes(nextNotes);
    const onTranscript = ({ line }: { line: string }) => {
      queryClient.setQueryData(["meeting", meetingId], (current: { meeting: Meeting } | undefined) => {
        if (!current?.meeting || current.meeting.transcript.includes(line)) return current;
        return {
          meeting: {
            ...current.meeting,
            transcript: [...current.meeting.transcript, line]
          }
        };
      });
    };

    socket.on("presence:update", onPresence);
    socket.on("chat:message", onMessage);
    socket.on("notes:update", onNotes);
    socket.on("ai:transcript", onTranscript);

    return () => {
      socket.emit("meeting:leave", { meetingId });
      socket.off("presence:update", onPresence);
      socket.off("chat:message", onMessage);
      socket.off("notes:update", onNotes);
      socket.off("ai:transcript", onTranscript);
    };
  }, [meetingId, queryClient, user?.name]);

  const sendMessage = useMutation({
    mutationFn: (body: string) => api.postMessage(meetingId, body),
    onSuccess: ({ message }) => {
      getSocket().emit("chat:message", { meetingId, message });
      setChatBody("");
    }
  });

  const addTranscript = useMutation({
    mutationFn: (line: string) => api.addTranscript(meetingId, line),
    onSuccess: ({ meeting: updatedMeeting }, line) => {
      queryClient.setQueryData(["meeting", meetingId], { meeting: updatedMeeting });
      getSocket().emit("ai:transcript", { meetingId, line });
      setTranscriptLine("");
    }
  });

  const completeMeeting = useMutation({
    mutationFn: () => api.completeMeeting(meetingId),
    onSuccess: ({ meeting: updatedMeeting }) => {
      queryClient.setQueryData(["meeting", meetingId], { meeting: updatedMeeting });
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["analytics"] });
    }
  });

  function emitPresence(patch: { muted?: boolean; camera?: boolean; screenSharing?: boolean }) {
    getSocket().emit("presence:status", {
      meetingId,
      ...patch
    });
  }

  function toggleMute() {
    const nextMuted = !muted;
    cameraStreamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });
    setMuted(nextMuted);
    emitPresence({ muted: nextMuted });
  }

  function toggleCamera() {
    const nextCameraOff = !cameraOff;
    cameraStreamRef.current?.getVideoTracks().forEach((track) => {
      track.enabled = !nextCameraOff;
    });
    setCameraOff(nextCameraOff);
    emitPresence({ camera: !nextCameraOff });
  }

  async function toggleScreenShare() {
    if (screenSharing) {
      screenStreamRef.current?.getTracks().forEach((track) => track.stop());
      screenStreamRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = cameraStreamRef.current;
      setScreenSharing(false);
      emitPresence({ screenSharing: false });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      screenStreamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setScreenSharing(true);
      emitPresence({ screenSharing: true });
      stream.getVideoTracks()[0]?.addEventListener("ended", () => {
        if (videoRef.current) videoRef.current.srcObject = cameraStreamRef.current;
        setScreenSharing(false);
        emitPresence({ screenSharing: false });
      });
    } catch {
      setMediaError("Screen sharing was not started.");
    }
  }

  function toggleRecording() {
    if (recording) {
      recorderRef.current?.stop();
      return;
    }

    const stream = (videoRef.current?.srcObject as MediaStream | null) ?? cameraStreamRef.current;
    if (!stream || typeof MediaRecorder === "undefined") {
      setMediaError("Recording is unavailable for this stream.");
      return;
    }

    chunksRef.current = [];
    const recorder = new MediaRecorder(stream);
    recorderRef.current = recorder;
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunksRef.current.push(event.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: "video/webm" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${meeting?.title ?? "intellmeet-recording"}.webm`;
      anchor.click();
      URL.revokeObjectURL(url);
      setRecording(false);
    };
    recorder.start();
    setRecording(true);
  }

  async function downloadSummary() {
    const blob = await api.exportMeeting(meetingId);
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${meeting?.title ?? "meeting"}-summary.md`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function submitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!chatBody.trim()) return;
    sendMessage.mutate(chatBody.trim());
  }

  function submitTranscript(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!transcriptLine.trim()) return;
    addTranscript.mutate(`${user?.name ?? "Speaker"}: ${transcriptLine.trim()}`);
  }

  if (meetingQuery.isLoading) {
    return (
      <main className="meeting-room loading-room">
        <div className="boot-mark">IM</div>
      </main>
    );
  }

  if (!meeting) {
    return (
      <main className="meeting-room loading-room">
        <EmptyState>Meeting not found.</EmptyState>
      </main>
    );
  }

  return (
    <main className="meeting-room">
      <header className="room-header">
        <Link className="icon-button" to="/app">
          <ArrowLeft size={18} />
          Back
        </Link>
        <div className="room-title">
          <StatusPill value={meeting.status} />
          <h1>{meeting.title}</h1>
          <p>{meeting.agenda}</p>
        </div>
        <button className="primary-button compact" type="button" onClick={() => completeMeeting.mutate()}>
          <Sparkles size={18} />
          {completeMeeting.isPending ? "Generating..." : "Generate AI"}
        </button>
      </header>

      <section className="room-grid">
        <div className="stage">
          <div className="video-canvas">
            <video ref={videoRef} autoPlay playsInline muted />
            {mediaError && <div className="video-placeholder">{mediaError}</div>}
            {!mediaError && cameraOff && <div className="video-placeholder">Camera paused</div>}
            <div className="recording-chip">
              <Radio size={14} />
              {recording ? "Recording" : screenSharing ? "Sharing" : "Live"}
            </div>
          </div>

          <div className="control-bar" aria-label="Meeting controls">
            <button className={`round-control ${muted ? "danger" : ""}`} type="button" onClick={toggleMute} title="Toggle microphone">
              {muted ? <MicOff size={20} /> : <Mic size={20} />}
            </button>
            <button className={`round-control ${cameraOff ? "danger" : ""}`} type="button" onClick={toggleCamera} title="Toggle camera">
              {cameraOff ? <VideoOff size={20} /> : <Video size={20} />}
            </button>
            <button className={`round-control ${screenSharing ? "active" : ""}`} type="button" onClick={toggleScreenShare} title="Share screen">
              <ScreenShare size={20} />
            </button>
            <button className={`round-control ${recording ? "danger" : ""}`} type="button" onClick={toggleRecording} title="Record">
              <CircleStop size={20} />
            </button>
          </div>

          <div className="participant-strip">
            {presence.length === 0 && <span>Waiting for presence sync...</span>}
            {presence.map((participant) => (
              <div className="participant-tile" key={participant.socketId}>
                <div className="avatar">{participant.name.slice(0, 2).toUpperCase()}</div>
                <strong>{participant.name}</strong>
                <span>
                  {participant.muted ? "Muted" : "Voice"} · {participant.camera ? "Camera" : "No camera"}
                </span>
              </div>
            ))}
          </div>
        </div>

        <aside className="room-side">
          <div className="tab-list" role="tablist" aria-label="Meeting workspace">
            <button className={tab === "chat" ? "active" : ""} type="button" onClick={() => setTab("chat")}>
              <MessageSquare size={17} />
              Chat
            </button>
            <button className={tab === "notes" ? "active" : ""} type="button" onClick={() => setTab("notes")}>
              <FileText size={17} />
              Notes
            </button>
            <button className={tab === "ai" ? "active" : ""} type="button" onClick={() => setTab("ai")}>
              <Bot size={17} />
              AI
            </button>
          </div>

          {tab === "chat" && (
            <section className="side-panel">
              <div className="side-scroll">
                {messages.length === 0 && <EmptyState>No messages yet.</EmptyState>}
                {messages.map((message) => (
                  <article className="chat-message" key={message.id}>
                    <div>
                      <strong>{message.authorName}</strong>
                      <span>{timeOnly(message.createdAt)}</span>
                    </div>
                    <p>{message.body}</p>
                  </article>
                ))}
              </div>
              <form className="send-form" onSubmit={submitMessage}>
                <input
                  value={chatBody}
                  onChange={(event) => setChatBody(event.target.value)}
                  placeholder="Message"
                />
                <button className="icon-only" type="submit" title="Send message">
                  <Send size={18} />
                </button>
              </form>
            </section>
          )}

          {tab === "notes" && (
            <section className="side-panel">
              <textarea
                className="notes-editor"
                value={notes}
                onChange={(event) => {
                  setNotes(event.target.value);
                  getSocket().emit("notes:update", { meetingId, notes: event.target.value });
                }}
              />
            </section>
          )}

          {tab === "ai" && (
            <section className="side-panel">
              <div className="ai-actions">
                <form className="send-form vertical" onSubmit={submitTranscript}>
                  <label className="field">
                    <span>Transcript line</span>
                    <textarea
                      value={transcriptLine}
                      onChange={(event) => setTranscriptLine(event.target.value)}
                      rows={3}
                    />
                  </label>
                  <button className="primary-button" type="submit" disabled={addTranscript.isPending}>
                    <Captions size={18} />
                    Add transcript
                  </button>
                </form>
                <button className="ghost-button" type="button" onClick={downloadSummary}>
                  <Download size={16} />
                  Export summary
                </button>
              </div>

              <div className="ai-summary">
                <div className="section-heading tight">
                  <div>
                    <span className="eyebrow">
                      <Sparkles size={14} />
                      Summary
                    </span>
                    <h2>Meeting intelligence</h2>
                  </div>
                </div>
                <p>{meeting.summary ?? "Generate AI after adding transcript lines."}</p>
                {completeMeeting.data?.intelligence.model && (
                  <span className="model-chip">Model: {completeMeeting.data.intelligence.model}</span>
                )}
              </div>

              <div className="action-list">
                <div className="section-heading tight">
                  <div>
                    <span className="eyebrow">
                      <ClipboardCheck size={14} />
                      Action items
                    </span>
                  </div>
                  <span className="count-badge">{meeting.actionItems.length}</span>
                </div>
                {meeting.actionItems.length === 0 && <EmptyState>No action items yet.</EmptyState>}
                {meeting.actionItems.map((item) => (
                  <article className="action-item" key={item.id}>
                    <StatusPill value={item.priority} />
                    <h3>{item.title}</h3>
                    <span>{item.assignee}</span>
                  </article>
                ))}
              </div>
            </section>
          )}
        </aside>
      </section>

      <section className="transcript-band">
        <div className="section-heading tight">
          <div>
            <span className="eyebrow">
              <UsersRound size={14} />
              Live transcript
            </span>
          </div>
          <span className="count-badge">{meeting.transcript.length}</span>
        </div>
        <div className="transcript-lines">
          {meeting.transcript.length === 0 && <span>No transcript lines captured.</span>}
          {meeting.transcript.slice(-8).map((line, index) => (
            <p key={`${line}-${index}`}>{line}</p>
          ))}
        </div>
      </section>
    </main>
  );
}
