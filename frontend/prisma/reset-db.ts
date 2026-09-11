import { prisma } from "../lib/prisma";

async function main() {
  console.log("🧹 Bắt đầu dọn dẹp dữ liệu...");

  // 1. Xóa lịch sử chat và các dữ liệu liên quan
  await prisma.chatMessage.deleteMany({});
  await prisma.chatSession.deleteMany({});
  await prisma.agentInternalLog.deleteMany({});
  console.log("✅ Đã xóa toàn bộ lịch sử trò chuyện.");

  // 2. Reset trạng thái Onboarding của tất cả User (ngoại trừ Admin)
  await prisma.user.updateMany({
    where: {
      role: { not: "ADMIN" } // Giữ nguyên admin để bạn vào Dashboard xem
    },
    data: {
      isOnboarded: false,
      gradeLevel: null,
      role: "STUDENT" // Tạm thời set về mặc định để họ phải chọn lại
    }
  });
  console.log("✅ Đã reset trạng thái Onboarding của các tài khoản.");

  console.log("✨ Hoàn tất! Lần đăng nhập tới, các tài khoản sẽ phải chọn lại Vai trò và Lớp.");
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
