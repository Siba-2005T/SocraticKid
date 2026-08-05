// =============================================================================
// SocraticKid — Research Metrics API
// GET /api/metrics
// Dành cho Admin: Truy xuất dữ liệu nghiên cứu sư phạm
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

  // ─── Metric 1: Tổng số sessions ─────────────────────────────────────────
  const total_sessions = await prisma.chatSession.count();
  const completed_sessions = await prisma.chatSession.count({ where: { isCompleted: true } });

  // ─── Metric 2: Tổng số friction events ──────────────────────────────────
  const friction_events = await prisma.chatMessage.count({
    where: {
      status: {
        in: ["WRONG_FIRST_ATTEMPT", "REFLECTION_REQUIRED", "REFLECTION_WEAK"],
      },
    },
  });

  // ─── Metric 3: Successful reflections (friction → hint/correct) ──────────
  // Đếm số sessions có ít nhất 1 friction event VÀ cuối cùng có hint/correct
  const successful_reflections = await prisma.chatSession.count({
    where: {
      AND: [
        {
          messages: {
            some: {
              status: { in: ["WRONG_FIRST_ATTEMPT", "REFLECTION_REQUIRED", "REFLECTION_WEAK"] },
            },
          },
        },
        {
          messages: {
            some: { status: { in: ["HINT", "CORRECT"] } },
          },
        },
      ],
    },
  });

  // ─── Metric 4: Hint distribution theo session ────────────────────────────
  const hint_distribution_raw = await prisma.chatMessage.groupBy({
    by: ["sessionId"],
    where: { status: "HINT" },
    _count: { id: true },
    orderBy: { _count: { id: "desc" } },
    take: 20,
  });

  const hint_distribution = hint_distribution_raw.map((r: { sessionId: string; _count: { id: number } }) => ({
    sessionId: r.sessionId,
    hint_count: r._count.id,
  }));

  // ─── Metric 5: Phân bổ knowledge level ──────────────────────────────────
  const knowledge_level_dist = await prisma.chatSession.groupBy({
    by: ["knowledgeLevel"],
    _count: { id: true },
    where: { knowledgeLevel: { not: null } },
  });

  // ─── Metric 6: Status distribution (toàn bộ messages) ───────────────────
  const status_distribution = await prisma.chatMessage.groupBy({
    by: ["status"],
    _count: { id: true },
    where: { status: { not: null } },
    orderBy: { _count: { id: "desc" } },
  });

  // ─── Metric 7: Users ─────────────────────────────────────────────────────
  const total_users = await prisma.user.count();
  const total_contents = await prisma.learningContent.count({ where: { isPublished: true } });

  // ─── Tính Answer Leakage Rate (ALR) & Reflection Quality Rate (RQR) ─────
  const total_tutor_messages = await prisma.chatMessage.count({
    where: { sender: "tutor", status: { not: null } },
  });
  const direct_answer_count = await prisma.chatMessage.count({
    where: { sender: "tutor", status: "OFF_TOPIC" }, // placeholder - điều chỉnh khi có leakage detection thật
  });
  const answer_leakage_rate =
    total_tutor_messages > 0
      ? ((direct_answer_count / total_tutor_messages) * 100).toFixed(2) + "%"
      : "N/A";

  const reflection_quality_rate =
    total_sessions > 0
      ? ((successful_reflections / total_sessions) * 100).toFixed(2) + "%"
      : "N/A";

  return NextResponse.json({
    generated_at: new Date().toISOString(),
    summary: {
      total_users,
      total_contents,
      total_sessions,
      completed_sessions,
      total_tutor_messages,
    },
    research_metrics: {
      friction_events,
      successful_reflections,
      answer_leakage_rate,
      reflection_quality_rate,
    },
    distributions: {
      hint_per_session: hint_distribution,
      knowledge_levels: knowledge_level_dist.map((r: { knowledgeLevel: string | null; _count: { id: number } }) => ({
        level: r.knowledgeLevel,
        count: r._count.id,
      })),
      agent_statuses: status_distribution.map((r: { status: string | null; _count: { id: number } }) => ({
        status: r.status,
        count: r._count.id,
      })),
    },
  });
}
