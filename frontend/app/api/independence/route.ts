// =============================================================================
// SocraticKid — Student Independence Metrics API
// GET /api/independence
// Tính toán chỉ số độc lập của từng học sinh từ dữ liệu ChatMessage hiện có.
// Công thức: Independence Score = (correct_count / total_attempts) * (1 - hint_rate)
// Trong đó: hint_rate = hint_count / total_tutor_responses
// =============================================================================

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Không có quyền truy cập" }, { status: 403 });
  }

  // ── Lấy toàn bộ user STUDENT ──────────────────────────────────────────
  const students = await prisma.user.findMany({
    where: { role: "STUDENT" },
    select: {
      id: true,
      name: true,
      email: true,
      gradeLevel: true,
      chatSessions: {
        select: {
          id: true,
          isCompleted: true,
          knowledgeLevel: true,
          messages: {
            where: { sender: "tutor" },
            select: { status: true },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 50, // giới hạn 50 học sinh để tránh timeout
  });

  // ── Tính chỉ số cho từng học sinh ─────────────────────────────────────
  const metrics = students.map((student) => {
    let totalTutorMessages = 0;
    let correctCount = 0;
    let hintCount = 0;
    let frictionCount = 0;
    let completedSessions = 0;
    const totalSessions = student.chatSessions.length;

    for (const chatSession of student.chatSessions) {
      if (chatSession.isCompleted) completedSessions++;
      for (const msg of chatSession.messages) {
        totalTutorMessages++;
        if (msg.status === "CORRECT") correctCount++;
        else if (msg.status === "HINT") hintCount++;
        else if (
          msg.status === "WRONG_FIRST_ATTEMPT" ||
          msg.status === "REFLECTION_REQUIRED" ||
          msg.status === "REFLECTION_WEAK"
        ) frictionCount++;
      }
    }

    // Tỉ lệ gợi ý (0 = không cần gợi ý, 1 = luôn cần gợi ý)
    const hintRate = totalTutorMessages > 0 ? hintCount / totalTutorMessages : 0;

    // Tỉ lệ giải đúng
    const correctRate = totalTutorMessages > 0 ? correctCount / totalTutorMessages : 0;

    // Independence Score: cao = tự giải nhiều, ít cần gợi ý
    // Thang 0-100
    const independenceScore =
      totalTutorMessages > 0
        ? Math.round(correctRate * (1 - hintRate) * 100)
        : null;

    // Xếp loại
    let level: "Tự lập cao" | "Trung bình" | "Cần hỗ trợ" | "Chưa đủ dữ liệu" =
      "Chưa đủ dữ liệu";
    if (independenceScore !== null) {
      if (independenceScore >= 60) level = "Tự lập cao";
      else if (independenceScore >= 30) level = "Trung bình";
      else level = "Cần hỗ trợ";
    }

    return {
      userId: student.id,
      name: student.name ?? "Ẩn danh",
      email: student.email,
      gradeLevel: student.gradeLevel,
      totalSessions,
      completedSessions,
      totalTutorMessages,
      correctCount,
      hintCount,
      frictionCount,
      hintRate: (hintRate * 100).toFixed(1) + "%",
      correctRate: (correctRate * 100).toFixed(1) + "%",
      independenceScore,
      level,
    };
  });

  // ── Tính tóm tắt toàn hệ thống ────────────────────────────────────────
  const withData = metrics.filter((m) => m.independenceScore !== null);
  const avgScore =
    withData.length > 0
      ? Math.round(withData.reduce((s, m) => s + (m.independenceScore ?? 0), 0) / withData.length)
      : null;

  const distribution = {
    high: withData.filter((m) => (m.independenceScore ?? 0) >= 60).length,
    medium: withData.filter((m) => (m.independenceScore ?? 0) >= 30 && (m.independenceScore ?? 0) < 60).length,
    low: withData.filter((m) => (m.independenceScore ?? 0) < 30).length,
  };

  return NextResponse.json({
    generated_at: new Date().toISOString(),
    summary: {
      total_students: students.length,
      students_with_data: withData.length,
      avg_independence_score: avgScore,
      distribution,
    },
    students: metrics,
  });
}
