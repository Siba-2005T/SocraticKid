"use client";

import React, { useState, useEffect, useRef } from "react";
import confetti from "canvas-confetti";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import SocraticOwl, { type OwlStatus } from "./SocraticOwl";

// ── Types ──────────────────────────────────────────────────────────────
export interface ChatMessage {
  id: string;
  role: "user" | "ai";
  text: string;
  timestamp: Date;
  status?: string;
  knowledgeLevel?: string | null;
  attachmentUrl?: string;
  attachmentType?: string;
}

interface ChatBubbleProps {
  message: ChatMessage;
  userImageUrl?: string | null;
  userName?: string | null;
}

// Tiền xử lý chuẩn hóa ký hiệu toán học trước khi render Markdown & KaTeX
// Chuyển \( ... \) -> $...$ và \[ ... \] -> $$...$$ để remarkMath nhận diện đầy đủ
function preprocessLaTeX(content: string): string {
  if (!content) return "";
  return content
    .replace(/\\\[([\s\S]*?)\\\]/g, (_, math) => `$$${math}$$`)
    .replace(/\\\(([\s\S]*?)\\\)/g, (_, math) => `$${math}$`);
}

export const MarkdownContent = ({ text }: { text: string }) => {
  const processed = preprocessLaTeX(text);
  return (
    <div className="prose prose-invert max-w-none prose-p:my-1 prose-pre:my-2 prose-math:text-indigo-200">
      <ReactMarkdown
        remarkPlugins={[remarkMath]}
        rehypePlugins={[rehypeKatex]}
      >
        {processed}
      </ReactMarkdown>
    </div>
  );
};


function fireConfetti() {
  const canvas = document.createElement("canvas");
  canvas.style.cssText =
    "position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:9999";
  document.body.appendChild(canvas);
  const myConfetti = confetti.create(canvas, { resize: true });
  myConfetti({
    particleCount: 120,
    spread: 80,
    origin: { y: 0.5 },
    colors: ["#8B5CF6", "#22D3EE", "#34D399", "#F59E0B", "#F97316"],
    ticks: 200,
  });
  setTimeout(() => document.body.removeChild(canvas), 3000);
}

// ── Bubble style config per status ────────────────────────────────────
function getBubbleConfig(status?: string) {
  switch (status) {
    case "hint":
      return {
        bg: "rgba(34,211,238,0.10)",
        border: "1px solid rgba(34,211,238,0.35)",
        color: "#E0FDFF",
        icon: "💡",
        label: "Gợi ý từ Soc",
        labelColor: "#22D3EE",
        className: "hint-glow",
        dashed: false,
      };
    case "wrong_first_attempt":
      return {
        bg: "rgba(249,115,22,0.10)",
        border: "1px solid rgba(249,115,22,0.30)",
        color: "#FED7AA",
        icon: "🤔",
        label: "Soc muốn em thử lại",
        labelColor: "#F97316",
        className: "",
        dashed: false,
      };
    case "reflection_required":
    case "reflection_weak":
      return {
        bg: "rgba(168,85,247,0.10)",
        border: "2px dashed rgba(168,85,247,0.45)",
        color: "#E9D5FF",
        icon: "🔮",
        label: "Em hãy suy nghĩ thêm...",
        labelColor: "#A855F7",
        className: "",
        dashed: true,
      };
    case "correct":
      return {
        bg: "rgba(52,211,153,0.12)",
        border: "1px solid rgba(52,211,153,0.40)",
        color: "#D1FAE5",
        icon: "🌟",
        label: "Chính xác!",
        labelColor: "#34D399",
        className: "anim-correct",
        dashed: false,
      };
    default:
      return null; // dùng bubble mặc định
  }
}

