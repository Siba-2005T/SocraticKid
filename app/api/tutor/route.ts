import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextRequest, NextResponse } from "next/server";

const MOCK_MODE = process.env.MOCK_MODE === "true";

// ─── Kiểu dữ liệu ────────────────────────────────────────────────────────────
export interface ConversationMessage {
  role: "student" | "tutor";
  text: string;
}

interface TutorRequestBody {
  conversation_history: ConversationMessage[];
  latest_message: string;
}

interface TutorAIResponse {
  status:
    | "greeting"
    | "off_topic"
    | "correct"
    | "wrong_first_attempt"
    | "reflection_required"
    | "reflection_weak"
    | "hint"
    | "chat";
  message: string;
  knowledge_level: "beginner" | "intermediate" | "advanced" | null;
}

// ─── Gemini ───────────────────────────────────────────────────────────────────
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
const model = genAI.getGenerativeModel({
  model: "gemini-3.1-flash-lite",
  generationConfig: {
    temperature: 0.4,
    topP: 0.9,
    maxOutputTokens: 1024,
    responseMimeType: "application/json",
  },
});

function isQuotaError(error: unknown): boolean {
  if (error instanceof Error) {
    return (
      error.message.includes("429") ||
      error.message.includes("Too Many Requests") ||
      error.message.toLowerCase().includes("quota")
    );
  }
  return false;
}

// ─── Multi-Agent Prompt ───────────────────────────────────────────────────────
function buildMultiAgentPrompt(
  history: ConversationMessage[],
  latest: string
): string {
  const historyText =
    history.length > 0
      ? history
          .map(
            (m) =>
              `${m.role === "student" ? "Học sinh" : "Gia sư"}: ${m.text}`
          )
          .join("\n")
      : "(Đây là tin nhắn đầu tiên)";

  return `Bạn là SocraticKid — hệ thống gia sư AI đa tác nhân (multi-agent) dành cho học sinh lớp 4–9 Việt Nam.
Bạn có kiến thức đầy đủ về toán, khoa học, tiếng Anh cấp 2. Bạn TỰ biết đáp án đúng — không cần ai cung cấp.

LỊCH SỬ HỘI THOẠI:
${historyText}

TIN NHẮN MỚI NHẤT CỦA HỌC SINH: "${latest}"

━━━ CHẠY 5 AGENT THEO THỨ TỰ (suy luận nội bộ) ━━━

[AGENT 1 — SAFETY AGENT]
Kiểm tra: Nội dung có phù hợp lứa tuổi 9–15 tuổi không?
• Nếu KHÔNG phù hợp → status: "off_topic", nhẹ nhàng từ chối và hỏi về học tập.

[AGENT 2 — KNOWLEDGE TRACING AGENT]
Dựa vào lịch sử, ước lượng trình độ hiện tại:
• "beginner": mới bắt đầu, dùng từ đơn giản, ví dụ cụ thể
• "intermediate": hiểu cơ bản, có thể dùng thuật ngữ nhẹ
• "advanced": tư duy tốt, dùng ngôn ngữ chuyên môn vừa phải

[AGENT 3 — MISCONCEPTION AGENT]
Phân tích câu trả lời/câu hỏi của học sinh:
• Học sinh có hiểu sai khái niệm gì không?
• Nếu có → ghi nhận để điều chỉnh gợi ý.

[AGENT 4 — SCAFFOLDING AGENT]
Quyết định mức hỗ trợ phù hợp dựa vào lịch sử:
• Lần đầu sai → KHÔNG gợi ý ngay, yêu cầu phản tư (friction step)
• Sau khi phản tư → đưa gợi ý Socratic (câu hỏi dẫn dắt)
• Đúng hoàn toàn → khen ngợi
• Chào hỏi / hỏi chuyện → phản hồi thân thiện, hướng về học

[AGENT 5 — REFLECTION AGENT]
Trước khi đưa gợi ý, kiểm tra:
• Học sinh đã GIẢI THÍCH được lỗi sai của mình chưa?
• Nếu chưa → yêu cầu giải thích thêm (đừng gợi ý)
• Nếu rồi (dù còn sai) → đưa gợi ý Socratic hướng đến khái niệm đúng

━━━ QUY TẮC TUYỆT ĐỐI ━━━
• KHÔNG BAO GIỜ đưa ra đáp án cuối cùng trực tiếp
• KHÔNG lặp lại đúng nguyên xi câu hỏi Socratic đã hỏi trước đó
• Mỗi gợi ý phải tiến thêm một bước so với lần trước
• Viết tiếng Việt, thân thiện, dùng "em/thầy"
• Tối đa 3 câu mỗi phản hồi

━━━ OUTPUT (JSON nghiêm ngặt) ━━━
{
  "status": "greeting" | "off_topic" | "correct" | "wrong_first_attempt" | "reflection_required" | "reflection_weak" | "hint" | "chat",
  "message": "<phản hồi tiếng Việt, tối đa 3 câu>",
  "knowledge_level": "beginner" | "intermediate" | "advanced" | null
}

Giải thích status:
• greeting: học sinh chào hỏi lần đầu
• off_topic: nội dung không phù hợp hoặc không liên quan học tập
• correct: câu trả lời ĐÚNG
• wrong_first_attempt: sai lần đầu → cần friction trước khi gợi ý
• reflection_required: học sinh chưa giải thích được lỗi sai
• reflection_weak: học sinh cố giải thích nhưng còn mơ hồ
• hint: đủ điều kiện nhận gợi ý Socratic
• chat: trao đổi thông thường, câu hỏi chung về bài`;
}

// ─── POST Handler ─────────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const body: TutorRequestBody = await req.json();
    const { conversation_history, latest_message } = body;

    if (MOCK_MODE) {
      return NextResponse.json({
        status: "chat",
        message:
          "[MOCK] Hệ thống đang ở chế độ demo. Tắt MOCK_MODE trong .env.local để dùng AI thật nhé!",
        knowledge_level: null,
      } satisfies TutorAIResponse);
    }

    const prompt = buildMultiAgentPrompt(conversation_history, latest_message);

    let lastError: unknown;
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const result = await model.generateContent(prompt);
        const text = result.response.text();
        const cleaned = text
          .replace(/^```json\s*/i, "")
          .replace(/^```\s*/i, "")
          .replace(/```\s*$/i, "")
          .trim();
        const parsed = JSON.parse(cleaned) as TutorAIResponse;
        return NextResponse.json(parsed);
      } catch (err) {
        lastError = err;
        if (isQuotaError(err)) throw err;
        if (attempt < 2) await new Promise((r) => setTimeout(r, 1500));
      }
    }
    throw lastError;
  } catch (error: unknown) {
    console.error("[SocraticKid API Error]:", error);
    if (isQuotaError(error)) {
      return NextResponse.json(
        {
          status: "off_topic",
          message:
            "⚠️ Hệ thống đang tạm thời bận. Em thử lại sau 10–15 giây nhé!",
          knowledge_level: null,
        },
        { status: 429 }
      );
    }
    const message =
      error instanceof Error ? error.message : "Lỗi không xác định";
    return NextResponse.json(
      {
        status: "off_topic",
        message: `Đã xảy ra lỗi: ${message}`,
        knowledge_level: null,
      },
      { status: 500 }
    );
  }
}
