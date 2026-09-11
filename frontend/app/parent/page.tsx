// =============================================================================
// SocraticKid — Parent Dashboard
// /parent — Giao diện dành cho Phụ huynh theo dõi tiến trình học tập của con
// =============================================================================
"use client";

import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useCallback } from "react";

// ── Types ─────────────────────────────────────────────────────────────────────
interface ChildData {
  linkId: string;
  nickname: string | null;
  linkedAt: string;
  student: {
    id: string;
    name: string | null;
    email: string;
    gradeLevel: number;
    joinedAt: string;
  };
  stats: {
    totalSessions: number;
    completedSessions: number;
    totalMessages: number;
    correctCount: number;
    hintCount: number;
    frictionCount: number;
    independenceScore: number | null;
    level: string;
    lastActivityAt: string | null;
    lastKnowledgeLevel: string | null;
  };
}

// ── Helpers ───────────────────────────────────────────────────────────────────
const LEVEL_COLOR: Record<string, string> = {
  "Tự lập cao": "#34d399",
  "Trung bình": "#f59e0b",
  "Cần hỗ trợ": "#f87171",
  "Chưa có dữ liệu": "#475569",
};

const KL_LABEL: Record<string, string> = {
  BEGINNER: "🟢 Cơ bản",
  INTERMEDIATE: "🟡 Trung bình",
  ADVANCED: "🟣 Nâng cao",
};

