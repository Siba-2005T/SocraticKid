# SOCRATICKID — COMPREHENSIVE TECHNICAL SUMMARY & SYSTEM ARCHITECTURE
> **Document Version:** 1.0.0  
> **Target Framework:** Next.js 16 (App Router), React 19, TypeScript 5  
> **AI Engine:** Google Gemini API (`@google/generative-ai`)  
> **Database & Auth (Target Specification):** Prisma ORM, Neon Serverless PostgreSQL, NextAuth.js  

---

## 1. ARCHITECTURE & TECH STACK OVERVIEW

### 1.1 Technology Stack

| Layer | Technology | Key Usage / Configuration |
| :--- | :--- | :--- |
| **Framework** | Next.js 16.3.0 (App Router) | Server-side rendering, React Server Components (RSC), Client Components (`"use client"`), Next.js API Routes (`app/api/`) |
| **UI & Styling** | React 19.2.8 + Tailwind CSS v4 | Glassmorphic dark design system (`#0a0f1e` base theme), responsive layouts, CSS keyframe micro-animations (`fadeUp`, `blink`) |
| **Language** | TypeScript 5 | Strict type-checking, defined interfaces for conversation messages, multi-agent responses, and API contracts |
| **AI Orchestration**| `@google/generative-ai` (v0.24.1) | Direct connection to Google Gemini models (`gemini-3.1-flash-lite` / `gemini-1.5-flash`), structured JSON output parsing |
| **Database (Planned)** | Prisma ORM + Neon Serverless DB | PostgreSQL serverless connection pooling over WebSocket / HTTP pooler |
| **Auth (Planned)** | NextAuth.js | Credentials Provider with role-based access control (`STUDENT` vs `ADMIN`) |

### 1.2 Architectural Concept: Intentional Friction & Multi-Agent Tutoring
The core philosophy of **SocraticKid** is to eliminate "Answer Leakage" (đột ngột cho đáp án) and enforce **Pedagogical Intentional Friction** (ma sát sư phạm có ý đồ). 
- When a student gives a wrong answer, the system **blocks instant hints**.
- The student is forced to reflect on *why* they think they made a mistake (`isReflecting` state).
- Only after providing a genuine self-reflection will the **Scaffolding Agent** issue a Socratic hint.

```mermaid
graph TD
    A[Student Message] --> B[API /api/tutor]
    B --> C[Agent 1: Safety Check]
    C -- Unsafe / Off-topic --> D[Return Off-topic Notice]
    C -- Safe --> E[Agent 2: Knowledge Tracing]
    E --> F[Agent 3: Misconception Detection]
    F --> G[Agent 4: Scaffolding Decision]
    G -- First Error / Weak Explanation --> H[Return Friction Status: reflection_required]
    G -- Valid Reflection --> I[Agent 5: Reflection & Socratic Hinting]
    I --> J[Safety Final Check: No Answer Leakage]
    J --> K[Return JSON Response to Frontend UI]
```

---

## 2. DATABASE & AUTHENTICATION (SPECIFICATION & DESIGN)

### 2.1 Prisma Schema Specification (`prisma/schema.prisma`)
The system target database design includes models for user management, learning content, interactive sessions, chat messages, and system audit logs.

```prisma
datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}

generator client {
  provider = "prisma-client-js"
}

enum Role {
  STUDENT
  ADMIN
}

enum KnowledgeLevel {
  BEGINNER
  INTERMEDIATE
  ADVANCED
}

enum AgentStatus {
  GREETING
  OFF_TOPIC
  CORRECT
  WRONG_FIRST_ATTEMPT
  REFLECTION_REQUIRED
  REFLECTION_WEAK
  HINT
  CHAT
}

model User {
  id            String         @id @default(cuid())
  name          String?
  email         String         @unique
  passwordHash  String
  role          Role           @default(STUDENT)
  gradeLevel    Int            @default(6) // 4 to 9
  createdAt     DateTime       @default(now())
  updatedAt     DateTime       @updatedAt
  
  chatSessions  ChatSession[]
  systemLogs    SystemLog[]
}

model LearningContent {
  id              String         @id @default(cuid())
  title           String
  subject         String         // Math, Science, English
  grade           Int
  problemText     String         @db.Text
  correctSolution String         @db.Text
  createdAt       DateTime       @default(now())
  
  chatSessions    ChatSession[]
}

model ChatSession {
  id              String          @id @default(cuid())
  userId          String
  contentId       String?
  knowledgeLevel  KnowledgeLevel? @default(BEGINNER)
  createdAt       DateTime        @default(now())
  updatedAt       DateTime        @updatedAt

  user            User            @relation(fields: [userId], references: [id], onDelete: Cascade)
  content         LearningContent? @relation(fields: [contentId], references: [id])
  messages        ChatMessage[]
}

model ChatMessage {
  id              String        @id @default(cuid())
  sessionId       String
  sender          String        // "student" | "tutor"
  text            String        @db.Text
  status          AgentStatus?
  knowledgeLevel  KnowledgeLevel?
  createdAt       DateTime      @default(now())

  session         ChatSession   @relation(fields: [sessionId], references: [id], onDelete: Cascade)
}

model SystemLog {
  id              String        @id @default(cuid())
  userId          String?
  action          String
  metadata        Json?
  createdAt       DateTime      @default(now())

  user            User?         @relation(fields: [userId], references: [id])
}
```

