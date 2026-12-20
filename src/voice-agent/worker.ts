// LiveKit agent framework: AgentSession drives the realtime voice pipeline,
// defineAgent registers this worker's entry, and cli/ServerOptions let this
// script run as a standalone worker process that LiveKit dispatches jobs to.
import { createServer } from "node:http";
import {
  Agent,
  AgentSession,
  AgentSessionEventTypes,
  cli,
  defineAgent,
  ServerOptions,
  type ChatContext,
  type JobContext,
} from "@livekit/agents";
import { STT as DeepgramSTT } from "@livekit/agents-plugin-deepgram";
import { TTS as DeepgramTTS } from "@livekit/agents-plugin-deepgram";
import {
  buildAgentSystemPrompt,
  loadPublishedVoiceAgent,
  type ChatMessage,
} from "@/lib/ai/agents/runtime";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { calls, projects, type Agent as AgentRow } from "@/lib/db/schema";
import type {
  CallMetrics,
  CallStatus,
  CallTurn,
  CallTurnMetrics,
} from "@/lib/analytics/types";
import { isValidUuid } from "@/lib/ai/retrieval";
import { answerTurn } from "@/lib/ai/voice/answer";

// Fallbacks used when an agent row omits voice config.
const DEFAULT_STT_MODEL = "nova-3";
const DEFAULT_TTS_MODEL = "aura-2-andromeda-en";
const DEFAULT_LANGUAGE = "en";
const DEFAULT_END_CALL_KEYWORD = "end call";

type VoiceSettings = {
  sttModel: string;
  ttsModel: string;
  language: string;
  endCallKeyword: string;
  greeting: string;
  interruptionSensitivity: "low" | "medium" | "high";
};

/**
 * Maps the agent's `voiceConfig`/`config` onto concrete voice settings with
 * safe defaults, since both may be sparse or absent for older agents.
 */
function resolveVoiceSettings(agent: AgentRow): VoiceSettings {
  const voiceConfig = (agent.voiceConfig ?? {}) as Partial<{
    voiceId: string;
    language: string;
    interruptionSensitivity: "low" | "medium" | "high";
    endCallKeyword: string;
  }>;
  const config = (agent.config ?? {}) as Partial<{ greeting: string }>;

  const language = voiceConfig.language?.trim() || DEFAULT_LANGUAGE;
  // nova-3 is English-only; switch to the multilingual model for other languages.
  const sttModel = language === "en" ? DEFAULT_STT_MODEL : "nova-3-multilingual";

  const voiceId = voiceConfig.voiceId?.trim();
  let ttsModel = DEFAULT_TTS_MODEL;
  if (voiceId?.startsWith("aura-2-")) {
    ttsModel = voiceId;
  } else if (voiceId?.startsWith("aura-")) {
    // Legacy aura-* ids map onto the aura-2 family.
    ttsModel = voiceId.replace(/^aura-/, "aura-2-");
  }

  return {
    sttModel,
    ttsModel,
    language,
    interruptionSensitivity: voiceConfig.interruptionSensitivity ?? "medium",
    endCallKeyword:
      voiceConfig.endCallKeyword?.trim().toLowerCase() || DEFAULT_END_CALL_KEYWORD,
    greeting:
      config.greeting?.trim() ||
      `Hi! This is ${agent.name}. How can I help you today?`,
  };
}

/** Interruption tuning per the agent's configured sensitivity. */
function interruptionForSensitivity(
  level: "low" | "medium" | "high" | undefined,
) {
  switch (level) {
    case "low":
      // Hard to interrupt: the user must speak substantially longer.
      return { enabled: true, minDuration: 1200, minWords: 6 };
    case "high":
      // Easy to interrupt: any short utterance barges in.
      return { enabled: true, minDuration: 250, minWords: 1 };
    case "medium":
    default:
      return {}; // framework defaults
  }
}

/**
 * Extracts the agent id from the deterministic room name minted by
 * `createVoiceSession` (`agent-<agentId>-<epochMs>`), or null when the room
 * was not created by this app.
 */
function parseAgentIdFromRoom(roomName: string | undefined): string | null {
  if (!roomName) return null;
  const PREFIX = "agent-";
  if (!roomName.startsWith(PREFIX)) return null;
  const candidate = roomName.slice(PREFIX.length, PREFIX.length + 36);
  return isValidUuid(candidate) ? candidate : null;
}

function isEndCallKeyword(query: string, keyword: string): boolean {
  return query.toLowerCase().includes(keyword);
}

function emptyTurnMetrics(): CallTurnMetrics {
  return {
    sttMs: null,
    retrievalMs: null,
    llmTtftMs: null,
    llmTotalMs: null,
    ttsMs: null,
    e2eMs: null,
  };
}

