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

// ─── Input chung ─────────────────────────────────────────────────────────────
function Field({ label, id, ...props }: { label: string; id: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={id} style={{ display: "block", color: "#94a3b8", fontSize: 12, fontWeight: 500, marginBottom: 6 }}>
        {label}
      </label>
      <input
        id={id}
        {...props}
        style={{
          width: "100%", padding: "11px 14px", borderRadius: 12,
          border: "1px solid rgba(255,255,255,0.1)",
          background: "rgba(255,255,255,0.06)", color: "#f1f5f9",
          fontSize: 14, outline: "none", transition: "border-color 0.2s",
          boxSizing: "border-box",
        }}
      />
    </div>
  );
}

// ─── Trang Đăng nhập ─────────────────────────────────────────────────────────
function LoginForm({ onSwitchTab, initialSuccess }: { onSwitchTab: () => void, initialSuccess?: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const rawCallback = searchParams.get("callbackUrl") || "/";
  const callbackUrl = rawCallback.includes("/login") ? "/" : rawCallback;

  const errorParam = searchParams.get("error");
  const verifiedParam = searchParams.get("verified");
  
  let oauthErrorMsg = "";
  if (errorParam === "OAuthCallback") oauthErrorMsg = "Phần cookie bị mất khi chuyển trang. Ấn đăng nhập Google lại là được!";
  else if (errorParam === "InvalidVerificationLink") oauthErrorMsg = "Link kích hoạt không hợp lệ.";
  else if (errorParam === "ExpiredVerificationLink") oauthErrorMsg = "Link kích hoạt đã hết hạn.";
  else if (errorParam === "VerificationFailed") oauthErrorMsg = "Xác thực email thất bại. Vui lòng thử lại.";
  else if (errorParam) oauthErrorMsg = "Lỗi xác thực. Vui lòng thử lại.";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [error, setError] = useState(oauthErrorMsg);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);
    const result = await signIn("credentials", { email, password, redirect: false });
    setIsLoading(false);
    if (result?.error) {
      setError(result.error);
    } else {
      router.push(callbackUrl);
      router.refresh();
    }
  };

  const handleGoogleSignIn = async () => {
    setIsGoogleLoading(true);
    setError("");
    await signIn("google", { callbackUrl });
    setIsGoogleLoading(false);
  };

  return (
    <>
      {error && (
        <div style={{
          marginBottom: 20, padding: "12px 16px", borderRadius: 10,
          background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.25)",
          color: "#fca5a5", fontSize: 13, lineHeight: 1.5,
        }}>
          ⚠️ {error}
        </div>
      )}
      
      {(initialSuccess || verifiedParam === "true") && !error && (
        <div style={{
          marginBottom: 20, padding: "12px 16px", borderRadius: 10,
          background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.25)",
          color: "#86efac", fontSize: 13, lineHeight: 1.5,
        }}>
          ✅ {initialSuccess || "Xác thực email thành công! Bạn có thể đăng nhập ngay."}
        </div>
      )}

      {/* Google OAuth */}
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
          <><GoogleIcon /><span>Đăng nhập với Google</span></>
        )}
      </button>

      {/* Divider */}
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
        <div style={{ flex: 1, height: 1, background: "rgba(255,255,255,0.08)" }} />
        <span style={{ color: "#475569", fontSize: 12 }}>hoặc dùng email</span>
        <div style={{ flex: 1, height: 1, background: "rgba(255,255,255,0.08)" }} />
      </div>

      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <Field label="Email" id="login-email" type="email" required autoComplete="email"
          value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@example.com" />
        <Field label="Mật khẩu" id="login-password" type="password" required autoComplete="current-password"
          value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />

        <button id="login-submit" type="submit" disabled={isLoading} style={{
          marginTop: 4, padding: "13px", borderRadius: 12, border: "none",
          background: isLoading ? "rgba(100,116,139,0.35)" : "linear-gradient(135deg,#6366f1,#8b5cf6)",
          color: isLoading ? "#64748b" : "#fff", fontWeight: 600, fontSize: 15,
          cursor: isLoading ? "not-allowed" : "pointer",
          boxShadow: isLoading ? "none" : "0 4px 18px rgba(99,102,241,0.4)",
          transition: "all 0.2s",
        }}>
          {isLoading ? "Đang đăng nhập..." : "Đăng nhập →"}
        </button>
      </form>

      <p style={{ textAlign: "center", color: "#475569", fontSize: 13, marginTop: 20, marginBottom: 0 }}>
        Chưa có tài khoản?{" "}
        <button onClick={() => onSwitchTab()} style={{ background: "none", border: "none", color: "#818cf8", fontWeight: 600, fontSize: 13, cursor: "pointer", padding: 0 }}>
          Đăng ký ngay
        </button>
      </p>
    </>
  );
}

