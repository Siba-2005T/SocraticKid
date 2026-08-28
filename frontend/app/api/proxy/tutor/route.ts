// =============================================================================
// SocraticKid — Next.js Proxy: /api/proxy/tutor
// Đóng vai trò trung gian: Browser → Next.js → Python Backend
//
// TIMEOUT NOTE (Multi-Agent Workflow):
//   Backend chạy vòng lặp Orchestrator → Solver → Reviewer (tối đa 3 vòng).
//   Mỗi LLM call ~10–35s → tổng tối đa ~105s phía backend.
//   Vercel giới hạn cứng 60s/request → ta set TUTOR_TIMEOUT_MS = 58s để
//   có buffer xử lý và trả về safe message trước khi Vercel cắt cứng.
// =============================================================================

import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

const PYTHON_API = process.env.PYTHON_API_INTERNAL ?? "http://localhost:8000";
// 58s = Vercel limit 60s - 2s buffer để xử lý response
const TUTOR_TIMEOUT_MS = 58_000;

export const maxDuration = 60; // Vercel: cho phép route chạy tối đa 60s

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

  // AbortController để cancel request nếu quá thời gian chờ
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), TUTOR_TIMEOUT_MS);

  try {
    const pythonRes = await fetch(`${PYTHON_API}/api/tutor`, {
      method: "POST",
      headers,
      body,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    const data = await pythonRes.json().catch(() => ({
      status: "off_topic",
      message: "Soc nhận được phản hồi không hợp lệ. Em thử lại nhé!",
      knowledge_level: null,
    }));

    // Xử lý lỗi từ FastAPI (ví dụ 429 Quota Exceeded)
    // FastAPI sử dụng trường "detail", ta cần map sang "message" cho Frontend
    if (!pythonRes.ok && data.detail) {
      return NextResponse.json(
        { status: "off_topic", message: data.detail, knowledge_level: null },
        { status: 200 } // Trả về 200 để UI hiển thị lỗi như một message bình thường
      );
    }

    return NextResponse.json(data, { status: pythonRes.status });

  } catch (err: unknown) {
    clearTimeout(timeoutId);

    // Phân biệt timeout vs lỗi mạng khác
    const isTimeout =
      (err instanceof Error && err.name === "AbortError") ||
      (err instanceof Error && err.message.includes("HEADERS_TIMEOUT")) ||
      (err instanceof Error && err.message.includes("UND_ERR"));

    const message = isTimeout
      ? "⏳ Thầy đang suy nghĩ phức tạp hơn bình thường, em hỏi lại nhé! (Multi-agent timeout)"
      : "🔌 Soc mất kết nối với server rồi. Em thử lại sau nhé!";

    console.error("[proxy/tutor] fetch error:", err);

    return NextResponse.json(
      { status: "off_topic", message, knowledge_level: null },
      { status: 200 } // Trả 200 để Frontend hiển thị message, không crash
    );
  }
}
