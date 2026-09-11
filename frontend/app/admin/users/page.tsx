// =============================================================================
// SocraticKid — Admin: Quản lý Học sinh & Chỉ số Độc lập
// /admin/users
// =============================================================================
"use client";

import { useEffect, useState } from "react";

interface StudentMetric {
  userId: string;
  name: string;
  email: string;
  gradeLevel: number;
  totalSessions: number;
  completedSessions: number;
  totalTutorMessages: number;
  correctCount: number;
  hintCount: number;
  frictionCount: number;
  hintRate: string;
  correctRate: string;
  independenceScore: number | null;
  level: "Tự lập cao" | "Trung bình" | "Cần hỗ trợ" | "Chưa đủ dữ liệu";
}

interface IndependenceSummary {
  total_students: number;
  students_with_data: number;
  avg_independence_score: number | null;
  distribution: { high: number; medium: number; low: number };
}

const LEVEL_STYLE: Record<string, { bg: string; color: string }> = {
  "Tự lập cao":        { bg: "rgba(52,211,153,0.15)", color: "#34d399" },
  "Trung bình":        { bg: "rgba(245,158,11,0.15)", color: "#f59e0b" },
  "Cần hỗ trợ":        { bg: "rgba(239,68,68,0.15)",  color: "#f87171" },
  "Chưa đủ dữ liệu":  { bg: "rgba(100,116,139,0.15)", color: "#64748b" },
};

