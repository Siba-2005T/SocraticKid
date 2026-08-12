// =============================================================================
// SocraticKid — Middleware Route Protection
// Phân quyền: /admin → ADMIN only, /learn → STUDENT+, redirect → /login
// =============================================================================

import { withAuth, NextRequestWithAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

export default withAuth(
  function middleware(req: NextRequestWithAuth) {
    const { pathname } = req.nextUrl;
    const role = req.nextauth.token?.role as string | undefined;

    // Nếu truy cập /admin mà không phải ADMIN → redirect về trang chủ
    if (pathname.startsWith("/admin") && role !== "ADMIN") {
      return NextResponse.redirect(new URL("/", req.url));
    }

    // Nếu truy cập /learn mà không có token → withAuth sẽ tự redirect /login
    return NextResponse.next();
  },
  {
    callbacks: {
      // Chỉ cho vào middleware nếu đã có JWT token hợp lệ
      authorized: ({ token }) => !!token,
    },
  }
);

// Áp dụng middleware cho các route cần bảo vệ
export const config = {
  matcher: ["/learn/:path*", "/admin/:path*"],
};
