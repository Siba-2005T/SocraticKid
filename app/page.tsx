"use client";

import { useState, useRef, useEffect } from "react";
import type { ConversationMessage } from "./api/tutor/route";

// ─── Kiểu dữ liệu ────────────────────────────────────────────────────────────
interface Message {
  id: string;
  role: "user" | "ai";
  text: string;
  timestamp: Date;
  status?: string;
}

type KnowledgeLevel = "beginner" | "intermediate" | "advanced" | null;

interface ApiResponse {
  status: string;
  message: string;
  knowledge_level: KnowledgeLevel;
}

// ─── Gợi ý chủ đề ────────────────────────────────────────────────────────────
const TOPIC_SUGGESTIONS = [
  { icon: "➗", label: "Phân số lớp 5", sample: "1/2 + 1/3 bằng bao nhiêu?" },
  { icon: "📐", label: "Phương trình lớp 7", sample: "Giải phương trình 2x + 3 = 7" },
  { icon: "🔬", label: "Khoa học lớp 6", sample: "Quang hợp là gì?" },
  { icon: "🇬🇧", label: "Tiếng Anh A1–A2", sample: "Khi nào dùng 'a' và 'an'?" },
];

const WELCOME_MSG = `Xin chào! Thầy là **SocraticKid** 🦉\n\nThầy là gia sư AI sử dụng phương pháp Socratic — thầy sẽ không cho em đáp án ngay, mà sẽ đặt câu hỏi để em tự khám phá ra.\n\nEm có thể hỏi bất kỳ điều gì về **Toán, Khoa học, hoặc Tiếng Anh** lớp 4–9. Hãy bắt đầu nào! 💪`;

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([
    { id: "welcome", role: "ai", text: WELCOME_MSG, timestamp: new Date() },
  ]);
  const [conversationHistory, setConversationHistory] = useState<ConversationMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isReflecting, setIsReflecting] = useState(false);
  const [knowledgeLevel, setKnowledgeLevel] = useState<KnowledgeLevel>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const generateId = () => Math.random().toString(36).slice(2, 9);

  const addMessage = (role: "user" | "ai", text: string, status?: string) => {
    const msg: Message = { id: generateId(), role, text, timestamp: new Date(), status };
    setMessages((prev) => [...prev, msg]);
    return msg;
  };

  const sendMessage = async (text: string) => {
    if (!text.trim() || isLoading) return;
    setInput("");
    addMessage("user", text);
    setIsLoading(true);

    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversation_history: conversationHistory,
          latest_message: text,
        }),
      });

      const data: ApiResponse = await res.json();
      const aiText = data.message ?? "Thầy chưa hiểu ý em, em thử nói lại nhé!";

      addMessage("ai", aiText, data.status);

      setConversationHistory((prev) => [
        ...prev,
        { role: "student", text },
        { role: "tutor", text: aiText },
      ]);

      if (data.knowledge_level) setKnowledgeLevel(data.knowledge_level);

      const reflectingStatuses = ["wrong_first_attempt", "reflection_required", "reflection_weak"];
      setIsReflecting(reflectingStatuses.includes(data.status));
    } catch {
      addMessage("ai", "❌ Kết nối bị gián đoạn. Em thử lại nhé!");
    } finally {
      setIsLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(input); }
  };

  const renderText = (text: string) =>
    text.split("\n").map((line, i) => {
      const html = line.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
      return <p key={i} className={i > 0 ? "mt-1" : ""} dangerouslySetInnerHTML={{ __html: html }} />;
    });

  const levelConfig: Record<string, { color: string; bg: string; border: string; label: string }> = {
    beginner:     { color: "#34d399", bg: "rgba(52,211,153,0.12)",  border: "rgba(52,211,153,0.25)",  label: "Cơ bản" },
    intermediate: { color: "#f59e0b", bg: "rgba(245,158,11,0.12)", border: "rgba(245,158,11,0.25)", label: "Trung bình" },
    advanced:     { color: "#818cf8", bg: "rgba(129,140,248,0.12)", border: "rgba(129,140,248,0.25)", label: "Nâng cao" },
  };
  const lvl = knowledgeLevel ? levelConfig[knowledgeLevel] : null;

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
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
        .chip{display:inline-flex;align-items:center;gap:6px;padding:7px 14px;border-radius:9999px;border:1px solid rgba(255,255,255,0.1);background:rgba(255,255,255,0.05);color:#c7d2fe;font-size:12.5px;cursor:pointer;transition:all 0.2s;white-space:nowrap;}
        .chip:hover{border-color:rgba(99,102,241,0.5);background:rgba(99,102,241,0.12);color:#a5b4fc;}
      `}</style>

      <div style={{ minHeight:"100vh", background:"linear-gradient(135deg,#0a0f1e 0%,#0d1333 50%,#0a0f1e 100%)", display:"flex", alignItems:"center", justifyContent:"center", padding:"16px", overflow:"hidden", position:"relative" }}>

        {/* Glow blobs */}
        <div style={{ position:"fixed", inset:0, pointerEvents:"none" }}>
          <div style={{ position:"absolute", top:-160, left:-160, width:400, height:400, borderRadius:"50%", background:"radial-gradient(circle,rgba(99,102,241,0.15) 0%,transparent 70%)" }} />
          <div style={{ position:"absolute", bottom:-160, right:-160, width:400, height:400, borderRadius:"50%", background:"radial-gradient(circle,rgba(139,92,246,0.12) 0%,transparent 70%)" }} />
        </div>

        {/* Chat card */}
        <div style={{ position:"relative", width:"100%", maxWidth:700, height:"92vh", display:"flex", flexDirection:"column", borderRadius:24, border:"1px solid rgba(255,255,255,0.08)", background:"rgba(255,255,255,0.04)", backdropFilter:"blur(20px)", boxShadow:"0 32px 80px rgba(0,0,0,0.6)", overflow:"hidden" }}>

          {/* Header */}
          <header style={{ display:"flex", alignItems:"center", gap:12, padding:"14px 22px", borderBottom:"1px solid rgba(255,255,255,0.08)", background:"rgba(255,255,255,0.04)", flexShrink:0 }}>
            <div style={{ width:44, height:44, borderRadius:14, background:"linear-gradient(135deg,#6366f1,#8b5cf6)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:22, flexShrink:0, boxShadow:"0 4px 16px rgba(99,102,241,0.4)" }}>🦉</div>
            <div style={{ flex:1 }}>
              <h1 style={{ margin:0, color:"#fff", fontWeight:700, fontSize:16, letterSpacing:"-0.3px" }}>SocraticKid</h1>
              <p style={{ margin:0, color:"#818cf8", fontSize:11.5, marginTop:2 }}>Gia sư AI · Multi-agent · Lớp 4–9</p>
            </div>

            {/* Knowledge level badge */}
            {lvl && (
              <div className="msg-anim" style={{ display:"flex", alignItems:"center", gap:6, padding:"4px 12px", borderRadius:9999, background:lvl.bg, border:`1px solid ${lvl.border}`, color:lvl.color, fontSize:11.5, fontWeight:500 }}>
                <span style={{ width:6, height:6, borderRadius:"50%", background:lvl.color }} />
                Trình độ: {lvl.label}
              </div>
            )}

            {/* Online dot */}
            <div style={{ display:"flex", alignItems:"center", gap:6, padding:"4px 12px", borderRadius:9999, background:"rgba(52,211,153,0.12)", border:"1px solid rgba(52,211,153,0.22)", color:"#34d399", fontSize:11.5, fontWeight:500 }}>
              <span style={{ width:6, height:6, borderRadius:"50%", background:"#34d399" }} />
              Trực tuyến
            </div>
          </header>

          {/* Topic chips */}
          <div style={{ padding:"10px 18px", borderBottom:"1px solid rgba(255,255,255,0.06)", background:"rgba(255,255,255,0.02)", flexShrink:0, overflowX:"auto", display:"flex", gap:8 }}>
            {TOPIC_SUGGESTIONS.map((t) => (
              <button key={t.label} className="chip" onClick={() => sendMessage(t.sample)} title={t.sample}>
                <span>{t.icon}</span>{t.label}
              </button>
            ))}
          </div>

          {/* Messages */}
          <div className="scrollable" style={{ flex:1, overflowY:"auto", padding:"20px 16px", display:"flex", flexDirection:"column", gap:16 }}>
            {messages.map((msg) => (
              <div key={msg.id} className="msg-anim" style={{ display:"flex", gap:10, justifyContent:msg.role==="user"?"flex-end":"flex-start" }}>
                {msg.role==="ai" && (
                  <div style={{ width:34, height:34, borderRadius:12, background:"linear-gradient(135deg,#6366f1,#8b5cf6)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:16, flexShrink:0, marginTop:4, boxShadow:"0 2px 10px rgba(99,102,241,0.3)" }}>🦉</div>
                )}
                <div style={{ maxWidth:"78%", padding:"12px 16px", borderRadius:msg.role==="user"?"18px 18px 4px 18px":"18px 18px 18px 4px", background:msg.role==="user"?"linear-gradient(135deg,#4f46e5,#7c3aed)":"rgba(255,255,255,0.08)", border:msg.role==="ai"?"1px solid rgba(255,255,255,0.08)":"none", color:"#f1f5f9", fontSize:14, lineHeight:1.7, boxShadow:msg.role==="user"?"0 4px 16px rgba(79,70,229,0.3)":"0 2px 8px rgba(0,0,0,0.2)" }}>
                  <div style={{ display:"flex", flexDirection:"column", gap:2 }}>{renderText(msg.text)}</div>
                  <p style={{ margin:"6px 0 0", fontSize:11, color:msg.role==="user"?"rgba(199,210,254,0.6)":"rgba(148,163,184,0.6)" }}>
                    {msg.timestamp.toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit"})}
                  </p>
                </div>
                {msg.role==="user" && (
                  <div style={{ width:34, height:34, borderRadius:12, background:"linear-gradient(135deg,#475569,#334155)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:16, flexShrink:0, marginTop:4 }}>🎓</div>
                )}
              </div>
            ))}

            {isLoading && (
              <div className="msg-anim" style={{ display:"flex", gap:10 }}>
                <div style={{ width:34, height:34, borderRadius:12, background:"linear-gradient(135deg,#6366f1,#8b5cf6)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:16, flexShrink:0, marginTop:4 }}>🦉</div>
                <div style={{ padding:"12px 18px", borderRadius:"18px 18px 18px 4px", background:"rgba(255,255,255,0.08)", border:"1px solid rgba(255,255,255,0.08)", display:"flex", alignItems:"center", gap:6 }}>
                  <span className="dot"/><span className="dot"/><span className="dot"/>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Friction banner */}
          {isReflecting && (
            <div className="msg-anim" style={{ margin:"0 16px 10px", padding:"11px 16px", borderRadius:12, border:"1px solid rgba(245,158,11,0.3)", background:"rgba(245,158,11,0.07)", color:"#fbbf24", fontSize:12.5, fontWeight:500, lineHeight:1.6, flexShrink:0 }}>
              🔒 <strong>Intentional Friction</strong> — Em hãy tự giải thích lỗi sai trước khi nhận gợi ý
            </div>
          )}

          {/* Input area */}
          <div style={{ padding:"10px 14px 14px", borderTop:"1px solid rgba(255,255,255,0.08)", background:"rgba(255,255,255,0.02)", flexShrink:0 }}>
            <div style={{ display:"flex", gap:8, alignItems:"flex-end", borderRadius:18, border:isReflecting?"1px solid rgba(245,158,11,0.4)":"1px solid rgba(255,255,255,0.1)", background:isReflecting?"rgba(245,158,11,0.05)":"rgba(255,255,255,0.05)", padding:"8px 8px 8px 14px", transition:"all 0.25s", boxShadow:isReflecting?"0 0 20px rgba(245,158,11,0.08)":"0 0 20px rgba(99,102,241,0.06)" }}>
              <textarea
                ref={inputRef}
                id="student-input"
                value={input}
                onChange={(e) => { setInput(e.target.value); e.target.style.height="auto"; e.target.style.height=Math.min(e.target.scrollHeight,120)+"px"; }}
                onKeyDown={handleKeyDown}
                disabled={isLoading}
                rows={1}
                placeholder={isReflecting?"Hãy giải thích lỗi sai của em... (Shift+Enter để xuống dòng)":"Hỏi bất kỳ điều gì về Toán, Khoa học, Tiếng Anh... (Enter để gửi)"}
                style={{ flex:1, background:"transparent", border:"none", outline:"none", color:"#f1f5f9", fontSize:14, lineHeight:1.6, resize:"none", minHeight:36, maxHeight:120, overflowY:"auto", fontFamily:"inherit" }}
              />
              <button
                id="send-button"
                onClick={() => sendMessage(input)}
                disabled={isLoading || !input.trim()}
                aria-label="Gửi"
                style={{ flexShrink:0, width:38, height:38, borderRadius:12, border:"none", cursor:isLoading||!input.trim()?"not-allowed":"pointer", background:isLoading||!input.trim()?"rgba(100,116,139,0.35)":isReflecting?"linear-gradient(135deg,#f59e0b,#ea580c)":"linear-gradient(135deg,#6366f1,#8b5cf6)", color:isLoading||!input.trim()?"#64748b":"#fff", display:"flex", alignItems:"center", justifyContent:"center", transition:"all 0.2s", boxShadow:isLoading||!input.trim()?"none":isReflecting?"0 2px 12px rgba(245,158,11,0.35)":"0 2px 12px rgba(99,102,241,0.35)" }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 2L11 13"/><path d="M22 2L15 22 11 13 2 9l20-7z"/>
                </svg>
              </button>
            </div>
            <p style={{ textAlign:"center", color:"#3d4f6a", fontSize:11, marginTop:8, marginBottom:0 }}>
              {isReflecting?"🔒 Giải thích lỗi sai trước — thầy sẽ gợi ý sau":"Không cho đáp án trực tiếp · Phương pháp Socratic · Lớp 4–9"}
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
