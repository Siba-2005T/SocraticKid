"use client";

import { useState, useRef, useCallback } from "react";
import Link from "next/link";
import SocraticOwl, { type OwlStatus } from "./SocraticOwl";

const STARTERS = [
  { icon: "🧮", text: "Giải bài: 2x + 3 = 7" },
  { icon: "🔬", text: "Tại sao trời lại xanh?" },
  { icon: "🇬🇧", text: "Dịch câu: I love studying" },
  { icon: "📸", text: "Chụp ảnh bài tập trên bảng" },
];

interface LocalMsg { id: string; role: "user" | "ai"; text: string; }

export default function GuestHome() {
  const [messages, setMessages] = useState<LocalMsg[]>([]);
  const [input, setInput] = useState("");
  const [owlStatus, setOwlStatus] = useState<OwlStatus>("greeting");
  const [isLoading, setIsLoading] = useState(false);
  const chatCount = useRef(0);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const send = useCallback(async (text: string) => {
    if (!text.trim() || isLoading) return;
    const uid = Math.random().toString(36).slice(2);
    setMessages(p => [...p, { id: uid, role: "user", text }]);
    setInput("");
    setIsLoading(true);
    setOwlStatus("processing");
    chatCount.current += 1;
    setTimeout(() => {
      setMessages(p => [...p, {
        id: Math.random().toString(36).slice(2),
        role: "ai",
        text: "Soc đang ở chế độ khách — hãy đăng nhập để lưu bài học và theo dõi tiến độ nhé! 🦉",
      }]);
      setOwlStatus("chat");
      setIsLoading(false);
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    }, 1200);
  }, [isLoading]);

  const handleKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); }
  };

  return (
    <div style={{ minHeight: "100vh", background: "#0F172A", display: "flex", flexDirection: "column" }}>
      {/* Header */}
      <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 28px", background: "transparent" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 22 }}>🦉</span>
          <span style={{ fontWeight: 800, fontSize: 18, background: "linear-gradient(135deg,#8B5CF6,#22D3EE)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>SocraticKid</span>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <Link href="/login" style={{ padding: "8px 18px", borderRadius: 10, border: "1px solid rgba(139,92,246,0.4)", color: "#A78BFA", fontSize: 14, fontWeight: 600, textDecoration: "none", transition: "all 0.2s" }}>Đăng nhập</Link>
          <Link href="/login" style={{ padding: "8px 18px", borderRadius: 10, background: "linear-gradient(135deg,#7C3AED,#8B5CF6)", color: "#fff", fontSize: 14, fontWeight: 600, textDecoration: "none", boxShadow: "0 4px 16px rgba(124,58,237,0.4)" }}>Đăng ký</Link>
        </div>
      </header>

      {/* Main */}
      <main style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: messages.length === 0 ? "center" : "flex-start", padding: "0 16px 24px", maxWidth: 720, margin: "0 auto", width: "100%" }}>

        {/* Hero (chỉ hiện khi chưa chat) */}
        {messages.length === 0 && (
          <div className="anim-fade-up" style={{ textAlign: "center", marginBottom: 48 }}>
            <div className="anim-float" style={{ display: "inline-block", marginBottom: 24 }}>
              <SocraticOwl status={owlStatus} size={150} />
            </div>
            <h1 style={{ margin: "0 0 12px", fontSize: 36, fontWeight: 800, lineHeight: 1.2 }}>
              <span className="text-gradient">Chào em! Soc đang chờ</span>
              <br />
              <span style={{ color: "#E2E8F0" }}>em thách thức... ✨</span>
            </h1>
            <p style={{ color: "#64748B", fontSize: 17, margin: 0 }}>Hỏi bất cứ điều gì — Soc sẽ dẫn dắt, không cho đáp án thẳng đâu nhé!</p>
          </div>
        )}

        {/* Prompt Starters */}
        {messages.length === 0 && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, width: "100%", marginBottom: 24 }}>
            {STARTERS.map((s) => (
              <button
                key={s.text}
                onClick={() => send(s.text)}
                style={{ padding: "14px 16px", borderRadius: 14, border: "1px solid rgba(139,92,246,0.25)", background: "rgba(30,41,59,0.7)", color: "#CBD5E1", fontSize: 15, textAlign: "left", cursor: "pointer", display: "flex", alignItems: "center", gap: 10, transition: "all 0.2s", backdropFilter: "blur(10px)" }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = "rgba(139,92,246,0.6)"; e.currentTarget.style.background = "rgba(139,92,246,0.1)"; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = "rgba(139,92,246,0.25)"; e.currentTarget.style.background = "rgba(30,41,59,0.7)"; }}
              >
                <span style={{ fontSize: 22 }}>{s.icon}</span>
                <span style={{ fontWeight: 600 }}>{s.text}</span>
              </button>
            ))}
          </div>
        )}

        {/* Chat messages (guest local) */}
        {messages.length > 0 && (
          <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 14, marginBottom: 16, paddingTop: 16 }}>
            {messages.map(m => (
              <div key={m.id} className="anim-fade-up" style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start", alignItems: "flex-end", gap: 10 }}>
                {m.role === "ai" && <SocraticOwl status={owlStatus} size={36} />}
                <div style={{ maxWidth: "75%", padding: "12px 16px", borderRadius: m.role === "user" ? "20px 20px 4px 20px" : "4px 20px 20px 20px", background: m.role === "user" ? "linear-gradient(135deg,#5B21B6,#7C3AED)" : "rgba(30,41,59,0.9)", border: m.role === "ai" ? "1px solid rgba(99,102,241,0.2)" : "none", color: "#E2E8F0", fontSize: 16, lineHeight: 1.6 }}>{m.text}</div>
              </div>
            ))}
            {isLoading && (
              <div style={{ display: "flex", gap: 10, alignItems: "flex-end" }}>
                <SocraticOwl status="processing" size={36} />
                <div style={{ padding: "14px 18px", borderRadius: "4px 20px 20px 20px", background: "rgba(30,41,59,0.9)", border: "1px solid rgba(99,102,241,0.2)", display: "flex", gap: 6, alignItems: "center" }}>
                  <span className="shimmer-text" style={{ fontSize: 14 }}>Soc đang lục tìm...</span>
                  <span className="dot" /><span className="dot" /><span className="dot" />
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>
        )}

        {/* CTA after 3 chats */}
        {chatCount.current >= 3 && (
          <div className="anim-scale-in" style={{ width: "100%", marginBottom: 14, padding: "14px 20px", borderRadius: 14, background: "rgba(139,92,246,0.12)", border: "1px solid rgba(139,92,246,0.35)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <p style={{ margin: 0, color: "#C4B5FD", fontSize: 15, fontWeight: 600 }}>💾 Lưu bài học & Theo dõi tiến độ</p>
            <Link href="/login" style={{ padding: "8px 18px", borderRadius: 10, background: "linear-gradient(135deg,#7C3AED,#8B5CF6)", color: "#fff", fontSize: 14, fontWeight: 700, textDecoration: "none", whiteSpace: "nowrap" }}>Đăng nhập →</Link>
          </div>
        )}

        {/* Input */}
        <div style={{ width: "100%", display: "flex", gap: 10, alignItems: "flex-end", padding: "12px 16px", borderRadius: 18, background: "rgba(30,41,59,0.8)", border: "1px solid rgba(99,102,241,0.25)", backdropFilter: "blur(16px)" }}>
          <textarea
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKey}
            placeholder="Hỏi Soc bất cứ điều gì..."
            rows={1}
            style={{ flex: 1, background: "none", border: "none", outline: "none", color: "#E2E8F0", fontSize: 16, fontFamily: "inherit", resize: "none", lineHeight: 1.5 }}
          />
          {/* Magic Camera */}
          <button
            title="Chụp ảnh bài tập"
            onClick={() => send("📸 Chụp ảnh bài tập trên bảng")}
            style={{ fontSize: 26, cursor: "pointer", background: "none", border: "none", padding: "0 4px", transition: "transform 0.2s", flexShrink: 0 }}
            onMouseEnter={e => { e.currentTarget.style.transform = "scale(1.15)"; }}
            onMouseLeave={e => { e.currentTarget.style.transform = "scale(1)"; }}
          >📸</button>
          <button
            onClick={() => send(input)}
            disabled={!input.trim() || isLoading}
            style={{ padding: "8px 18px", borderRadius: 12, background: input.trim() ? "linear-gradient(135deg,#7C3AED,#8B5CF6)" : "rgba(139,92,246,0.15)", border: "none", color: input.trim() ? "#fff" : "rgba(139,92,246,0.4)", fontSize: 14, fontWeight: 700, cursor: input.trim() ? "pointer" : "not-allowed", transition: "all 0.2s", flexShrink: 0, fontFamily: "inherit" }}
          >Gửi ↑</button>
        </div>
      </main>
    </div>
  );
}
