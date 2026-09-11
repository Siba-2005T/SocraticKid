// =============================================================================
// SocraticKid — Onboarding API
// PATCH /api/user/onboarding
// Cập nhật role, gradeLevel, isOnboarded cho user mới đăng nhập lần đầu
// =============================================================================

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  const { role, gradeLevel } = await req.json();

  // Validate role
  if (!["STUDENT", "PARENT"].includes(role)) {
    return NextResponse.json({ error: "Vai trò không hợp lệ" }, { status: 400 });
  }

  // Validate gradeLevel nếu là học sinh
  if (role === "STUDENT") {
    const grade = Number(gradeLevel);
    if (!grade || grade < 4 || grade > 9) {
      return NextResponse.json({ error: "Khối lớp phải từ 4 đến 9" }, { status: 400 });
    }
  }

  // Cập nhật DB
  const updated = await prisma.user.update({
    where: { id: session.user.id },
    data: {
      role,
      gradeLevel: role === "STUDENT" ? Number(gradeLevel) : null,
      isOnboarded: true,
    },
    select: { id: true, name: true, role: true, gradeLevel: true, isOnboarded: true },
  });

  return NextResponse.json({ success: true, user: updated });
}
