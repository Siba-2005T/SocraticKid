// =============================================================================
// SocraticKid — Prisma Singleton Client (Prisma ORM v7)
// Neon Serverless Global Connection Pool để tránh Vercel cold start issues.
//
// Trong Prisma v7, DATABASE_URL không còn đọc từ schema.prisma.
// Thay vào đó truyền qua `datasourceUrl` trong constructor (runtime)
// và qua `prisma.config.ts` (CLI / migrations).
// =============================================================================

import { PrismaClient } from "@prisma/client";

// Khai báo global để TypeScript không báo lỗi
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    // Prisma v7: truyền URL kết nối trực tiếp qua đây
    // Dùng DATABASE_URL (pgbouncer pooler) cho runtime production
    datasourceUrl: process.env.DATABASE_URL,
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"],
  });

// Trong development, lưu instance vào global để tránh tạo nhiều connections
// (Hot Reload của Next.js sẽ tạo module mới mỗi lần, nhưng global thì không)
if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
