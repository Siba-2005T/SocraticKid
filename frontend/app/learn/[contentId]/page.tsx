"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { ChatInputBox, type AttachmentPreview } from "./ChatInputBox";
import ChatBubble, { type ChatMessage } from "@/app/components/ChatBubble";
import SocraticOwl, { type OwlStatus } from "@/app/components/SocraticOwl";

export interface ConversationMessage { role: "student" | "tutor"; text: string; }

interface LearningContent { id: string; title: string; subject: string; grade: number; problemText: string; correctSolution: string; }
interface ApiResponse { status: string; message: string; knowledge_level: "beginner" | "intermediate" | "advanced" | null; }

const JSON_HEADERS = { "Content-Type": "application/json" };
const REFLECTION_STATUSES = ["wrong_first_attempt", "reflection_required", "reflection_weak"];

const WELCOME: ChatMessage = {
  id: "welcome",
  role: "ai",
  text: "Xin chào! Thầy là **SocraticKid** 🦉\n\nHôm nay chúng ta sẽ cùng nhau khám phá bài này nhé! Em hãy đọc đề bài và cho thầy biết em nghĩ gì trước tiên?\n\nLưu ý: Thầy sẽ **không cho đáp án trực tiếp** — thầy sẽ đặt câu hỏi dẫn dắt để em tự khám phá ra. 💪",
  timestamp: new Date(),
};

