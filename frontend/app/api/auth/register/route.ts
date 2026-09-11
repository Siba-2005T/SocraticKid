// =============================================================================
// SocraticKid — Register API
// POST /api/auth/register
// Tạo tài khoản mới với email/password + role (STUDENT | PARENT)
// Yêu cầu xác thực email trước khi đăng nhập.
// =============================================================================

import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import crypto from "crypto";

export async function POST(req: NextRequest) {
  try {
    const { name, email, password, role, gradeLevel } = await req.json();

    // ── Validate bắt buộc ────────────────────────────────────────────────────
    if (!name?.trim()) {
      return NextResponse.json({ error: "Vui lòng nhập họ tên." }, { status: 400 });
    }
    
    // Tên chỉ chứa chữ cái và khoảng trắng (không emoji, không ký tự lạ)
    const nameRegex = /^[a-zA-ZÀ-ỹ\s]+$/;
    if (!nameRegex.test(name.trim())) {
      return NextResponse.json({ error: "Họ tên chỉ được chứa chữ cái và khoảng trắng, không chứa ký tự đặc biệt hoặc emoji." }, { status: 400 });
    }

    if (!email?.trim()) {
      return NextResponse.json({ error: "Vui lòng nhập email." }, { status: 400 });
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      return NextResponse.json({ error: "Email không hợp lệ." }, { status: 400 });
    }
    
    if (!password || password.length < 8) {
      return NextResponse.json({ error: "Mật khẩu phải có ít nhất 8 ký tự." }, { status: 400 });
    }
    if (password.length > 72) {
      return NextResponse.json({ error: "Mật khẩu không được vượt quá 72 ký tự." }, { status: 400 });
    }

    if (!["STUDENT", "PARENT"].includes(role)) {
      return NextResponse.json({ error: "Vai trò không hợp lệ." }, { status: 400 });
    }
    if (role === "STUDENT") {
      const grade = Number(gradeLevel);
      if (!grade || grade < 4 || grade > 9) {
        return NextResponse.json({ error: "Khối lớp phải từ 4 đến 9." }, { status: 400 });
      }
    }

    // ── Kiểm tra email đã tồn tại ────────────────────────────────────────────
    const normalizedEmail = email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });
    if (existing) {
      return NextResponse.json(
        { error: "Email này đã được đăng ký. Vui lòng đăng nhập hoặc dùng email khác." },
        { status: 409 }
      );
    }

    // ── Hash password ─────────────────────────────────────────────────────────
    const passwordHash = await bcrypt.hash(password, 12);

    // ── Tạo user (chưa verify email) ─────────────────────────────────────────
    const newUser = await prisma.user.create({
      data: {
        name: name.trim(),
        email: normalizedEmail,
        passwordHash,
        role,
        gradeLevel: role === "STUDENT" ? Number(gradeLevel) : null,
        isOnboarded: true,
        // emailVerified is null by default
      },
      select: { id: true, email: true, role: true },
    });

    // ── Tạo Verification Token ───────────────────────────────────────────────
    const token = crypto.randomBytes(32).toString("hex");
    const expires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    await prisma.verificationToken.create({
      data: {
        identifier: normalizedEmail,
        token,
        expires,
      },
    });

    // Trong môi trường thực tế, dùng nodemailer/SendGrid để gửi mail:
    // sendVerificationEmail(normalizedEmail, token);
    const origin = req.headers.get("origin") || process.env.NEXTAUTH_URL || "http://localhost:3000";
    const verificationUrl = `${origin}/api/auth/verify?token=${token}&email=${encodeURIComponent(normalizedEmail)}`;
    
    // Log ra console để dev có thể bấm vào test (vì chưa gắn SMTP thật)
    console.log("-----------------------------------------------------");
    console.log(`[VERIFY EMAIL] Đã tạo tài khoản: ${normalizedEmail}`);
    console.log(`[VERIFY EMAIL] Link kích hoạt (click để mô phỏng): \n${verificationUrl}`);
    console.log("-----------------------------------------------------");

    // ── Ghi log ───────────────────────────────────────────────────────────────
    prisma.systemLog
      .create({
        data: {
          userId: newUser.id,
          action: "USER_REGISTER_CREDENTIALS",
          metadata: { email: newUser.email, role: newUser.role, status: "pending_verification" },
        },
      })
      .catch((err: unknown) => console.warn("[register log error — non-fatal]:", (err as Error)?.message));

    return NextResponse.json({ success: true, message: "Đăng ký thành công. Vui lòng kiểm tra email để kích hoạt tài khoản." }, { status: 201 });
  } catch (err) {
    console.error("[register error]:", err);
    return NextResponse.json(
      { error: "Lỗi máy chủ. Vui lòng thử lại sau." },
      { status: 500 }
    );
  }
}
