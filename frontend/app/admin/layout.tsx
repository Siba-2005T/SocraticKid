// =============================================================================
// SocraticKid — Admin Layout (shared navigation)
// =============================================================================

import { type ReactNode } from "react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "ADMIN") redirect("/");

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
        *,*::before,*::after{box-sizing:border-box;font-family:'Inter',sans-serif;}
        body{margin:0;background:#0a0f1e;}
      `}</style>
      <div style={{ minHeight: "100vh", display: "flex", background: "linear-gradient(135deg,#0a0f1e 0%,#0d1333 100%)" }}>

        {/* Sidebar */}
        <aside style={{ width: 220, flexShrink: 0, borderRight: "1px solid rgba(255,255,255,0.07)", background: "rgba(255,255,255,0.03)", backdropFilter: "blur(12px)", padding: "24px 16px", display: "flex", flexDirection: "column", gap: 4, position: "sticky", top: 0, height: "100vh" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 28 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: "linear-gradient(135deg,#6366f1,#8b5cf6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>🦉</div>
            <div>
              <div style={{ color: "#fff", fontWeight: 700, fontSize: 14 }}>SocraticKid</div>
              <div style={{ color: "#818cf8", fontSize: 10 }}>Admin Panel</div>
            </div>
          </div>

          {[
            { href: "/admin", icon: "📊", label: "Dashboard" },
            { href: "/admin/content", icon: "📚", label: "Nội dung" },
            { href: "/admin/experiments", icon: "🔬", label: "Thực nghiệm" },
            { href: "/", icon: "←", label: "Về trang chủ" },
          ].map((item) => (
            <a
              key={item.href}
              href={item.href}
              style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 10, color: "#94a3b8", fontSize: 13, textDecoration: "none", transition: "all 0.2s" }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLAnchorElement).style.background = "rgba(99,102,241,0.12)";
                (e.currentTarget as HTMLAnchorElement).style.color = "#c7d2fe";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLAnchorElement).style.background = "transparent";
                (e.currentTarget as HTMLAnchorElement).style.color = "#94a3b8";
              }}
            >
              <span style={{ fontSize: 16 }}>{item.icon}</span>
              {item.label}
            </a>
          ))}
        </aside>

        {/* Content area */}
        <main style={{ flex: 1, padding: "32px", overflowY: "auto" }}>
          {children}
        </main>
      </div>
    </>
  );
}
