// =============================================================================
// SocraticKid — Onboarding Page
// /onboarding — Buộc user mới điền thông tin vai trò & khối lớp
// =============================================================================
"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const GRADES = [4, 5, 6, 7, 8, 9];

type Role = "STUDENT" | "PARENT" | null;
type Step = 1 | 2;

export default function OnboardingPage() {
  const { data: session, status, update } = useSession();
  const router = useRouter();

  const [step, setStep] = useState<Step>(1);
  const [selectedRole, setSelectedRole] = useState<Role>(null);
  const [selectedGrade, setSelectedGrade] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Guard: nếu đã onboarded thì redirect về đúng trang
  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
    if (status === "authenticated" && session?.user?.isOnboarded) {
      const role = session.user.role;
      if (role === "ADMIN") router.push("/admin");
      else if (role === "PARENT") router.push("/parent");
      else router.push("/");
    }
  }, [status, session, router]);

  const handleRoleSelect = (role: Role) => {
    setSelectedRole(role);
    setError("");
    if (role === "PARENT") {
      // Parent không cần chọn lớp → submit ngay
    }
  };

  const handleNext = () => {
    if (!selectedRole) { setError("Vui lòng chọn vai trò"); return; }
    if (selectedRole === "STUDENT") setStep(2);
    else handleSubmit("PARENT", null);
  };

  const handleSubmit = async (role: string, grade: number | null) => {
    if (role === "STUDENT" && !grade) { setError("Vui lòng chọn khối lớp"); return; }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/user/onboarding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role, gradeLevel: grade }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error); return; }

      // Buộc NextAuth refresh JWT token để isOnboarded = true
      await update(); // trigger === "update" trong jwt callback

      // Chuyển hướng đúng vai trò
      if (role === "PARENT") router.push("/parent");
      else router.push("/");
    } catch {
      setError("Có lỗi xảy ra, vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  if (status === "loading" || (status === "authenticated" && session?.user?.isOnboarded)) {
    return (
      <div style={{ minHeight: "100vh", background: "#0F172A", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ fontSize: 40 }}>⏳</div>
      </div>
    );
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "linear-gradient(135deg, #0a0f1e 0%, #0d1333 50%, #0a0f1e 100%)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        fontFamily: "'Inter', sans-serif",
      }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
        @keyframes fadeUp { from { opacity:0; transform:translateY(20px); } to { opacity:1; transform:translateY(0); } }
        @keyframes pulse { 0%,100%{transform:scale(1);} 50%{transform:scale(1.04);} }
        .role-card { transition: all 0.2s cubic-bezier(0.34,1.56,0.64,1); cursor: pointer; }
        .role-card:hover { transform: translateY(-4px); }
        .grade-btn { transition: all 0.15s ease; cursor: pointer; }
        .grade-btn:hover { transform: scale(1.06); }
      `}</style>

      <div
        style={{
          width: "100%",
          maxWidth: 480,
          animation: "fadeUp 0.5s ease forwards",
        }}
      >
        {/* Logo */}
        <div style={{ textAlign: "center", marginBottom: 36 }}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: 18,
              background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 30,
              boxShadow: "0 8px 32px rgba(99,102,241,0.4)",
              marginBottom: 16,
              animation: "pulse 2s ease-in-out infinite",
            }}
          >
            🦉
          </div>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, color: "#f1f5f9" }}>
            Chào mừng đến SocraticKid! 👋
          </h1>
          <p style={{ margin: "8px 0 0", color: "#64748b", fontSize: 14 }}>
            Hãy cho chúng mình biết thêm về bạn để cá nhân hóa trải nghiệm.
          </p>
        </div>

        {/* Progress dots */}
        <div style={{ display: "flex", justifyContent: "center", gap: 8, marginBottom: 28 }}>
          {[1, 2].map((s) => (
            <div
              key={s}
              style={{
                width: s === step ? 24 : 8,
                height: 8,
                borderRadius: 4,
                background: s <= step ? "#6366f1" : "rgba(255,255,255,0.1)",
                transition: "all 0.3s ease",
              }}
            />
          ))}
        </div>

        {/* Card */}
        <div
          style={{
            background: "rgba(255,255,255,0.04)",
            border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: 20,
            padding: "32px 28px",
            backdropFilter: "blur(12px)",
          }}
        >
          {/* ── STEP 1: Chọn vai trò ── */}
          {step === 1 && (
            <>
              <h2 style={{ margin: "0 0 6px", fontSize: 18, fontWeight: 700, color: "#f1f5f9" }}>
                Bạn tham gia với vai trò gì?
              </h2>
              <p style={{ margin: "0 0 24px", color: "#475569", fontSize: 13 }}>
                Chọn một trong hai vai trò bên dưới.
              </p>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 24 }}>
                {/* Học sinh */}
                <div
                  className="role-card"
                  onClick={() => handleRoleSelect("STUDENT")}
                  style={{
                    borderRadius: 16,
                    padding: "24px 16px",
                    textAlign: "center",
                    border: `2px solid ${selectedRole === "STUDENT" ? "#6366f1" : "rgba(255,255,255,0.08)"}`,
                    background: selectedRole === "STUDENT"
                      ? "rgba(99,102,241,0.12)"
                      : "rgba(255,255,255,0.03)",
                    boxShadow: selectedRole === "STUDENT"
                      ? "0 0 0 4px rgba(99,102,241,0.15)"
                      : "none",
                  }}
                >
                  <div style={{ fontSize: 40, marginBottom: 10 }}>🎒</div>
                  <div style={{ fontWeight: 700, color: "#f1f5f9", fontSize: 15 }}>Học sinh</div>
                  <div style={{ fontSize: 12, color: "#475569", marginTop: 4 }}>
                    Lớp 4 đến lớp 9
                  </div>
                  {selectedRole === "STUDENT" && (
                    <div style={{ marginTop: 8, fontSize: 18 }}>✅</div>
                  )}
                </div>

                {/* Phụ huynh */}
                <div
                  className="role-card"
                  onClick={() => handleRoleSelect("PARENT")}
                  style={{
                    borderRadius: 16,
                    padding: "24px 16px",
                    textAlign: "center",
                    border: `2px solid ${selectedRole === "PARENT" ? "#8b5cf6" : "rgba(255,255,255,0.08)"}`,
                    background: selectedRole === "PARENT"
                      ? "rgba(139,92,246,0.12)"
                      : "rgba(255,255,255,0.03)",
                    boxShadow: selectedRole === "PARENT"
                      ? "0 0 0 4px rgba(139,92,246,0.15)"
                      : "none",
                  }}
                >
                  <div style={{ fontSize: 40, marginBottom: 10 }}>👨‍👩‍👧</div>
                  <div style={{ fontWeight: 700, color: "#f1f5f9", fontSize: 15 }}>Phụ huynh</div>
                  <div style={{ fontSize: 12, color: "#475569", marginTop: 4 }}>
                    Theo dõi con học
                  </div>
                  {selectedRole === "PARENT" && (
                    <div style={{ marginTop: 8, fontSize: 18 }}>✅</div>
                  )}
                </div>
              </div>

              {error && <p style={{ color: "#f87171", fontSize: 12, margin: "0 0 12px", textAlign: "center" }}>{error}</p>}

              <button
                onClick={handleNext}
                disabled={!selectedRole || loading}
                style={{
                  width: "100%",
                  padding: "13px",
                  borderRadius: 12,
                  border: "none",
                  background: selectedRole
                    ? "linear-gradient(135deg, #6366f1, #8b5cf6)"
                    : "rgba(255,255,255,0.08)",
                  color: selectedRole ? "#fff" : "#334155",
                  fontWeight: 700,
                  fontSize: 15,
                  cursor: selectedRole ? "pointer" : "not-allowed",
                  transition: "all 0.2s",
                  boxShadow: selectedRole ? "0 4px 20px rgba(99,102,241,0.35)" : "none",
                }}
              >
                {loading ? "Đang xử lý..." : selectedRole === "PARENT" ? "✅ Xác nhận là Phụ huynh" : "Tiếp theo →"}
              </button>
            </>
          )}

          {/* ── STEP 2: Chọn khối lớp ── */}
          {step === 2 && (
            <>
              <button
                onClick={() => setStep(1)}
                style={{ background: "none", border: "none", color: "#64748b", fontSize: 13, cursor: "pointer", padding: 0, marginBottom: 16, display: "flex", alignItems: "center", gap: 4 }}
              >
                ← Quay lại
              </button>
              <h2 style={{ margin: "0 0 6px", fontSize: 18, fontWeight: 700, color: "#f1f5f9" }}>
                Em đang học lớp mấy? 📚
              </h2>
              <p style={{ margin: "0 0 24px", color: "#475569", fontSize: 13 }}>
                SocraticKid sẽ điều chỉnh độ khó bài học cho phù hợp.
              </p>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 24 }}>
                {GRADES.map((grade) => (
                  <div
                    key={grade}
                    className="grade-btn"
                    onClick={() => { setSelectedGrade(grade); setError(""); }}
                    style={{
                      padding: "20px 8px",
                      borderRadius: 14,
                      textAlign: "center",
                      border: `2px solid ${selectedGrade === grade ? "#6366f1" : "rgba(255,255,255,0.08)"}`,
                      background: selectedGrade === grade
                        ? "rgba(99,102,241,0.15)"
                        : "rgba(255,255,255,0.03)",
                      boxShadow: selectedGrade === grade
                        ? "0 0 0 3px rgba(99,102,241,0.2)"
                        : "none",
                    }}
                  >
                    <div style={{ fontSize: 22, fontWeight: 800, color: selectedGrade === grade ? "#818cf8" : "#94a3b8" }}>
                      {grade}
                    </div>
                    <div style={{ fontSize: 11, color: "#475569", marginTop: 2 }}>Lớp {grade}</div>
                  </div>
                ))}
              </div>

              {error && <p style={{ color: "#f87171", fontSize: 12, margin: "0 0 12px", textAlign: "center" }}>{error}</p>}

              <button
                onClick={() => handleSubmit("STUDENT", selectedGrade)}
                disabled={!selectedGrade || loading}
                style={{
                  width: "100%",
                  padding: "13px",
                  borderRadius: 12,
                  border: "none",
                  background: selectedGrade
                    ? "linear-gradient(135deg, #6366f1, #8b5cf6)"
                    : "rgba(255,255,255,0.08)",
                  color: selectedGrade ? "#fff" : "#334155",
                  fontWeight: 700,
                  fontSize: 15,
                  cursor: selectedGrade ? "pointer" : "not-allowed",
                  transition: "all 0.2s",
                  boxShadow: selectedGrade ? "0 4px 20px rgba(99,102,241,0.35)" : "none",
                }}
              >
                {loading ? "Đang khởi tạo..." : "🚀 Bắt đầu học thôi!"}
              </button>
            </>
          )}
        </div>

        <p style={{ textAlign: "center", fontSize: 11, color: "#1e293b", marginTop: 20 }}>
          Đăng nhập với tư cách <strong style={{ color: "#334155" }}>{session?.user?.email}</strong>
        </p>
      </div>
    </div>
  );
}
