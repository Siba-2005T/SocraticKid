// =============================================================================
// SocraticKid — Prisma Config (Prisma ORM v7)
// Trong v7, DATABASE_URL không còn được cấu hình trong schema.prisma nữa.
// Thay vào đó, URL được truyền qua prisma.config.ts (CLI) và constructor (runtime).
// =============================================================================

import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// Load .env.local (Next.js convention) cho môi trường local
config({ path: ".env.local" });

const dbUrl = process.env.DIRECT_URL ?? process.env.DATABASE_URL;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  // datasource chỉ cần khi DIRECT_URL đã được cấu hình
  ...(dbUrl
    ? {
        datasource: {
          // DIRECT_URL dùng cho Prisma CLI (migrate, db push) — bypass pgbouncer
          // DATABASE_URL dùng fallback khi chưa có DIRECT_URL riêng
          url: dbUrl,
        },
      }
    : {}),
});
