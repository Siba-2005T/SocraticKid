// =============================================================================
// SocraticKid — Next.js Proxy: /api/proxy/session
// Đóng vai trò trung gian: Browser → Next.js → Python Backend
// Lý do: tránh CORS hoàn toàn + đọc JWT token server-side đúng cách
// =============================================================================

import { NextRequest, NextResponse } from "next/server";

export const dynamic = 'force-dynamic';
import { getToken } from "next-auth/jwt";

const PYTHON_API = process.env.PYTHON_API_INTERNAL ?? "http://localhost:8000";

async function forwardToPython(req: NextRequest, method: string) {
  // Đọc JWT token server-side (không bị lỗi [object Object] như client-side)
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET! });

  const body = await req.text();

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  // Gắn Authorization header đúng cách — token là object, cần encode lại
  if (token) {
    // Gửi userId trong header riêng để Python dùng làm fallback
    headers["X-User-Id"] = (token.id as string) ?? (token.sub as string) ?? "";
    headers["X-User-Role"] = (token.role as string) ?? "STUDENT";
  }

  const pythonRes = await fetch(`${PYTHON_API}/api/session`, {
    method,
    headers,
    body: body || undefined,
  });

  const data = await pythonRes.json().catch(() => ({}));
  return NextResponse.json(data, { status: pythonRes.status });
}

export async function GET(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET! });
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) {
    headers["X-User-Id"] = (token.id as string) ?? (token.sub as string) ?? "";
    headers["X-User-Role"] = (token.role as string) ?? "STUDENT";
  }
  const pythonRes = await fetch(`${PYTHON_API}/api/session`, { method: "GET", headers })
    .catch(() => null);
  if (!pythonRes) return NextResponse.json([], { status: 200 });
  const data = await pythonRes.json().catch(() => []);
  return NextResponse.json(Array.isArray(data) ? data : [], { status: 200 });
}

export async function POST(req: NextRequest) {
  return forwardToPython(req, "POST");
}

export async function PATCH(req: NextRequest) {
  return forwardToPython(req, "PATCH");
}
