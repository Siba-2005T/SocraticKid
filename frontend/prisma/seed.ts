// =============================================================================
// SocraticKid — Database Seed
// Tạo tài khoản Admin mặc định và một số bài học mẫu để test
// Chạy: npm run db:seed
// =============================================================================

import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import bcrypt from "bcryptjs";
import { config } from "dotenv";

config({ path: ".env.local" });

const dbUrl = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
const pool = new Pool({ connectionString: dbUrl });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log("🌱 Bắt đầu seed database...");

  // ─── Tạo tài khoản Admin ──────────────────────────────────────────────────
  const adminPassword = await bcrypt.hash("admin123456", 12);
  const admin = await prisma.user.upsert({
    where: { email: "admin@socratickid.vn" },
    update: { isOnboarded: true },
    create: {
      email: "admin@socratickid.vn",
      name: "Quản trị viên",
      passwordHash: adminPassword,
      role: "ADMIN",
      gradeLevel: null,
      isOnboarded: true,
    },
  });
  console.log(`✅ Admin: ${admin.email}`);

  // ─── Tạo tài khoản Học sinh mẫu ──────────────────────────────────────────
  const studentPassword = await bcrypt.hash("student123", 12);
  const student = await prisma.user.upsert({
    where: { email: "hocsinh@socratickid.vn" },
    update: { isOnboarded: true },
    create: {
      email: "hocsinh@socratickid.vn",
      name: "Học sinh mẫu",
      passwordHash: studentPassword,
      role: "STUDENT",
      gradeLevel: 6,
      isOnboarded: true,
    },
  });
  console.log(`✅ Student: ${student.email}`);

  // ─── Tạo tài khoản Phụ huynh mẫu ─────────────────────────────────────────
  const parentPassword = await bcrypt.hash("parent123", 12);
  const parent = await prisma.user.upsert({
    where: { email: "phuhuynh@socratickid.vn" },
    update: { isOnboarded: true },
    create: {
      email: "phuhuynh@socratickid.vn",
      name: "Phụ huynh mẫu",
      passwordHash: parentPassword,
      role: "PARENT",
      gradeLevel: null,
      isOnboarded: true,
    },
  });
  console.log(`✅ Parent: ${parent.email}`);

  // ─── Tạo bài học mẫu ─────────────────────────────────────────────────────
  const sampleContents = [
    {
      title: "Phân số — Cộng hai phân số khác mẫu",
      subject: "Math",
      grade: 5,
      problemText: "Tính tổng: 1/2 + 1/3 = ?",
      correctSolution:
        "Bước 1: Tìm mẫu số chung (BCNN của 2 và 3 = 6)\n" +
        "Bước 2: Quy đồng mẫu: 1/2 = 3/6, 1/3 = 2/6\n" +
        "Bước 3: Cộng tử số: 3/6 + 2/6 = 5/6\n" +
        "Kết quả: 1/2 + 1/3 = 5/6",
    },
    {
      title: "Đại số — Phương trình bậc nhất một ẩn",
      subject: "Math",
      grade: 7,
      problemText: "Giải phương trình: 2x + 5 = 13",
      correctSolution:
        "Bước 1: Chuyển vế số 5: 2x = 13 - 5 = 8\n" +
        "Bước 2: Chia hai vế cho 2: x = 8 / 2 = 4\n" +
        "Kết quả: x = 4",
    },
    {
      title: "Khoa học — Quang hợp ở thực vật",
      subject: "Science",
      grade: 6,
      problemText:
        "Quang hợp là gì? Thực vật cần những gì để thực hiện quang hợp?",
      correctSolution:
        "Quang hợp là quá trình thực vật sử dụng ánh sáng mặt trời để chuyển hóa CO2 và nước thành glucose và oxy.\n" +
        "Phương trình: 6CO2 + 6H2O + ánh sáng → C6H12O6 + 6O2\n" +
        "Điều kiện cần: ánh sáng mặt trời, CO2 từ không khí, nước từ rễ, chất diệp lục (chlorophyll) trong lá.",
    },
    {
      title: "Tiếng Anh — Mạo từ 'a' và 'an'",
      subject: "English",
      grade: 4,
      problemText: "Khi nào dùng 'a' và khi nào dùng 'an' trong tiếng Anh?",
      correctSolution:
        "Dùng 'a' trước danh từ bắt đầu bằng phụ âm: a cat, a book, a dog\n" +
        "Dùng 'an' trước danh từ bắt đầu bằng nguyên âm (a, e, i, o, u): an apple, an egg, an orange\n" +
        "Chú ý: Dựa vào ÂM PHÁT RA, không phải chữ cái. VD: 'an hour' (giờ âm h câm), 'a university' (âm /j/).",
    },
  ];

  for (const content of sampleContents) {
    const created = await prisma.learningContent.upsert({
      where: {
        id: `seed-${content.subject.toLowerCase()}-${content.grade}-${sampleContents.indexOf(content)}`,
      },
      update: {},
      create: {
        id: `seed-${content.subject.toLowerCase()}-${content.grade}-${sampleContents.indexOf(content)}`,
        ...content,
        isPublished: true,
      },
    });
    console.log(`📚 Bài học: ${created.title}`);
  }

  console.log("\n✨ Seed hoàn tất!");
  console.log("─────────────────────────────────────────");
  console.log("Admin login: admin@socratickid.vn / admin123456");
  console.log("Student login: hocsinh@socratickid.vn / student123");
  console.log("─────────────────────────────────────────");
}

main()
  .catch((e) => {
    console.error("❌ Seed thất bại:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
