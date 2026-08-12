"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { ChatInputBox, type AttachmentPreview } from "./ChatInputBox";

// ─── Định nghĩa type ───────────────────────────────────────────────────────────
export interface ConversationMessage {
  role: "student" | "tutor";
  text: string;
}

// Tất cả API đếu qua Next.js Proxy → không có vấn đề CORS
const JSON_HEADERS = { "Content-Type": "application/json" };

// ─── Types ────────────────────────────────────────────────────────────────────
interface LearningContent {
  id: string;
  title: string;
  subject: string;
  grade: number;
  problemText: string;
  correctSolution: string;
}

interface Message {
  id: string;
  role: "user" | "ai";
  text: string;
  timestamp: Date;
  status?: string;
  knowledgeLevel?: string | null;
  attachmentUrl?: string;
  attachmentType?: string;
}

type KnowledgeLevel = "beginner" | "intermediate" | "advanced" | null;

interface ApiResponse {
  status: string;
  message: string;
  knowledge_level: KnowledgeLevel;
}

const WELCOME_MSG = `Xin chào! Thầy là **SocraticKid** 🦉\n\nHôm nay chúng ta sẽ cùng nhau khám phá bài này nhé! Em hãy đọc đề bài và cho thầy biết em nghĩ gì trước tiên?\n\nLưu ý: Thầy sẽ **không cho đáp án trực tiếp** — thầy sẽ đặt câu hỏi dẫn dắt để em tự khám phá ra. 💪`;
const REFLECTION_STATUSES = ["wrong_first_attempt", "reflection_required", "reflection_weak"];

const levelConfig: Record<string, { color: string; bg: string; border: string; label: string }> = {
  beginner:     { color: "#34d399", bg: "rgba(52,211,153,0.12)",  border: "rgba(52,211,153,0.25)",  label: "Cơ bản" },
  intermediate: { color: "#f59e0b", bg: "rgba(245,158,11,0.12)", border: "rgba(245,158,11,0.25)", label: "Trung bình" },
  advanced:     { color: "#818cf8", bg: "rgba(129,140,248,0.12)", border: "rgba(129,140,248,0.25)", label: "Nâng cao" },
};

