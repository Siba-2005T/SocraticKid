// =============================================================================
// SocraticKid — API: Quản lý ChatSession và lưu ChatMessage
// POST /api/session → tạo session mới
// PATCH /api/session → lưu toàn bộ messages khi bài hoàn thành
// =============================================================================

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { AgentStatus, KnowledgeLevel } from "@prisma/client";

// Mapping từ API status string → Prisma AgentStatus enum
const STATUS_MAP: Record<string, AgentStatus> = {
  greeting:           "GREETING",
  off_topic:          "OFF_TOPIC",
  correct:            "CORRECT",
  wrong_first_attempt:"WRONG_FIRST_ATTEMPT",
  reflection_required:"REFLECTION_REQUIRED",
  reflection_weak:    "REFLECTION_WEAK",
  hint:               "HINT",
  chat:               "CHAT",
};

const LEVEL_MAP: Record<string, KnowledgeLevel> = {
  beginner:     "BEGINNER",
  intermediate: "INTERMEDIATE",
  advanced:     "ADVANCED",
};

// ─── POST: Tạo ChatSession mới khi học sinh mở bài ───────────────────────────
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  const { contentId } = await req.json() as { contentId?: string };

  const chatSession = await prisma.chatSession.create({
    data: {
      userId: session.user.id,
      contentId: contentId ?? null,
      knowledgeLevel: "BEGINNER",
    },
  });

  return NextResponse.json({ sessionId: chatSession.id }, { status: 201 });
}

// ─── PATCH: Lưu lịch sử chat sau khi hoàn thành ──────────────────────────────
interface MessagePayload {
  sender: "student" | "tutor";
  text: string;
  status?: string;
  knowledgeLevel?: string;
}

export async function PATCH(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  const body = await req.json() as {
    sessionId: string;
    messages: MessagePayload[];
    finalKnowledgeLevel?: string;
    isCompleted?: boolean;
  };

  const { sessionId, messages, finalKnowledgeLevel, isCompleted } = body;

  // Xác minh session thuộc về user hiện tại
  const chatSession = await prisma.chatSession.findFirst({
    where: { id: sessionId, userId: session.user.id },
  });

  if (!chatSession) {
    return NextResponse.json({ error: "Session không tồn tại" }, { status: 404 });
  }

  // Lưu tất cả messages và cập nhật session
  const [savedMessages] = await prisma.$transaction([
    prisma.chatMessage.createMany({
      data: messages.map((m) => ({
        sessionId,
        sender: m.sender,
        text: m.text,
        status: m.status ? (STATUS_MAP[m.status] ?? null) : null,
        knowledgeLevel: m.knowledgeLevel
          ? (LEVEL_MAP[m.knowledgeLevel] ?? null)
          : null,
      })),
    }),
    prisma.chatSession.update({
      where: { id: sessionId },
      data: {
        isCompleted: isCompleted ?? false,
        knowledgeLevel: finalKnowledgeLevel
          ? (LEVEL_MAP[finalKnowledgeLevel] ?? null)
          : undefined,
      },
    }),
  ]);

  return NextResponse.json({ saved: savedMessages.count });
}