// ─── Trang Đăng ký ───────────────────────────────────────────────────────────
const GRADES = [4, 5, 6, 7, 8, 9];

function RegisterForm({ onSwitchTab }: { onSwitchTab: (msg?: string) => void }) {
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState<"STUDENT" | "PARENT" | null>(null);
  const [gradeLevel, setGradeLevel] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");

    // Client-side validate
    if (!role) { setError("Vui lòng chọn vai trò của bạn."); return; }
    if (password !== confirmPassword) { setError("Mật khẩu xác nhận không khớp."); return; }
    if (password.length < 8) { setError("Mật khẩu phải có ít nhất 8 ký tự."); return; }
    if (password.length > 72) { setError("Mật khẩu không được vượt quá 72 ký tự."); return; }
    if (role === "STUDENT" && !gradeLevel) { setError("Vui lòng chọn khối lớp."); return; }

    setIsLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), email: email.trim().toLowerCase(), password, role, gradeLevel }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Đăng ký thất bại. Vui lòng thử lại.");
        setIsLoading(false);
        return;
      }

      // Đẩy về tab Login với thông báo thành công
      onSwitchTab("Đăng ký thành công! Chúng tôi đã gửi link kích hoạt đến email của bạn. Vui lòng kiểm tra hộp thư (và mục Spam) để kích hoạt tài khoản.");
      
    } catch {
      setError("Lỗi kết nối. Vui lòng thử lại.");
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {error && (
        <div style={{
          padding: "12px 16px", borderRadius: 10,
          background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.25)",
          color: "#fca5a5", fontSize: 13, lineHeight: 1.5,
        }}>⚠️ {error}</div>
      )}

      <Field label="Họ và tên" id="reg-name" type="text" required
        value={name} onChange={(e) => setName(e.target.value)} placeholder="Nguyễn Văn A" />
      <Field label="Email" id="reg-email" type="email" required
        value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@example.com" />
      <Field label="Mật khẩu (tối thiểu 8 ký tự)" id="reg-password" type="password" required
        value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
      <Field label="Xác nhận mật khẩu" id="reg-confirm" type="password" required
        value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="••••••••" />

      {/* Chọn vai trò */}
      <div>
        <label style={{ display: "block", color: "#94a3b8", fontSize: 12, fontWeight: 500, marginBottom: 10 }}>
          Bạn là...
        </label>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          {([
            { value: "STUDENT", icon: "🎒", label: "Học sinh", desc: "Lớp 4 – 9" },
            { value: "PARENT", icon: "👪", label: "Phụ huynh", desc: "Giám sát con" },
          ] as const).map((r) => (
            <button
              key={r.value}
              type="button"
              onClick={() => { setRole(r.value); setGradeLevel(null); }}
              style={{
                padding: "14px 10px",
                borderRadius: 14,
                border: `2px solid ${role === r.value ? "#818cf8" : "rgba(255,255,255,0.1)"}`,
                background: role === r.value ? "rgba(99,102,241,0.15)" : "rgba(255,255,255,0.04)",
                color: role === r.value ? "#e0e7ff" : "#94a3b8",
                cursor: "pointer",
                transition: "all 0.2s",
                textAlign: "center",
              }}
            >
              <div style={{ fontSize: 26, marginBottom: 4 }}>{r.icon}</div>
              <div style={{ fontWeight: 700, fontSize: 14 }}>{r.label}</div>
              <div style={{ fontSize: 11, opacity: 0.7, marginTop: 2 }}>{r.desc}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Chọn khối lớp (chỉ hiện khi chọn Student) */}
      {role === "STUDENT" && (
        <div>
          <label style={{ display: "block", color: "#94a3b8", fontSize: 12, fontWeight: 500, marginBottom: 10 }}>
            Khối lớp
          </label>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {GRADES.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGradeLevel(g)}
                style={{
                  padding: "8px 16px",
                  borderRadius: 10,
                  border: `2px solid ${gradeLevel === g ? "#818cf8" : "rgba(255,255,255,0.1)"}`,
                  background: gradeLevel === g ? "rgba(99,102,241,0.18)" : "rgba(255,255,255,0.04)",
                  color: gradeLevel === g ? "#e0e7ff" : "#94a3b8",
                  fontWeight: 700, fontSize: 14,
                  cursor: "pointer", transition: "all 0.2s",
                }}
              >
                Lớp {g}
              </button>
            ))}
          </div>
        </div>
      )}

      <button
        type="submit"
        disabled={isLoading}
        style={{
          marginTop: 4, padding: "13px", borderRadius: 12, border: "none",
          background: isLoading ? "rgba(100,116,139,0.35)" : "linear-gradient(135deg,#6366f1,#8b5cf6)",
          color: isLoading ? "#64748b" : "#fff",
          fontWeight: 600, fontSize: 15,
          cursor: isLoading ? "not-allowed" : "pointer",
          boxShadow: isLoading ? "none" : "0 4px 18px rgba(99,102,241,0.4)",
          transition: "all 0.2s",
        }}
      >
        {isLoading ? "Đang tạo tài khoản..." : "Tạo tài khoản →"}
      </button>

      <p style={{ textAlign: "center", color: "#475569", fontSize: 13, marginTop: 4, marginBottom: 0 }}>
        Đã có tài khoản?{" "}
        <button onClick={() => onSwitchTab()} type="button" style={{ background: "none", border: "none", color: "#818cf8", fontWeight: 600, fontSize: 13, cursor: "pointer", padding: 0 }}>
          Đăng nhập
        </button>
      </p>
    </form>
  );
}

