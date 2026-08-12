// =============================================================================
// SocraticKid — Admin Experiments Page
// /admin/experiments — System logs, chat sessions, research metrics live view
// =============================================================================

import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";

async function getExperimentData() {
  const [logs, frictionEvents, successfulReflections, statusDist, knowledgeDist] = await Promise.all([
    prisma.systemLog.findMany({ take: 15, orderBy: { createdAt: "desc" }, include: { user: { select: { name: true, email: true } } } }),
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
  ]);

  return { logs, frictionEvents, successfulReflections, statusDist, knowledgeDist };
}

const STATUS_LABELS: Record<string, { label: string; color: string; bg: string }> = {
  GREETING:            { label: "Chào hỏi",          color: "#94a3b8", bg: "rgba(148,163,184,0.1)" },
  CORRECT:             { label: "✅ Đúng",            color: "#34d399", bg: "rgba(52,211,153,0.1)" },
  HINT:                { label: "💡 Gợi ý",           color: "#818cf8", bg: "rgba(129,140,248,0.1)" },
  WRONG_FIRST_ATTEMPT: { label: "❌ Sai lần đầu",     color: "#f97316", bg: "rgba(249,115,22,0.1)" },
  REFLECTION_REQUIRED: { label: "🔒 Friction",        color: "#f59e0b", bg: "rgba(245,158,11,0.1)" },
  REFLECTION_WEAK:     { label: "⚠️ Phản tư yếu",     color: "#fb923c", bg: "rgba(251,146,60,0.1)" },
  OFF_TOPIC:           { label: "🚫 Ngoài chủ đề",    color: "#ef4444", bg: "rgba(239,68,68,0.1)" },
  CHAT:                { label: "💬 Trao đổi",         color: "#64748b", bg: "rgba(100,116,139,0.1)" },
};

