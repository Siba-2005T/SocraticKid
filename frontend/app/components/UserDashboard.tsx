"use client";

import {
  useState,
  useEffect,
  useRef,
  useCallback,
  type KeyboardEvent,
} from "react";
import { useSession, signOut } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import SocraticOwl, { type OwlStatus } from "./SocraticOwl";
import ChatBubble, { type ChatMessage } from "./ChatBubble";
import canvasConfetti from "canvas-confetti";
import LoadingBubble from "./LoadingBubble";

// ── Confetti trigger bằng canvas-confetti (nhẹ + đẹp hơn) ──────────────────────
function fireConfetti() {
  const defaults = { startVelocity: 30, spread: 360, ticks: 80, zIndex: 9999 };
  const colors = ["#8B5CF6", "#22D3EE", "#F59E0B", "#34D399", "#F87171", "#FCD34D"];
  // Bắn từ hai góc của màn hình
  canvasConfetti({
    ...defaults,
    particleCount: 70,
    origin: { x: 0.3, y: 0.55 },
    colors,
  });
  canvasConfetti({
    ...defaults,
    particleCount: 70,
    origin: { x: 0.7, y: 0.55 },
    colors,
  });
}

// ── Types ──────────────────────────────────────────────────────────────────
interface ChatSession {
  id: string;
  title: string;
  createdAt: string;
  isPinned?: boolean;
}

interface AttachedFile {
  base64: string;      // data URI: "data:image/png;base64,..."
  mimeType: string;
  previewUrl: string;  // URL.createObjectURL để hiển thị preview
  name: string;
}

const ACCEPTED = "image/*,application/pdf";

const STARTERS = [
  { icon: "🧮", text: "Giải bài: 2x + 3 = 7" },
  { icon: "🔬", text: "Tại sao trời lại xanh?" },
  { icon: "🇬🇧", text: "Dịch câu: I love studying" },
  { icon: "📝", text: "Lên dàn ý bài văn" },
];

// ── Helper: File → base64 data URI ────────────────────────────────────────
function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// ── Helper: tạo ChatMessage ────────────────────────────────────────────────
function makeMsg(
  role: "user" | "ai",
  text: string,
  status?: string
): ChatMessage {
  return {
    id: Math.random().toString(36).slice(2),
    role,
    text,
    timestamp: new Date(),
    status,
  };
}

