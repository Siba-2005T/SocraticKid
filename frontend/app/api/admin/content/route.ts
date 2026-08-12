// =============================================================================
// SocraticKid — Admin: Content CRUD API
// GET  /api/admin/content → Lấy tất cả, kể cả chưa publish
// POST /api/admin/content → Tạo mới
// PUT  /api/admin/content → Cập nhật
// DELETE /api/admin/content → Xóa
// =============================================================================

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

async function requireAdmin() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "ADMIN") return null;
  return session;
}

export async function GET() {
  if (!await requireAdmin()) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const contents = await prisma.learningContent.findMany({
    include: { _count: { select: { chatSessions: true } } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(contents);
}

export async function POST(req: NextRequest) {
  if (!await requireAdmin()) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { title, subject, grade, problemText, correctSolution, isPublished } =
    await req.json() as {
      title: string; subject: string; grade: number;
      problemText: string; correctSolution: string; isPublished?: boolean;
    };

  if (!title || !subject || !grade || !problemText || !correctSolution) {
    return NextResponse.json({ error: "Thiếu thông tin bắt buộc" }, { status: 400 });
  }

  const content = await prisma.learningContent.create({
    data: { title, subject, grade, problemText, correctSolution, isPublished: isPublished ?? true },
  });

  return NextResponse.json(content, { status: 201 });
}

export async function PUT(req: NextRequest) {
  if (!await requireAdmin()) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id, ...data } = await req.json() as {
    id: string; title?: string; subject?: string; grade?: number;
    problemText?: string; correctSolution?: string; isPublished?: boolean;
  };

  const content = await prisma.learningContent.update({
    where: { id },
    data,
  });

  return NextResponse.json(content);
}

export async function DELETE(req: NextRequest) {
  if (!await requireAdmin()) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await req.json() as { id: string };
  await prisma.learningContent.delete({ where: { id } });

  return NextResponse.json({ deleted: true });
}
