"use client";
import { signOut, useSession } from "next-auth/react";

export default function AdminUserMenu() {
  const { data: session } = useSession();

  return (
    <div
      style={{
        marginTop: "auto",
        borderTop: "1px solid rgba(255,255,255,0.07)",
        paddingTop: 16,
        display: "flex",
        flexDirection: "column",
        gap: 8,
      }}
    >
      {/* Avatar + tên */}
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <div
          style={{
            width: 32,
            height: 32,
            borderRadius: 8,
            background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 14,
            flexShrink: 0,
          }}
        >
          👤
        </div>
        <div style={{ overflow: "hidden" }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: "#e2e8f0", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {session?.user?.name ?? "Admin"}
          </div>
          <div style={{ fontSize: 10, color: "#475569" }}>Quản trị viên</div>
        </div>
      </div>

      {/* Nút đăng xuất */}
      <button
        onClick={() => signOut({ callbackUrl: "/login" })}
        style={{
          width: "100%",
          padding: "9px 12px",
          borderRadius: 10,
          border: "1px solid rgba(239,68,68,0.25)",
          background: "rgba(239,68,68,0.06)",
          color: "#f87171",
          fontSize: 12,
          fontWeight: 600,
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          gap: 8,
          transition: "background 0.2s",
        }}
        onMouseEnter={(e) => ((e.currentTarget as HTMLButtonElement).style.background = "rgba(239,68,68,0.14)")}
        onMouseLeave={(e) => ((e.currentTarget as HTMLButtonElement).style.background = "rgba(239,68,68,0.06)")}
      >
        <span>↩</span> Đăng xuất
      </button>
    </div>
  );
}