/** Call-level summary of the per-turn timings captured during the session. */
function summarizeTurnMetrics(turns: CallTurnMetrics[]): CallMetrics["call"] {
  const values = turns
    .map((turn) => turn.e2eMs)
    .filter((value): value is number => value !== null);
  const ttftValues = turns
    .map((turn) => turn.llmTtftMs)
    .filter((value): value is number => value !== null);
  if (values.length === 0 && ttftValues.length === 0) return null;
  const avg = (numbers: number[]) =>
    Math.round(numbers.reduce((total, n) => total + n, 0) / numbers.length);
  return {
    avgE2eMs: values.length ? avg(values) : null,
    avgLlmTtftMs: ttftValues.length ? avg(ttftValues) : null,
    worstE2eMs: values.length ? Math.round(Math.max(...values)) : null,
  };
}

/** Flattens the LiveKit chat context into the app's ChatMessage[] shape. */
function historyFromChatCtx(chatCtx: ChatContext): ChatMessage[] {
  const messages: ChatMessage[] = [];
  for (const item of chatCtx.items) {
    if (item.type !== "message") continue;
    const role = item.role;
    if (role !== "user" && role !== "assistant") continue;
    const content = (item.textContent ?? "").trim();
    if (!content) continue;
    messages.push({ role, content });
  }
  return messages;
}

