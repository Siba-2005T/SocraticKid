// =============================================================================
// SocraticKid — Parent API: Lấy danh sách con + thêm/xóa liên kết
// GET  /api/parent/children  → danh sách học sinh được liên kết
// POST /api/parent/children  → liên kết thêm con bằng email
// DELETE /api/parent/children?studentId=xxx → xóa liên kết
// =============================================================================

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// ── GET: Lấy danh sách con của phụ huynh đang đăng nhập ──────────────────────
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "PARENT") {
    return NextResponse.json({ error: "Chỉ dành cho Phụ huynh" }, { status: 403 });
  }

  const links = await prisma.parentStudent.findMany({
    where: { parentId: session.user.id },
    include: {
      student: {
        select: {
          id: true,
          name: true,
          email: true,
          gradeLevel: true,
          createdAt: true,
          chatSessions: {
            select: {
              id: true,
              isCompleted: true,
              knowledgeLevel: true,
              createdAt: true,
              updatedAt: true,
              messages: {
                where: { sender: "tutor" },
                select: { status: true, createdAt: true },
                orderBy: { createdAt: "desc" },
              },
            },
            orderBy: { updatedAt: "desc" },
            take: 20, // 20 phiên gần nhất
          },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  // Tính metrics cho mỗi con
  const children = links.map((link) => {
    const s = link.student;
    let totalMessages = 0, correctCount = 0, hintCount = 0, frictionCount = 0;
    let completedSessions = 0;

    for (const sess of s.chatSessions) {
      if (sess.isCompleted) completedSessions++;
      for (const msg of sess.messages) {
        totalMessages++;
        if (msg.status === "CORRECT") correctCount++;
        else if (msg.status === "HINT") hintCount++;
        else if (["WRONG_FIRST_ATTEMPT", "REFLECTION_REQUIRED", "REFLECTION_WEAK"].includes(msg.status ?? "")) frictionCount++;
      }
    }

    const hintRate = totalMessages > 0 ? hintCount / totalMessages : 0;
    const correctRate = totalMessages > 0 ? correctCount / totalMessages : 0;
    const independenceScore =
      totalMessages > 0 ? Math.round(correctRate * (1 - hintRate) * 100) : null;

    // Phiên học gần nhất
    const lastSession = s.chatSessions[0] ?? null;

    return {
      linkId: link.id,
      nickname: link.nickname,
      linkedAt: link.createdAt,
      student: {
        id: s.id,
        name: s.name,
        email: s.email,
        gradeLevel: s.gradeLevel,
        joinedAt: s.createdAt,
      },
      stats: {
        totalSessions: s.chatSessions.length,
        completedSessions,
        totalMessages,
        correctCount,
        hintCount,
        frictionCount,
        independenceScore,
        level:
          independenceScore === null
            ? "Chưa có dữ liệu"
            : independenceScore >= 60
            ? "Tự lập cao"
            : independenceScore >= 30
            ? "Trung bình"
            : "Cần hỗ trợ",
        lastActivityAt: lastSession?.updatedAt ?? null,
        lastKnowledgeLevel: lastSession?.knowledgeLevel ?? null,
      },
    };
  });

  return NextResponse.json({ children });
}

// ── POST: Liên kết thêm con bằng email ───────────────────────────────────────
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "PARENT") {
    return NextResponse.json({ error: "Chỉ dành cho Phụ huynh" }, { status: 403 });
  }

  const { studentEmail, nickname } = await req.json();
  if (!studentEmail) {
    return NextResponse.json({ error: "Cần cung cấp email của học sinh" }, { status: 400 });
  }

  // Tìm học sinh theo email
  const student = await prisma.user.findUnique({
    where: { email: studentEmail.trim().toLowerCase() },
    select: { id: true, name: true, role: true },
  });

  if (!student) {
    return NextResponse.json({ error: "Không tìm thấy tài khoản học sinh với email này" }, { status: 404 });
  }
  if (student.role !== "STUDENT") {
    return NextResponse.json({ error: "Email này không phải tài khoản học sinh" }, { status: 400 });
  }

  // Tạo liên kết (upsert để tránh trùng)
  const link = await prisma.parentStudent.upsert({
    where: { parentId_studentId: { parentId: session.user.id, studentId: student.id } },
    update: { nickname: nickname ?? null },
    create: {
      parentId: session.user.id,
      studentId: student.id,
      nickname: nickname ?? null,
    },
  });

  return NextResponse.json({
    success: true,
    message: `Đã liên kết thành công với học sinh ${student.name}`,
    linkId: link.id,
  });
}

// ── DELETE: Xóa liên kết ──────────────────────────────────────────────────────
export async function DELETE(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "PARENT") {
    return NextResponse.json({ error: "Chỉ dành cho Phụ huynh" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const studentId = searchParams.get("studentId");
  if (!studentId) {
    return NextResponse.json({ error: "Thiếu studentId" }, { status: 400 });
  }

  await prisma.parentStudent.deleteMany({
    where: { parentId: session.user.id, studentId },
  });

  return NextResponse.json({ success: true, message: "Đã hủy liên kết" });
}
