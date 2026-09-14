"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import Link from "next/link";
import SocraticOwl, { type OwlStatus } from "./SocraticOwl";
import { MarkdownContent } from "./ChatBubble";

const STARTERS = [
  { icon: "🧮", text: "Giải bài: 2x + 3 = 7" },
  { icon: "🔬", text: "Tại sao trời lại xanh?" },
  { icon: "🇬🇧", text: "Dịch câu: I love studying" },
  { icon: "📝", text: "Lên dàn ý bài văn" },
];

interface LocalMsg { 
  id: string; 
  role: "user" | "ai"; 
  text: string;
  attachmentUrl?: string;
  attachmentType?: string;
}

interface AttachedFile {
  base64: string;
  mimeType: string;
  previewUrl: string;
  name: string;
}

const ACCEPTED = "image/*,application/pdf";

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function GuestHome() {
  const [messages, setMessages] = useState<LocalMsg[]>([]);
  const [input, setInput] = useState("");
  const [owlStatus, setOwlStatus] = useState<OwlStatus>("greeting");
  const [isLoading, setIsLoading] = useState(false);
  const [attachment, setAttachment] = useState<AttachedFile | null>(null);
  const [sessionAttachment, setSessionAttachment] = useState<AttachedFile | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const attachmentRef = useRef<AttachedFile | null>(null);
  attachmentRef.current = attachment;
  const sessionAttachmentRef = useRef<AttachedFile | null>(null);
  sessionAttachmentRef.current = sessionAttachment;

  const chatCount = useRef(0);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── Auto scroll mượt mà xuống cuối khi gửi tin nhắn hoặc khi Soc đang suy nghĩ ──────
  useEffect(() => {
    const timer = setTimeout(() => {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 60);
    return () => clearTimeout(timer);
  }, [messages, isLoading]);

  // ── Auto resize khung nhập liệu theo nội dung (tối thiểu 1 dòng, tự dãn khi nhiều dòng) ────
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.style.height = "auto";
      const scrollH = inputRef.current.scrollHeight;
      inputRef.current.style.height = `${Math.min(Math.max(scrollH, 28), 180)}px`;
      inputRef.current.style.overflowY = scrollH > 180 ? "auto" : "hidden";
    }
  }, [input]);

  const handleFileSelect = useCallback(async (file: File) => {
    if (!file.type.startsWith("image/") && file.type !== "application/pdf") return;
    if (file.size > 10 * 1024 * 1024) {
      alert("File quá lớn! Vui lòng chọn file dưới 10MB.");
      return;
    }
    try {
      const dataUri = await fileToBase64(file);
      const base64Pure = dataUri.split(",")[1];
      const newAtt: AttachedFile = {
        base64: base64Pure,
        mimeType: file.type,
        previewUrl: URL.createObjectURL(file),
        name: file.name,
      };
      attachmentRef.current = newAtt;
      setAttachment(newAtt);
    } catch {
      alert("Không thể đọc file. Em thử lại nhé!");
    }
  }, []);

  const handlePaste = useCallback((e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData.items);
    const imgItem = items.find((it) => it.type.startsWith("image/"));
    if (imgItem) {
      e.preventDefault();
      const file = imgItem.getAsFile();
      if (file) handleFileSelect(file);
    }
  }, [handleFileSelect]);

  const send = useCallback(async (text: string, attachOverride?: AttachedFile | null) => {
    const att = attachOverride !== undefined ? attachOverride : (attachment || attachmentRef.current);
    if (!text.trim() && !att) return;
    if (isLoading) return;

    const uid = Math.random().toString(36).slice(2);
    const userMsg: LocalMsg = {
      id: uid,
      role: "user",
      text: text.trim() || "[Đã gửi ảnh]",
      ...(att && att.mimeType.startsWith("image/")
        ? { attachmentUrl: att.previewUrl, attachmentType: att.mimeType }
        : {}),
    };

    setMessages(p => [...p, userMsg]);
    setInput("");
    setAttachment(null);
    attachmentRef.current = null;
    if (fileInputRef.current) fileInputRef.current.value = "";
    setIsLoading(true);
    setOwlStatus("processing");
    chatCount.current += 1;

    try {
      const historySnapshot = messages.map(m => ({
        role: m.role === "user" ? "student" : "tutor",
        text: m.text
      }));

      const reqBody: Record<string, unknown> = {
        conversation_history: historySnapshot,
        latest_message: text.trim() || "Em gửi ảnh này để hỏi Soc nhé!",
      };
      
      const activeImage = att || sessionAttachment || sessionAttachmentRef.current;
      if (activeImage) {
        reqBody.attachment = { base64: activeImage.base64, mimeType: activeImage.mimeType };
        setSessionAttachment(activeImage);
        sessionAttachmentRef.current = activeImage;
      }

      const tutorRes = await fetch("/api/proxy/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(reqBody),
      });

      const tutorData = await tutorRes.json();
      const aiText = tutorData.message ?? "Soc đang suy nghĩ thêm nhé!";
      const newStatus = (tutorData.status as OwlStatus) ?? "chat";

      setMessages(p => [...p, {
        id: Math.random().toString(36).slice(2),
        role: "ai",
        text: aiText,
      }]);
      setOwlStatus(newStatus);
    } catch {
      setMessages(p => [...p, {
        id: Math.random().toString(36).slice(2),
        role: "ai",
        text: "Soc gặp trục trặc kết nối rồi 😅 Em thử lại nhé!",
      }]);
      setOwlStatus("chat");
    } finally {
      setIsLoading(false);
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    }
  }, [isLoading, messages, attachment, sessionAttachment]);

  const handleKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); }
  };

  return (
    <div style={{ height: "100vh", background: "#0F172A", display: "flex", flexDirection: "column", overflow: "hidden" }}>
      {/* Header */}
      <header style={{ height: 64, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 28px", borderBottom: "1px solid rgba(255, 255, 255, 0.05)", background: "rgba(15, 23, 42, 0.8)", backdropFilter: "blur(12px)", zIndex: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 22 }}>🦉</span>
          <span style={{ fontWeight: 800, fontSize: 18, background: "linear-gradient(135deg,#8B5CF6,#22D3EE)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>SocraticKid</span>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <Link href="/login" style={{ padding: "8px 18px", borderRadius: 10, border: "1px solid rgba(139,92,246,0.4)", color: "#A78BFA", fontSize: 14, fontWeight: 600, textDecoration: "none", transition: "all 0.2s" }}>Đăng nhập</Link>
          <Link href="/login" style={{ padding: "8px 18px", borderRadius: 10, background: "linear-gradient(135deg,#7C3AED,#8B5CF6)", color: "#fff", fontSize: 14, fontWeight: 600, textDecoration: "none", boxShadow: "0 4px 16px rgba(124,58,237,0.4)" }}>Đăng ký</Link>
        </div>
      </header>

      {/* Vùng chat cuộn ở giữa */}
      <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", padding: "20px 16px 10px" }}>
        <div style={{ maxWidth: 760, width: "100%", margin: "0 auto", flex: 1, display: "flex", flexDirection: "column", justifyContent: messages.length === 0 ? "center" : "flex-start" }}>

          {/* Hero (chỉ hiện khi chưa chat) */}
          {messages.length === 0 && (
            <div className="anim-fade-up" style={{ textAlign: "center", marginBottom: 36 }}>
              <div className="anim-float" style={{ display: "inline-block", marginBottom: 20 }}>
                <SocraticOwl status={owlStatus} size={140} />
              </div>
              <h1 style={{ margin: "0 0 12px", fontSize: 32, fontWeight: 800, lineHeight: 1.2 }}>
                <span className="text-gradient">Chào em! Soc đang chờ</span>
                <br />
                <span style={{ color: "#E2E8F0" }}>em thách thức... ✨</span>
              </h1>
              <p style={{ color: "#64748B", fontSize: 16, margin: 0 }}>Hỏi bất cứ điều gì — Soc sẽ dẫn dắt, không cho đáp án thẳng đâu nhé!</p>
            </div>
          )}

          {/* Prompt Starters */}
          {messages.length === 0 && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, width: "100%", marginBottom: 16 }}>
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
            <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 16, paddingBottom: 16 }}>
              {messages.map(m => (
                <div key={m.id} className="anim-fade-up" style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start", alignItems: "flex-end", gap: 10 }}>
                  {m.role === "ai" && <SocraticOwl status={owlStatus} size={36} />}
                  <div style={{ display: "flex", flexDirection: "column", alignItems: m.role === "user" ? "flex-end" : "flex-start", gap: 6, maxWidth: "75%" }}>
                    {m.attachmentUrl && m.attachmentType?.startsWith("image/") && (
                      <img 
                        src={m.attachmentUrl} 
                        alt="attachment" 
                        onClick={() => setPreviewImage(m.attachmentUrl!)}
                        style={{ maxWidth: 220, maxHeight: 180, borderRadius: 14, objectFit: "cover", cursor: "zoom-in", border: "1px solid rgba(139,92,246,0.3)", boxShadow: "0 4px 12px rgba(0,0,0,0.3)" }}
                      />
                    )}
                    <div style={{ padding: "12px 18px", borderRadius: m.role === "user" ? "20px 20px 4px 20px" : "4px 20px 20px 20px", background: m.role === "user" ? "linear-gradient(135deg,#5B21B6,#7C3AED)" : "rgba(30,41,59,0.9)", border: m.role === "ai" ? "1px solid rgba(99,102,241,0.2)" : "none", color: "#E2E8F0", fontSize: 16, lineHeight: 1.6 }}>
                      <MarkdownContent text={m.text} />
                    </div>
                  </div>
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
        </div>
      </div>

      {/* Input cố định ở đáy màn hình */}
      <div style={{ flexShrink: 0, padding: "10px 16px 20px", maxWidth: 760, width: "100%", margin: "0 auto" }}>
        {/* CTA after 3 chats */}
        {chatCount.current >= 3 && (
          <div className="anim-scale-in" style={{ width: "100%", marginBottom: 12, padding: "12px 18px", borderRadius: 14, background: "rgba(139,92,246,0.12)", border: "1px solid rgba(139,92,246,0.35)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <p style={{ margin: 0, color: "#C4B5FD", fontSize: 14, fontWeight: 600 }}>💾 Lưu bài học & Theo dõi tiến độ</p>
            <Link href="/login" style={{ padding: "6px 14px", borderRadius: 10, background: "linear-gradient(135deg,#7C3AED,#8B5CF6)", color: "#fff", fontSize: 13, fontWeight: 700, textDecoration: "none", whiteSpace: "nowrap" }}>Đăng nhập →</Link>
          </div>
        )}

        {/* Input Card */}
        <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 8, padding: "12px 16px", borderRadius: 18, background: "rgba(30,41,59,0.85)", border: "1px solid rgba(99,102,241,0.25)", backdropFilter: "blur(16px)", boxShadow: "0 8px 32px rgba(0,0,0,0.3)" }}>
          {/* Preview ảnh đính kèm */}
          {attachment && (
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {attachment.mimeType.startsWith("image/") ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={attachment.previewUrl}
                  alt="preview"
                  style={{
                    height: 64,
                    maxWidth: 120,
                    objectFit: "cover",
                    borderRadius: 10,
                    border: "1px solid rgba(139,92,246,0.4)",
                  }}
                />
              ) : (
                <div style={{ padding: "6px 12px", borderRadius: 10, background: "rgba(139,92,246,0.12)", border: "1px solid rgba(139,92,246,0.3)", color: "#C4B5FD", fontSize: 12, display: "flex", alignItems: "center", gap: 6 }}>
                  📄 {attachment.name.slice(0, 28)}{attachment.name.length > 28 ? "…" : ""}
                </div>
              )}
              <button
                onClick={() => { setAttachment(null); attachmentRef.current = null; if (fileInputRef.current) fileInputRef.current.value = ""; }}
                title="Xoá đính kèm"
                style={{ width: 22, height: 22, borderRadius: "50%", background: "rgba(239,68,68,0.2)", border: "none", color: "#FCA5A5", cursor: "pointer", fontSize: 13, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}
              >
                ✕
              </button>
            </div>
          )}

          <div style={{ display: "flex", gap: 10, alignItems: "flex-end" }}>
            <textarea
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKey}
              onPaste={handlePaste}
              placeholder={attachment ? "Thêm câu hỏi cho ảnh này..." : "Hỏi Soc bất cứ điều gì, hoặc dán ảnh vào đây..."}
              rows={1}
              style={{
                flex: 1,
                background: "none",
                border: "none",
                outline: "none",
                color: "#E2E8F0",
                fontSize: 16,
                fontFamily: "inherit",
                resize: "none",
                lineHeight: 1.5,
                minHeight: "28px",
                maxHeight: 180,
                overflowY: "hidden",
                padding: "2px 0",
              }}
            />
            
            {/* Hidden file input */}
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED}
              style={{ display: "none" }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileSelect(file);
              }}
            />

            {/* Nút đính kèm */}
            <button
              title="Đính kèm ảnh hoặc PDF"
              onClick={() => fileInputRef.current?.click()}
              style={{ fontSize: 20, cursor: "pointer", background: attachment ? "rgba(139,92,246,0.18)" : "none", border: attachment ? "1px solid rgba(139,92,246,0.4)" : "none", borderRadius: 8, padding: "4px 6px", color: attachment ? "#A78BFA" : "#475569", transition: "all 0.2s", flexShrink: 0 }}
            >
              📎
            </button>

            <button
              onClick={() => send(input)}
              disabled={(!input.trim() && !attachment) || isLoading}
              style={{ padding: "8px 18px", borderRadius: 12, background: (input.trim() || attachment) ? "linear-gradient(135deg,#7C3AED,#8B5CF6)" : "rgba(139,92,246,0.15)", border: "none", color: (input.trim() || attachment) ? "#fff" : "rgba(139,92,246,0.4)", fontSize: 14, fontWeight: 700, cursor: (input.trim() || attachment) ? "pointer" : "not-allowed", transition: "all 0.2s", flexShrink: 0, fontFamily: "inherit" }}
            >Gửi ↑</button>
          </div>
        </div>
      </div>

      {/* Image Preview Modal */}
      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            backgroundColor: "rgba(0,0,0,0.85)",
            zIndex: 99999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "zoom-out",
            backdropFilter: "blur(4px)",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewImage}
            alt="attachment preview full"
            style={{
              maxWidth: "90%",
              maxHeight: "90%",
              objectFit: "contain",
              borderRadius: 8,
              boxShadow: "0 8px 32px rgba(0,0,0,0.5)",
            }}
          />
        </div>
      )}
    </div>
  );
}