export default function LearnPage({ params }: { params: Promise<{ contentId: string }> }) {
  const { data: session, status: authStatus } = useSession();
  const router = useRouter();

  const [contentId, setContentId] = useState("");
  const [content, setContent] = useState<LearningContent | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME]);
  const [convoHistory, setConvoHistory] = useState<ConversationMessage[]>([]);
  const [input, setInput] = useState("");
  const [attachment, setAttachment] = useState<AttachmentPreview | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [owlStatus, setOwlStatus] = useState<OwlStatus>("greeting");
  const [isReflecting, setIsReflecting] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [isProblemVisible, setIsProblemVisible] = useState(true);
  const [contentError, setContentError] = useState("");

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  // sendMessageRef.current luôn trỏ đến sendMessage MỚI NHẤT nhờ cập nhật synchronous mỗi render
  // Đây là pattern React chuẩn: KHÔNG dùng useEffect (async), cập nhật trực tiếp trong render
  const sendMessageRef = useRef<(overrideText?: string) => void>(() => {
    console.warn("[sendMessageRef] ref chưa được gán!");
  });

  useEffect(() => { params.then(p => setContentId(p.contentId)); }, [params]);
  useEffect(() => { if (authStatus === "unauthenticated") router.push("/login"); }, [authStatus, router]);

  useEffect(() => {
    if (!contentId || authStatus !== "authenticated") return;
    (async () => {
      const res = await fetch(`/api/content/${contentId}`);
      if (!res.ok) { setContentError("Không tìm thấy bài học này."); return; }
      setContent(await res.json());
      const sr = await fetch("/api/proxy/session", { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ contentId }) });
      if (sr.ok) { const { sessionId: sid } = await sr.json(); setSessionId(sid); }
    })();
  }, [contentId, authStatus]);

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  // Auto-save fire-and-forget
  const autoSave = useCallback((msgs: ChatMessage[], hist: ConversationMessage[], level: string | null, done: boolean) => {
    if (!sessionId) return;
    const payload = hist.map((m, i) => ({
      sender: m.role === "student" ? "student" : "tutor",
      text: m.text,
      knowledgeLevel: i % 2 === 1 ? level : undefined,
    }));
    fetch("/api/proxy/session", {
      method: "PATCH",
      headers: JSON_HEADERS,
      body: JSON.stringify({ sessionId, messages: payload, finalKnowledgeLevel: level, isCompleted: done }),
    }).catch(() => {}); // fire-and-forget, không block UI
  }, [sessionId]);

  const genId = () => Math.random().toString(36).slice(2, 9);

  const sendMessage = async (overrideText?: string) => {
    const textToSend = typeof overrideText === "string" ? overrideText : input;
    console.log("[sendMessage] CALLED | textToSend:", textToSend, "| isLoading:", isLoading, "| content:", !!content);

    if (!textToSend.trim() && !attachment) return;
    if (isLoading || !content) return;

    const text = textToSend.trim() || `[Đính kèm: ${attachment?.name}]`;
    if (typeof overrideText !== "string") setInput("");

    const userMsg: ChatMessage = {
      id: genId(),
      role: "user",
      text,
      timestamp: new Date(),
      attachmentUrl: attachment?.dataUrl,
      attachmentType: attachment?.mimeType,
    };

    // Hiển thị tin nhắn người dùng NGAY LẬP TỨC trên UI
    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);
    setOwlStatus("processing");
    const curAttach = attachment;
    setAttachment(null);

    try {
      const body = isCompleted
        ? { conversation_history: convoHistory, latest_message: text, attachment: curAttach ? { base64: curAttach.base64, mimeType: curAttach.mimeType } : undefined }
        : { conversation_history: convoHistory, latest_message: text, problem_context: { problem: content.problemText, solution: content.correctSolution }, attachment: curAttach ? { base64: curAttach.base64, mimeType: curAttach.mimeType } : undefined };

      console.log("[sendMessage] POSTING to /api/proxy/tutor:", body);
      const res = await fetch("/api/proxy/tutor", { method: "POST", headers: JSON_HEADERS, body: JSON.stringify(body) });
      const data: ApiResponse = await res.json();
      console.log("[sendMessage] GOT RESPONSE:", data);

      const aiText = data.message ?? "Thầy chưa hiểu ý em, em thử nói lại nhé!";
      const aiMsg: ChatMessage = { id: genId(), role: "ai", text: aiText, timestamp: new Date(), status: data.status, knowledgeLevel: data.knowledge_level };

      setMessages((prev) => {
        const nextMsgs = [...prev, aiMsg];
        const nextHist: ConversationMessage[] = [...convoHistory, { role: "student", text }, { role: "tutor", text: aiText }];
        setConvoHistory(nextHist);

        const done = data.status === "correct" && !isCompleted;
        if (done) setIsCompleted(true);

        const reflecting = !isCompleted && REFLECTION_STATUSES.includes(data.status);
        setIsReflecting(reflecting);
        setOwlStatus((data.status as OwlStatus) ?? "chat");

        autoSave(nextMsgs, nextHist, data.knowledge_level, done || isCompleted);
        return nextMsgs;
      });
    } catch (err) {
      console.error("[sendMessage] ERROR:", err);
      setMessages((prev) => [...prev, { id: genId(), role: "ai", text: "❌ Kết nối bị gián đoạn. Em thử lại nhé!", timestamp: new Date() }]);
      setOwlStatus("chat");
    } finally {
      setIsLoading(false);
      inputRef.current?.focus();
    }
  };

  // CẬP NHẬT REF ĐỒNG BỘ (synchronous) trong mỗi render — đây là pattern chuẩn
  // Không dùng useEffect vì useEffect chạy SAU khi DOM commit → có thể vẫn stale trong 1 render
  sendMessageRef.current = sendMessage;

  if (authStatus === "loading" || (!content && !contentError)) {
    return (
      <div style={{ minHeight: "100vh", background: "#0F172A", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 16 }}>
        <SocraticOwl status="processing" size={80} className="anim-float" />
        <p className="shimmer-text" style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>Đang tải bài học...</p>
      </div>
    );
  }
  if (contentError) {
    return (
      <div style={{ minHeight: "100vh", background: "#0F172A", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 16 }}>
        <div style={{ fontSize: 48 }}>😕</div>
        <p style={{ color: "#FCA5A5", fontSize: 16 }}>{contentError}</p>
        <a href="/" style={{ color: "#818CF8", fontSize: 14 }}>← Về danh sách bài</a>
      </div>
    );
  }

  return (
    <>
      <style>{`
        body{margin:0;background:#0F172A;overflow:hidden;}
        textarea::placeholder{color:rgba(148,163,184,0.4);}
      `}</style>

      <div style={{ minHeight: "100vh", background: "linear-gradient(135deg,#0F172A 0%,#0D1333 50%,#0F172A 100%)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, overflow: "hidden" }}>
        {/* Ambient glows */}
        <div style={{ position: "fixed", inset: 0, pointerEvents: "none" }}>
          <div style={{ position: "absolute", top: -160, left: -160, width: 400, height: 400, borderRadius: "50%", background: "radial-gradient(circle,rgba(99,102,241,0.15) 0%,transparent 70%)" }} />
          <div style={{ position: "absolute", bottom: -160, right: -160, width: 400, height: 400, borderRadius: "50%", background: "radial-gradient(circle,rgba(139,92,246,0.12) 0%,transparent 70%)" }} />
        </div>

        <div style={{ position: "relative", width: "100%", maxWidth: 920, height: "92vh", display: "flex", gap: 16, alignItems: "stretch" }}>

          {/* Problem Panel */}
          {isProblemVisible && content && (
            <div className="glass-card anim-fade-up" style={{ width: 280, flexShrink: 0, borderRadius: 20, overflow: "hidden", display: "flex", flexDirection: "column" }}>
              <div style={{ padding: "14px 18px", borderBottom: "1px solid rgba(99,102,241,0.15)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ color: "#818CF8", fontWeight: 700, fontSize: 12, textTransform: "uppercase", letterSpacing: "0.8px" }}>📋 Đề Bài</span>
                <button onClick={() => setIsProblemVisible(false)} style={{ background: "none", border: "none", color: "#475569", cursor: "pointer", fontSize: 16 }}>✕</button>
              </div>
              <div style={{ flex: 1, padding: "16px 18px", overflowY: "auto" }}>
                <h3 style={{ margin: "0 0 10px", color: "#F1F5F9", fontWeight: 700, fontSize: 14 }}>{content.title}</h3>
                <div style={{ padding: 12, borderRadius: 10, background: "rgba(99,102,241,0.08)", border: "1px solid rgba(99,102,241,0.2)", color: "#C7D2FE", fontSize: 14, lineHeight: 1.7 }}>{content.problemText}</div>
                <div style={{ marginTop: 12, color: "#475569", fontSize: 11 }}>Lớp {content.grade} · {content.subject}</div>
                {session?.user && (
                  <div style={{ marginTop: 12, padding: "8px 10px", borderRadius: 8, background: "rgba(139,92,246,0.06)", border: "1px solid rgba(139,92,246,0.15)" }}>
                    <p style={{ margin: 0, color: "#64748B", fontSize: 11 }}>👤 {session.user.name ?? session.user.email}</p>
                  </div>
                )}
                <div style={{ marginTop: 18 }}>
                  <a href="/" style={{ color: "#475569", fontSize: 12, textDecoration: "none" }}>← Về danh sách bài</a>
                </div>
              </div>
            </div>
          )}

          {/* Chat Card */}
          <div className="glass-card" style={{ flex: 1, display: "flex", flexDirection: "column", borderRadius: 24, boxShadow: "0 32px 80px rgba(0,0,0,0.6)", overflow: "hidden" }}>

            {/* Header */}
            <header style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 22px", borderBottom: "1px solid rgba(99,102,241,0.15)", background: "rgba(255,255,255,0.02)", flexShrink: 0 }}>
              {!isProblemVisible && (
                <button onClick={() => setIsProblemVisible(true)} style={{ width: 34, height: 34, borderRadius: 10, border: "1px solid rgba(99,102,241,0.2)", background: "rgba(99,102,241,0.08)", color: "#818CF8", fontSize: 14, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }} title="Xem đề bài">📋</button>
              )}
              <SocraticOwl status={owlStatus} size={44} />
              <div style={{ flex: 1 }}>
                <h1 style={{ margin: 0, color: "#fff", fontWeight: 800, fontSize: 15 }}>SocraticKid</h1>
                <p style={{ margin: 0, color: "#818CF8", fontSize: 11 }}>{content?.title ?? "Gia sư AI"} · Lớp {content?.grade}</p>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 12px", borderRadius: 999, background: isCompleted ? "rgba(52,211,153,0.12)" : "rgba(52,211,153,0.08)", border: `1px solid rgba(52,211,153,${isCompleted ? "0.35" : "0.2"})`, color: "#34D399", fontSize: 12, fontWeight: 600 }}>
                {isCompleted ? "✅ Hoàn thành" : <><span style={{ width: 6, height: 6, borderRadius: "50%", background: "#34D399", display: "inline-block" }} /> Trực tuyến</>}
              </div>
            </header>

            {/* Messages */}
            <div style={{ flex: 1, overflowY: "auto", padding: "20px 20px", display: "flex", flexDirection: "column", gap: 16 }}>
              {messages.map(msg => (
                <ChatBubble
                  key={msg.id}
                  message={msg}
                  userImageUrl={session?.user?.image}
                  userName={session?.user?.name}
                />
              ))}

              {/* Ghost loading text */}
              {isLoading && (
                <div className="anim-fade-up" style={{ display: "flex", gap: 10, alignItems: "flex-end" }}>
                  <SocraticOwl status="processing" size={40} />
                  <div style={{ padding: "12px 18px", borderRadius: "4px 20px 20px 20px", background: "rgba(30,41,59,0.9)", border: "1px solid rgba(99,102,241,0.2)", display: "flex", alignItems: "center", gap: 8 }}>
                    <span className="shimmer-text" style={{ fontSize: 14 }}>Soc đang lục tìm...</span>
                    <span className="dot" /><span className="dot" /><span className="dot" />
                  </div>
                </div>
              )}

              {isCompleted && (
                <div className="anim-scale-in" style={{ textAlign: "center", padding: 18, borderRadius: 16, background: "rgba(52,211,153,0.08)", border: "1px solid rgba(52,211,153,0.25)", color: "#34D399", fontSize: 15, fontWeight: 600 }}>
                  🎉 Xuất sắc! Em đã hoàn thành bài học.<br />
                  <a href="/" style={{ color: "#818CF8", fontSize: 13, marginTop: 8, display: "inline-block", fontWeight: 400 }}>← Chọn bài khác</a>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Friction banner */}
            {isReflecting && (
              <div className="anim-fade-up" style={{ margin: "0 16px 10px", padding: "11px 16px", borderRadius: 12, border: "1px dashed rgba(168,85,247,0.45)", background: "rgba(168,85,247,0.07)", color: "#C4B5FD", fontSize: 13, fontWeight: 600, flexShrink: 0 }}>
                🔒 <strong>Intentional Friction</strong> — Em hãy tự giải thích lỗi sai trước khi nhận gợi ý
              </div>
            )}

            <ChatInputBox
              input={input}
              isLoading={isLoading}
              isCompleted={isCompleted}
              isReflecting={isReflecting}
              attachment={attachment}
              onInputChange={setInput}
              onSend={sendMessage}
              onAttachmentChange={setAttachment}
              inputRef={inputRef}
            />
          </div>
        </div>
      </div>
    </>
  );
}