// ─── Main Component ───────────────────────────────────────────────────────────
export default function LearnPage({ params }: { params: Promise<{ contentId: string }> }) {
  const { data: session, status: authStatus } = useSession();
  const router = useRouter();

  const [contentId, setContentId] = useState<string>("");
  const [content, setContent] = useState<LearningContent | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [conversationHistory, setConversationHistory] = useState<ConversationMessage[]>([]);
  const [input, setInput] = useState("");
  const [attachment, setAttachment] = useState<AttachmentPreview | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isReflecting, setIsReflecting] = useState(false);
  const [knowledgeLevel, setKnowledgeLevel] = useState<KnowledgeLevel>(null);
  const [isCompleted, setIsCompleted] = useState(false);
  const [isProblemVisible, setIsProblemVisible] = useState(true);
  const [contentError, setContentError] = useState("");

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  // ─── Resolve params ────────────────────────────────────────────────────────
  useEffect(() => { params.then((p) => setContentId(p.contentId)); }, [params]);

  // ─── Auth check ───────────────────────────────────────────────────────────
  useEffect(() => {
    if (authStatus === "unauthenticated") router.push("/login");
  }, [authStatus, router]);

  // ─── Tải content + tạo session ───────────────────────────────────────────
  useEffect(() => {
    if (!contentId || authStatus !== "authenticated") return;
    const init = async () => {
      const res = await fetch(`/api/content/${contentId}`);
      if (!res.ok) { setContentError("Không tìm thấy bài học này."); return; }
      const data: LearningContent = await res.json();
      setContent(data);
      setMessages([{ id: "welcome", role: "ai", text: WELCOME_MSG, timestamp: new Date() }]);

      const sessionRes = await fetch("/api/proxy/session", {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify({ contentId }),
      });
      if (sessionRes.ok) {
        const { sessionId: sid } = await sessionRes.json() as { sessionId: string };
        setSessionId(sid);
      }
    };
    init();
  }, [contentId, authStatus]);

  // ─── Auto-scroll ─────────────────────────────────────────────────────────
  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  // ─── Lưu lịch sử ─────────────────────────────────────────────────────────
  const saveHistory = useCallback(async (
    finalMessages: Message[], finalHistory: ConversationMessage[],
    finalLevel: KnowledgeLevel, completed: boolean
  ) => {
    if (!sessionId) return;
    const payload = finalHistory.map((m, i) => {
      const uiMsg = finalMessages.find(
        (fm) => fm.role === (m.role === "student" ? "user" : "ai") && fm.text === m.text
      );
      return {
        sender: m.role === "student" ? "student" : "tutor",
        text: m.text,
        status: uiMsg?.status,
        knowledgeLevel: i % 2 === 1 ? finalLevel : undefined,
        attachmentUrl: uiMsg?.attachmentUrl,
        attachmentType: uiMsg?.attachmentType,
      };
    });
    await fetch("/api/proxy/session", {
      method: "PATCH",
      headers: JSON_HEADERS,
      body: JSON.stringify({ sessionId, messages: payload, finalKnowledgeLevel: finalLevel, isCompleted: completed }),
    });
  }, [sessionId]);

  // ─── Gửi tin nhắn ────────────────────────────────────────────────────────
  const generateId = () => Math.random().toString(36).slice(2, 9);

  const sendMessage = async () => {
    if ((!input.trim() && !attachment) || isLoading || !content) return;
    const text = input.trim() || (attachment ? `[Đính kèm: ${attachment.name}]` : "");
    setInput("");

    const userMsg: Message = {
      id: generateId(), role: "user", text, timestamp: new Date(),
      attachmentUrl: attachment?.dataUrl,
      attachmentType: attachment?.mimeType,
    };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setIsLoading(true);

    const currentAttachment = attachment;
    setAttachment(null);

    try {
      const body = isCompleted
        ? {
            conversation_history: conversationHistory,
            latest_message: text,
            attachment: currentAttachment ? { base64: currentAttachment.base64, mimeType: currentAttachment.mimeType } : undefined,
          }
        : {
            conversation_history: conversationHistory,
            latest_message: text,
            problem_context: { problem: content.problemText, solution: content.correctSolution },
            attachment: currentAttachment ? { base64: currentAttachment.base64, mimeType: currentAttachment.mimeType } : undefined,
          };

      const res = await fetch("/api/proxy/tutor", {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify(body),
      });

      const data: ApiResponse = await res.json();
      const aiText = data.message ?? "Thầy chưa hiểu ý em, em thử nói lại nhé!";

      const aiMsg: Message = {
        id: generateId(), role: "ai", text: aiText, timestamp: new Date(),
        status: data.status, knowledgeLevel: data.knowledge_level,
      };
      const allMessages = [...newMessages, aiMsg];
      setMessages(allMessages);

      const newHistory: ConversationMessage[] = [
        ...conversationHistory,
        { role: "student", text },
        { role: "tutor", text: aiText },
      ];
      setConversationHistory(newHistory);

      if (data.knowledge_level) setKnowledgeLevel(data.knowledge_level);
      const reflecting = !isCompleted && REFLECTION_STATUSES.includes(data.status);
      setIsReflecting(reflecting);

      if (data.status === "correct" && !isCompleted) {
        setIsCompleted(true);
        await saveHistory(allMessages, newHistory, data.knowledge_level, true);
      }
    } catch {
      setMessages((prev) => [...prev, {
        id: generateId(), role: "ai",
        text: "❌ Kết nối bị gián đoạn. Em thử lại nhé!", timestamp: new Date(),
      }]);
    } finally {
      setIsLoading(false);
      inputRef.current?.focus();
    }
  };

  const renderText = (text: string) =>
    text.split("\n").map((line, i) => {
      const html = line.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
      return <p key={i} style={{ margin: i > 0 ? "4px 0 0" : 0 }} dangerouslySetInnerHTML={{ __html: html }} />;
    });

  const lvl = knowledgeLevel ? levelConfig[knowledgeLevel] : null;

  // ─── Loading / Error ──────────────────────────────────────────────────────
  if (authStatus === "loading" || (!content && !contentError)) {
    return (
      <div style={{ minHeight: "100vh", background: "#0a0f1e", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ color: "#818cf8", fontSize: 16 }}>Đang tải bài học...</div>
      </div>
    );
  }
  if (contentError) {
    return (
      <div style={{ minHeight: "100vh", background: "#0a0f1e", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 16 }}>
        <div style={{ fontSize: 48 }}>😕</div>
        <p style={{ color: "#fca5a5", fontSize: 16 }}>{contentError}</p>
        <a href="/" style={{ color: "#818cf8", fontSize: 14 }}>← Quay về danh sách bài</a>
      </div>
    );
  }

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <>
      <style>{`
        *,*::before,*::after{box-sizing:border-box;font-family:'Inter',sans-serif;}
        body{margin:0;background:#0a0f1e;}
        @keyframes fadeUp{from{opacity:0;transform:translateY(10px);}to{opacity:1;transform:translateY(0);}}
        .msg-anim{animation:fadeUp 0.3s ease-out both;}
        @keyframes blink{0%,80%,100%{opacity:0}40%{opacity:1}}
        .dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#818cf8;animation:blink 1.2s infinite;}
        .dot:nth-child(2){animation-delay:0.2s;}.dot:nth-child(3){animation-delay:0.4s;}
        .scrollable::-webkit-scrollbar{width:4px;}
        .scrollable::-webkit-scrollbar-track{background:transparent;}
        .scrollable::-webkit-scrollbar-thumb{background:rgba(255,255,255,0.1);border-radius:9999px;}
        textarea::placeholder{color:rgba(148,163,184,0.45);}
      `}</style>

      <div style={{ minHeight: "100vh", background: "linear-gradient(135deg,#0a0f1e 0%,#0d1333 50%,#0a0f1e 100%)", display: "flex", alignItems: "center", justifyContent: "center", padding: "16px", overflow: "hidden", position: "relative" }}>
        <div style={{ position: "fixed", inset: 0, pointerEvents: "none" }}>
          <div style={{ position: "absolute", top: -160, left: -160, width: 400, height: 400, borderRadius: "50%", background: "radial-gradient(circle,rgba(99,102,241,0.15) 0%,transparent 70%)" }} />
          <div style={{ position: "absolute", bottom: -160, right: -160, width: 400, height: 400, borderRadius: "50%", background: "radial-gradient(circle,rgba(139,92,246,0.12) 0%,transparent 70%)" }} />
        </div>

        <div style={{ position: "relative", width: "100%", maxWidth: 900, height: "92vh", display: "flex", gap: 16, alignItems: "stretch" }}>

          {/* Problem Panel */}
          {isProblemVisible && content && (
            <div style={{ width: 280, flexShrink: 0, borderRadius: 20, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.04)", backdropFilter: "blur(20px)", overflow: "hidden", display: "flex", flexDirection: "column" }}>
              <div style={{ padding: "14px 18px", borderBottom: "1px solid rgba(255,255,255,0.08)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ color: "#818cf8", fontWeight: 600, fontSize: 12, textTransform: "uppercase", letterSpacing: "0.8px" }}>📋 Đề Bài</span>
                <button onClick={() => setIsProblemVisible(false)} style={{ background: "none", border: "none", color: "#475569", cursor: "pointer", fontSize: 16 }}>✕</button>
              </div>
              <div className="scrollable" style={{ flex: 1, padding: "16px 18px", overflowY: "auto" }}>
                <h3 style={{ margin: "0 0 10px", color: "#f1f5f9", fontWeight: 600, fontSize: 14 }}>{content.title}</h3>
                <div style={{ padding: "12px", borderRadius: 10, background: "rgba(99,102,241,0.08)", border: "1px solid rgba(99,102,241,0.2)", color: "#c7d2fe", fontSize: 13, lineHeight: 1.7 }}>
                  {content.problemText}
                </div>
                <div style={{ marginTop: 14, padding: "6px 10px", borderRadius: 8, background: "rgba(255,255,255,0.04)", color: "#475569", fontSize: 11 }}>
                  Lớp {content.grade} · {content.subject}
                </div>

                {/* Thông tin học sinh */}
                {session?.user && (
                  <div style={{ marginTop: 14, padding: "8px 10px", borderRadius: 8, background: "rgba(99,102,241,0.05)", border: "1px solid rgba(99,102,241,0.12)" }}>
                    <p style={{ margin: 0, color: "#64748b", fontSize: 11 }}>👤 {session.user.name ?? session.user.email}</p>
                    <p style={{ margin: "2px 0 0", color: "#475569", fontSize: 10 }}>Lớp {session.user.gradeLevel}</p>
                  </div>
                )}

                <div style={{ marginTop: 20 }}>
                  <a href="/" style={{ color: "#475569", fontSize: 12, textDecoration: "none" }}>← Về danh sách bài</a>
                </div>
              </div>
            </div>
          )}

          {/* Chat Card */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column", borderRadius: 24, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.04)", backdropFilter: "blur(20px)", boxShadow: "0 32px 80px rgba(0,0,0,0.6)", overflow: "hidden" }}>

            {/* Header */}
            <header style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 22px", borderBottom: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.04)", flexShrink: 0 }}>
              {!isProblemVisible && (
                <button onClick={() => setIsProblemVisible(true)} style={{ width: 34, height: 34, borderRadius: 10, border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.05)", color: "#818cf8", fontSize: 14, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }} title="Xem đề bài">📋</button>
              )}
              <div style={{ width: 44, height: 44, borderRadius: 14, background: "linear-gradient(135deg,#6366f1,#8b5cf6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, flexShrink: 0, boxShadow: "0 4px 16px rgba(99,102,241,0.4)" }}>🦉</div>
              <div style={{ flex: 1 }}>
                <h1 style={{ margin: 0, color: "#fff", fontWeight: 700, fontSize: 15, letterSpacing: "-0.3px" }}>SocraticKid</h1>
                <p style={{ margin: 0, color: "#818cf8", fontSize: 11 }}>{content?.title ?? "Gia sư AI"} · Lớp {content?.grade}</p>
              </div>
              {lvl && (
                <div className="msg-anim" style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 12px", borderRadius: 9999, background: lvl.bg, border: `1px solid ${lvl.border}`, color: lvl.color, fontSize: 11.5, fontWeight: 500 }}>
                  <span style={{ width: 6, height: 6, borderRadius: "50%", background: lvl.color }} />
                  {lvl.label}
                </div>
              )}
              <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 12px", borderRadius: 9999, background: isCompleted ? "rgba(52,211,153,0.12)" : "rgba(52,211,153,0.12)", border: isCompleted ? "1px solid rgba(52,211,153,0.25)" : "1px solid rgba(52,211,153,0.22)", color: "#34d399", fontSize: 11.5, fontWeight: isCompleted ? 600 : 500 }}>
                {isCompleted ? "✅ Hoàn thành" : <><span style={{ width: 6, height: 6, borderRadius: "50%", background: "#34d399" }} />Trực tuyến</>}
              </div>
            </header>

            {/* Messages */}
            <div className="scrollable" style={{ flex: 1, overflowY: "auto", padding: "20px 16px", display: "flex", flexDirection: "column", gap: 14 }}>
              {messages.map((msg) => (
                <div key={msg.id} className="msg-anim" style={{ display: "flex", gap: 10, justifyContent: msg.role === "user" ? "flex-end" : "flex-start" }}>
                  {msg.role === "ai" && (
                    <div style={{ width: 34, height: 34, borderRadius: 12, background: "linear-gradient(135deg,#6366f1,#8b5cf6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, flexShrink: 0, marginTop: 4, boxShadow: "0 2px 10px rgba(99,102,241,0.3)" }}>🦉</div>
                  )}
                  <div style={{ maxWidth: "78%", display: "flex", flexDirection: "column", alignItems: msg.role === "user" ? "flex-end" : "flex-start", gap: 6 }}>
                    {/* Attachment preview trong bubble */}
                    {msg.attachmentUrl && msg.role === "user" && (
                      msg.attachmentType?.startsWith("image/") ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={msg.attachmentUrl} alt="attachment" style={{ maxWidth: 200, maxHeight: 160, borderRadius: 12, objectFit: "cover", border: "1px solid rgba(255,255,255,0.1)" }} />
                      ) : (
                        <div style={{ padding: "8px 12px", borderRadius: 10, background: "rgba(99,102,241,0.1)", border: "1px solid rgba(99,102,241,0.2)", color: "#c7d2fe", fontSize: 12, display: "flex", alignItems: "center", gap: 6 }}>
                          📄 <span>File đính kèm</span>
                        </div>
                      )
                    )}
                    <div style={{ padding: "12px 16px", borderRadius: msg.role === "user" ? "18px 18px 4px 18px" : "18px 18px 18px 4px", background: msg.role === "user" ? "linear-gradient(135deg,#4f46e5,#7c3aed)" : msg.status === "correct" ? "rgba(52,211,153,0.12)" : "rgba(255,255,255,0.08)", border: msg.role === "ai" ? `1px solid ${msg.status === "correct" ? "rgba(52,211,153,0.3)" : "rgba(255,255,255,0.08)"}` : "none", color: "#f1f5f9", fontSize: 14, lineHeight: 1.7, boxShadow: msg.role === "user" ? "0 4px 16px rgba(79,70,229,0.3)" : "0 2px 8px rgba(0,0,0,0.2)" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>{renderText(msg.text)}</div>
                      <p style={{ margin: "6px 0 0", fontSize: 11, color: msg.role === "user" ? "rgba(199,210,254,0.6)" : "rgba(148,163,184,0.6)" }}>
                        {msg.timestamp.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </div>
                  </div>
                  {msg.role === "user" && (
                    <div style={{ width: 34, height: 34, borderRadius: 12, background: "linear-gradient(135deg,#475569,#334155)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, flexShrink: 0, marginTop: 4 }}>🎓</div>
                  )}
                </div>
              ))}

              {isLoading && (
                <div className="msg-anim" style={{ display: "flex", gap: 10 }}>
                  <div style={{ width: 34, height: 34, borderRadius: 12, background: "linear-gradient(135deg,#6366f1,#8b5cf6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, flexShrink: 0, marginTop: 4 }}>🦉</div>
                  <div style={{ padding: "12px 18px", borderRadius: "18px 18px 18px 4px", background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.08)", display: "flex", alignItems: "center", gap: 6 }}>
                    <span className="dot" /><span className="dot" /><span className="dot" />
                  </div>
                </div>
              )}

              {isCompleted && (
                <div className="msg-anim" style={{ textAlign: "center", padding: "16px", borderRadius: 14, background: "rgba(52,211,153,0.06)", border: "1px solid rgba(52,211,153,0.2)", color: "#34d399", fontSize: 13, margin: "0 16px" }}>
                  🎉 Xuất sắc! Em đã hoàn thành bài học. Lịch sử đã được lưu lại.
                  <br />
                  <a href="/" style={{ color: "#6366f1", fontSize: 12, marginTop: 8, display: "inline-block" }}>← Chọn bài khác</a>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Intentional Friction Banner */}
            {isReflecting && (
              <div className="msg-anim" style={{ margin: "0 16px 10px", padding: "11px 16px", borderRadius: 12, border: "1px solid rgba(245,158,11,0.3)", background: "rgba(245,158,11,0.07)", color: "#fbbf24", fontSize: 12.5, fontWeight: 500, lineHeight: 1.6, flexShrink: 0 }}>
                🔒 <strong>Intentional Friction</strong> — Em hãy tự giải thích lỗi sai trước khi nhận gợi ý
              </div>
            )}

            {/* Input Box */}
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
