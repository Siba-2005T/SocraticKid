"use client";

import { useRef, useState, useEffect } from "react";

// ─── Types ────────────────────────────────────────────────────────────────────
export interface AttachmentPreview {
  name: string;
  mimeType: string;
  base64: string; // base64 không có prefix "data:..."
  dataUrl: string; // full data URL để hiển thị
}

interface ChatInputBoxProps {
  input: string;
  isLoading: boolean;
  isCompleted: boolean;
  isReflecting: boolean;
  attachment: AttachmentPreview | null;
  onInputChange: (val: string) => void;
  onSend: () => void;
  onAttachmentChange: (file: AttachmentPreview | null) => void;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
}

const MAX_FILE_BYTES = 4 * 1024 * 1024; // 4MB — Vercel payload limit
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"];

// ─── Component ────────────────────────────────────────────────────────────────
export function ChatInputBox({
  input, isLoading, isCompleted, isReflecting, attachment,
  onInputChange, onSend, onAttachmentChange, inputRef,
}: ChatInputBoxProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileError, setFileError] = useState("");

  // ── Multi-agent loading states (cycle qua 3 bước mỗi 4s) ─────────────────
  const LOADING_STEPS = [
    { icon: "🎯", text: "Orchestrator đang phân tích câu hỏi..." },
    { icon: "🤖", text: "Solver đang soạn gợi ý Socratic..." },
    { icon: "🔍", text: "Reviewer đang kiểm duyệt phản hồi..." },
  ];
  const [loadingStep, setLoadingStep] = useState(0);

  useEffect(() => {
    if (!isLoading) {
      setLoadingStep(0);
      return;
    }
    const interval = setInterval(() => {
      setLoadingStep((prev) => (prev + 1) % LOADING_STEPS.length);
    }, 4000);
    return () => clearInterval(interval);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading]);

  // ── Auto resize textarea theo nội dung nhập ───────────────────────────────
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.style.height = "auto";
      const scrollH = inputRef.current.scrollHeight;
      inputRef.current.style.height = `${Math.min(Math.max(scrollH, 36), 160)}px`;
      inputRef.current.style.overflowY = scrollH > 160 ? "auto" : "hidden";
    }
  }, [input, inputRef]);

  // Màu sắc theo trạng thái
  const borderColor = isCompleted
    ? "rgba(52,211,153,0.25)"
    : isReflecting
    ? "rgba(245,158,11,0.4)"
    : "rgba(255,255,255,0.1)";
  const bgColor = isCompleted
    ? "rgba(52,211,153,0.04)"
    : isReflecting
    ? "rgba(245,158,11,0.05)"
    : "rgba(255,255,255,0.05)";
  const btnBg =
    isLoading || !input.trim()
      ? "rgba(100,116,139,0.35)"
      : isCompleted
      ? "linear-gradient(135deg,#34d399,#059669)"
      : isReflecting
      ? "linear-gradient(135deg,#f59e0b,#ea580c)"
      : "linear-gradient(135deg,#6366f1,#8b5cf6)";

  const placeholder = isCompleted
    ? "Hỏi thêm về bài học này... (Enter để gửi)"
    : isReflecting
    ? "Hãy giải thích lỗi sai của em... (Shift+Enter để xuống dòng)"
    : "Trả lời, đặt câu hỏi hoặc chia sẻ suy nghĩ... (Enter để gửi)";

  // ── Xử lý chọn file ───────────────────────────────────────────────────────
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileError("");

    if (!ACCEPTED_TYPES.includes(file.type)) {
      setFileError("Chỉ hỗ trợ ảnh (JPG, PNG, WEBP, GIF) hoặc PDF.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setFileError("File tối đa 4MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      const base64 = dataUrl.split(",")[1];
      onAttachmentChange({ name: file.name, mimeType: file.type, base64, dataUrl });
    };
    reader.readAsDataURL(file);
    // Reset input để có thể chọn lại cùng file
    e.target.value = "";
  };

  // ── Xử lý Paste ảnh ───────────────────────────────────────────────────────
  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData.items;
    for (const item of items) {
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (!file) continue;
        const reader = new FileReader();
        reader.onload = (ev) => {
          const dataUrl = ev.target?.result as string;
          const base64 = dataUrl.split(",")[1];
          onAttachmentChange({ name: "paste.png", mimeType: item.type, base64, dataUrl });
        };
        reader.readAsDataURL(file);
        break;
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSend();
    }
  };

  const isImageType = attachment?.mimeType.startsWith("image/");

  return (
    <div style={{ padding: "10px 14px 14px", borderTop: `1px solid ${isCompleted ? "rgba(52,211,153,0.15)" : "rgba(255,255,255,0.08)"}`, background: "rgba(255,255,255,0.02)", flexShrink: 0 }}>
      {isCompleted && (
        <p style={{ margin: "0 0 8px", textAlign: "center", color: "#34d399", fontSize: 11, fontWeight: 500 }}>
          💬 Chế độ hỏi tự do — Em có thể hỏi thêm về bài học này
        </p>
      )}

      {/* Attachment Preview */}
      {attachment && (
        <div style={{ marginBottom: 8, display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", borderRadius: 10, background: "rgba(99,102,241,0.08)", border: "1px solid rgba(99,102,241,0.2)" }}>
          {isImageType ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={attachment.dataUrl} alt="preview" style={{ width: 48, height: 48, borderRadius: 6, objectFit: "cover", flexShrink: 0 }} />
          ) : (
            <div style={{ width: 40, height: 40, borderRadius: 8, background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.3)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, flexShrink: 0 }}>📄</div>
          )}
          <div style={{ flex: 1, overflow: "hidden" }}>
            <p style={{ margin: 0, color: "#c7d2fe", fontSize: 12, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{attachment.name}</p>
            <p style={{ margin: 0, color: "#64748b", fontSize: 11 }}>{attachment.mimeType}</p>
          </div>
          <button
            onClick={() => onAttachmentChange(null)}
            style={{ background: "none", border: "none", color: "#475569", cursor: "pointer", fontSize: 16, padding: "2px 4px", flexShrink: 0 }}
            title="Xóa file"
          >✕</button>
        </div>
      )}

      {/* File error */}
      {fileError && (
        <p style={{ margin: "0 0 6px", color: "#fca5a5", fontSize: 12 }}>⚠️ {fileError}</p>
      )}

      {/* Main input row */}
      <div style={{ display: "flex", gap: 8, alignItems: "flex-end", borderRadius: 18, border: `1px solid ${borderColor}`, background: bgColor, padding: "8px 8px 8px 14px", transition: "all 0.25s", boxShadow: isCompleted ? "0 0 20px rgba(52,211,153,0.06)" : isReflecting ? "0 0 20px rgba(245,158,11,0.08)" : "0 0 20px rgba(99,102,241,0.06)" }}>

        {/* Attach button */}
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPTED_TYPES.join(",")}
          onChange={handleFileChange}
          style={{ display: "none" }}
          id="file-upload"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isLoading}
          title="Đính kèm ảnh hoặc PDF"
          style={{
            flexShrink: 0, width: 34, height: 34, borderRadius: 10, border: "none",
            background: attachment ? "rgba(99,102,241,0.2)" : "rgba(255,255,255,0.06)",
            color: attachment ? "#818cf8" : "#475569",
            cursor: isLoading ? "not-allowed" : "pointer",
            display: "flex", alignItems: "center", justifyContent: "center",
            transition: "all 0.2s", fontSize: 16, alignSelf: "flex-end",
          }}
        >📎</button>

        {/* Textarea */}
        <textarea
          ref={inputRef}
          id="student-input"
          value={input}
          onChange={(e) => onInputChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          disabled={isLoading}
          rows={1}
          placeholder={placeholder}
          style={{
            flex: 1,
            background: "transparent",
            border: "none",
            outline: "none",
            color: "#f1f5f9",
            fontSize: 14,
            lineHeight: 1.6,
            resize: "none",
            minHeight: 36,
            maxHeight: 160,
            overflowY: "hidden",
            fontFamily: "inherit",
            padding: "4px 0",
          }}
        />

        {/* Send button */}
        <button
          id="send-button"
          onClick={onSend}
          disabled={isLoading || (!input.trim() && !attachment)}
          aria-label="Gửi"
          style={{
            flexShrink: 0, width: 38, height: 38, borderRadius: 12, border: "none",
            cursor: isLoading || (!input.trim() && !attachment) ? "not-allowed" : "pointer",
            background: btnBg,
            color: isLoading || (!input.trim() && !attachment) ? "#64748b" : "#fff",
            display: "flex", alignItems: "center", justifyContent: "center",
            transition: "all 0.2s",
            boxShadow: isLoading || (!input.trim() && !attachment) ? "none" : isCompleted ? "0 2px 12px rgba(52,211,153,0.35)" : isReflecting ? "0 2px 12px rgba(245,158,11,0.35)" : "0 2px 12px rgba(99,102,241,0.35)",
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 2L11 13" /><path d="M22 2L15 22 11 13 2 9l20-7z" />
          </svg>
        </button>
      </div>

      <p style={{ textAlign: "center", color: "#3d4f6a", fontSize: 11, marginTop: 8, marginBottom: 0, minHeight: 16, transition: "all 0.3s" }}>
        {isLoading
          ? <span style={{ color: "#818cf8" }}>{LOADING_STEPS[loadingStep].icon} {LOADING_STEPS[loadingStep].text}</span>
          : isCompleted ? "✅ Bài đã hoàn thành — Vẫn có thể hỏi thêm"
          : isReflecting ? "🔒 Giải thích lỗi sai trước — thầy sẽ gợi ý sau"
          : "Đính kèm ảnh/PDF · Không cho đáp án · Phương pháp Socratic"}
      </p>
    </div>
  );
}