// ─── Container chính ──────────────────────────────────────────────────────────
function AuthCard() {
  const [activeTab, setActiveTab] = useState<"login" | "register">("login");
  const [successMsg, setSuccessMsg] = useState("");
  const searchParams = useSearchParams();

  // Nếu URL có ?tab=register thì mở tab đăng ký luôn
  useState(() => {
    if (searchParams.get("tab") === "register") setActiveTab("register");
  });

  return (
    <div style={{
      position: "relative", width: "100%", maxWidth: 440,
      borderRadius: 24, border: "1px solid rgba(255,255,255,0.08)",
      background: "rgba(255,255,255,0.04)", backdropFilter: "blur(20px)",
      boxShadow: "0 32px 80px rgba(0,0,0,0.6)", padding: "32px 32px 28px",
    }}>
      {/* Logo */}
      <div style={{ textAlign: "center", marginBottom: 24 }}>
        <div style={{
          width: 56, height: 56, borderRadius: 16,
          background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 26, margin: "0 auto 10px",
          boxShadow: "0 8px 24px rgba(99,102,241,0.4)",
        }}>🦉</div>
        <h1 style={{ margin: 0, color: "#fff", fontWeight: 700, fontSize: 20, letterSpacing: "-0.5px" }}>
          SocraticKid
        </h1>
        <p style={{ margin: "5px 0 0", color: "#818cf8", fontSize: 12 }}>
          Gia sư AI · Phương pháp Socratic
        </p>
      </div>

      {/* Tab switcher */}
      <div style={{
        display: "flex", gap: 0, marginBottom: 24,
        background: "rgba(255,255,255,0.05)",
        borderRadius: 12, padding: 4,
      }}>
        {(["login", "register"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            style={{
              flex: 1, padding: "9px", borderRadius: 9, border: "none",
              background: activeTab === tab ? "rgba(99,102,241,0.4)" : "transparent",
              color: activeTab === tab ? "#e0e7ff" : "#64748b",
              fontWeight: 600, fontSize: 14, cursor: "pointer",
              transition: "all 0.2s",
            }}
          >
            {tab === "login" ? "Đăng nhập" : "Đăng ký"}
          </button>
        ))}
      </div>

      {/* Nội dung theo tab */}
      {activeTab === "login" ? (
        <LoginForm 
          onSwitchTab={() => { setActiveTab("register"); setSuccessMsg(""); }} 
          initialSuccess={successMsg} 
        />
      ) : (
        <RegisterForm 
          onSwitchTab={(msg) => { 
            setActiveTab("login"); 
            if (msg) setSuccessMsg(msg); 
          }} 
        />
      )}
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
        input:-webkit-autofill { -webkit-box-shadow: 0 0 0px 1000px rgba(30,41,59,0.9) inset !important; -webkit-text-fill-color: #f1f5f9 !important; }
      `}</style>

      <div style={{
        minHeight: "100vh",
        background: "linear-gradient(135deg,#0a0f1e 0%,#0d1333 50%,#0a0f1e 100%)",
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: "16px", position: "relative",
        overflowY: "auto",
      }}>
        <div style={{ position: "fixed", inset: 0, pointerEvents: "none" }}>
          <div style={{ position: "absolute", top: -160, left: -160, width: 400, height: 400, borderRadius: "50%", background: "radial-gradient(circle,rgba(99,102,241,0.15) 0%,transparent 70%)" }} />
          <div style={{ position: "absolute", bottom: -160, right: -160, width: 400, height: 400, borderRadius: "50%", background: "radial-gradient(circle,rgba(139,92,246,0.12) 0%,transparent 70%)" }} />
        </div>

        <Suspense fallback={<div style={{ color: "#818cf8" }}>Đang tải...</div>}>
          <AuthCard />
        </Suspense>
      </div>
    </>
  );
}

