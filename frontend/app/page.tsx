"use client";

import { useEffect, useState } from "react";
import { useSession, signOut } from "next-auth/react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface ContentCard {
  id: string;
  title: string;
  subject: string;
  grade: number;
  problemText: string;
  createdAt: string;
}

export default function StudentDashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [contents, setContents] = useState<ContentCard[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<ContentCard | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  useEffect(() => {
    if (status !== "authenticated") return;
    fetch("/api/content")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setContents(data);
        else setError("Không thể tải danh sách bài học.");
      })
      .catch(() => setError("Lỗi kết nối máy chủ."))
      .finally(() => setIsLoading(false));
  }, [status]);

  if (status === "loading" || isLoading) {
    return (
      <div style={{ minHeight: "100vh", background: "#0d0f17", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
          <div style={{ width: 48, height: 48, borderRadius: 16, background: "linear-gradient(135deg,#6366f1,#8b5cf6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, boxShadow: "0 8px 24px rgba(99,102,241,0.4)", animation: "pulse 1.5s ease-in-out infinite" }}>🦉</div>
          <div style={{ color: "#64748b", fontSize: 14 }}>Đang tải...</div>
        </div>
      </div>
    );
  }

  const userName = session?.user?.name?.split(" ").slice(-1)[0] ?? "bạn";

  return (
    <>
      <style>{`
        *,*::before,*::after{box-sizing:border-box;font-family:'Inter',sans-serif;}
        body{margin:0;background:#0d0f17;overflow:hidden;}
        @keyframes pulse{0%,100%{opacity:1}50%{opacity:0.5}}
        @keyframes fadeIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
        .fade-in{animation:fadeIn 0.4s ease both;}
        .sidebar-item{
          display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:10px;
          cursor:pointer;transition:background 0.15s;color:#94a3b8;font-size:13.5px;
          text-decoration:none;border:none;background:none;width:100%;text-align:left;
        }
        .sidebar-item:hover{background:rgba(255,255,255,0.06);color:#e2e8f0;}
        .sidebar-item.active{background:rgba(99,102,241,0.15);color:#c7d2fe;}
        .lesson-card{
          display:flex;align-items:flex-start;gap:12px;padding:12px 14px;border-radius:12px;
          cursor:pointer;transition:background 0.15s;border:1px solid transparent;
          text-decoration:none;
        }
        .lesson-card:hover{background:rgba(255,255,255,0.05);border-color:rgba(255,255,255,0.08);}
        .lesson-card.selected{background:rgba(99,102,241,0.1);border-color:rgba(99,102,241,0.25);}
        .start-btn{
          display:inline-flex;align-items:center;gap:8px;padding:13px 28px;border-radius:12px;
          background:linear-gradient(135deg,#6366f1,#8b5cf6);color:#fff;font-weight:600;
          font-size:15px;border:none;cursor:pointer;text-decoration:none;
          box-shadow:0 4px 20px rgba(99,102,241,0.4);transition:all 0.2s;
        }
        .start-btn:hover{transform:translateY(-2px);box-shadow:0 8px 28px rgba(99,102,241,0.5);}
        .scrollbar::-webkit-scrollbar{width:4px;}
        .scrollbar::-webkit-scrollbar-track{background:transparent;}
        .scrollbar::-webkit-scrollbar-thumb{background:rgba(255,255,255,0.08);border-radius:999px;}
        .icon-btn{
          width:34px;height:34px;border-radius:8px;border:none;background:rgba(255,255,255,0.05);
          color:#64748b;cursor:pointer;display:flex;align-items:center;justify-content:center;
          font-size:16px;transition:all 0.15s;
        }
        .icon-btn:hover{background:rgba(255,255,255,0.1);color:#94a3b8;}
      `}</style>

      <div style={{ display: "flex", height: "100vh", background: "#0d0f17", overflow: "hidden" }}>

        {/* ── SIDEBAR ── */}
        <aside style={{
          width: sidebarCollapsed ? 0 : 280,
          minWidth: sidebarCollapsed ? 0 : 280,
          height: "100vh", background: "#111318",
          borderRight: "1px solid rgba(255,255,255,0.06)",
          display: "flex", flexDirection: "column",
          overflow: "hidden", transition: "width 0.25s ease, min-width 0.25s ease",
        }}>
          {/* Sidebar Header */}
          <div style={{ padding: "16px 16px 12px", display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
            <div style={{ width: 36, height: 36, borderRadius: 12, background: "linear-gradient(135deg,#6366f1,#8b5cf6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, flexShrink: 0, boxShadow: "0 4px 12px rgba(99,102,241,0.35)" }}>🦉</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ color: "#f1f5f9", fontWeight: 700, fontSize: 15, letterSpacing: "-0.3px" }}>SocraticKid</div>
              <div style={{ color: "#4b5563", fontSize: 11.5, marginTop: 1 }}>AI Gia sư · Socratic</div>
            </div>
          </div>

          {/* New Lesson Button */}
          <div style={{ padding: "0 12px 12px" }}>
            <button
              onClick={() => setSelected(null)}
              style={{ width: "100%", padding: "9px 14px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.1)", background: "rgba(99,102,241,0.08)", color: "#c7d2fe", fontSize: 13, fontWeight: 500, cursor: "pointer", display: "flex", alignItems: "center", gap: 8, transition: "all 0.15s" }}
            >
              <span style={{ fontSize: 16 }}>✨</span>
              Xem tất cả bài học
            </button>
          </div>

          <div style={{ height: 1, background: "rgba(255,255,255,0.06)", margin: "0 12px 12px" }} />

          {/* Lessons List */}
          <div style={{ flex: 1, overflowY: "auto", padding: "0 8px" }} className="scrollbar">
            {error ? (
              <div style={{ padding: "12px", color: "#ef4444", fontSize: 12 }}>⚠️ {error}</div>
            ) : contents.length === 0 ? (
              <div style={{ padding: "20px 12px", color: "#374151", fontSize: 12, textAlign: "center" }}>
                Chưa có bài học nào
              </div>
            ) : (
              <>
                <div style={{ color: "#374151", fontSize: 11, fontWeight: 600, padding: "4px 12px 8px", textTransform: "uppercase", letterSpacing: "0.7px" }}>Bài học</div>
                {contents.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setSelected(c)}
                    className={`sidebar-item${selected?.id === c.id ? " active" : ""}`}
                    title={c.title}
                  >
                    <span style={{ fontSize: 14, flexShrink: 0 }}>📖</span>
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>
                      {c.title}
                    </span>
                  </button>
                ))}
              </>
            )}
          </div>

          {/* User Info */}
          <div style={{ padding: "12px", borderTop: "1px solid rgba(255,255,255,0.06)", flexShrink: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", borderRadius: 10 }}>
              {session?.user?.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={session.user.image} alt="avatar" style={{ width: 32, height: 32, borderRadius: "50%", flexShrink: 0 }} />
              ) : (
                <div style={{ width: 32, height: 32, borderRadius: "50%", background: "linear-gradient(135deg,#6366f1,#8b5cf6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 700, color: "#fff", flexShrink: 0 }}>
                  {session?.user?.name?.[0]?.toUpperCase() ?? "S"}
                </div>
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ color: "#e2e8f0", fontSize: 13, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {session?.user?.name ?? "Học sinh"}
                </div>
                <div style={{ color: "#374151", fontSize: 11, marginTop: 1 }}>Lớp {session?.user?.gradeLevel ?? "–"}</div>
              </div>
              <button
                onClick={() => signOut({ callbackUrl: "/login" })}
                className="icon-btn"
                title="Đăng xuất"
              >
                ↗
              </button>
            </div>
          </div>
        </aside>

        {/* ── MAIN AREA ── */}
        <main style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", position: "relative" }}>
          {/* Top bar */}
          <div style={{ height: 56, display: "flex", alignItems: "center", padding: "0 20px", borderBottom: "1px solid rgba(255,255,255,0.05)", flexShrink: 0, gap: 12 }}>
            <button className="icon-btn" onClick={() => setSidebarCollapsed(!sidebarCollapsed)} title="Ẩn/Hiện sidebar">
              ☰
            </button>
            <span style={{ color: "#374151", fontSize: 13 }}>
              {selected ? selected.title : "SocraticKid · Trang chủ"}
            </span>
          </div>

          {/* Content */}
          <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column" }} className="scrollbar">
            {selected ? (
              /* ── LESSON DETAIL VIEW ── */
              <div className="fade-in" style={{ maxWidth: 680, margin: "0 auto", padding: "40px 24px", width: "100%" }}>
                <button
                  onClick={() => setSelected(null)}
                  style={{ background: "none", border: "none", color: "#4b5563", cursor: "pointer", fontSize: 13, display: "flex", alignItems: "center", gap: 6, padding: "0 0 24px", transition: "color 0.15s" }}
                  onMouseOver={(e) => (e.currentTarget.style.color = "#94a3b8")}
                  onMouseOut={(e) => (e.currentTarget.style.color = "#4b5563")}
                >
                  ← Quay lại
                </button>

                {/* Lesson Header */}
                <div style={{ marginBottom: 28 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
                    <div style={{ padding: "3px 10px", borderRadius: 999, background: "rgba(99,102,241,0.12)", border: "1px solid rgba(99,102,241,0.2)", color: "#a5b4fc", fontSize: 11.5, fontWeight: 500 }}>
                      Lớp {selected.grade}
                    </div>
                  </div>
                  <h1 style={{ margin: "0 0 12px", color: "#f1f5f9", fontWeight: 700, fontSize: 26, lineHeight: 1.3, letterSpacing: "-0.5px" }}>
                    {selected.title}
                  </h1>
                </div>

                {/* Problem Box */}
                <div style={{ padding: "20px 22px", borderRadius: 16, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", marginBottom: 24 }}>
                  <div style={{ color: "#4b5563", fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.7px", marginBottom: 10 }}>📋 Đề bài</div>
                  <p style={{ margin: 0, color: "#cbd5e1", fontSize: 15, lineHeight: 1.8 }}>
                    {selected.problemText}
                  </p>
                </div>

                {/* Info Row */}
                <div style={{ display: "flex", gap: 10, marginBottom: 32 }}>
                  <div style={{ flex: 1, padding: "14px 16px", borderRadius: 12, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
                    <div style={{ color: "#374151", fontSize: 11, marginBottom: 4 }}>Phương pháp</div>
                    <div style={{ color: "#818cf8", fontSize: 13, fontWeight: 500 }}>Socratic · Không cho đáp án</div>
                  </div>
                  <div style={{ flex: 1, padding: "14px 16px", borderRadius: 12, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
                    <div style={{ color: "#374151", fontSize: 11, marginBottom: 4 }}>Gia sư</div>
                    <div style={{ color: "#34d399", fontSize: 13, fontWeight: 500 }}>🦉 SocraticKid AI</div>
                  </div>
                </div>

                {/* CTA */}
                <Link href={`/learn/${selected.id}`} className="start-btn" style={{ display: "inline-flex" }}>
                  Bắt đầu học ngay →
                </Link>
              </div>
            ) : (
              /* ── HOME VIEW ── */
              <div className="fade-in" style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: contents.length === 0 ? "center" : "flex-start", padding: "60px 24px 40px" }}>
                {/* Hero */}
                <div style={{ textAlign: "center", marginBottom: contents.length === 0 ? 0 : 48, maxWidth: 560 }}>
                  <div style={{ fontSize: 52, marginBottom: 16 }}>🦉</div>
                  <h1 style={{ margin: "0 0 12px", color: "#f1f5f9", fontWeight: 700, fontSize: 32, letterSpacing: "-0.8px" }}>
                    Xin chào, {userName}!
                  </h1>
                  <p style={{ margin: 0, color: "#4b5563", fontSize: 16, lineHeight: 1.7 }}>
                    Thầy SocraticKid sẵn sàng rồi.<br />
                    Chọn một bài học bên trái để bắt đầu nhé 👈
                  </p>
                </div>

                {/* Lesson grid — flat, no grouping */}
                {contents.length > 0 && (
                  <div style={{ width: "100%", maxWidth: 800 }}>
                    <div style={{ color: "#374151", fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.7px", marginBottom: 16, textAlign: "center" }}>
                      {contents.length} bài học có sẵn
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 12 }}>
                      {contents.map((c) => (
                        <button
                          key={c.id}
                          onClick={() => setSelected(c)}
                          className="lesson-card"
                          style={{ width: "100%", background: "rgba(255,255,255,0.03)", borderColor: "rgba(255,255,255,0.07)", textAlign: "left", cursor: "pointer" }}
                        >
                          <div style={{ width: 36, height: 36, borderRadius: 10, background: "rgba(99,102,241,0.12)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, flexShrink: 0 }}>📖</div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ color: "#e2e8f0", fontSize: 13.5, fontWeight: 600, marginBottom: 4, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                              {c.title}
                            </div>
                            <div style={{ color: "#4b5563", fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                              Lớp {c.grade} · {c.problemText.slice(0, 40)}…
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Empty state */}
                {!error && contents.length === 0 && (
                  <div style={{ marginTop: 40, textAlign: "center", color: "#1f2937" }}>
                    <div style={{ fontSize: 40, marginBottom: 12 }}>📭</div>
                    <p style={{ fontSize: 14 }}>Admin chưa thêm bài học nào.</p>
                  </div>
                )}

                {error && (
                  <div style={{ marginTop: 24, padding: "12px 18px", borderRadius: 12, background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)", color: "#fca5a5", fontSize: 13 }}>
                    ⚠️ {error}
                  </div>
                )}
              </div>
            )}
          </div>
        </main>
      </div>
    </>
  );
}