export default defineAgent({
  entry: async (ctx: JobContext) => {
    await ctx.connect();

    const agentId = parseAgentIdFromRoom(ctx.room.name);
    if (!agentId) {
      ctx.shutdown(
        `Room "${ctx.room.name}" has no agent id; refusing to run voice agent`,
      );
      return;
    }

    const agentRow = await loadPublishedVoiceAgent(agentId);
    if (!agentRow) {
      ctx.shutdown(
        `Agent ${agentId} is missing, unpublished, or not a voice agent`,
      );
      return;
    }

    // Analytics capture: resolve the owning workspace and open a call row
    // before the realtime loop starts. Everything below mutates this row.
    const [project] = await db
      .select({ workspaceId: projects.workspaceId })
      .from(projects)
      .where(eq(projects.id, agentRow.projectId))
      .limit(1);
    if (!project) {
      ctx.shutdown(`Agent ${agentId} has no project; refusing to run voice agent`);
      return;
    }

    const workspaceId = project.workspaceId;
    const startedAt = new Date();
    const [call] = await db
      .insert(calls)
      .values({ workspaceId, agentId: agentRow.id, startedAt })
      .returning({ id: calls.id });
    const callId = call.id;
    const turns: CallTurn[] = [];

    // Stage timings for the current call. `pendingTurnMetrics` is mutated when
    // LiveKit reports the first spoken audio frame, after `answerTurn` returns.
    const turnMetrics: CallTurnMetrics[] = [];
    let pendingTurnMetrics: CallTurnMetrics | null = null;
    let pendingReplyReadyAt = 0;
    let pendingTurnStartedAt = 0;
    let lastUserTranscriptAt: number | null = null;
    let latestTranscriptionDelayMs: number | null = null;

    async function finalizeCall(status: Extract<CallStatus, "completed" | "failed">) {
      const endedAt = new Date();
      const values = {
        status,
        endedAt,
        durationMs: endedAt.getTime() - startedAt.getTime(),
        metricsJson: {
          turns: turnMetrics,
          call: summarizeTurnMetrics(turnMetrics),
        },
      };

      if (status === "completed") {
        const userTurns = turns.filter((turn) => turn.role === "user");
        const firstQuery = userTurns[0]?.content ?? "";
        const trimmed =
          firstQuery.length > 120 ? `${firstQuery.slice(0, 120)}…` : firstQuery;
        await db
          .update(calls)
          .set({
            ...values,
            transcriptJson: turns,
            summary: userTurns.length
              ? `${trimmed} (${userTurns.length} turn${userTurns.length === 1 ? "" : "s"})`
              : "No user turns",
          })
          .where(and(eq(calls.id, callId), eq(calls.workspaceId, workspaceId)));
        return;
      }

      await db
        .update(calls)
        .set(values)
        .where(and(eq(calls.id, callId), eq(calls.workspaceId, workspaceId)));
    }

    if (!process.env.DEEPGRAM_API_KEY) {
      await finalizeCall("failed");
      ctx.shutdown(
        "Missing environment variable DEEPGRAM_API_KEY. Add it to your .env " +
          "file (see .env.example) to use the voice runtime.",
      );
      return;
    }

    const settings = resolveVoiceSettings(agentRow);
    // STT transcribes the caller in the resolved language; TTS speaks replies.
    // Note: the TTS voice (ttsModel) selects the output language via the
    // configured voiceId, not directly from `settings.language`.
    const stt = new DeepgramSTT({
      model: settings.sttModel,
      language: settings.language,
    });
    const tts = new DeepgramTTS({ model: settings.ttsModel });

    // Build the agent: it holds the system prompt and, on each completed user
    // turn, commits history, checks for the end-call keyword, gets a reply via
    // answerTurn(), and speaks it back.
    const agent = Agent.create({
      id: agentRow.id,
      instructions: buildAgentSystemPrompt(agentRow),
      onUserTurnCompleted: async (ctx, chatCtx, newMessage) => {
        const query = (newMessage.rawTextContent ?? "").trim();
        console.log(`[worker:${agentId}] user turn: "${query}"`);
        if (!query) return;

        // The framework only commits the user turn when a reply pipeline runs;
        // commit it ourselves so the next turn carries history.
        ctx.agent._chatCtx.insert(newMessage);
        ctx.session.history.insert(newMessage);

        if (isEndCallKeyword(query, settings.endCallKeyword)) {
          ctx.session.shutdown({ drain: false, reason: "end_call_keyword" });
          return;
        }

        const history: ChatMessage[] = [
          ...historyFromChatCtx(chatCtx),
          { role: "user" as const, content: query },
        ];
        const metrics = emptyTurnMetrics();
        metrics.sttMs = latestTranscriptionDelayMs;
        latestTranscriptionDelayMs = null;
        pendingTurnMetrics = metrics;
        pendingTurnStartedAt = lastUserTranscriptAt ?? Date.now();

        turns.push({ role: "user", content: query });
        const reply = await answerTurn(query, agentRow, history, (text) => {
          turns.push({ role: "assistant", content: text });
        }, metrics);
        pendingReplyReadyAt = Date.now();
        turnMetrics.push(metrics);
        ctx.session.say(reply);
      },
    });

    // The session wires STT + TTS together and drives the realtime call loop.
    const session = new AgentSession({
      stt,
      tts,
      turnHandling: {
        interruption: interruptionForSensitivity(
          settings.interruptionSensitivity,
        ),
      },
    });

    // Stage timing hooks. STT delay comes from the framework's EOU metrics;
    // TTS/end-to-end are derived from the first spoken frame for the pending
    // reply. These are best-effort: if a hook never fires, the field stays null.
    session.on(AgentSessionEventTypes.UserInputTranscribed, (ev) => {
      if (ev.isFinal) lastUserTranscriptAt = ev.createdAt;
    });
    session.on(AgentSessionEventTypes.MetricsCollected, (ev) => {
      if (ev.metrics.type === "eou_metrics") {
        latestTranscriptionDelayMs = ev.metrics.transcriptionDelayMs;
      }
    });
    session.on(AgentSessionEventTypes.AgentStateChanged, (ev) => {
      if (ev.newState !== "speaking" || !pendingTurnMetrics) return;
      if (pendingTurnMetrics.ttsMs === null && pendingReplyReadyAt > 0) {
        pendingTurnMetrics.ttsMs = Math.max(
          0,
          ev.createdAt - pendingReplyReadyAt,
        );
      }
      if (pendingTurnMetrics.e2eMs === null) {
        pendingTurnMetrics.e2eMs = Math.max(
          0,
          ev.createdAt - pendingTurnStartedAt,
        );
      }
    });

    // Signal that lets entry() await the session's lifetime without blocking the
    // rest of the job's cleanup wiring.
    const closed = new Promise<void>((resolve) => {
      session.on(AgentSessionEventTypes.Close, () => resolve());
    });

    // Join the room and start the realtime turn loop; the room is deleted from
    // LiveKit once the session closes.
    try {
      await session.start({
        agent,
        room: ctx.room,
        inputOptions: { deleteRoomOnClose: true },
      });
    } catch (error) {
      console.error("voice agent failed to start", error);
      await finalizeCall("failed");
      ctx.shutdown("voice agent failed to start");
      return;
    }

    // When this job shuts down, tear the session down gracefully rather than
    // letting the process die with it still open.
    ctx.addShutdownCallback(async () => {
      await session.close();
    });

    // Wait for the caller to join before speaking the greeting. If the session
    // closes first (caller already gone), skip the greeting.
    const callerJoined = await Promise.race([
      ctx.waitForParticipant().then(
        () => true,
        () => false,
      ),
      closed.then(() => false),
    ]);
    if (callerJoined) {
      await session.say(settings.greeting);
    }

    // Keep the job alive until the session closes (caller disconnect, end-call
    // keyword, or worker shutdown). RoomIO deletes the room on close with
    // deleteRoomOnClose set above.
    await closed;
    await finalizeCall("completed");
  },
});

// Render free web-service mode: expose a tiny HTTP health endpoint so the
// platform health check (and an uptime pinger) keep the worker alive.
function startHealthServer() {
  const port = Number(process.env.PORT ?? process.env.HEALTH_PORT ?? 8080);
  createServer((req, res) => {
    const ok = req.url === "/" || req.url === "/health";
    res.writeHead(ok ? 200 : 404, { "content-type": "text/plain" });
    res.end(ok ? "ok" : "not found");
  }).listen(port, "0.0.0.0", () => {
    console.log(`[health] listening on :${port}`);
  });
}

startHealthServer();

cli.runApp(new ServerOptions({ agent: import.meta.filename }));