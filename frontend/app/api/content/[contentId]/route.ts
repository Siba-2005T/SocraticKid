// =============================================================================
// SocraticKid — API: Lấy LearningContent theo ID
// GET /api/content/[contentId]
// =============================================================================

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ contentId: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  const { contentId } = await params;

  const content = await prisma.learningContent.findUnique({
    where: { id: contentId },
  });

  if (!content) {
    return NextResponse.json({ error: "Không tìm thấy bài học" }, { status: 404 });
  }

  return NextResponse.json(content);
}
