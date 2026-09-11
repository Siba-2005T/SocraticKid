// =============================================================================
// SocraticKid — Admin Dashboard Page
// /admin — Hiển thị số liệu tổng quan
// =============================================================================

import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import StatsCharts from "./components/StatsCharts";


async function getStats() {
  const [totalUsers, totalContents, totalSessions, completedSessions, frictionEvents, successfulReflections] =
    await Promise.all([
      prisma.user.count(),
      prisma.learningContent.count({ where: { isPublished: true } }),
      prisma.chatSession.count(),
      prisma.chatSession.count({ where: { isCompleted: true } }),
      prisma.chatMessage.count({ where: { status: { in: ["WRONG_FIRST_ATTEMPT", "REFLECTION_REQUIRED", "REFLECTION_WEAK"] } } }),
      prisma.chatSession.count({
        where: {
          AND: [
            { messages: { some: { status: { in: ["WRONG_FIRST_ATTEMPT", "REFLECTION_REQUIRED", "REFLECTION_WEAK"] } } } },
            { messages: { some: { status: { in: ["HINT", "CORRECT"] } } } },
          ],
        },
      }),
    ]);

  const recentSessions = await prisma.chatSession.findMany({
    take: 5,
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { name: true, email: true } },
      content: { select: { title: true } },
      _count: { select: { messages: true } },
    },
  });

  return { totalUsers, totalContents, totalSessions, completedSessions, frictionEvents, successfulReflections, recentSessions };
}

const StatCard = ({ icon, label, value, sub, color }: {
  icon: string; label: string; value: string | number;
  sub?: string; color: string;
}) => (
  <div style={{
    padding: "20px 22px", borderRadius: 16,
    border: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(255,255,255,0.04)",
  }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
      <span style={{ fontSize: 24 }}>{icon}</span>
      <span style={{ padding: "2px 8px", borderRadius: 999, background: `${color}18`, color, fontSize: 11, fontWeight: 600 }}>Live</span>
    </div>
    <div style={{ color: "#fff", fontWeight: 700, fontSize: 28, letterSpacing: "-1px" }}>{value}</div>
    <div style={{ color: "#94a3b8", fontSize: 13, marginTop: 4 }}>{label}</div>
    {sub && <div style={{ color: color, fontSize: 11, marginTop: 6 }}>{sub}</div>}
  </div>
);

export default async function AdminDashboard() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "ADMIN") redirect("/");

  const stats = await getStats();
  const rqr = stats.totalSessions > 0
    ? ((stats.successfulReflections / stats.totalSessions) * 100).toFixed(1)
    : "0";

  return (
    <div>
      <div style={{ marginBottom: 28 }}>
        <h2 style={{ margin: 0, color: "#fff", fontWeight: 700, fontSize: 22 }}>📊 Dashboard</h2>
        <p style={{ margin: "4px 0 0", color: "#64748b", fontSize: 13 }}>
          Xem tổng quan hệ thống SocraticKid — Dữ liệu thực nghiệm sư phạm
        </p>
      </div>

      {/* Stats Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(180px,1fr))", gap: 14, marginBottom: 28 }}>
        <StatCard icon="👥" label="Người dùng" value={stats.totalUsers} color="#818cf8" />
        <StatCard icon="📚" label="Bài học" value={stats.totalContents} color="#34d399" />
        <StatCard icon="💬" label="Phiên học" value={stats.totalSessions} sub={`${stats.completedSessions} hoàn thành`} color="#f59e0b" />
        <StatCard icon="🔒" label="Friction Events" value={stats.frictionEvents} color="#f97316" />
        <StatCard icon="✅" label="Successful Reflections" value={stats.successfulReflections} sub={`RQR: ${rqr}%`} color="#34d399" />
      </div>

      {/* Recent Sessions */}
      <div style={{ borderRadius: 16, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.04)", overflow: "hidden" }}>
        <div style={{ padding: "16px 20px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
          <h3 style={{ margin: 0, color: "#f1f5f9", fontWeight: 600, fontSize: 14 }}>🕐 Phiên học gần đây</h3>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "rgba(255,255,255,0.03)" }}>
                {["Học sinh", "Bài học", "Số tin nhắn", "Trạng thái", "Thời gian"].map((h) => (
                  <th key={h} style={{ padding: "10px 16px", textAlign: "left", color: "#475569", fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.6px" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {stats.recentSessions.map((s: { id: string; user: { name: string | null; email: string }; content: { title: string } | null; _count: { messages: number }; isCompleted: boolean; createdAt: Date }) => (
                <tr key={s.id} style={{ borderTop: "1px solid rgba(255,255,255,0.05)" }}>
                  <td style={{ padding: "12px 16px", color: "#c7d2fe", fontSize: 13 }}>{s.user.name ?? s.user.email}</td>
                  <td style={{ padding: "12px 16px", color: "#94a3b8", fontSize: 13 }}>{s.content?.title ?? "Tự do"}</td>
                  <td style={{ padding: "12px 16px", color: "#94a3b8", fontSize: 13 }}>{s._count.messages}</td>
                  <td style={{ padding: "12px 16px" }}>
                    <span style={{ padding: "2px 8px", borderRadius: 999, fontSize: 11, fontWeight: 600, background: s.isCompleted ? "rgba(52,211,153,0.12)" : "rgba(245,158,11,0.12)", color: s.isCompleted ? "#34d399" : "#f59e0b" }}>
                      {s.isCompleted ? "✅ Hoàn thành" : "🔄 Đang học"}
                    </span>
                  </td>
                  <td style={{ padding: "12px 16px", color: "#475569", fontSize: 12 }}>
                    {new Date(s.createdAt).toLocaleString("vi-VN")}
                  </td>
                </tr>
              ))}
              {stats.recentSessions.length === 0 && (
                <tr><td colSpan={5} style={{ padding: "24px 16px", textAlign: "center", color: "#334155", fontSize: 13 }}>Chưa có phiên học nào</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ marginTop: 16, textAlign: "right" }}>
        <a href="/api/metrics" target="_blank" rel="noreferrer" style={{ color: "#6366f1", fontSize: 12, textDecoration: "none" }}>
          📥 Xuất raw metrics JSON →
        </a>
      </div>

      {/* ── BIỂU ĐỒ THỐNG KÊ ──────────────────────────────────────────────── */}
      <StatsCharts />
    </div>
  );
}