### 2.2 NextAuth.js Role-Based Authentication (`lib/auth.ts`)
Configured using `CredentialsProvider` to validate hashed passwords (`bcryptjs`) and inject `role` into JWT tokens and Sessions.

```typescript
// lib/auth.ts (Specification)
import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;
        const user = await prisma.user.findUnique({ where: { email: credentials.email } });
        if (!user) return null;
        const isValid = await bcrypt.compare(credentials.password, user.passwordHash);
        if (!isValid) return null;
        return { id: user.id, email: user.email, name: user.name, role: user.role };
      }
    })
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) token.role = user.role;
      return token;
    },
    async session({ session, token }) {
      if (session.user) session.user.role = token.role as "STUDENT" | "ADMIN";
      return session;
    }
  },
  session: { strategy: "jwt" }
};
```

### 2.3 Neon Serverless Connection Pooling (Global Prisma Singleton)
To handle Vercel Serverless Function cold starts without exhausting PostgreSQL connections, connection pooling is handled via Neon's WebSockets pooler and a global singleton pattern (`lib/prisma.ts`).

```typescript
// lib/prisma.ts (Specification)
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

export const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
```

---

## 3. BACKEND ORCHESTRATOR (`app/api/tutor/route.ts`)

### 3.1 Multi-Agent Prompt Orchestration
To stay under **Vercel's 10-second Serverless execution timeout (Free Tier)**, instead of calling 5 separate sequential Gemini API roundtrips (which would take ~15-20 seconds), we consolidated all 5 internal agents into **a single unified internal reasoning prompt**.

```
[Agent 1: Safety Agent] -> [Agent 2: Knowledge Tracing] -> [Agent 3: Misconception Agent] -> [Agent 4: Scaffolding Agent] -> [Agent 5: Reflection Agent]
```

#### Code Extract from `app/api/tutor/route.ts`:
```typescript
function buildMultiAgentPrompt(
  history: ConversationMessage[],
  latest: string
): string {
  const historyText =
    history.length > 0
      ? history
          .map((m) => `${m.role === "student" ? "Học sinh" : "Gia sư"}: ${m.text}`)
          .join("\n")
      : "(Đây là tin nhắn đầu tiên)";

  return `Bạn là SocraticKid — hệ thống gia sư AI đa tác nhân (multi-agent) dành cho học sinh lớp 4–9 Việt Nam.
...
━━━ CHẠY 5 AGENT THEO THỨ TỰ (suy luận nội bộ) ━━━
[AGENT 1 — SAFETY AGENT]
[AGENT 2 — KNOWLEDGE TRACING AGENT]
[AGENT 3 — MISCONCEPTION AGENT]
[AGENT 4 — SCAFFOLDING AGENT]
[AGENT 5 — REFLECTION AGENT]

━━━ QUY TẮC TUYỆT ĐỐI ━━━
• KHÔNG BAO GIỜ đưa ra đáp án cuối cùng trực tiếp
• KHÔNG lặp lại đúng nguyên xi câu hỏi Socratic đã hỏi trước đó
• Viết tiếng Việt, thân thiện, dùng "em/thầy", tối đa 3 câu mỗi phản hồi

━━━ OUTPUT (JSON nghiêm ngặt) ━━━
{
  "status": "greeting" | "off_topic" | "correct" | "wrong_first_attempt" | "reflection_required" | "reflection_weak" | "hint" | "chat",
  "message": "<phản hồi tiếng Việt, tối đa 3 câu>",
  "knowledge_level": "beginner" | "intermediate" | "advanced" | null
}`;
}
```

### 3.2 Model Choice & Quota Resilience
- **Model Selected:** `gemini-3.1-flash-lite` (low latency, high throughput, lightweight JSON generation).
- **Configuration:** `temperature: 0.4`, `topP: 0.9`, `responseMimeType: "application/json"`.
- **Fallback & Quota Retry:**
  - Double attempt loop with Exponential Backoff (`1500ms` delay between attempt 1 and attempt 2).
  - Clean markdown code fence stripping (`replace(/^```json\s*/i, "")`).
  - Quota Error detection (`isQuotaError` checking HTTP 429 status code) returning friendly notice to student: `"⚠️ Hệ thống đang tạm thời bận. Em thử lại sau 10–15 giây nhé!"`.
  - `MOCK_MODE` toggle via `.env.local` for instant offline testing without hitting Gemini API limits.

---

## 4. FRONTEND - STUDENT MODULE (`app/page.tsx`)

### 4.1 Chat Interface & Glassmorphism Design
The student interface is built with React 19 Hooks and styled using custom dark glassmorphic CSS (`rgba(255, 255, 255, 0.04)` background blur, radial ambient glow blobs).

Key States:
- `messages`: Array of chat history displayed in the chat stream.
- `conversationHistory`: Payload sent to `/api/tutor` backend.
- `isReflecting`: Boolean state triggered when `status` is one of `['wrong_first_attempt', 'reflection_required', 'reflection_weak']`.
- `knowledgeLevel`: Dynamic badge header (`beginner` | `intermediate` | `advanced`).

### 4.2 Intentional Friction Workflow in UI
When the backend returns a status requiring reflection:
1. **Friction Warning Banner Appears:**
   `🔒 Intentional Friction — Em hãy tự giải thích lỗi sai trước khi nhận gợi ý`
2. **Textarea Styling & Placeholder Change:**
   - Input border transitions to glowing amber (`#f59e0b`).
   - Placeholder changes to: `"Hãy giải thích lỗi sai của em... (Shift+Enter để xuống dòng)"`.
