// =============================================================================
// SocraticKid — Agent Types & Constants (Frontend)
//
// Sau khi refactor sang Multi-Agent Workflow (Giai đoạn 1-2), toàn bộ
// logic prompt (MISCONCEPTION, REFLECTION, SCAFFOLDING, SAFETY) đã được
// chuyển sang Python Backend (backend/agent_prompts.py).
//
// File này giữ lại các TYPE DEFINITIONS và CONSTANTS dùng chung giữa
// Frontend và Backend để đảm bảo type-safety trong TypeScript.
// =============================================================================

// ─── Agent Status (khớp với Prisma enum AgentStatus) ─────────────────────────

export type AgentStatus =
  | "greeting"
  | "off_topic"
  | "correct"
  | "wrong_first_attempt"
  | "reflection_required"
  | "reflection_weak"
  | "hint"
  | "chat";

// ─── Agent Role (khớp với Prisma enum AgentRole — v3) ────────────────────────

export type AgentRole = "ORCHESTRATOR" | "SOLVER" | "REVIEWER";

// ─── Agent Action (khớp với Prisma enum AgentAction — v3) ────────────────────

export type AgentAction = "ASSIGN" | "SUBMIT" | "REJECT" | "PASS";

// ─── Tutor API Response Shape ─────────────────────────────────────────────────

export interface TutorResponse {
  status: AgentStatus;
  message: string;
  knowledge_level: "beginner" | "intermediate" | "advanced" | null;
}

// ─── AgentInternalLog shape (dùng trong Admin UI) ────────────────────────────

export interface AgentInternalLogEntry {
  id: string;
  agentRole: AgentRole;
  action: AgentAction;
  content: string;
  tokenCount: number;
  iteration: number;
  messageId: string | null;
  createdAt: string; // ISO string
}

// ─── Status display helpers ───────────────────────────────────────────────────

export const AGENT_STATUS_LABELS: Record<AgentStatus, { label: string; color: string }> = {
  greeting:            { label: "👋 Chào hỏi",        color: "#94a3b8" },
  off_topic:           { label: "🚫 Ngoài chủ đề",    color: "#ef4444" },
  correct:             { label: "✅ Đúng rồi!",        color: "#34d399" },
  wrong_first_attempt: { label: "❌ Sai lần đầu",      color: "#f97316" },
  reflection_required: { label: "🔒 Cần phản tư",      color: "#f59e0b" },
  reflection_weak:     { label: "⚠️ Phản tư chưa rõ", color: "#fb923c" },
  hint:                { label: "💡 Gợi ý Socratic",   color: "#818cf8" },
  chat:                { label: "💬 Trao đổi",          color: "#64748b" },
};
