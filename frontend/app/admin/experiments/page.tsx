// =============================================================================
// SocraticKid — Admin Experiments Page (v4: AI Router Workflow Monitor)
// /admin/experiments — Trace Log Visualization cho 5 Specialized Agents
// =============================================================================

import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";

// ─── Types (đồng bộ schema.prisma v4) ────────────────────────────────────────

type AgentLogRaw = {
  id: string;
  sessionId: string;
  agentRole: string;          // ORCHESTRATOR | KNOWLEDGE_TRACING | MISCONCEPTION | SCAFFOLDING | SAFETY | REFLECTION | REVIEWER
  action: string;             // ASSIGN | SUBMIT | PASS | REJECT
  content: string;
  confidenceScore: number | null;
  iteration: number;
  createdAt: Date;
  session: { id: string; userId: string; user: { name: string | null; email: string } };
};

type SessionTrace = {
  sessionId: string;
  userName: string;
  startedAt: Date;
  logs: AgentLogRaw[];
  totalLLMCalls: number;
  totalRejects: number;
  didPass: boolean;
  usedFallback: boolean;
};

type ChatMessageRaw = {
  id: string;
  sender: string;             // "student" | "tutor"
  text: string;
  createdAt: Date;
};

type InternalLogEntry = {
  id: string;
  agentRole: string;
  action: string;
  content: string;
  confidenceScore: number | null;
  iteration: number;
  createdAt: Date;
};

type SessionWithLogs = {
  id: string;
  title: string | null;
  createdAt: Date;
  user: { name: string | null; email: string };
  messages: ChatMessageRaw[];
  internalLogs: InternalLogEntry[];
};

// ─── Query 1: Summary stats (AgentInternalLog aggregation) ───────────────────
async function getAgentData() {
  const [agentLogs, frictionEvents, successfulReflections, statusDist, knowledgeDist, systemLogs] =
    await Promise.all([
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (prisma as any).agentInternalLog.findMany({
        take: 200,
        orderBy: { createdAt: "desc" },
        include: { session: { select: { id: true, userId: true, user: { select: { name: true, email: true } } } } },
      }) as Promise<AgentLogRaw[]>,
      prisma.chatMessage.count({ where: { status: { in: ["WRONG_FIRST_ATTEMPT", "REFLECTION_REQUIRED", "REFLECTION_WEAK"] } } }),
      prisma.chatSession.count({
        where: {
          AND: [
            { messages: { some: { status: { in: ["WRONG_FIRST_ATTEMPT", "REFLECTION_REQUIRED", "REFLECTION_WEAK"] } } } },
            { messages: { some: { status: { in: ["HINT", "CORRECT"] } } } },
          ],
        },
      }),
      prisma.chatMessage.groupBy({ by: ["status"], _count: { id: true }, where: { status: { not: null } }, orderBy: { _count: { id: "desc" } } }),
      prisma.chatSession.groupBy({ by: ["knowledgeLevel"], _count: { id: true }, where: { knowledgeLevel: { not: null } } }),
      prisma.systemLog.findMany({ take: 10, orderBy: { createdAt: "desc" }, include: { user: { select: { name: true, email: true } } } }),
    ]);

  const sessionMap = new Map<string, SessionTrace>();
  for (const log of agentLogs) {
    if (!sessionMap.has(log.sessionId)) {
      sessionMap.set(log.sessionId, {
        sessionId: log.sessionId,
        userName: log.session?.user?.name ?? log.session?.user?.email ?? "Ẩn danh",
        startedAt: log.createdAt,
        logs: [], totalLLMCalls: 0, totalRejects: 0, didPass: false, usedFallback: false,
      });
    }
    const t = sessionMap.get(log.sessionId)!;
    t.logs.push(log);
    if (log.action === "SUBMIT") t.totalLLMCalls++;
    if (log.action === "REJECT") t.totalRejects++;
    if (log.action === "PASS") t.didPass = true;
    if (log.agentRole === "ORCHESTRATOR" && log.action === "ASSIGN" && log.iteration >= 3) t.usedFallback = true;
  }

  const traces = Array.from(sessionMap.values())
    .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())
    .slice(0, 30);

  return {
    traces,
    totalRejectsAll: traces.reduce((s, t) => s + t.totalRejects, 0),
    totalLLMCallsAll: traces.reduce((s, t) => s + t.totalLLMCalls, 0),
    sessionsWithReject: traces.filter((t) => t.totalRejects > 0).length,
    frictionEvents, successfulReflections, statusDist, knowledgeDist, systemLogs,
  };
}

