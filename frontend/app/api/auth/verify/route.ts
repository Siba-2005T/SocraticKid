// =============================================================================
// SocraticKid — Verify Email API
// GET /api/auth/verify?token=...&email=...
// Xác thực email người dùng thông qua VerificationToken.
// =============================================================================

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const token = searchParams.get("token");
    const email = searchParams.get("email");

    if (!token || !email) {
      return NextResponse.redirect(new URL("/login?error=InvalidVerificationLink", req.url));
    }

    const normalizedEmail = email.trim().toLowerCase();

    // ── Tìm token ─────────────────────────────────────────────────────────────
    const verificationToken = await prisma.verificationToken.findUnique({
      where: {
        identifier_token: {
          identifier: normalizedEmail,
          token: token,
        },
      },
    });

    if (!verificationToken) {
      return NextResponse.redirect(new URL("/login?error=InvalidVerificationLink", req.url));
    }

    if (verificationToken.expires < new Date()) {
      return NextResponse.redirect(new URL("/login?error=ExpiredVerificationLink", req.url));
    }

    // ── Cập nhật User và Xóa Token ────────────────────────────────────────────
    await prisma.$transaction([
      prisma.user.update({
        where: { email: normalizedEmail },
        data: { emailVerified: new Date() },
      }),
      prisma.verificationToken.delete({
        where: {
          identifier_token: {
            identifier: normalizedEmail,
            token: token,
          },
        },
      }),
    ]);

    // ── Chuyển hướng về Login với thông báo thành công ────────────────────────
    return NextResponse.redirect(new URL("/login?verified=true", req.url));
  } catch (err) {
    console.error("[verify error]:", err);
    return NextResponse.redirect(new URL("/login?error=VerificationFailed", req.url));
  }
}
