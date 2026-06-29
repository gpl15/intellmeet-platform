import OpenAI from "openai";
import { nanoid } from "nanoid";
import { env } from "../config/env.js";
import type { ActionItem, Priority } from "../types/index.js";

const openai = env.OPENAI_API_KEY ? new OpenAI({ apiKey: env.OPENAI_API_KEY }) : undefined;

export interface MeetingIntelligence {
  summary: string;
  actionItems: ActionItem[];
  model: "openai" | "local-demo";
}

function extractDueDate(text: string) {
  const match = text.match(/\b(by|before|on)\s+([A-Za-z]+(?:day)?|\d{1,2}\/\d{1,2}|\d{4}-\d{2}-\d{2})/i);
  if (match) return match[2];
  if (/tomorrow/i.test(text)) return "Tomorrow";
  if (/friday/i.test(text)) return "Friday";
  return undefined;
}

function inferPriority(text: string): Priority {
  if (/\b(blocker|urgent|critical|must|risk|deadline|needs?)\b/i.test(text)) return "high";
  if (/\b(optional|nice to have|later|someday)\b/i.test(text)) return "low";
  return "medium";
}

function normalizeActionTitle(line: string) {
  return line
    .replace(/^[^:]+:\s*/, "")
    .replace(/\b(I|we)\s+(will|need to|should|must)\s+/i, "")
    .replace(/\bplease\s+/i, "")
    .trim()
    .replace(/[.?!]$/, "");
}

function localFallback(transcriptLines: string[]): MeetingIntelligence {
  const transcript = transcriptLines.join(" ").trim();
  const sentences = transcript
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);

  const summary =
    sentences.slice(0, 3).join(" ") ||
    "The meeting covered alignment, blockers, ownership, and next steps. Add a richer transcript to generate a more specific summary.";

  const candidateLines = transcriptLines.filter((line) =>
    /\b(will|need|needs|should|must|follow up|prepare|finish|send|share|create|publish|confirm|review|assign|own)\b/i.test(
      line
    )
  );

  const actionItems: ActionItem[] = candidateLines.slice(0, 6).map((line) => {
    const speaker = line.includes(":") ? line.split(":")[0]?.trim() : "Unassigned";
    return {
      id: nanoid(),
      title: normalizeActionTitle(line),
      assignee: speaker || "Unassigned",
      dueDate: extractDueDate(line),
      status: "todo" as const,
      priority: inferPriority(line)
    };
  });

  if (actionItems.length === 0 && transcriptLines.length > 0) {
    actionItems.push({
      id: nanoid(),
      title: "Review meeting transcript and confirm follow-up owners",
      assignee: "Meeting owner",
      dueDate: undefined,
      status: "todo",
      priority: "medium"
    });
  }

  return {
    summary,
    actionItems,
    model: "local-demo"
  };
}

function parseOpenAiPayload(content: string): Omit<MeetingIntelligence, "model"> {
  const parsed = JSON.parse(content) as {
    summary?: string;
    actionItems?: Array<Partial<ActionItem>>;
  };

  return {
    summary: parsed.summary?.trim() || "Summary unavailable.",
    actionItems: (parsed.actionItems ?? []).slice(0, 10).map((item) => ({
      id: item.id ?? nanoid(),
      title: item.title?.trim() || "Untitled action item",
      assignee: item.assignee?.trim() || "Unassigned",
      dueDate: item.dueDate,
      status: item.status === "in-progress" || item.status === "done" ? item.status : "todo",
      priority: item.priority === "high" || item.priority === "low" ? item.priority : "medium"
    }))
  };
}

export async function generateMeetingIntelligence(
  transcriptLines: string[],
  meetingTitle = "Untitled meeting"
): Promise<MeetingIntelligence> {
  if (!openai) {
    return localFallback(transcriptLines);
  }

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4.1-mini",
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "You convert enterprise meeting transcripts into concise summaries and action items. Return only JSON with summary and actionItems. Each action item needs title, assignee, dueDate when present, priority low/medium/high, and status todo."
        },
        {
          role: "user",
          content: JSON.stringify({
            meetingTitle,
            transcript: transcriptLines
          })
        }
      ]
    });

    const content = completion.choices[0]?.message.content;
    if (!content) return localFallback(transcriptLines);

    return {
      ...parseOpenAiPayload(content),
      model: "openai"
    };
  } catch (error) {
    console.warn("[ai] OpenAI request failed. Falling back to local demo intelligence.");
    console.warn(error instanceof Error ? error.message : error);
    return localFallback(transcriptLines);
  }
}
