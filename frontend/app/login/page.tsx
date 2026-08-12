"use client";

import { useState, FormEvent, Suspense } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";

// ─── SVG Google Icon ──────────────────────────────────────────────────────────
function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
    </svg>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // ① Fix: Không dùng callbackUrl trỏ về /login (tránh vòng lặp sau khi OAuth lỗi)
  const rawCallback = searchParams.get("callbackUrl") || "/";
  const callbackUrl = rawCallback.includes("/login") ? "/" : rawCallback;

  // ② Hiển thị thông báo lỗi OAuth thân thiện
  const errorParam = searchParams.get("error");
  const oauthErrorMsg =
    errorParam === "OAuthCallback"
      ? "Phần cookie bị mất khi chuyển trang. Ấn đăng nhập Google lại là được!"
      : errorParam
      ? "Lỗi xác thực. Vui lòng thử lại."
      : "";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [error, setError] = useState(oauthErrorMsg);

  // ── Đăng nhập Email/Password ──────────────────────────────────────────────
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

  // ── Đăng nhập Google ──────────────────────────────────────────────────────
  const handleGoogleSignIn = async () => {
    setIsGoogleLoading(true);
    setError("");
    // signIn("google") luôn redirect trình duyệt sang Google, không cần try/catch
    // callbackUrl đã được lọc để không trỏ về /login (tránh vòng lặp)
    await signIn("google", { callbackUrl });
    // Nếu đến được đây (hiếm khi) → reset loading state
    setIsGoogleLoading(false);
  };

  return (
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

      {/* Google OAuth Button */}
      <button
        id="login-google"
        type="button"
        onClick={handleGoogleSignIn}
        disabled={isGoogleLoading || isLoading}
        style={{
          width: "100%", padding: "12px", borderRadius: 12,
          border: "1px solid rgba(255,255,255,0.12)",
          background: isGoogleLoading ? "rgba(100,116,139,0.2)" : "rgba(255,255,255,0.07)",
          color: "#f1f5f9", fontWeight: 500, fontSize: 14,
          cursor: isGoogleLoading || isLoading ? "not-allowed" : "pointer",
          display: "flex", alignItems: "center", justifyContent: "center", gap: 10,
          transition: "all 0.2s", marginBottom: 20,
        }}
      >
        {isGoogleLoading ? (
          <span style={{ color: "#64748b" }}>Đang chuyển hướng...</span>
        ) : (
          <>
            <GoogleIcon />
            <span>Đăng nhập với Google</span>
          </>
        )}
      </button>

      {/* Divider */}
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
        <div style={{ flex: 1, height: 1, background: "rgba(255,255,255,0.08)" }} />
        <span style={{ color: "#475569", fontSize: 12 }}>hoặc dùng email</span>
        <div style={{ flex: 1, height: 1, background: "rgba(255,255,255,0.08)" }} />
      </div>

      {/* Email/Password Form */}
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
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
              boxSizing: "border-box",
            }}
          />
        </div>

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
              boxSizing: "border-box",
            }}
          />
        </div>

        <button
          id="login-submit"
          type="submit"
          disabled={isLoading}
          style={{
            marginTop: 4, padding: "13px", borderRadius: 12, border: "none",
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
  );
}

export default function LoginPage() {
  return (
    <>
      <style>{`
        *,*::before,*::after { box-sizing: border-box; font-family: 'Inter', sans-serif; }
        body { margin: 0; background: #0a0f1e; }
        #login-google:hover:not(:disabled) {
          background: rgba(255,255,255,0.11) !important;
          border-color: rgba(255,255,255,0.2) !important;
          transform: translateY(-1px);
        }
        #login-submit:hover:not(:disabled) {
          transform: translateY(-1px);
          box-shadow: 0 6px 24px rgba(99,102,241,0.5) !important;
        }
      `}</style>

      <div style={{
        minHeight: "100vh",
        background: "linear-gradient(135deg,#0a0f1e 0%,#0d1333 50%,#0a0f1e 100%)",
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: "16px", position: "relative",
      }}>
        <div style={{ position: "fixed", inset: 0, pointerEvents: "none" }}>
          <div style={{ position: "absolute", top: -160, left: -160, width: 400, height: 400, borderRadius: "50%", background: "radial-gradient(circle,rgba(99,102,241,0.15) 0%,transparent 70%)" }} />
          <div style={{ position: "absolute", bottom: -160, right: -160, width: 400, height: 400, borderRadius: "50%", background: "radial-gradient(circle,rgba(139,92,246,0.12) 0%,transparent 70%)" }} />
        </div>

        <Suspense fallback={<div style={{ color: "#818cf8" }}>Đang tải...</div>}>
          <LoginForm />
        </Suspense>
      </div>
    </>
  );
}