// ─── Query 2: 5 ChatSession gần nhất + toàn bộ internalLogs + messages ────────
async function getSessionTraces(): Promise<SessionWithLogs[]> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sessions = await (prisma as any).chatSession.findMany({
    take: 5,
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { name: true, email: true } },
      messages: {
        orderBy: { createdAt: "asc" },
        select: { id: true, sender: true, text: true, createdAt: true },
      },
      internalLogs: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true, agentRole: true, action: true,
          content: true, confidenceScore: true, iteration: true, createdAt: true,
        },
      },
    },
  }) as SessionWithLogs[];
  return sessions;
}

const STATUS_LABELS: Record<string, { label: string; color: string; bg: string }> = {
  GREETING:            { label: "Chào hỏi",        color: "#94a3b8", bg: "rgba(148,163,184,0.1)" },
  CORRECT:             { label: "✅ Đúng",          color: "#34d399", bg: "rgba(52,211,153,0.1)" },
  HINT:                { label: "💡 Gợi ý",         color: "#818cf8", bg: "rgba(129,140,248,0.1)" },
  WRONG_FIRST_ATTEMPT: { label: "❌ Sai lần đầu",   color: "#f97316", bg: "rgba(249,115,22,0.1)" },
  REFLECTION_REQUIRED: { label: "🔒 Friction",      color: "#f59e0b", bg: "rgba(245,158,11,0.1)" },
  REFLECTION_WEAK:     { label: "⚠️ Phản tư yếu",   color: "#fb923c", bg: "rgba(251,146,60,0.1)" },
  OFF_TOPIC:           { label: "🚫 Ngoài chủ đề",  color: "#ef4444", bg: "rgba(239,68,68,0.1)" },
  CHAT:                { label: "💬 Trao đổi",       color: "#64748b", bg: "rgba(100,116,139,0.1)" },
};

// Cập nhật cho 7 roles v4 (5 Specialized Agents + Orchestrator + Reviewer)
const ROLE_ICON: Record<string, string> = {
  ORCHESTRATOR:      "🧠",
  KNOWLEDGE_TRACING: "📊",
  MISCONCEPTION:     "🔎",
  SCAFFOLDING:       "⚙️",
  SAFETY:            "🛡️",
  REFLECTION:        "🪞",
  REVIEWER:          "🔍",
};

// Màu border trái cho timeline theo role
const ROLE_BORDER_COLOR: Record<string, string> = {
  ORCHESTRATOR:      "#818cf8",
  KNOWLEDGE_TRACING: "#60a5fa",
  MISCONCEPTION:     "#c084fc",
  SCAFFOLDING:       "#a78bfa",
  SAFETY:            "#94a3b8",
  REFLECTION:        "#34d399",
  REVIEWER:          "#f87171",
};
const ACTION_STYLE: Record<string, { color: string; bg: string; label: string }> = {
  ASSIGN: { color: "#818cf8", bg: "rgba(129,140,248,0.15)", label: "ASSIGN" },
  SUBMIT: { color: "#60a5fa", bg: "rgba(96,165,250,0.12)",  label: "SUBMIT" },
  PASS:   { color: "#34d399", bg: "rgba(52,211,153,0.15)",  label: "PASS ✓" },
  REJECT: { color: "#f87171", bg: "rgba(248,113,113,0.15)", label: "REJECT ✗" },
};