3. **Send Button Transformation:**
   - Gradient shifts to warning amber/orange (`linear-gradient(135deg, #f59e0b, #ea580c)`).

---

## 5. FRONTEND - ADMIN MODULE & RESEARCH METRICS (TARGET DESIGN)

### 5.1 Admin Page Structure (Planned Routes)
- `app/admin/dashboard/page.tsx`: Overview of active sessions, total interactions, reflection rates.
- `app/admin/users/page.tsx`: User management & role assignment.
- `app/admin/content/page.tsx`: Math/Science problem repository management.
- `app/admin/experiments/page.tsx`: A/B testing configurations (e.g., Immediate Hints vs Friction-gated Hints).

### 5.2 Research Metrics Calculation Logic (`/api/metrics/route.ts` Specification)
1. **Answer Leakage Rate (ALR):** Percentage of tutor responses containing explicit answer formulas or numbers before reflection.
   $$\text{ALR} = \frac{\text{Direct Answers Given}}{\text{Total Tutor Hints}} \times 100\%$$
2. **Reflection Quality Rate (RQR):** Percentage of student attempts where `reflection_passed === true`.
3. **Hint Appropriateness Index (HAI):** Correlation between assigned student knowledge level and Socratic hint vocabulary complexity.

---

## 6. CURRENT FILE STRUCTURE TREE

```text
d:/Document/SocraticKid/
├── .env.local                  # Environment variables (GEMINI_API_KEY, MOCK_MODE)
├── .gitignore                  # Excludes node_modules, .next, build, logs
├── AGENTS.md                   # AI Agent guidance rules & framework guidelines
├── CLAUDE.md                   # Claude CLI shortcuts
├── README.md                   # Project documentation & setup instructions
├── eslint.config.mjs           # ESLint v9 configuration
├── next.config.ts              # Next.js configuration
├── package.json                # Dependencies (@google/generative-ai, next 16, react 19)
├── postcss.config.mjs          # PostCSS configuration for Tailwind CSS v4
├── tsconfig.json               # TypeScript path alias (@/*)
├── app/
│   ├── api/
│   │   └── tutor/
│   │       └── route.ts        # Consolidated 5-Agent Gemini Orchestrator API
│   ├── favicon.ico
│   ├── globals.css             # Base styles & Tailwind directives
│   ├── layout.tsx              # Root HTML wrapper with Inter font
│   └── page.tsx                # Glassmorphic Student Chat UI & Friction Manager
├── lib/
│   └── agent-prompts.ts        # Modular Agent Prompts (Misconception, Scaffolding, Reflection, Safety)
└── public/                     # Static SVG assets
```

---

## 7. PENDING ISSUES & PRE-DEPLOYMENT CHECKLIST

Before deploying the application to Vercel, the following pending items require resolution:

1. **Environment Variables on Vercel:**
   - [ ] Set `GEMINI_API_KEY` in Vercel Dashboard.
   - [ ] Ensure `MOCK_MODE` is set to `false` in production.
   - [ ] Add `DATABASE_URL` and `DIRECT_URL` (Neon Postgres).
   - [ ] Add `NEXTAUTH_SECRET` and `NEXTAUTH_URL`.

2. **Database Integration (Prisma & Neon):**
   - [ ] Initialize Prisma (`npx prisma init`).
   - [ ] Create `prisma/schema.prisma` with models specified in Section 2.
   - [ ] Run `npx prisma db push` to synchronize schema with Neon.

3. **Authentication Layer:**
   - [ ] Create NextAuth route handler in `app/api/auth/[...nextauth]/route.ts`.
   - [ ] Implement middleware (`middleware.ts`) to protect `/admin` routes.

4. **Dynamic Route Restructuring:**
   - [ ] Migrate single-page `app/page.tsx` into dynamic student route `app/learn/[contentId]/page.tsx` to bind specific math/science problems to chat sessions.

5. **Prompt Refinement & Edge Cases:**
   - [ ] In `app/api/tutor/route.ts`, verify that `gemini-3.1-flash-lite` or `gemini-1.5-flash` model name matches your Google AI Studio key permissions.

---
*End of Technical Summary.*