function timeAgo(iso: string | null): string {
  if (!iso) return "Chưa hoạt động";
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Vừa xong";
  if (mins < 60) return `${mins} phút trước`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} giờ trước`;
  return `${Math.floor(hours / 24)} ngày trước`;
}

// ── Child Card ────────────────────────────────────────────────────────────────
function ChildCard({ child, onUnlink }: { child: ChildData; onUnlink: (id: string) => void }) {
  const { stats, student, nickname } = child;
  const scoreColor = LEVEL_COLOR[stats.level];

  return (
    <div
      style={{
        borderRadius: 16,
        border: "1px solid rgba(255,255,255,0.08)",
        background: "linear-gradient(145deg, rgba(255,255,255,0.05), rgba(255,255,255,0.02))",
        padding: "22px 24px",
        display: "flex",
        flexDirection: "column",
        gap: 18,
        transition: "transform 0.2s, box-shadow 0.2s",
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLDivElement).style.transform = "translateY(-2px)";
        (e.currentTarget as HTMLDivElement).style.boxShadow = "0 12px 40px rgba(0,0,0,0.3)";
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLDivElement).style.transform = "translateY(0)";
        (e.currentTarget as HTMLDivElement).style.boxShadow = "none";
      }}
    >
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
          {/* Avatar */}
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 14,
              background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 22,
              flexShrink: 0,
            }}
          >
            🎒
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 16, color: "#f1f5f9" }}>
              {nickname ?? student.name ?? "Chưa đặt tên"}
            </div>
            {nickname && (
              <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>
                {student.name} · {student.email}
              </div>
            )}
            <div style={{ fontSize: 11, color: "#475569", marginTop: 2 }}>
              Lớp {student.gradeLevel} · Tham gia {new Date(student.joinedAt).toLocaleDateString("vi-VN")}
            </div>
          </div>
        </div>

        {/* Independence Score */}
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: "50%",
              border: `3px solid ${scoreColor}`,
              background: `${scoreColor}20`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 16,
              fontWeight: 800,
              color: scoreColor,
            }}
          >
            {stats.independenceScore ?? "–"}
          </div>
          <div style={{ fontSize: 9, color: scoreColor, marginTop: 4, fontWeight: 600, maxWidth: 60, textAlign: "center" }}>
            {stats.level}
          </div>
        </div>
      </div>

      {/* Stat Pills */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 8 }}>
        {[
          { icon: "📚", val: stats.totalSessions, label: "Phiên học" },
          { icon: "✅", val: stats.completedSessions, label: "Hoàn thành" },
          { icon: "💡", val: stats.hintCount, label: "Gợi ý" },
          { icon: "🔒", val: stats.frictionCount, label: "Friction" },
        ].map((pill) => (
          <div
            key={pill.label}
            style={{
              background: "rgba(255,255,255,0.04)",
              borderRadius: 10,
              padding: "10px 8px",
              textAlign: "center",
              border: "1px solid rgba(255,255,255,0.06)",
            }}
          >
            <div style={{ fontSize: 16 }}>{pill.icon}</div>
            <div style={{ fontSize: 15, fontWeight: 700, color: "#e2e8f0", lineHeight: 1.2 }}>{pill.val}</div>
            <div style={{ fontSize: 9, color: "#475569", marginTop: 2 }}>{pill.label}</div>
          </div>
        ))}
      </div>

      {/* Progress bar */}
      {stats.totalSessions > 0 && (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
            <span style={{ fontSize: 11, color: "#64748b" }}>Tỉ lệ hoàn thành bài</span>
            <span style={{ fontSize: 11, color: "#94a3b8", fontWeight: 600 }}>
              {Math.round((stats.completedSessions / stats.totalSessions) * 100)}%
            </span>
          </div>
          <div style={{ height: 6, background: "rgba(255,255,255,0.06)", borderRadius: 999, overflow: "hidden" }}>
            <div
              style={{
                height: "100%",
                width: `${Math.round((stats.completedSessions / stats.totalSessions) * 100)}%`,
                background: "linear-gradient(90deg, #6366f1, #34d399)",
                borderRadius: 999,
              }}
            />
          </div>
        </div>
      )}

      {/* Footer */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontSize: 11, color: "#334155" }}>
          Hoạt động cuối: <span style={{ color: "#64748b" }}>{timeAgo(stats.lastActivityAt)}</span>
          {stats.lastKnowledgeLevel && (
            <> · Trình độ: <span style={{ color: "#94a3b8" }}>{KL_LABEL[stats.lastKnowledgeLevel] ?? stats.lastKnowledgeLevel}</span></>
          )}
        </div>
        <button
          onClick={() => onUnlink(child.student.id)}
          style={{
            background: "none",
            border: "1px solid rgba(239,68,68,0.3)",
            color: "#ef4444",
            borderRadius: 8,
            padding: "4px 10px",
            fontSize: 11,
            cursor: "pointer",
            transition: "all 0.2s",
          }}
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLButtonElement).style.background = "rgba(239,68,68,0.1)";
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLButtonElement).style.background = "none";
          }}
        >
          Hủy theo dõi
        </button>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
export default function ParentDashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [children, setChildren] = useState<ChildData[]>([]);
  const [loading, setLoading] = useState(true);
  const [showLinkForm, setShowLinkForm] = useState(false);
  const [linkEmail, setLinkEmail] = useState("");
  const [linkNickname, setLinkNickname] = useState("");
  const [linkLoading, setLinkLoading] = useState(false);
  const [linkMsg, setLinkMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Guard
  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
    if (status === "authenticated" && session.user.role === "STUDENT") router.push("/");
    if (status === "authenticated" && session.user.role === "ADMIN") router.push("/admin");
  }, [status, session, router]);

  // Fetch children
  const fetchChildren = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/parent/children");
      const data = await res.json();
      setChildren(data.children ?? []);
    } catch {
      setChildren([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === "authenticated" && session?.user?.role === "PARENT") {
      fetchChildren();
    }
  }, [status, session, fetchChildren]);

  // Link child
  const handleLink = async () => {
    if (!linkEmail.trim()) return;
    setLinkLoading(true);
    setLinkMsg(null);
    try {
      const res = await fetch("/api/parent/children", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentEmail: linkEmail, nickname: linkNickname || null }),
      });
      const data = await res.json();
      if (res.ok) {
        setLinkMsg({ type: "success", text: data.message });
        setLinkEmail("");
        setLinkNickname("");
        fetchChildren();
        setTimeout(() => setShowLinkForm(false), 1500);
      } else {
        setLinkMsg({ type: "error", text: data.error });
      }
    } catch {
      setLinkMsg({ type: "error", text: "Lỗi kết nối, thử lại sau." });
    } finally {
      setLinkLoading(false);
    }
  };

  // Unlink child
  const handleUnlink = async (studentId: string) => {
    if (!confirm("Bạn có chắc muốn hủy theo dõi con này không?")) return;
    await fetch(`/api/parent/children?studentId=${studentId}`, { method: "DELETE" });
    fetchChildren();
  };

  if (status === "loading" || (status === "authenticated" && session?.user?.role !== "PARENT")) {
    return (
      <div style={{ minHeight: "100vh", background: "#0F172A", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ fontSize: 32 }}>⏳</div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(135deg, #0a0f1e, #0d1333)", fontFamily: "'Inter', sans-serif" }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');`}</style>

      {/* Header */}
      <header
        style={{
          padding: "20px 32px",
          borderBottom: "1px solid rgba(255,255,255,0.07)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          background: "rgba(255,255,255,0.02)",
          backdropFilter: "blur(12px)",
          position: "sticky",
          top: 0,
          zIndex: 100,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 20,
            }}
          >
            🦉
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 16, color: "#f1f5f9" }}>SocraticKid</div>
            <div style={{ fontSize: 11, color: "#818cf8" }}>Trang dành cho Phụ huynh</div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ fontSize: 13, color: "#64748b" }}>
            Xin chào, <span style={{ color: "#c7d2fe", fontWeight: 600 }}>{session?.user?.name ?? "Phụ huynh"}</span>
          </div>
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            style={{
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.1)",
              color: "#94a3b8",
              borderRadius: 10,
              padding: "7px 14px",
              fontSize: 12,
              cursor: "pointer",
            }}
          >
            Đăng xuất
          </button>
        </div>
      </header>

      {/* Main content */}
      <main style={{ maxWidth: 900, margin: "0 auto", padding: "40px 24px" }}>
        {/* Page title + Add button */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 28 }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, color: "#f1f5f9" }}>
              📊 Theo dõi học tập
            </h1>
            <p style={{ margin: "6px 0 0", color: "#64748b", fontSize: 13 }}>
              Chỉ số Độc lập (0–100): càng cao = con tự giải bài nhiều, ít cần gợi ý.
            </p>
          </div>
          <button
            onClick={() => { setShowLinkForm(!showLinkForm); setLinkMsg(null); }}
            style={{
              background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
              border: "none",
              color: "#fff",
              borderRadius: 12,
              padding: "11px 20px",
              fontSize: 13,
              fontWeight: 700,
              cursor: "pointer",
              boxShadow: "0 4px 16px rgba(99,102,241,0.35)",
              transition: "opacity 0.2s",
            }}
            onMouseEnter={(e) => ((e.currentTarget as HTMLButtonElement).style.opacity = "0.85")}
            onMouseLeave={(e) => ((e.currentTarget as HTMLButtonElement).style.opacity = "1")}
          >
            + Thêm con
          </button>
        </div>

        {/* Link form */}
        {showLinkForm && (
          <div
            style={{
              borderRadius: 14,
              border: "1px solid rgba(99,102,241,0.3)",
              background: "rgba(99,102,241,0.07)",
              padding: "20px 24px",
              marginBottom: 24,
              animation: "fadeIn 0.2s ease",
            }}
          >
            <h3 style={{ margin: "0 0 16px", color: "#c7d2fe", fontSize: 14, fontWeight: 700 }}>
              🔗 Liên kết tài khoản học sinh
            </h3>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <input
                value={linkEmail}
                onChange={(e) => setLinkEmail(e.target.value)}
                placeholder="Email học sinh (bắt buộc) *"
                style={{
                  flex: 2,
                  minWidth: 220,
                  padding: "10px 14px",
                  borderRadius: 10,
                  border: "1px solid rgba(255,255,255,0.12)",
                  background: "rgba(255,255,255,0.05)",
                  color: "#e2e8f0",
                  fontSize: 13,
                  outline: "none",
                }}
              />
              <input
                value={linkNickname}
                onChange={(e) => setLinkNickname(e.target.value)}
                placeholder="Biệt danh (tuỳ chọn)"
                style={{
                  flex: 1,
                  minWidth: 160,
                  padding: "10px 14px",
                  borderRadius: 10,
                  border: "1px solid rgba(255,255,255,0.12)",
                  background: "rgba(255,255,255,0.05)",
                  color: "#e2e8f0",
                  fontSize: 13,
                  outline: "none",
                }}
              />
              <button
                onClick={handleLink}
                disabled={linkLoading || !linkEmail.trim()}
                style={{
                  padding: "10px 20px",
                  borderRadius: 10,
                  background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
                  border: "none",
                  color: "#fff",
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: linkLoading ? "not-allowed" : "pointer",
                  opacity: linkLoading || !linkEmail.trim() ? 0.6 : 1,
                }}
              >
                {linkLoading ? "Đang xử lý..." : "Liên kết"}
              </button>
            </div>
            {linkMsg && (
              <p
                style={{
                  margin: "12px 0 0",
                  fontSize: 12,
                  color: linkMsg.type === "success" ? "#34d399" : "#f87171",
                  fontWeight: 600,
                }}
              >
                {linkMsg.type === "success" ? "✅ " : "⚠️ "}{linkMsg.text}
              </p>
            )}
          </div>
        )}

        {/* Children list */}
        {loading ? (
          <div style={{ textAlign: "center", color: "#334155", fontSize: 13, padding: "60px 0" }}>
            ⏳ Đang tải dữ liệu...
          </div>
        ) : children.length === 0 ? (
          <div
            style={{
              textAlign: "center",
              padding: "60px 24px",
              border: "2px dashed rgba(255,255,255,0.08)",
              borderRadius: 20,
              color: "#334155",
            }}
          >
            <div style={{ fontSize: 48, marginBottom: 12 }}>👦</div>
            <p style={{ fontSize: 15, fontWeight: 600, color: "#475569" }}>Chưa có học sinh nào được liên kết</p>
            <p style={{ fontSize: 13, color: "#334155" }}>Nhấn nút "+ Thêm con" ở trên để bắt đầu theo dõi.</p>
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(380px, 1fr))", gap: 20 }}>
            {children.map((child) => (
              <ChildCard key={child.linkId} child={child} onUnlink={handleUnlink} />
            ))}
          </div>
        )}
      </main>

      <style>{`
        @keyframes fadeIn { from { opacity:0; transform:translateY(-6px); } to { opacity:1; transform:translateY(0); } }
      `}</style>
    </div>
  );
}
