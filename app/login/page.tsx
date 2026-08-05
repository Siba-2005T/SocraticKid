"use client";

import { useState, FormEvent } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    const result = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });

    setIsLoading(false);

    if (result?.error) {
      setError(result.error);
    } else {
      router.push(callbackUrl);
      router.refresh();
    }
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
        *,*::before,*::after { box-sizing: border-box; font-family: 'Inter', sans-serif; }
        body { margin: 0; background: #0a0f1e; }
        input:-webkit-autofill {
          -webkit-box-shadow: 0 0 0 30px rgba(255,255,255,0.06) inset !important;
          -webkit-text-fill-color: #f1f5f9 !important;
        }
      `}</style>

      <div style={{
        minHeight: "100vh",
        background: "linear-gradient(135deg,#0a0f1e 0%,#0d1333 50%,#0a0f1e 100%)",
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: "16px", position: "relative",
      }}>
        {/* Glow blobs */}
        <div style={{ position: "fixed", inset: 0, pointerEvents: "none" }}>
          <div style={{ position: "absolute", top: -160, left: -160, width: 400, height: 400, borderRadius: "50%", background: "radial-gradient(circle,rgba(99,102,241,0.15) 0%,transparent 70%)" }} />
          <div style={{ position: "absolute", bottom: -160, right: -160, width: 400, height: 400, borderRadius: "50%", background: "radial-gradient(circle,rgba(139,92,246,0.12) 0%,transparent 70%)" }} />
        </div>

        {/* Card */}
        <div style={{
          position: "relative", width: "100%", maxWidth: 420,
          borderRadius: 24, border: "1px solid rgba(255,255,255,0.08)",
          background: "rgba(255,255,255,0.04)", backdropFilter: "blur(20px)",
          boxShadow: "0 32px 80px rgba(0,0,0,0.6)", padding: "36px 32px",
        }}>
          {/* Logo */}
          <div style={{ textAlign: "center", marginBottom: 28 }}>
            <div style={{
              width: 60, height: 60, borderRadius: 18,
              background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 28, margin: "0 auto 12px",
              boxShadow: "0 8px 24px rgba(99,102,241,0.4)",
            }}>🦉</div>
            <h1 style={{ margin: 0, color: "#fff", fontWeight: 700, fontSize: 22, letterSpacing: "-0.5px" }}>
              SocraticKid
            </h1>
            <p style={{ margin: "6px 0 0", color: "#818cf8", fontSize: 13 }}>
              Gia sư AI · Đăng nhập để bắt đầu học
            </p>
          </div>

          {/* Error Banner */}
          {error && (
            <div style={{
              marginBottom: 20, padding: "12px 16px", borderRadius: 10,
              background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.25)",
              color: "#fca5a5", fontSize: 13, lineHeight: 1.5,
            }}>
              ⚠️ {error}
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {/* Email */}
            <div>
              <label style={{ display: "block", color: "#94a3b8", fontSize: 12, fontWeight: 500, marginBottom: 6 }}>
                Email
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@example.com"
                style={{
                  width: "100%", padding: "11px 14px", borderRadius: 12,
                  border: "1px solid rgba(255,255,255,0.1)",
                  background: "rgba(255,255,255,0.06)", color: "#f1f5f9",
                  fontSize: 14, outline: "none", transition: "border-color 0.2s",
                }}
                onFocus={(e) => e.target.style.borderColor = "rgba(99,102,241,0.6)"}
                onBlur={(e) => e.target.style.borderColor = "rgba(255,255,255,0.1)"}
              />
            </div>

            {/* Password */}
            <div>
              <label style={{ display: "block", color: "#94a3b8", fontSize: 12, fontWeight: 500, marginBottom: 6 }}>
                Mật khẩu
              </label>
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                style={{
                  width: "100%", padding: "11px 14px", borderRadius: 12,
                  border: "1px solid rgba(255,255,255,0.1)",
                  background: "rgba(255,255,255,0.06)", color: "#f1f5f9",
                  fontSize: 14, outline: "none", transition: "border-color 0.2s",
                }}
                onFocus={(e) => e.target.style.borderColor = "rgba(99,102,241,0.6)"}
                onBlur={(e) => e.target.style.borderColor = "rgba(255,255,255,0.1)"}
              />
            </div>

            {/* Submit */}
            <button
              id="login-submit"
              type="submit"
              disabled={isLoading}
              style={{
                marginTop: 8, padding: "13px", borderRadius: 12, border: "none",
                background: isLoading ? "rgba(100,116,139,0.35)" : "linear-gradient(135deg,#6366f1,#8b5cf6)",
                color: isLoading ? "#64748b" : "#fff", fontWeight: 600, fontSize: 15,
                cursor: isLoading ? "not-allowed" : "pointer",
                boxShadow: isLoading ? "none" : "0 4px 18px rgba(99,102,241,0.4)",
                transition: "all 0.2s",
              }}
            >
              {isLoading ? "Đang đăng nhập..." : "Đăng nhập →"}
            </button>
          </form>

          <p style={{ textAlign: "center", color: "#334155", fontSize: 12, marginTop: 20, marginBottom: 0 }}>
            Không cho đáp án trực tiếp · Phương pháp Socratic · Lớp 4–9
          </p>
        </div>
      </div>
    </>
  );
}