export default async function ExperimentsPage() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "ADMIN") redirect("/");

  const data = await getExperimentData();
  const totalSessions = await prisma.chatSession.count();
  const rqr = totalSessions > 0 ? ((data.successfulReflections / totalSessions) * 100).toFixed(1) : "0";

  return (
    <div>
      <div style={{ marginBottom: 28 }}>
        <h2 style={{ margin: 0, color: "#fff", fontWeight: 700, fontSize: 22 }}>🔬 Dữ liệu Thực nghiệm</h2>
        <p style={{ margin: "4px 0 0", color: "#64748b", fontSize: 13 }}>
          Phân tích chỉ số sư phạm để đánh giá hiệu quả Intentional Friction
        </p>
      </div>

      {/* Research Metrics Summary */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(200px,1fr))", gap: 14, marginBottom: 28 }}>
        {[
          { label: "Friction Events", value: data.frictionEvents, color: "#f59e0b", note: "Tổng số lần học sinh bị chặn gợi ý" },
          { label: "Successful Reflections", value: data.successfulReflections, color: "#34d399", note: "Friction → Hint/Correct thành công" },
          { label: "Reflection Quality Rate", value: `${rqr}%`, color: "#818cf8", note: "Tỉ lệ phiên học vượt qua friction" },
        ].map((m) => (
          <div key={m.label} style={{ padding: "18px 20px", borderRadius: 14, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.04)" }}>
            <div style={{ color: m.color, fontWeight: 700, fontSize: 26, letterSpacing: "-1px" }}>{m.value}</div>
            <div style={{ color: "#f1f5f9", fontSize: 13, fontWeight: 500, marginTop: 4 }}>{m.label}</div>
            <div style={{ color: "#475569", fontSize: 11, marginTop: 4, lineHeight: 1.4 }}>{m.note}</div>
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 28 }}>
        {/* Agent Status Distribution */}
        <div style={{ borderRadius: 14, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.04)", overflow: "hidden" }}>
          <div style={{ padding: "14px 18px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
            <h3 style={{ margin: 0, color: "#f1f5f9", fontSize: 14, fontWeight: 600 }}>📊 Phân bổ Agent Status</h3>
          </div>
          <div style={{ padding: "12px 18px", display: "flex", flexDirection: "column", gap: 8 }}>
            {data.statusDist.map((s: { status: string | null; _count: { id: number } }) => {
              const cfg = STATUS_LABELS[s.status ?? ""] ?? { label: s.status, color: "#64748b", bg: "rgba(100,116,139,0.1)" };
              return (
                <div key={s.status ?? "unknown"} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ padding: "2px 8px", borderRadius: 999, background: cfg.bg, color: cfg.color, fontSize: 11, fontWeight: 600 }}>{cfg.label}</span>
                  <span style={{ color: "#94a3b8", fontSize: 13, fontWeight: 600 }}>{s._count.id}</span>
                </div>
              );
            })}
            {data.statusDist.length === 0 && <p style={{ color: "#334155", fontSize: 13, textAlign: "center" }}>Chưa có dữ liệu</p>}
          </div>
        </div>

        {/* Knowledge Level Distribution */}
        <div style={{ borderRadius: 14, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.04)", overflow: "hidden" }}>
          <div style={{ padding: "14px 18px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
            <h3 style={{ margin: 0, color: "#f1f5f9", fontSize: 14, fontWeight: 600 }}>🎓 Phân bổ Trình độ học sinh</h3>
          </div>
          <div style={{ padding: "12px 18px", display: "flex", flexDirection: "column", gap: 8 }}>
            {data.knowledgeDist.map((k: { knowledgeLevel: string | null; _count: { id: number } }) => (
              <div key={k.knowledgeLevel ?? "unknown"} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ color: "#94a3b8", fontSize: 13 }}>
                  {k.knowledgeLevel === "BEGINNER" ? "🟢 Cơ bản" : k.knowledgeLevel === "INTERMEDIATE" ? "🟡 Trung bình" : "🟣 Nâng cao"}
                </span>
                <span style={{ color: "#f1f5f9", fontSize: 13, fontWeight: 600 }}>{k._count.id} phiên</span>
              </div>
            ))}
            {data.knowledgeDist.length === 0 && <p style={{ color: "#334155", fontSize: 13, textAlign: "center" }}>Chưa có dữ liệu</p>}
          </div>
        </div>
      </div>

      {/* System Logs */}
      <div style={{ borderRadius: 14, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.04)", overflow: "hidden" }}>
        <div style={{ padding: "14px 18px", borderBottom: "1px solid rgba(255,255,255,0.08)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ margin: 0, color: "#f1f5f9", fontSize: 14, fontWeight: 600 }}>📋 System Logs gần đây</h3>
          <a href="/api/metrics" target="_blank" rel="noreferrer" style={{ color: "#6366f1", fontSize: 12, textDecoration: "none" }}>📥 Xuất JSON →</a>
        </div>
        <div style={{ padding: "12px 18px", display: "flex", flexDirection: "column", gap: 6 }}>
          {data.logs.map((log: { id: string; action: string; createdAt: Date; user: { name: string | null; email: string } | null }) => (
            <div key={log.id} style={{ padding: "10px 12px", borderRadius: 8, background: "rgba(255,255,255,0.03)", display: "flex", gap: 12, alignItems: "flex-start" }}>
              <span style={{ color: "#475569", fontSize: 11, minWidth: 120, flexShrink: 0 }}>
                {new Date(log.createdAt).toLocaleString("vi-VN")}
              </span>
              <span style={{ color: "#818cf8", fontSize: 12, fontFamily: "monospace", minWidth: 130, flexShrink: 0 }}>{log.action}</span>
              <span style={{ color: "#64748b", fontSize: 12 }}>{log.user?.name ?? log.user?.email ?? "System"}</span>
            </div>
          ))}
          {data.logs.length === 0 && <p style={{ color: "#334155", fontSize: 13, textAlign: "center", padding: "16px 0" }}>Chưa có log nào</p>}
        </div>
      </div>
    </div>
  );
}