export default async function ExperimentsPage() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "ADMIN") redirect("/");

  const [data, sessionTraces, totalSessions] = await Promise.all([
    getAgentData(),
    getSessionTraces(),
    prisma.chatSession.count(),
  ]);
  const rqr = totalSessions > 0 ? ((data.successfulReflections / totalSessions) * 100).toFixed(1) : "0";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>

      {/* Header */}
      <div>
        <h2 style={{ margin: 0, color: "#fff", fontWeight: 700, fontSize: 22 }}>🔬 Multi-Agent Workflow Monitor</h2>
        <p style={{ margin: "4px 0 0", color: "#64748b", fontSize: 13 }}>
          Theo dõi luồng Orchestrator → Solver → Reviewer và mọi lần Reject
        </p>
      </div>

      {/* Summary stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 14 }}>
        {[
          { label: "Tổng LLM Calls", value: data.totalLLMCallsAll, color: "#818cf8", note: "Mỗi câu hỏi ≥ 3 calls" },
          { label: "Reviewer Reject", value: data.totalRejectsAll, color: "#f87171", note: "Vi phạm nguyên tắc sư phạm" },
          { label: "Phiên có Reject", value: data.sessionsWithReject, color: "#fb923c", note: "Bị từ chối ≥ 1 lần" },
          { label: "Friction Events", value: data.frictionEvents, color: "#f59e0b", note: "Học sinh bị chặn gợi ý" },
          { label: "Successful Reflections", value: data.successfulReflections, color: "#34d399", note: "Friction → Hint/Correct" },
          { label: "Reflection Quality", value: `${rqr}%`, color: "#60a5fa", note: "Tỉ lệ vượt qua friction" },
        ].map((m) => (
          <div key={m.label} style={{ padding: "18px 20px", borderRadius: 14, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.04)" }}>
            <div style={{ color: m.color, fontWeight: 700, fontSize: 28, letterSpacing: "-1px" }}>{m.value}</div>
            <div style={{ color: "#f1f5f9", fontSize: 13, fontWeight: 500, marginTop: 4 }}>{m.label}</div>
            <div style={{ color: "#475569", fontSize: 11, marginTop: 4, lineHeight: 1.4 }}>{m.note}</div>
          </div>
        ))}
      </div>

      {/* ═══ SECTION 1: TraceLogViewer — 5 phiên mới nhất với full timeline ═══ */}
      <div style={{ borderRadius: 14, border: "1px solid rgba(129,140,248,0.2)", background: "rgba(129,140,248,0.04)", overflow: "hidden" }}>
        <div style={{ padding: "14px 18px", borderBottom: "1px solid rgba(129,140,248,0.15)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <h3 style={{ margin: 0, color: "#c7d2fe", fontSize: 15, fontWeight: 700 }}>🔬 AI Router Trace Log Viewer</h3>
            <p style={{ margin: "3px 0 0", color: "#475569", fontSize: 12 }}>5 phiên học gần nhất · Trace đầy đủ Orchestrator → Specialized Agent → Reviewer</p>
          </div>
          <span style={{ fontSize: 11, color: "#475569", background: "rgba(255,255,255,0.04)", padding: "4px 10px", borderRadius: 999, border: "1px solid rgba(255,255,255,0.06)" }}>
            PASS ≥ 0.8 confidence
          </span>
        </div>
        <div style={{ padding: "14px 18px", display: "flex", flexDirection: "column", gap: 16 }}>
          {sessionTraces.length === 0 && (
            <p style={{ color: "#334155", fontSize: 13, textAlign: "center", padding: "24px 0" }}>
              Chưa có dữ liệu. Hãy chat thử với SocraticKid để tạo AI Router logs!
            </p>
          )}
          {sessionTraces.map((sess) => {
            const studentMsgs = sess.messages.filter(m => m.sender === "student");
            const totalLLMCalls = sess.internalLogs.length;
            const hasReject = sess.internalLogs.some(l => l.action === "REJECT");
            return (
              <details key={sess.id} style={{
                borderRadius: 12, overflow: "hidden",
                border: hasReject ? "1px solid rgba(248,113,113,0.3)" : "1px solid rgba(52,211,153,0.15)",
                background: "rgba(255,255,255,0.025)",
              }}>
                <summary style={{ padding: "12px 16px", cursor: "pointer", listStyle: "none", display: "flex", alignItems: "center", gap: 10, userSelect: "none" }}>
                  <span style={{ color: "#c7d2fe", fontWeight: 600, fontSize: 13, flex: 1 }}>
                    {sess.user?.name ?? sess.user?.email ?? "Ẩn danh"}
                    <span style={{ color: "#475569", fontWeight: 400 }}> · {sess.title ?? sess.id.slice(0, 12) + "…"}</span>
                  </span>
                  {/* ⚡ LLM Calls badge */}
                  <span style={{ fontSize: 11, fontWeight: 700, padding: "3px 10px", borderRadius: 999, background: "rgba(251,191,36,0.15)", color: "#fbbf24", flexShrink: 0 }}>
                    ⚡ {totalLLMCalls} LLM Calls
                  </span>
                  {hasReject && (
                    <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 999, background: "rgba(248,113,113,0.15)", color: "#f87171", flexShrink: 0 }}>
                      ❌ Có REJECT
                    </span>
                  )}
                  <span style={{ color: "#334155", fontSize: 11, flexShrink: 0 }}>
                    {new Date(sess.createdAt).toLocaleString("vi-VN")}
                  </span>
                  <span style={{ color: "#475569" }}>▼</span>
                </summary>

                <div style={{ padding: "0 16px 16px", borderTop: "1px solid rgba(255,255,255,0.05)" }}>
                  {/* Câu hỏi học sinh */}
                  {studentMsgs.length > 0 && (
                    <div style={{ marginTop: 12, marginBottom: 10, padding: "8px 12px", borderRadius: 8, background: "rgba(99,102,241,0.08)", border: "1px solid rgba(99,102,241,0.15)" }}>
                      <span style={{ color: "#818cf8", fontSize: 11, fontWeight: 600 }}>💬 Học sinh hỏi:</span>
                      <p style={{ margin: "4px 0 0", color: "#cbd5e1", fontSize: 12, lineHeight: 1.5 }}>
                        {studentMsgs[studentMsgs.length - 1].text.slice(0, 200)}
                        {studentMsgs[studentMsgs.length - 1].text.length > 200 ? "…" : ""}
                      </p>
                    </div>
                  )}

                  {/* Vertical Timeline */}
                  {sess.internalLogs.length === 0 ? (
                    <p style={{ color: "#334155", fontSize: 12, padding: "8px 0" }}>Chưa có Internal Log cho phiên này.</p>
                  ) : (
                    <div style={{ paddingLeft: 8, marginTop: 8 }}>
                      {sess.internalLogs.map((log, idx) => {
                        const isReject = log.action === "REJECT";
                        const isPass   = log.action === "PASS";
                        const isSubmit = log.action === "SUBMIT";
                        const isAssign = log.action === "ASSIGN";
                        const borderColor = isReject ? "#ef4444" : isPass ? "#34d399" : ROLE_BORDER_COLOR[log.agentRole] ?? "#475569";
                        const actionStyle = ACTION_STYLE[log.action] ?? { color: "#64748b", bg: "rgba(100,116,139,0.1)", label: log.action };
                        const isLast = idx === sess.internalLogs.length - 1;
                        return (
                          <div key={log.id} style={{ display: "flex", gap: 10, position: "relative" }}>
                            {/* Vertical line */}
                            {!isLast && (
                              <div style={{ position: "absolute", left: 14, top: 28, bottom: -4, width: 2, background: "rgba(255,255,255,0.06)" }} />
                            )}
                            {/* Icon circle */}
                            <div style={{
                              width: 28, height: 28, borderRadius: "50%", flexShrink: 0, zIndex: 1,
                              display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13,
                              background: isReject ? "rgba(239,68,68,0.15)" : isPass ? "rgba(52,211,153,0.15)" : "rgba(255,255,255,0.05)",
                              border: `2px solid ${borderColor}`,
                              boxShadow: isReject ? "0 0 8px rgba(239,68,68,0.3)" : "none",
                            }}>
                              {ROLE_ICON[log.agentRole] ?? "🔲"}
                            </div>

                            {/* Content */}
                            <div style={{
                              flex: 1, marginBottom: 10, padding: "8px 12px", borderRadius: 10,
                              background: isReject ? "rgba(239,68,68,0.08)" : isPass ? "rgba(52,211,153,0.06)" : "rgba(255,255,255,0.03)",
                              border: isReject ? "1px solid rgba(239,68,68,0.35)" : isPass ? "1px solid rgba(52,211,153,0.2)" : `1px solid rgba(255,255,255,0.05)`,
                              borderLeft: `3px solid ${borderColor}`,
                            }}>
                              {/* Header row */}
                              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                                <span style={{ color: "#94a3b8", fontSize: 11, fontWeight: 600 }}>{log.agentRole}</span>
                                <span style={{ padding: "1px 8px", borderRadius: 999, fontSize: 10, fontWeight: 700, background: actionStyle.bg, color: actionStyle.color }}>
                                  {actionStyle.label}
                                </span>
                                {(isSubmit || isAssign) && (
                                  <span style={{ fontSize: 10, color: "#475569", background: "rgba(255,255,255,0.05)", padding: "1px 7px", borderRadius: 999 }}>
                                    iter {log.iteration}
                                  </span>
                                )}
                                {log.confidenceScore !== null && log.confidenceScore !== undefined && (
                                  <span style={{
                                    fontSize: 10, fontWeight: 700, padding: "1px 8px", borderRadius: 999,
                                    background: log.confidenceScore >= 0.8 ? "rgba(52,211,153,0.15)" : "rgba(239,68,68,0.15)",
                                    color: log.confidenceScore >= 0.8 ? "#34d399" : "#f87171",
                                  }}>
                                    score: {log.confidenceScore.toFixed(2)}
                                  </span>
                                )}
                                <span style={{ color: "#334155", fontSize: 10, marginLeft: "auto" }}>
                                  {new Date(log.createdAt).toLocaleTimeString("vi-VN")}
                                </span>
                              </div>

                              {/* Content body */}
                              {isReject && (
                                <div style={{ marginTop: 6, padding: "6px 10px", borderRadius: 6, background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)" }}>
                                  <span style={{ color: "#f87171", fontSize: 11, fontWeight: 700 }}>⛔ Lý do từ chối: </span>
                                  <details>
                                    <summary style={{ color: "#fca5a5", fontSize: 11, cursor: "pointer", listStyle: "none", display: "inline" }}>
                                      {log.content.slice(0, 80)}{log.content.length > 80 ? "… [xem thêm]" : ""}
                                    </summary>
                                    <p style={{ margin: "6px 0 0", color: "#fca5a5", fontSize: 11, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{log.content}</p>
                                  </details>
                                </div>
                              )}
                              {isPass && (
                                <p style={{ margin: "4px 0 0", color: "#6ee7b7", fontSize: 11 }}>
                                  ✅ {log.content.slice(0, 120)}
                                </p>
                              )}
                              {isSubmit && (
                                <details style={{ marginTop: 6 }}>
                                  <summary style={{ color: "#a5b4fc", fontSize: 11, cursor: "pointer", listStyle: "none" }}>
                                    📝 Bản nháp: {log.content.slice(0, 70)}{log.content.length > 70 ? "… [xem đầy đủ]" : ""}
                                  </summary>
                                  <p style={{ margin: "6px 0 0", color: "#94a3b8", fontSize: 11, lineHeight: 1.6, whiteSpace: "pre-wrap", padding: "6px 10px", background: "rgba(255,255,255,0.03)", borderRadius: 6 }}>
                                    {log.content}
                                  </p>
                                </details>
                              )}
                              {isAssign && (
                                <p style={{ margin: "4px 0 0", color: "#c7d2fe", fontSize: 11 }}>
                                  {log.content.slice(0, 150)}{log.content.length > 150 ? "…" : ""}
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </details>
            );
          })}
        </div>
      </div>

      {/* ═══ SECTION 2: Legacy 30-session aggregate traces ═══ */}
      <div style={{ borderRadius: 14, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.04)", overflow: "hidden" }}>
        <div style={{ padding: "14px 18px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
          <h3 style={{ margin: 0, color: "#f1f5f9", fontSize: 14, fontWeight: 600 }}>🕵️ Agent Session Summary (30 phiên)</h3>
          <p style={{ margin: "2px 0 0", color: "#475569", fontSize: 11 }}>Tổng hợp nhanh — click để xem từng bước log</p>
        </div>
        <div style={{ padding: "12px 18px", display: "flex", flexDirection: "column", gap: 12 }}>
          {data.traces.length === 0 && (
            <p style={{ color: "#334155", fontSize: 13, textAlign: "center", padding: "16px 0" }}>
              Chưa có dữ liệu Agent Log. Hãy thử chat với SocraticKid!
            </p>
          )}
          {data.traces.map((trace) => (
            <details
              key={trace.sessionId}
              style={{
                borderRadius: 10, overflow: "hidden",
                border: trace.totalRejects > 0
                  ? "1px solid rgba(248,113,113,0.25)"
                  : trace.didPass ? "1px solid rgba(52,211,153,0.15)" : "1px solid rgba(255,255,255,0.06)",
                background: "rgba(255,255,255,0.025)",
              }}
            >
              <summary style={{ padding: "10px 14px", cursor: "pointer", listStyle: "none", display: "flex", alignItems: "center", gap: 10, userSelect: "none" }}>
                <span style={{
                  padding: "2px 8px", borderRadius: 999, fontSize: 10, fontWeight: 700, flexShrink: 0,
                  background: trace.usedFallback ? "rgba(251,146,60,0.2)" : trace.totalRejects > 0 ? "rgba(248,113,113,0.15)" : "rgba(52,211,153,0.15)",
                  color: trace.usedFallback ? "#fb923c" : trace.totalRejects > 0 ? "#f87171" : "#34d399",
                }}>
                  {trace.usedFallback ? "⚠️ FALLBACK" : trace.totalRejects > 0 ? `❌ ${trace.totalRejects}× REJECT` : "✅ PASSED"}
                </span>
                <span style={{ color: "#94a3b8", fontSize: 12, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  <span style={{ color: "#c7d2fe", fontWeight: 600 }}>{trace.userName}</span>
                  {" · "}
                  <span style={{ fontFamily: "monospace", fontSize: 10 }}>{trace.sessionId.slice(0, 8)}…</span>
                </span>
                <span style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                  <span style={{ color: "#818cf8", fontSize: 11, background: "rgba(129,140,248,0.1)", padding: "1px 7px", borderRadius: 999 }}>{trace.totalLLMCalls} calls</span>
                </span>
                <span style={{ color: "#475569", fontSize: 10, flexShrink: 0 }}>{new Date(trace.startedAt).toLocaleString("vi-VN")}</span>
                <span style={{ color: "#475569" }}>▼</span>
              </summary>

              {/* Timeline detail */}
              <div style={{ padding: "0 14px 14px", borderTop: "1px solid rgba(255,255,255,0.05)", marginTop: 4 }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 5, marginTop: 10 }}>
                  {[...trace.logs].reverse().map((log) => {
                    const actionStyle = ACTION_STYLE[log.action] ?? { color: "#64748b", bg: "rgba(100,116,139,0.1)", label: log.action };
                    const isReject = log.action === "REJECT";
                    return (
                      <div key={log.id} style={{
                        display: "flex", gap: 8, padding: "7px 10px", borderRadius: 8, alignItems: "flex-start",
                        background: isReject ? "rgba(248,113,113,0.07)" : "rgba(255,255,255,0.02)",
                        border: isReject ? "1px solid rgba(248,113,113,0.2)" : "1px solid transparent",
                      }}>
                        <span style={{ flexShrink: 0, width: 18, height: 18, borderRadius: "50%", background: "rgba(255,255,255,0.06)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, color: "#64748b", fontWeight: 700 }}>{log.iteration}</span>
                        <span style={{ fontSize: 13, flexShrink: 0 }}>{ROLE_ICON[log.agentRole] ?? "🔲"}</span>
                        <span style={{ color: "#475569", fontSize: 10, fontWeight: 600, minWidth: 90, flexShrink: 0, paddingTop: 2 }}>{log.agentRole}</span>
                        <span style={{ padding: "1px 8px", borderRadius: 999, fontSize: 10, fontWeight: 700, background: actionStyle.bg, color: actionStyle.color, flexShrink: 0 }}>{actionStyle.label}</span>
                        <span style={{ color: isReject ? "#fca5a5" : "#64748b", fontSize: 11, lineHeight: 1.5, flex: 1 }}>
                          {isReject && <span style={{ color: "#f87171", fontWeight: 700, marginRight: 4 }}>Lý do từ chối: </span>}
                          {log.content}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </details>
          ))}
        </div>
      </div>

      {/* Bottom: Status dist + Knowledge dist */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        {[
          {
            title: "📊 Phân bổ Agent Status",
            rows: data.statusDist.map((s: { status: string | null; _count: { id: number } }) => {
              const cfg = STATUS_LABELS[s.status ?? ""] ?? { label: s.status, color: "#64748b", bg: "rgba(100,116,139,0.1)" };
              return { key: s.status ?? "unknown", left: <span style={{ padding: "2px 8px", borderRadius: 999, background: cfg.bg, color: cfg.color, fontSize: 11, fontWeight: 600 }}>{cfg.label}</span>, right: s._count.id };
            }),
          },
          {
            title: "🎓 Phân bổ Trình độ",
            rows: data.knowledgeDist.map((k: { knowledgeLevel: string | null; _count: { id: number } }) => ({
              key: k.knowledgeLevel ?? "unknown",
              left: <span style={{ color: "#94a3b8", fontSize: 13 }}>{k.knowledgeLevel === "BEGINNER" ? "🟢 Cơ bản" : k.knowledgeLevel === "INTERMEDIATE" ? "🟡 Trung bình" : "🟣 Nâng cao"}</span>,
              right: `${k._count.id} phiên`,
            })),
          },
        ].map((section) => (
          <div key={section.title} style={{ borderRadius: 14, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.04)", overflow: "hidden" }}>
            <div style={{ padding: "14px 18px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
              <h3 style={{ margin: 0, color: "#f1f5f9", fontSize: 14, fontWeight: 600 }}>{section.title}</h3>
            </div>
            <div style={{ padding: "12px 18px", display: "flex", flexDirection: "column", gap: 8 }}>
              {section.rows.length === 0
                ? <p style={{ color: "#334155", fontSize: 13, textAlign: "center" }}>Chưa có dữ liệu</p>
                : section.rows.map((row: { key: string; left: React.ReactNode; right: string | number }) => (
                  <div key={row.key} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    {row.left}
                    <span style={{ color: "#94a3b8", fontSize: 13, fontWeight: 600 }}>{row.right}</span>
                  </div>
                ))
              }
            </div>
          </div>
        ))}
      </div>

      {/* System Logs */}
      <div style={{ borderRadius: 14, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.04)", overflow: "hidden" }}>
        <div style={{ padding: "14px 18px", borderBottom: "1px solid rgba(255,255,255,0.08)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ margin: 0, color: "#f1f5f9", fontSize: 14, fontWeight: 600 }}>📋 System Logs gần đây</h3>
          <a href="/api/metrics" target="_blank" rel="noreferrer" style={{ color: "#6366f1", fontSize: 12, textDecoration: "none" }}>📥 Xuất JSON →</a>
        </div>
        <div style={{ padding: "12px 18px", display: "flex", flexDirection: "column", gap: 6 }}>
          {data.systemLogs.map((log: { id: string; action: string; createdAt: Date; user: { name: string | null; email: string } | null }) => (
            <div key={log.id} style={{ padding: "10px 12px", borderRadius: 8, background: "rgba(255,255,255,0.03)", display: "flex", gap: 12, alignItems: "flex-start" }}>
              <span style={{ color: "#475569", fontSize: 11, minWidth: 120, flexShrink: 0 }}>{new Date(log.createdAt).toLocaleString("vi-VN")}</span>
              <span style={{ color: "#818cf8", fontSize: 12, fontFamily: "monospace", minWidth: 130, flexShrink: 0 }}>{log.action}</span>
              <span style={{ color: "#64748b", fontSize: 12 }}>{log.user?.name ?? log.user?.email ?? "System"}</span>
            </div>
          ))}
          {data.systemLogs.length === 0 && <p style={{ color: "#334155", fontSize: 13, textAlign: "center", padding: "16px 0" }}>Chưa có log nào</p>}
        </div>
      </div>
    </div>
  );
}