// ══════════════════════════════════════════════════════════════════════════════
export default function UserDashboard() {
  const { data: session } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const userName =
    session?.user?.name?.split(" ").slice(-1)[0] ?? "bạn";

  // ── Sidebar ────────────────────────────────────────────────────────────
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);

  // ── Sidebar menu state ─────────────────────────────────────────────────
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameInput, setRenameInput] = useState("");
  const [sessionToDelete, setSessionToDelete] = useState<string | null>(null);

  // ── Chat state ─────────────────────────────────────────────────────────
  // Lazy init: đọc ?sid= từ URL ngay lập tức, tránh flash trắng khi F5
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(() => {
    if (typeof window !== "undefined") {
      return new URLSearchParams(window.location.search).get("sid");
    }
    return null;
  });
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  // Lịch sử dạng {role: "student"|"tutor", text} để pass vào TutorRequest
  const [convHistory, setConvHistory] = useState<{role: string; text: string}[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  // Nếu có ?sid= trong URL thì bắt đầu ở trạng thái "đang tải lịch sử"
  const [isRestoringSession, setIsRestoringSession] = useState(() => {
    if (typeof window !== "undefined") {
      return !!new URLSearchParams(window.location.search).get("sid");
    }
    return false;
  });
  const [owlStatus, setOwlStatus] = useState<OwlStatus>(() => {
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("sid")) {
      return "processing";
    }
    return "greeting";
  });
  const [attachment, setAttachment] = useState<AttachedFile | null>(null);
  // Lưu ảnh đã gửi trong session hiện tại để gửi kèm các request sau (do backend/AI là stateless)
  const [sessionAttachment, setSessionAttachment] = useState<AttachedFile | null>(null);

  const attachmentRef = useRef<AttachedFile | null>(null);
  attachmentRef.current = attachment;
  const sessionAttachmentRef = useRef<AttachedFile | null>(null);
  sessionAttachmentRef.current = sessionAttachment;

  const endRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  // ── Screen Time state ──────────────────────────────────────────────────
  const [showScreenTimeWarning, setShowScreenTimeWarning] = useState(false);
  const screenTimeStart = useRef<number>(Date.now());
  const screenTimeCheckRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Khoảng thời gian cảnh báo: 60 phút (3600000ms). Dev có thể đặt thấp hơn để test.
  const SCREEN_TIME_LIMIT_MS = 60 * 60 * 1000;

  // ── Fetch sessions list ────────────────────────────────────────────────
  useEffect(() => {
    fetch("/api/proxy/session")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d)) setSessions(d);
      })
      .catch(() => {})
      .finally(() => setSessionsLoading(false));
  }, []);

  // ── Khôi phục session từ URL khi F5 (chạy 1 lần khi mount) ────────────
  useEffect(() => {
    const sidFromUrl = new URLSearchParams(window.location.search).get("sid");
    if (sidFromUrl) {
      loadSession(sidFromUrl).finally(() => setIsRestoringSession(false));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Screen Time Timer ──────────────────────────────────────────────────
  useEffect(() => {
    screenTimeStart.current = Date.now();
    screenTimeCheckRef.current = setInterval(() => {
      const elapsed = Date.now() - screenTimeStart.current;
      if (elapsed >= SCREEN_TIME_LIMIT_MS) {
        setShowScreenTimeWarning(true);
        // Dừng interval sau khi đã hiện
        if (screenTimeCheckRef.current) clearInterval(screenTimeCheckRef.current);
      }
    }, 60 * 1000); // check mỗi phút

    return () => {
      if (screenTimeCheckRef.current) clearInterval(screenTimeCheckRef.current);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Auto scroll ────────────────────────────────────────────────────────
  useEffect(() => {
    setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
  }, [messages, isLoading]);

  // ── Auto resize textarea theo nội dung (tối thiểu 1 dòng, tự dãn khi nhiều dòng) ────
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      const scrollH = textareaRef.current.scrollHeight;
      textareaRef.current.style.height = `${Math.min(Math.max(scrollH, 28), 180)}px`;
      textareaRef.current.style.overflowY = scrollH > 180 ? "auto" : "hidden";
    }
  }, [input]);

  // ── Close menu when clicking outside ─────────────────────────────────
  useEffect(() => {
    const handle = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  // ── Session actions ────────────────────────────────────────────────────
  const confirmDeleteSession = useCallback(async () => {
    if (!sessionToDelete) return;
    const sid = sessionToDelete;
    await fetch(`/api/proxy/session/${sid}`, { method: "DELETE" });
    setSessions((p) => p.filter((s) => s.id !== sid));
    if (currentSessionId === sid) {
      setCurrentSessionId(null);
      setMessages([]);
      setConvHistory([]);
    }
    setSessionToDelete(null);
  }, [sessionToDelete, currentSessionId]);

  const initiateDeleteSession = useCallback((sid: string) => {
    setSessionToDelete(sid);
    setOpenMenuId(null);
  }, []);

  const handlePinSession = useCallback(async (sid: string, currentPinned: boolean) => {
    await fetch(`/api/proxy/session/${sid}?action=pin`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPinned: !currentPinned }),
    });
    setSessions((p) =>
      [...p.map((s) => s.id === sid ? { ...s, isPinned: !currentPinned } : s)]
        .sort((a, b) => {
          if (a.isPinned && !b.isPinned) return -1;
          if (!a.isPinned && b.isPinned) return 1;
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        })
    );
    setOpenMenuId(null);
  }, []);

  const startRename = useCallback((sid: string, currentTitle: string) => {
    setRenamingId(sid);
    setRenameInput(currentTitle);
    setOpenMenuId(null);
  }, []);

  const submitRename = useCallback(async (sid: string) => {
    if (!renameInput.trim()) return;
    await fetch(`/api/proxy/session/${sid}?action=rename`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: renameInput.trim() }),
    });
    setSessions((p) => p.map((s) => s.id === sid ? { ...s, title: renameInput.trim() } : s));
    setRenamingId(null);
  }, [renameInput]);

  // ── Hành trình mới ────────────────────────────────────────────────────
  const startNewJourney = useCallback(() => {
    setCurrentSessionId(null);
    setMessages([]);
    setConvHistory([]);
    setInput("");
    setAttachment(null);
    setSessionAttachment(null);
    setOwlStatus("greeting");
    // Xóa ?sid khỏi URL
    router.replace("/", { scroll: false });
    textareaRef.current?.focus();
  }, [router]);

  // ── Chọn session cũ ───────────────────────────────────────────────────
  const loadSession = useCallback(async (sid: string) => {
    setCurrentSessionId(sid);
    setOwlStatus("processing");
    setAttachment(null);
    setSessionAttachment(null);
    // Cập nhật URL để F5 không mất session
    router.replace(`?sid=${sid}`, { scroll: false });
    try {
      const res = await fetch(`/api/proxy/session/${sid}`);
      if (!res.ok) throw new Error("Failed");
      const data = await res.json();
      
      if (data.length > 0) {
        // Map data from DB to ChatMessage state
        const loadedMessages = data.map((m: any) => ({
          ...m,
          timestamp: new Date(m.timestamp)
        }));
        setMessages(loadedMessages);
        
        // Rebuild convHistory
        const history = data.map((m: any) => ({
          role: m.role === "user" ? "student" : "tutor",
          text: m.text
        }));
        setConvHistory(history);
      } else {
        setMessages([makeMsg("ai", "Hành trình này chưa có tin nhắn nào. Bắt đầu thôi! 🦉")]);
        setConvHistory([{ role: "tutor", text: "Hành trình này chưa có tin nhắn nào. Bắt đầu thôi! 🦉" }]);
      }
      setOwlStatus("chat");
    } catch (err) {
      setMessages([makeMsg("ai", "Lỗi tải lịch sử chat. Em thử lại sau nhé! 😅")]);
      setOwlStatus("chat");
    }
  }, [router]);

  // ── Xử lý chọn file ───────────────────────────────────────────────────
  const handleFileSelect = useCallback(async (file: File) => {
    if (!file.type.startsWith("image/") && file.type !== "application/pdf") return;
    if (file.size > 10 * 1024 * 1024) {
      alert("File quá lớn! Vui lòng chọn file dưới 10MB.");
      return;
    }
    try {
      const dataUri = await fileToBase64(file);
      // Tách phần base64 thuần (bỏ "data:image/png;base64,")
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

  // ── Paste ảnh từ clipboard ─────────────────────────────────────────────
  const handlePaste = useCallback((e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData.items);
    const imgItem = items.find((it) => it.type.startsWith("image/"));
    if (imgItem) {
      e.preventDefault();
      const file = imgItem.getAsFile();
      if (file) handleFileSelect(file);
    }
  }, [handleFileSelect]);

  // ── Gửi tin nhắn ──────────────────────────────────────────────────────
  const send = useCallback(
    async (text: string, attachOverride?: AttachedFile | null) => {
      const att = attachOverride !== undefined ? attachOverride : (attachment || attachmentRef.current);
      if (!text.trim() && !att) return;
      if (isLoading) return;

      setInput("");
      setAttachment(null); // Clear preview ngay khi gửi
      attachmentRef.current = null;
      if (fileInputRef.current) fileInputRef.current.value = "";
      setIsLoading(true);
      setOwlStatus("processing");

      // Hiển thị bubble của user (có thể kèm ảnh)
      const userMsg: ChatMessage = {
        ...makeMsg("user", text.trim() || "[Đã gửi ảnh]"),
        ...(att && att.mimeType.startsWith("image/")
          ? { attachmentUrl: att.previewUrl, attachmentType: att.mimeType }
          : {}),
      };
      setMessages((p) => [...p, userMsg]);

      try {
        let sid = currentSessionId;

        // Lần đầu gửi → tạo session mới
        if (!sid) {
          const sessionTitle = text.trim().slice(0, 60) || (att ? att.name : "Hành trình mới");
          const res = await fetch("/api/proxy/session", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title: sessionTitle }),
          });
          const data = await res.json();
          sid = data.id ?? data.session_id ?? null;
          if (sid) {
            setCurrentSessionId(sid);
            setSessions((p) => [{ id: sid!, title: sessionTitle, createdAt: new Date().toISOString() }, ...p]);
          }
        }

        const historySnapshot = [...convHistory];

        // Build request body — kèm attachment nếu có (ảnh mới gửi HOẶC ảnh cũ của session)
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
        setMessages((p) => [...p, makeMsg("ai", aiText, newStatus)]);
        setConvHistory((h) => [
          ...h,
          { role: "student", text: text.trim() || "[Đã gửi ảnh]" },
          { role: "tutor", text: aiText },
        ]);
        setOwlStatus(newStatus);

        // 🎉 Trigger Confetti khi học sinh giải đúng
        if (newStatus === "correct" || (newStatus as string) === "CORRECT") {
          fireConfetti();
        }


        // -- LƯU TIN NHẮN VÀO DB --
        try {
          await fetch("/api/proxy/session", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              sessionId: sid,
              messages: [
                {
                  sender: "student",
                  text: text.trim() || "[Đã gửi ảnh]",
                  attachmentUrl: att ? `data:${att.mimeType};base64,${att.base64}` : undefined,
                  attachmentType: att ? att.mimeType : undefined,
                },
                { sender: "tutor", text: aiText, status: newStatus }
              ],
              isCompleted: newStatus === "correct"
            })
          });
        } catch (err) {
          console.error("Lỗi lưu lịch sử", err);
        }
      } catch {
        setMessages((p) => [...p, makeMsg("ai", "Soc gặp trục trặc kết nối rồi 😅 Em thử lại nhé!", undefined)]);
        setOwlStatus("chat");
      } finally {
        setIsLoading(false);
      }
    },
    [currentSessionId, isLoading, convHistory, attachment]
  );

  const handleKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send(input);
    }
  };

  const canSend = (input.trim().length > 0 || attachment !== null) && !isLoading;
  // Khi đang restore session từ URL, không hiện màn hình welcome để tránh flash
  const isNewChat = messages.length === 0 && !isLoading && !isRestoringSession;

  // ══════════════════════════════════════════════════════════════════════════
  return (
    <div
      style={{
        display: "flex",
        height: "100vh",
        background: "#0F172A",
        overflow: "hidden",
        fontFamily: "inherit",
      }}
    >
      {/* ── SIDEBAR ─────────────────────────────────────────────────────── */}
      <aside
        style={{
          width: sidebarOpen ? 272 : 0,
          minWidth: sidebarOpen ? 272 : 0,
          height: "100vh",
          background: "#0D1525",
          borderRight: "1px solid rgba(99,102,241,0.12)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          transition: "width 0.25s ease, min-width 0.25s ease",
          flexShrink: 0,
        }}
      >
        {/* Logo */}
        <div
          style={{
            padding: "18px 16px 14px",
            display: "flex",
            alignItems: "center",
            gap: 10,
            flexShrink: 0,
          }}
        >
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: "linear-gradient(135deg,#6366f1,#8B5CF6)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 18,
              boxShadow: "0 4px 14px rgba(99,102,241,0.4)",
              flexShrink: 0,
            }}
          >
            🦉
          </div>
          <div>
            <div
              style={{
                fontWeight: 800,
                fontSize: 14,
                background: "linear-gradient(135deg,#8B5CF6,#22D3EE)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              SocraticKid
            </div>
            <div style={{ color: "#334155", fontSize: 10 }}>
              Vũ trụ tri thức · AI
            </div>
          </div>
        </div>

        {/* Nút + Hành trình mới */}
        <div style={{ padding: "0 10px 12px" }}>
          <button
            onClick={startNewJourney}
            style={{
              width: "100%",
              padding: "10px 14px",
              borderRadius: 10,
              border: "1px solid rgba(139,92,246,0.3)",
              background: "rgba(139,92,246,0.08)",
              color: "#C4B5FD",
              fontSize: 13,
              fontWeight: 600,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 8,
              transition: "all 0.2s",
              fontFamily: "inherit",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = "rgba(139,92,246,0.18)";
              e.currentTarget.style.borderColor = "rgba(139,92,246,0.5)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "rgba(139,92,246,0.08)";
              e.currentTarget.style.borderColor = "rgba(139,92,246,0.3)";
            }}
          >
            <span style={{ fontSize: 15 }}>✨</span>
            + Hành trình mới
          </button>
        </div>

        <div
          style={{
            height: 1,
            background: "rgba(255,255,255,0.04)",
            margin: "0 10px 8px",
          }}
        />

        {/* Danh sách hành trình */}
        <div style={{ flex: 1, overflowY: "auto", padding: "0 6px" }}>
          <div
            style={{
              color: "#64748b",
              fontSize: 11,
              fontWeight: 700,
              padding: "4px 10px 8px",
              textTransform: "uppercase",
              letterSpacing: "0.8px",
            }}
          >
            Hành trình của em
          </div>

          {sessionsLoading && (
            <div style={{ padding: "8px 12px", color: "#334155", fontSize: 13 }}>
              Đang tải...
            </div>
          )}

          {!sessionsLoading && sessions.length === 0 && (
            <div
              style={{
                padding: "20px 12px",
                color: "#334155",
                fontSize: 13,
                textAlign: "center",
                lineHeight: 1.6,
              }}
            >
              🌌 Chưa có hành trình nào.
              <br />
              Hãy bắt đầu thôi!
            </div>
          )}

          {sessions.map((s) => (
            <div
              key={s.id}
              style={{ position: "relative" }}
              onMouseEnter={(e) => {
                const btn = e.currentTarget.querySelector(".menu-trigger") as HTMLElement;
                if (btn) btn.style.opacity = "1";
              }}
              onMouseLeave={(e) => {
                const btn = e.currentTarget.querySelector(".menu-trigger") as HTMLElement;
                if (btn && openMenuId !== s.id) btn.style.opacity = "0";
              }}
            >
              {/* Rename inline input */}
              {renamingId === s.id ? (
                <div style={{ padding: "4px 10px" }}>
                  <input
                    autoFocus
                    value={renameInput}
                    onChange={(e) => setRenameInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") submitRename(s.id);
                      if (e.key === "Escape") setRenamingId(null);
                    }}
                    onBlur={() => submitRename(s.id)}
                    style={{
                      width: "100%",
                      background: "rgba(99,102,241,0.1)",
                      border: "1px solid rgba(99,102,241,0.4)",
                      borderRadius: 7,
                      color: "#E2E8F0",
                      fontSize: 13,
                      padding: "6px 10px",
                      outline: "none",
                      fontFamily: "inherit",
                    }}
                  />
                </div>
              ) : (
                <button
                  onClick={() => loadSession(s.id)}
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    gap: 9,
                    padding: "9px 10px",
                    borderRadius: 9,
                    border: "none",
                    background: currentSessionId === s.id ? "rgba(139,92,246,0.14)" : "transparent",
                    color: currentSessionId === s.id ? "#C4B5FD" : "#64748B",
                    fontSize: 13,
                    cursor: "pointer",
                    textAlign: "left",
                    transition: "all 0.15s",
                    fontFamily: "inherit",
                  }}
                  onMouseEnter={(e) => { if (currentSessionId !== s.id) e.currentTarget.style.background = "rgba(255,255,255,0.04)"; }}
                  onMouseLeave={(e) => { if (currentSessionId !== s.id) e.currentTarget.style.background = "transparent"; }}
                >
                  <span style={{ fontSize: 13, flexShrink: 0 }}>{s.isPinned ? "📌" : "🌠"}</span>
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>
                    {s.title}
                  </span>

                  {/* 3-dot button */}
                  <span
                    className="menu-trigger"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenMenuId(openMenuId === s.id ? null : s.id);
                    }}
                    style={{
                      opacity: openMenuId === s.id ? 1 : 0,
                      transition: "opacity 0.15s",
                      width: 22,
                      height: 22,
                      borderRadius: 5,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                      color: "#94A3B8",
                      fontSize: 14,
                      cursor: "pointer",
                    }}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.08)"; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                  >
                    ···
                  </span>
                </button>
              )}

              {/* Dropdown menu */}
              {openMenuId === s.id && (
                <div
                  ref={menuRef}
                  style={{
                    position: "absolute",
                    right: 6,
                    top: "100%",
                    zIndex: 999,
                    background: "#1E293B",
                    border: "1px solid rgba(99,102,241,0.25)",
                    borderRadius: 10,
                    boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
                    minWidth: 150,
                    overflow: "hidden",
                  }}
                >
                  {[
                    {
                      icon: s.isPinned ? "📌" : "📌",
                      label: s.isPinned ? "Bỏ ghim" : "Ghim hành trình",
                      color: "#A78BFA",
                      action: () => handlePinSession(s.id, s.isPinned ?? false),
                    },
                    {
                      icon: "✏️",
                      label: "Đổi tên",
                      color: "#94A3B8",
                      action: () => startRename(s.id, s.title),
                    },
                    {
                      icon: "🗑️",
                      label: "Xóa hành trình",
                      color: "#F87171",
                      action: () => initiateDeleteSession(s.id),
                    },
                  ].map((item) => (
                    <button
                      key={item.label}
                      onClick={(e) => { e.stopPropagation(); item.action(); }}
                      style={{
                        width: "100%",
                        display: "flex",
                        alignItems: "center",
                        gap: 9,
                        padding: "10px 14px",
                        border: "none",
                        background: "transparent",
                        color: item.color,
                        fontSize: 13,
                        cursor: "pointer",
                        textAlign: "left",
                        fontFamily: "inherit",
                        transition: "background 0.15s",
                      }}
                      onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(255,255,255,0.06)"; }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                    >
                      <span>{item.icon}</span>
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}

        </div>

        {/* Bottom: XP + User */}
        <div
          style={{
            padding: "12px 10px",
            borderTop: "1px solid rgba(255,255,255,0.04)",
            flexShrink: 0,
          }}
        >
          {/* XP Bar */}
          <div style={{ marginBottom: 10 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginBottom: 5,
              }}
            >
              <span style={{ color: "#F59E0B", fontSize: 11, fontWeight: 700 }}>
                ⚡ XP Hôm Nay
              </span>
              <span style={{ color: "#334155", fontSize: 11 }}>120 / 500</span>
            </div>
            <div
              style={{
                height: 5,
                borderRadius: 999,
                background: "rgba(245,158,11,0.1)",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  height: "100%",
                  width: "24%",
                  borderRadius: 999,
                  background: "linear-gradient(90deg,#F59E0B,#FCD34D)",
                  boxShadow: "0 0 8px rgba(245,158,11,0.4)",
                }}
              />
            </div>
          </div>

          {/* User row */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 9,
              padding: "6px 8px",
              borderRadius: 9,
            }}
          >
            {session?.user?.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={session.user.image}
                alt="avatar"
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: "50%",
                  border: "2px solid rgba(139,92,246,0.4)",
                  flexShrink: 0,
                }}
              />
            ) : (
              <div
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: "50%",
                  background: "linear-gradient(135deg,#6366f1,#8B5CF6)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#fff",
                  fontWeight: 700,
                  fontSize: 12,
                  flexShrink: 0,
                }}
              >
                {session?.user?.name?.[0]?.toUpperCase() ?? "S"}
              </div>
            )}
            <div
              style={{
                flex: 1,
                minWidth: 0,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                color: "#94A3B8",
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              {session?.user?.name ?? "Học sinh"}
            </div>
            <button
              onClick={() => signOut({ callbackUrl: "/login" })}
              title="Đăng xuất"
              style={{
                background: "none",
                border: "none",
                color: "#334155",
                cursor: "pointer",
                fontSize: 14,
                padding: 2,
                flexShrink: 0,
                transition: "color 0.2s",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = "#64748B")}
              onMouseLeave={(e) => (e.currentTarget.style.color = "#334155")}
            >
              ↗
            </button>
          </div>
        </div>
      </aside>

      {/* ── MAIN ──────────────────────────────────────────────────────────── */}
      <main
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          position: "relative",
        }}
      >
        {/* Top bar */}
        <div
          style={{
            height: 52,
            display: "flex",
            alignItems: "center",
            padding: "0 16px",
            borderBottom: "1px solid rgba(255,255,255,0.04)",
            gap: 12,
            flexShrink: 0,
            background: "rgba(15,23,42,0.8)",
            backdropFilter: "blur(12px)",
          }}
        >
          <button
            onClick={() => setSidebarOpen((v) => !v)}
            style={{
              width: 32,
              height: 32,
              borderRadius: 8,
              border: "none",
              background: "rgba(255,255,255,0.04)",
              color: "#475569",
              cursor: "pointer",
              fontSize: 15,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transition: "all 0.15s",
              flexShrink: 0,
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = "rgba(255,255,255,0.08)";
              e.currentTarget.style.color = "#94A3B8";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "rgba(255,255,255,0.04)";
              e.currentTarget.style.color = "#475569";
            }}
          >
            ☰
          </button>
          <span style={{ color: "#334155", fontSize: 13 }}>
            {currentSessionId
              ? sessions.find((s) => s.id === currentSessionId)?.title ??
                "Hành trình"
              : `Xin chào, ${userName}! ✨`}
          </span>
        </div>

        {/* ── Vùng chat cuộn ─────────────────────────────────────────────── */}
        <div
          style={{
            flex: 1,
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
          }}
        >
          {/* ── Trạng thái A: New Chat (Blank State) ── */}
          {isNewChat && (
            <div
              className="anim-fade-up"
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                padding: "40px 24px 24px",
                maxWidth: 680,
                margin: "0 auto",
                width: "100%",
              }}
            >
              {/* Owl hero */}
              <div
                className="anim-float"
                style={{ display: "inline-block", marginBottom: 24 }}
              >
                <SocraticOwl status="greeting" size={120} />
              </div>

              <h1
                style={{
                  margin: "0 0 10px",
                  fontSize: 28,
                  fontWeight: 800,
                  textAlign: "center",
                  lineHeight: 1.3,
                  color: "#F1F5F9",
                }}
              >
                Xin chào,{" "}
                <span
                  style={{
                    background: "linear-gradient(135deg,#8B5CF6,#22D3EE)",
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                  }}
                >
                  {userName}!
                </span>
              </h1>
              <p
                style={{
                  margin: "0 0 40px",
                  color: "#475569",
                  fontSize: 16,
                  textAlign: "center",
                }}
              >
                Hôm nay em muốn khám phá điều gì? 🌌
              </p>

              {/* Prompt Starters 2×2 */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 12,
                  width: "100%",
                }}
              >
                {STARTERS.map((s) => (
                  <button
                    key={s.text}
                    onClick={() => send(s.text)}
                    style={{
                      padding: "14px 16px",
                      borderRadius: 14,
                      border: "1px solid rgba(139,92,246,0.2)",
                      background: "rgba(30,41,59,0.6)",
                      color: "#CBD5E1",
                      fontSize: 14,
                      textAlign: "left",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      transition: "all 0.2s",
                      backdropFilter: "blur(10px)",
                      fontFamily: "inherit",
                      fontWeight: 600,
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor =
                        "rgba(139,92,246,0.5)";
                      e.currentTarget.style.background =
                        "rgba(139,92,246,0.1)";
                      e.currentTarget.style.transform = "translateY(-2px)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor =
                        "rgba(139,92,246,0.2)";
                      e.currentTarget.style.background = "rgba(30,41,59,0.6)";
                      e.currentTarget.style.transform = "translateY(0)";
                    }}
                  >
                    <span style={{ fontSize: 22, flexShrink: 0 }}>
                      {s.icon}
                    </span>
                    <span>{s.text}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ── Trạng thái B: Active Chat ── */}
          {!isNewChat && (
            <div
              style={{
                flex: 1,
                maxWidth: 760,
                margin: "0 auto",
                width: "100%",
                padding: "28px 24px 16px",
                display: "flex",
                flexDirection: "column",
                gap: 20,
              }}
            >
              {messages.map((m) => (
                <ChatBubble
                  key={m.id}
                  message={m}
                  userImageUrl={session?.user?.image}
                  userName={session?.user?.name}
                />
              ))}

              {/* Typing indicator */}
              {isLoading && <LoadingBubble />}
              <div ref={endRef} />
            </div>
          )}
        </div>

        {/* ── Chat Input (dính đáy) ─────────────────────────────────────── */}
        <div
          style={{
            padding: "12px 24px 20px",
            background: "rgba(15,23,42,0.9)",
            backdropFilter: "blur(16px)",
            borderTop: "1px solid rgba(255,255,255,0.04)",
            flexShrink: 0,
          }}
        >
          <div
            style={{
              maxWidth: 760,
              margin: "0 auto",
              display: "flex",
              gap: 10,
              alignItems: "flex-end",
              padding: "12px 16px",
              borderRadius: 18,
              background: "rgba(30,41,59,0.8)",
              border: "1px solid rgba(99,102,241,0.2)",
              boxShadow: "0 4px 24px rgba(0,0,0,0.3)",
              transition: "border-color 0.2s",
            }}
          >
            {/* ── Wrapper dọc: preview + row input ── */}
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>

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
                    <div style={{
                      padding: "6px 12px",
                      borderRadius: 10,
                      background: "rgba(139,92,246,0.12)",
                      border: "1px solid rgba(139,92,246,0.3)",
                      color: "#C4B5FD",
                      fontSize: 12,
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                    }}>
                      📄 {attachment.name.slice(0, 28)}{attachment.name.length > 28 ? "…" : ""}
                    </div>
                  )}
                  <button
                    onClick={() => { setAttachment(null); if (fileInputRef.current) fileInputRef.current.value = ""; }}
                    title="Xoá đính kèm"
                    style={{
                      width: 22, height: 22, borderRadius: "50%",
                      background: "rgba(239,68,68,0.2)", border: "none",
                      color: "#FCA5A5", cursor: "pointer", fontSize: 13,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    ✕
                  </button>
                </div>
              )}

              {/* Row nhập văn bản */}
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKey}
                onPaste={handlePaste}
                placeholder={attachment ? "Thêm câu hỏi cho ảnh này... (hoặc gửi ngay)" : "Hỏi Soc bất cứ điều gì, hoặc dán ảnh vào đây..."}
                rows={1}
                style={{
                  width: "100%",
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
            </div>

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

            {/* Nút đính kèm file */}
            <button
              title="Đính kèm ảnh hoặc PDF từ máy"
              onClick={() => fileInputRef.current?.click()}
              style={{
                fontSize: 20,
                cursor: "pointer",
                background: attachment ? "rgba(139,92,246,0.18)" : "none",
                border: attachment ? "1px solid rgba(139,92,246,0.4)" : "none",
                borderRadius: 8,
                padding: "4px 6px",
                color: attachment ? "#A78BFA" : "#475569",
                transition: "all 0.2s",
                flexShrink: 0,
              }}
              onMouseEnter={(e) => { e.currentTarget.style.color = "#A78BFA"; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = attachment ? "#A78BFA" : "#475569"; }}
            >
              📎
            </button>


            <button
              onClick={() => send(input)}
              disabled={!canSend}
              style={{
                padding: "9px 20px",
                borderRadius: 12,
                background: canSend
                  ? "linear-gradient(135deg,#7C3AED,#8B5CF6)"
                  : "rgba(139,92,246,0.1)",
                border: "none",
                color: canSend ? "#fff" : "rgba(139,92,246,0.35)",
                fontSize: 14,
                fontWeight: 700,
                cursor: canSend ? "pointer" : "not-allowed",
                transition: "all 0.2s",
                flexShrink: 0,
                fontFamily: "inherit",
                boxShadow: canSend ? "0 4px 16px rgba(124,58,237,0.4)" : "none",
              }}
            >
              Gửi ↑
            </button>
          </div>
          <p
            style={{
              textAlign: "center",
              color: "#1E293B",
              fontSize: 11,
              marginTop: 8,
            }}
          >
            Soc dẫn dắt, không cho đáp án thẳng 🦉
          </p>
        </div>
      </main>

      {/* ── CUSTOM DELETE CONFIRMATION MODAL ────────────────────────────── */}
      {sessionToDelete && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(15, 23, 42, 0.7)",
            backdropFilter: "blur(4px)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            animation: "fadeIn 0.2s ease",
          }}
        >
          <div
            style={{
              background: "#1E293B",
              border: "1px solid rgba(99,102,241,0.2)",
              borderRadius: 16,
              padding: 24,
              width: "90%",
              maxWidth: 400,
              boxShadow: "0 20px 40px rgba(0,0,0,0.5)",
              animation: "slideUp 0.2s ease",
            }}
          >
            <h3 style={{ margin: "0 0 12px", color: "#F1F5F9", fontSize: 18, fontWeight: 700 }}>
              Bạn muốn xóa hành trình này?
            </h3>
            <p style={{ margin: "0 0 24px", color: "#94A3B8", fontSize: 14, lineHeight: 1.5 }}>
              Thao tác này sẽ xóa toàn bộ tin nhắn và lịch sử trò chuyện của hành trình này. Bạn không thể hoàn tác.
            </p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 12 }}>
              <button
                onClick={() => setSessionToDelete(null)}
                style={{
                  padding: "8px 16px",
                  borderRadius: 8,
                  border: "none",
                  background: "transparent",
                  color: "#94A3B8",
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: "pointer",
                  transition: "all 0.2s",
                }}
                onMouseEnter={(e) => { e.currentTarget.style.color = "#E2E8F0"; }}
                onMouseLeave={(e) => { e.currentTarget.style.color = "#94A3B8"; }}
              >
                Hủy
              </button>
              <button
                onClick={confirmDeleteSession}
                style={{
                  padding: "8px 16px",
                  borderRadius: 8,
                  border: "none",
                  background: "rgba(239, 68, 68, 0.15)",
                  color: "#FCA5A5",
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: "pointer",
                  transition: "all 0.2s",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = "rgba(239, 68, 68, 0.25)";
                  e.currentTarget.style.color = "#FECACA";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = "rgba(239, 68, 68, 0.15)";
                  e.currentTarget.style.color = "#FCA5A5";
                }}
              >
                Xóa ngay
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── SCREEN TIME WARNING POPUP ──────────────────────────────────── */}
      {showScreenTimeWarning && (
        <div
          style={{
            position: "fixed",
            top: 0, left: 0, right: 0, bottom: 0,
            background: "rgba(15,23,42,0.75)",
            backdropFilter: "blur(6px)",
            zIndex: 99998,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            animation: "fadeIn 0.3s ease",
          }}
        >
          <div
            style={{
              background: "linear-gradient(135deg, #1E293B, #0F172A)",
              border: "1px solid rgba(245,158,11,0.3)",
              borderRadius: 20,
              padding: "32px 36px",
              width: "90%",
              maxWidth: 420,
              textAlign: "center",
              boxShadow: "0 20px 60px rgba(0,0,0,0.6), 0 0 40px rgba(245,158,11,0.1)",
              animation: "slideUp 0.35s cubic-bezier(0.34,1.56,0.64,1)",
            }}
          >
            <div style={{ fontSize: 52, marginBottom: 12 }}>🦉</div>
            <h3 style={{ margin: "0 0 10px", color: "#FCD34D", fontSize: 20, fontWeight: 800 }}>
              Em đã học được 1 tiếng rồi!
            </h3>
            <p style={{ margin: "0 0 8px", color: "#94A3B8", fontSize: 14, lineHeight: 1.6 }}>
              Sọc đánh giá em đã rất chăm chỉ hôm nay! ✨
            </p>
            <p style={{ margin: "0 0 24px", color: "#64748B", fontSize: 13, lineHeight: 1.6 }}>
              Hãy nghỉ giải lao 10–15 phút, uống nước, giãn cơ mắt<br/>
              rồi quay lại tiếp tục nhé. Não em sẽ hoạt động tốt hơn! 🧠
            </p>
            <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
              <button
                onClick={() => {
                  setShowScreenTimeWarning(false);
                  // Reset timer — sẽ cảnh báo lại sau thêm 1 tiếng nếu tiếp tục dùng
                  screenTimeStart.current = Date.now();
                  screenTimeCheckRef.current = setInterval(() => {
                    const elapsed = Date.now() - screenTimeStart.current;
                    if (elapsed >= SCREEN_TIME_LIMIT_MS) {
                      setShowScreenTimeWarning(true);
                      if (screenTimeCheckRef.current) clearInterval(screenTimeCheckRef.current);
                    }
                  }, 60 * 1000);
                }}
                style={{
                  padding: "10px 22px",
                  borderRadius: 10,
                  border: "1px solid rgba(100,116,139,0.3)",
                  background: "transparent",
                  color: "#94A3B8",
                  fontSize: 14, fontWeight: 600,
                  cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                Tiếp tục học
              </button>
              <button
                onClick={() => {
                  setShowScreenTimeWarning(false);
                  // Dừng hẳn timer — không cảnh báo nữa trong phiên này
                  if (screenTimeCheckRef.current) clearInterval(screenTimeCheckRef.current);
                }}
                style={{
                  padding: "10px 22px",
                  borderRadius: 10,
                  border: "none",
                  background: "linear-gradient(135deg,#D97706,#F59E0B)",
                  color: "#fff",
                  fontSize: 14, fontWeight: 700,
                  cursor: "pointer",
                  fontFamily: "inherit",
                  boxShadow: "0 4px 14px rgba(245,158,11,0.35)",
                }}
              >
                😴 Nghỉ ngơi
              </button>
            </div>
          </div>
        </div>
      )}


      {/* Basic animations */}
      <style>{`
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slideUp { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes confettiFall {
          0%   { transform: translateY(-20px) rotate(0deg); opacity: 1; }
          100% { transform: translateY(100vh) rotate(720deg); opacity: 0; }
        }
        @keyframes celebrationPop {
          0%   { opacity: 0; transform: translateX(-50%) scale(0.5); }
          100% { opacity: 1; transform: translateX(-50%) scale(1); }
        }
      `}</style>
    </div>
  );
}
