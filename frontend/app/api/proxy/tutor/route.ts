// =============================================================================
// SocraticKid — Next.js Proxy: /api/proxy/tutor
// Đóng vai trò trung gian: Browser → Next.js → Python Backend
// =============================================================================

import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

const PYTHON_API = process.env.PYTHON_API_INTERNAL ?? "http://localhost:8000";

export async function POST(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET! });

  const body = await req.text();

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if (token) {
    headers["X-User-Id"] = (token.id as string) ?? (token.sub as string) ?? "";
    headers["X-User-Role"] = (token.role as string) ?? "STUDENT";
  }

  const pythonRes = await fetch(`${PYTHON_API}/api/tutor`, {
    method: "POST",
    headers,
    body,
  });

  const data = await pythonRes.json().catch(() => ({
    status: "off_topic",
    message: "Lỗi kết nối server. Em thử lại nhé!",
    knowledge_level: null,
  }));

  return NextResponse.json(data, { status: pythonRes.status });
}