// ── User Bubble ────────────────────────────────────────────────────────
function UserBubble({
  message,
  userImageUrl,
  userName,
}: Omit<ChatBubbleProps, "onReflectionSubmit">) {
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const initial = userName?.[0]?.toUpperCase() ?? "S";
  return (
    <div
      className="anim-fade-up flex gap-3 justify-end"
      style={{ alignItems: "flex-end" }}
    >
      <div
        style={{
          maxWidth: "72%",
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-end",
          gap: 4,
        }}
      >
        {message.attachmentUrl && message.attachmentType?.startsWith("image/") && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={message.attachmentUrl}
              alt="attachment"
              onClick={() => setIsPreviewOpen(true)}
              style={{
                maxWidth: 200,
                maxHeight: 160,
                borderRadius: 14,
                objectFit: "cover",
                border: "1px solid rgba(139,92,246,0.3)",
                cursor: "zoom-in",
              }}
            />
            {isPreviewOpen && (
              <div
                onClick={() => setIsPreviewOpen(false)}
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
                  src={message.attachmentUrl}
                  alt="attachment preview"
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
          </>
        )}
        <div
          style={{
            padding: "12px 18px",
            borderRadius: "20px 20px 4px 20px",
            background: "linear-gradient(135deg, #5B21B6 0%, #7C3AED 100%)",
            color: "#fff",
            fontSize: 16,
            lineHeight: 1.6,
            boxShadow: "0 4px 20px rgba(109,40,217,0.4)",
          }}
        >
          <MarkdownContent text={message.text} />
          <p
            style={{
              margin: "6px 0 0",
              fontSize: 11,
              color: "rgba(221,214,254,0.6)",
              textAlign: "right",
            }}
          >
            {message.timestamp.toLocaleTimeString("vi-VN", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
        </div>
      </div>

      {/* Avatar */}
      <div
        style={{
          width: 36,
          height: 36,
          borderRadius: "50%",
          flexShrink: 0,
          overflow: "hidden",
          border: "2px solid rgba(139,92,246,0.4)",
        }}
      >
        {userImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={userImageUrl}
            alt="avatar"
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          <div
            style={{
              width: "100%",
              height: "100%",
              background: "linear-gradient(135deg,#5B21B6,#7C3AED)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#fff",
              fontWeight: 700,
              fontSize: 14,
            }}
          >
            {initial}
          </div>
        )}
      </div>
    </div>
  );
}

// ── AI Bubble ──────────────────────────────────────────────────────────
function AIBubble({ message }: ChatBubbleProps) {
  const config = getBubbleConfig(message.status);
  const isCorrect = message.status === "correct";
  const isReflection =
    message.status === "reflection_required" ||
    message.status === "reflection_weak";

  const hasConfettied = useRef(false);

  // Trigger confetti khi correct
  useEffect(() => {
    if (isCorrect && !hasConfettied.current) {
      hasConfettied.current = true;
      setTimeout(fireConfetti, 200);
    }
  }, [isCorrect]);

  const owlStatus = (message.status as OwlStatus) ?? "chat";

  if (!config) {
    // Bubble mặc định (greeting / chat)
    return (
      <div className="anim-fade-up flex gap-3" style={{ alignItems: "flex-end" }}>
        <SocraticOwl status={owlStatus} size={40} />
        <div style={{ maxWidth: "75%" }}>
          <div
            style={{
              padding: "12px 18px",
              borderRadius: "4px 20px 20px 20px",
              background: "rgba(30,41,59,0.9)",
              border: "1px solid rgba(99,102,241,0.2)",
              color: "#E2E8F0",
              fontSize: 16,
              lineHeight: 1.6,
              boxShadow: "0 2px 12px rgba(0,0,0,0.3)",
            }}
          >
            <MarkdownContent text={message.text} />
            <p
              style={{
                margin: "6px 0 0",
                fontSize: 11,
                color: "rgba(148,163,184,0.5)",
              }}
            >
              {message.timestamp.toLocaleTimeString("vi-VN", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Bubble đặc biệt theo status
  return (
    <div className="anim-fade-up flex gap-3" style={{ alignItems: "flex-end" }}>
      <SocraticOwl status={owlStatus} size={40} />
      <div style={{ maxWidth: "78%", display: "flex", flexDirection: "column", gap: 0 }}>
        {/* Label header */}
        <div
          style={{
            fontSize: 11,
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.8px",
            color: config.labelColor,
            marginBottom: 5,
            display: "flex",
            alignItems: "center",
            gap: 5,
          }}
        >
          <span>{config.icon}</span>
          {config.label}
        </div>

        {/* Main bubble */}
        <div
          className={config.className}
          style={{
            padding: "14px 18px",
            borderRadius: "4px 20px 20px 20px",
            background: config.bg,
            border: config.border,
            color: config.color,
            fontSize: 16,
            lineHeight: 1.6,
          }}
        >
          <MarkdownContent text={message.text} />

          {/* Reflection: hướng dẫn dùng khung chat chính bên dưới */}
          {isReflection && (
            <div
              style={{
                marginTop: 12,
                padding: "8px 12px",
                borderRadius: 8,
                background: "rgba(168,85,247,0.06)",
                border: "1px dashed rgba(168,85,247,0.3)",
                color: "rgba(233,213,255,0.6)",
                fontSize: 12,
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <span>⌨️</span>
              <span>Hãy giải thích lý do của em bên dưới rồi nhấn <strong>Gửi</strong> nhé!</span>
            </div>
          )}


          <p
            style={{
              margin: "8px 0 0",
              fontSize: 11,
              color: "rgba(148,163,184,0.5)",
            }}
          >
            {message.timestamp.toLocaleTimeString("vi-VN", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
        </div>
      </div>
    </div>
  );
}

// ── Main export ────────────────────────────────────────────────────────
export default function ChatBubble(props: ChatBubbleProps) {
  if (props.message.role === "user") return <UserBubble {...props} />;
  return <AIBubble {...props} />;
}