function ScoreBadge({ score, level }: { score: number | null; level: string }) {
  const style = LEVEL_STYLE[level] ?? LEVEL_STYLE["Chưa đủ dữ liệu"];
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3 }}>
      <div
        style={{
          width: 44,
          height: 44,
          borderRadius: "50%",
          background: style.bg,
          border: `2px solid ${style.color}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 14,
          fontWeight: 800,
          color: style.color,
        }}
      >
        {score !== null ? score : "–"}
      </div>
      <span style={{ fontSize: 9, color: style.color, fontWeight: 600, textAlign: "center", maxWidth: 60, lineHeight: 1.2 }}>
        {level}
      </span>
    </div>
  );
}

export default function AdminUsersPage() {
  const [data, setData] = useState<{ summary: IndependenceSummary; students: StudentMetric[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterLevel, setFilterLevel] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"score" | "sessions" | "name">("score");

  useEffect(() => {
    fetch("/api/independence")
      .then((r) => r.json())
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const students = data?.students ?? [];

  const filtered = students
    .filter((s) => {
      const q = search.toLowerCase();
      const matchSearch = s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q);
      const matchLevel = filterLevel === "all" || s.level === filterLevel;
      return matchSearch && matchLevel;
    })
    .sort((a, b) => {
      if (sortBy === "score") return (b.independenceScore ?? -1) - (a.independenceScore ?? -1);
      if (sortBy === "sessions") return b.totalSessions - a.totalSessions;
      return a.name.localeCompare(b.name);
    });

  if (loading) {
    return (
      <div style={{ color: "#64748b", textAlign: "center", marginTop: 80, fontSize: 14 }}>
        ⏳ Đang tính toán chỉ số độc lập...
      </div>
    );
  }

  const summary = data?.summary;

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, color: "#f1f5f9" }}>
          👥 Quản lý Học sinh
        </h1>
        <p style={{ margin: "6px 0 0", color: "#64748b", fontSize: 13 }}>
          Chỉ số độc lập (Independence Score) = mức độ tự giải bài mà không cần gợi ý. Thang 0–100.
        </p>
      </div>

      {/* Summary cards */}
      {summary && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14, marginBottom: 24 }}>
          {[
            { label: "Tổng học sinh", value: summary.total_students, color: "#818cf8" },
            { label: "Có dữ liệu", value: summary.students_with_data, color: "#34d399" },
            {
              label: "Điểm TB Độc lập",
              value: summary.avg_independence_score !== null ? summary.avg_independence_score + " / 100" : "N/A",
              color: "#f59e0b",
            },
            {
              label: "Phân bổ",
              value: `🟢${summary.distribution.high} 🟡${summary.distribution.medium} 🔴${summary.distribution.low}`,
              color: "#94a3b8",
            },
          ].map((card) => (
            <div
              key={card.label}
              style={{
                borderRadius: 12,
                border: "1px solid rgba(255,255,255,0.08)",
                background: "rgba(255,255,255,0.04)",
                padding: "16px 18px",
              }}
            >
              <div style={{ fontSize: 11, color: "#475569", marginBottom: 6, fontWeight: 600 }}>
                {card.label.toUpperCase()}
              </div>
              <div style={{ fontSize: 22, fontWeight: 800, color: card.color }}>{card.value}</div>
            </div>
          ))}
        </div>
      )}

      {/* Filters */}
      <div style={{ display: "flex", gap: 10, marginBottom: 18, flexWrap: "wrap" }}>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="🔍 Tìm tên hoặc email..."
          style={{
            flex: 1,
            minWidth: 200,
            padding: "9px 14px",
            borderRadius: 10,
            border: "1px solid rgba(255,255,255,0.1)",
            background: "rgba(255,255,255,0.05)",
            color: "#e2e8f0",
            fontSize: 13,
            outline: "none",
          }}
        />
        <select
          value={filterLevel}
          onChange={(e) => setFilterLevel(e.target.value)}
          style={{
            padding: "9px 14px",
            borderRadius: 10,
            border: "1px solid rgba(255,255,255,0.1)",
            background: "rgba(30,41,59,0.9)",
            color: "#94a3b8",
            fontSize: 13,
            cursor: "pointer",
          }}
        >
          <option value="all">Tất cả mức độ</option>
          <option value="Tự lập cao">🟢 Tự lập cao</option>
          <option value="Trung bình">🟡 Trung bình</option>
          <option value="Cần hỗ trợ">🔴 Cần hỗ trợ</option>
          <option value="Chưa đủ dữ liệu">⚫ Chưa đủ dữ liệu</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as "score" | "sessions" | "name")}
          style={{
            padding: "9px 14px",
            borderRadius: 10,
            border: "1px solid rgba(255,255,255,0.1)",
            background: "rgba(30,41,59,0.9)",
            color: "#94a3b8",
            fontSize: 13,
            cursor: "pointer",
          }}
        >
          <option value="score">Sắp xếp: Điểm độc lập</option>
          <option value="sessions">Sắp xếp: Số phiên học</option>
          <option value="name">Sắp xếp: Tên A-Z</option>
        </select>
      </div>

      {/* Table */}
      <div
        style={{
          borderRadius: 14,
          border: "1px solid rgba(255,255,255,0.08)",
          overflow: "hidden",
          background: "rgba(255,255,255,0.02)",
        }}
      >
        {/* Header row */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "2fr 1fr 80px 80px 80px 80px 80px",
            padding: "12px 20px",
            borderBottom: "1px solid rgba(255,255,255,0.06)",
            fontSize: 11,
            fontWeight: 700,
            color: "#475569",
            letterSpacing: "0.05em",
          }}
        >
          <span>HỌC SINH</span>
          <span>KHỐI / PHIÊN</span>
          <span style={{ textAlign: "center" }}>ĐÚNG</span>
          <span style={{ textAlign: "center" }}>GỢI Ý</span>
          <span style={{ textAlign: "center" }}>FRICTION</span>
          <span style={{ textAlign: "center" }}>TỈ LỆ GỢI Ý</span>
          <span style={{ textAlign: "center" }}>ĐIỂM ĐỘC LẬP</span>
        </div>

        {/* Rows */}
        {filtered.length === 0 ? (
          <div style={{ padding: "40px", textAlign: "center", color: "#334155", fontSize: 13 }}>
            Không tìm thấy học sinh nào phù hợp.
          </div>
        ) : (
          filtered.map((s, idx) => (
            <div
              key={s.userId}
              style={{
                display: "grid",
                gridTemplateColumns: "2fr 1fr 80px 80px 80px 80px 80px",
                padding: "14px 20px",
                alignItems: "center",
                borderBottom: idx < filtered.length - 1 ? "1px solid rgba(255,255,255,0.04)" : "none",
                transition: "background 0.15s",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(255,255,255,0.03)")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
            >
              {/* Name + email */}
              <div>
                <div style={{ fontSize: 14, fontWeight: 600, color: "#e2e8f0" }}>{s.name}</div>
                <div style={{ fontSize: 11, color: "#475569", marginTop: 2 }}>{s.email}</div>
              </div>

              {/* Grade / sessions */}
              <div>
                <div style={{ fontSize: 13, color: "#94a3b8" }}>Lớp {s.gradeLevel}</div>
                <div style={{ fontSize: 11, color: "#334155" }}>
                  {s.completedSessions}/{s.totalSessions} phiên hoàn thành
                </div>
              </div>

              {/* Correct */}
              <div style={{ textAlign: "center", fontSize: 14, fontWeight: 700, color: "#34d399" }}>
                {s.correctCount}
              </div>

              {/* Hint */}
              <div style={{ textAlign: "center", fontSize: 14, fontWeight: 700, color: "#818cf8" }}>
                {s.hintCount}
              </div>

              {/* Friction */}
              <div style={{ textAlign: "center", fontSize: 14, fontWeight: 700, color: "#f97316" }}>
                {s.frictionCount}
              </div>

              {/* Hint rate */}
              <div style={{ textAlign: "center", fontSize: 13, color: "#64748b" }}>
                {s.hintRate}
              </div>

              {/* Independence score */}
              <div style={{ display: "flex", justifyContent: "center" }}>
                <ScoreBadge score={s.independenceScore} level={s.level} />
              </div>
            </div>
          ))
        )}
      </div>

      <div style={{ marginTop: 12, textAlign: "right" }}>
        <a
          href="/api/independence"
          target="_blank"
          rel="noreferrer"
          style={{ color: "#6366f1", fontSize: 12, textDecoration: "none" }}
        >
          📥 Xuất dữ liệu JSON →
        </a>
      </div>
    </div>
  );
}
