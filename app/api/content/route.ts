// =============================================================================
// SocraticKid — API: Lấy tất cả LearningContent (Student Dashboard)
// GET /api/content
// =============================================================================

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  const contents = await prisma.learningContent.findMany({
    where: { isPublished: true },
    select: {
      id: true,
      title: true,
      subject: true,
      grade: true,
      problemText: true,
      createdAt: true,
    },
    orderBy: [{ grade: "asc" }, { subject: "asc" }],
  });

  return NextResponse.json(contents);
}
