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

const SUBJECT_CONFIG: Record<string, { icon: string; color: string; bg: string }> = {
  Math:    { icon: "➗", color: "#818cf8", bg: "rgba(129,140,248,0.1)" },
  Science: { icon: "🔬", color: "#34d399", bg: "rgba(52,211,153,0.1)" },
  English: { icon: "🇬🇧", color: "#f59e0b", bg: "rgba(245,158,11,0.1)" },
};

export default function StudentDashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [contents, setContents] = useState<ContentCard[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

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
      <div style={{ minHeight: "100vh", background: "#0a0f1e", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ color: "#818cf8", fontSize: 16 }}>Đang tải...</div>
      </div>
    );
  }

  const subjectGroups = contents.reduce<Record<string, ContentCard[]>>((acc, c) => {
    if (!acc[c.subject]) acc[c.subject] = [];
    acc[c.subject].push(c);
    return acc;
  }, {});

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
        *,*::before,*::after{box-sizing:border-box;font-family:'Inter',sans-serif;}
        body{margin:0;background:#0a0f1e;}
        .card-hover{transition:transform 0.2s,box-shadow 0.2s,border-color 0.2s;}
        .card-hover:hover{transform:translateY(-3px);box-shadow:0 16px 40px rgba(0,0,0,0.5)!important;border-color:rgba(99,102,241,0.4)!important;}
      `}</style>

      <div style={{ minHeight: "100vh", background: "linear-gradient(135deg,#0a0f1e 0%,#0d1333 50%,#0a0f1e 100%)", padding: "0" }}>

        {/* Glow blobs */}
        <div style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 0 }}>
          <div style={{ position: "absolute", top: -200, left: -200, width: 500, height: 500, borderRadius: "50%", background: "radial-gradient(circle,rgba(99,102,241,0.12) 0%,transparent 70%)" }} />
          <div style={{ position: "absolute", bottom: -200, right: -200, width: 500, height: 500, borderRadius: "50%", background: "radial-gradient(circle,rgba(139,92,246,0.1) 0%,transparent 70%)" }} />
        </div>

        {/* Header */}
        <header style={{ position: "relative", zIndex: 1, borderBottom: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.03)", backdropFilter: "blur(12px)", padding: "14px 32px", display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 40, height: 40, borderRadius: 12, background: "linear-gradient(135deg,#6366f1,#8b5cf6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, boxShadow: "0 4px 16px rgba(99,102,241,0.4)" }}>🦉</div>
          <div style={{ flex: 1 }}>
            <h1 style={{ margin: 0, color: "#fff", fontWeight: 700, fontSize: 17, letterSpacing: "-0.3px" }}>SocraticKid</h1>
            <p style={{ margin: 0, color: "#818cf8", fontSize: 11.5 }}>Chào mừng, {session?.user?.name ?? "Học sinh"}! 👋</p>
          </div>
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            style={{ padding: "7px 16px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.05)", color: "#94a3b8", fontSize: 13, cursor: "pointer", transition: "all 0.2s" }}
          >
            Đăng xuất
          </button>
        </header>

        {/* Main Content */}
        <main style={{ position: "relative", zIndex: 1, maxWidth: 900, margin: "0 auto", padding: "40px 24px" }}>

          {/* Hero */}
          <div style={{ marginBottom: 40, textAlign: "center" }}>
            <h2 style={{ margin: "0 0 8px", color: "#fff", fontWeight: 700, fontSize: 28, letterSpacing: "-0.5px" }}>
              Chọn bài học của em 📚
            </h2>
            <p style={{ margin: 0, color: "#64748b", fontSize: 15 }}>
              Thầy SocraticKid sẽ hướng dẫn theo phương pháp Socratic — em tự khám phá đáp án!
            </p>
          </div>

          {/* Error */}
          {error && (
            <div style={{ marginBottom: 24, padding: "14px 18px", borderRadius: 12, background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.25)", color: "#fca5a5", fontSize: 14 }}>
              ⚠️ {error}
            </div>
          )}

          {/* Empty state */}
          {!error && contents.length === 0 && (
            <div style={{ textAlign: "center", padding: "60px 20px", color: "#334155" }}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>📭</div>
              <p style={{ fontSize: 15 }}>Chưa có bài học nào. Admin cần thêm nội dung trước.</p>
            </div>
          )}

          {/* Content Groups */}
          {Object.entries(subjectGroups).map(([subject, items]) => {
            const cfg = SUBJECT_CONFIG[subject] ?? { icon: "📖", color: "#94a3b8", bg: "rgba(148,163,184,0.1)" };
            return (
              <section key={subject} style={{ marginBottom: 36 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
                  <span style={{ fontSize: 20 }}>{cfg.icon}</span>
                  <h3 style={{ margin: 0, color: cfg.color, fontWeight: 600, fontSize: 16 }}>{subject}</h3>
                  <span style={{ padding: "2px 8px", borderRadius: 999, background: cfg.bg, color: cfg.color, fontSize: 11, fontWeight: 500 }}>
                    {items.length} bài
                  </span>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(270px,1fr))", gap: 14 }}>
                  {items.map((content) => (
                    <Link key={content.id} href={`/learn/${content.id}`} style={{ textDecoration: "none" }}>
                      <div className="card-hover" style={{
                        padding: "18px 20px", borderRadius: 16,
                        border: "1px solid rgba(255,255,255,0.08)",
                        background: "rgba(255,255,255,0.04)",
                        cursor: "pointer", boxShadow: "0 4px 20px rgba(0,0,0,0.3)",
                      }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
                          <span style={{ fontSize: 22 }}>{cfg.icon}</span>
                          <span style={{ padding: "2px 8px", borderRadius: 999, background: cfg.bg, color: cfg.color, fontSize: 10, fontWeight: 600 }}>
                            Lớp {content.grade}
                          </span>
                        </div>
                        <h4 style={{ margin: "0 0 6px", color: "#f1f5f9", fontWeight: 600, fontSize: 14 }}>
                          {content.title}
                        </h4>
                        <p style={{ margin: 0, color: "#64748b", fontSize: 12, lineHeight: 1.6, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                          {content.problemText}
                        </p>
                        <div style={{ marginTop: 14, display: "flex", justifyContent: "flex-end" }}>
                          <span style={{ color: "#6366f1", fontSize: 12, fontWeight: 500 }}>Học ngay →</span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            );
          })}
        </main>
      </div>
    </>
  );
}
