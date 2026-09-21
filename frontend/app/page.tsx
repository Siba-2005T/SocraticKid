"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, Suspense } from "react";
import GuestHome from "./components/GuestHome";
import UserDashboard from "./components/UserDashboard";

export default function HomePage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (!session) return;
    // Chưa hoàn thiện profile → bắt buộc onboarding
    if (!session.user.isOnboarded) { router.push("/onboarding"); return; }
    if (session.user.role === "ADMIN") router.push("/admin");
    if (session.user.role === "PARENT") router.push("/parent");
  }, [session, router]);

  // Loading skeleton
  if (status === "loading") {
    return (
      <div style={{ minHeight: "100vh", background: "#0F172A", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
          <div style={{ width: 64, height: 64, borderRadius: "50%", background: "linear-gradient(135deg,#6366f1,#8B5CF6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 30, boxShadow: "0 8px 32px rgba(99,102,241,0.5)", animation: "float 1.5s ease-in-out infinite" }}>🦉</div>
          <p className="shimmer-text" style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>Đang khởi động vũ trụ...</p>
        </div>
      </div>
    );
  }

  // Guest mode
  if (!session) return <GuestHome />;

  // Admin / Parent redirecting
  if (session.user.role === "ADMIN" || session.user.role === "PARENT") return null;

  // Student mode
  return (
    <Suspense fallback={null}>
      <UserDashboard />
    </Suspense>
  );
}
