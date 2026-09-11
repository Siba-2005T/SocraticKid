// =============================================================================
// SocraticKid — Admin Stats Charts
// /admin/components/StatsCharts.tsx
// Biểu đồ thống kê dùng SVG thuần (không cần cài thêm thư viện)
// =============================================================================
"use client";

import { useEffect, useState } from "react";

interface MetricsData {
  summary: {
    total_users: number;
    total_contents: number;
    total_sessions: number;
    completed_sessions: number;
    total_tutor_messages: number;
  };
  research_metrics: {
    friction_events: number;
    successful_reflections: number;
    answer_leakage_rate: string;
    reflection_quality_rate: string;
  };
  distributions: {
    knowledge_levels: { level: string; count: number }[];
    agent_statuses: { status: string; count: number }[];
  };
}

// ── Bar chart đơn giản bằng CSS ───────────────────────────────────────────
function BarChart({
  data,
  colorMap,
}: {
  data: { label: string; value: number; color: string }[];
  colorMap?: Record<string, string>;
}) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {data.map((item) => (
        <div key={item.label} style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {/* Label */}
          <div
            style={{
              width: 130,
              fontSize: 11,
              color: "#64748b",
              flexShrink: 0,
              textAlign: "right",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {item.label}
          </div>
          {/* Bar */}
          <div
            style={{
              flex: 1,
              height: 20,
              background: "rgba(255,255,255,0.04)",
              borderRadius: 4,
              overflow: "hidden",
              position: "relative",
            }}
          >
            <div
              style={{
                height: "100%",
                width: `${(item.value / max) * 100}%`,
                background: item.color,
                borderRadius: 4,
                transition: "width 0.8s cubic-bezier(0.34,1.56,0.64,1)",
                minWidth: item.value > 0 ? 4 : 0,
              }}
            />
          </div>
          {/* Value */}
          <div style={{ width: 30, fontSize: 11, color: "#94a3b8", flexShrink: 0 }}>
            {item.value}
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Donut Chart bằng SVG ──────────────────────────────────────────────────
function DonutChart({ data }: { data: { label: string; value: number; color: string }[] }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  if (total === 0) return <p style={{ color: "#334155", fontSize: 13, textAlign: "center" }}>Chưa có dữ liệu</p>;

  const radius = 60;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  const segments = data.map((d) => {
    const pct = d.value / total;
    const dash = pct * circumference;
    const gap = circumference - dash;
    const seg = { ...d, dash, gap, offset };
    offset += dash;
    return seg;
  });

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
      <svg width={150} height={150} viewBox="0 0 150 150">
        <circle cx={75} cy={75} r={radius} fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth={24} />
        {segments.map((seg) => (
          <circle
            key={seg.label}
            cx={75}
            cy={75}
            r={radius}
            fill="none"
            stroke={seg.color}
            strokeWidth={24}
            strokeDasharray={`${seg.dash} ${seg.gap}`}
            strokeDashoffset={-seg.offset + circumference / 4}
            style={{ transition: "stroke-dasharray 0.8s ease" }}
          />
        ))}
        <text x={75} y={79} textAnchor="middle" fontSize={18} fontWeight={700} fill="#f1f5f9">
          {total}
        </text>
        <text x={75} y={93} textAnchor="middle" fontSize={9} fill="#475569">
          phiên
        </text>
      </svg>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {data.map((d) => (
          <div key={d.label} style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ width: 10, height: 10, borderRadius: 2, background: d.color, flexShrink: 0 }} />
            <span style={{ fontSize: 12, color: "#94a3b8" }}>{d.label}</span>
            <span style={{ fontSize: 12, color: "#cbd5e1", fontWeight: 600, marginLeft: "auto" }}>
              {total > 0 ? ((d.value / total) * 100).toFixed(0) : 0}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
export default function StatsCharts() {
  const [metrics, setMetrics] = useState<MetricsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch("/api/metrics")
      .then((r) => r.json())
      .then((d) => {
        if (d.error) setError(true);
        else setMetrics(d);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div style={{ padding: "24px", color: "#475569", fontSize: 13, textAlign: "center" }}>
        ⏳ Đang tải dữ liệu biểu đồ...
      </div>
    );
  }

  if (error || !metrics) {
    return (
      <div style={{ padding: "24px", color: "#ef4444", fontSize: 13, textAlign: "center" }}>
        ⚠️ Không thể tải dữ liệu metrics.
      </div>
    );
  }

  const STATUS_COLORS: Record<string, string> = {
    CORRECT: "#34d399",
    HINT: "#818cf8",
    WRONG_FIRST_ATTEMPT: "#f97316",
    REFLECTION_REQUIRED: "#f59e0b",
    REFLECTION_WEAK: "#fb923c",
    OFF_TOPIC: "#ef4444",
    GREETING: "#64748b",
    CHAT: "#475569",
  };
  const STATUS_LABELS: Record<string, string> = {
    CORRECT: "✅ Đúng",
    HINT: "💡 Gợi ý",
    WRONG_FIRST_ATTEMPT: "❌ Sai lần đầu",
    REFLECTION_REQUIRED: "🔒 Friction",
    REFLECTION_WEAK: "⚠️ Phản tư yếu",
    OFF_TOPIC: "🚫 Ngoài chủ đề",
    GREETING: "👋 Chào hỏi",
    CHAT: "💬 Trò chuyện",
  };
  const LEVEL_COLORS: Record<string, string> = {
    BEGINNER: "#34d399",
    INTERMEDIATE: "#f59e0b",
    ADVANCED: "#818cf8",
  };
  const LEVEL_LABELS: Record<string, string> = {
    BEGINNER: "🟢 Cơ bản",
    INTERMEDIATE: "🟡 Trung bình",
    ADVANCED: "🟣 Nâng cao",
  };

  const statusData = metrics.distributions.agent_statuses
    .slice(0, 6)
    .map((s) => ({
      label: STATUS_LABELS[s.status] ?? s.status,
      value: s.count,
      color: STATUS_COLORS[s.status] ?? "#64748b",
    }));

  const levelData = metrics.distributions.knowledge_levels.map((k) => ({
    label: LEVEL_LABELS[k.level ?? ""] ?? k.level ?? "Chưa xác định",
    value: k.count,
    color: LEVEL_COLORS[k.level ?? ""] ?? "#64748b",
  }));

  const completionRate =
    metrics.summary.total_sessions > 0
      ? ((metrics.summary.completed_sessions / metrics.summary.total_sessions) * 100).toFixed(0)
      : "0";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 16 }}>
      {/* Row 1: Completion Bar + Knowledge Donut */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>

        {/* Completion Rate */}
        <div style={{ borderRadius: 14, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.04)", padding: "18px 20px" }}>
          <h3 style={{ margin: "0 0 16px", color: "#f1f5f9", fontSize: 14, fontWeight: 600 }}>
            📈 Tỉ lệ hoàn thành bài
          </h3>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 10, marginBottom: 12 }}>
            <span style={{ fontSize: 42, fontWeight: 800, color: "#34d399", lineHeight: 1 }}>
              {completionRate}%
            </span>
            <span style={{ fontSize: 12, color: "#64748b", paddingBottom: 6 }}>
              {metrics.summary.completed_sessions}/{metrics.summary.total_sessions} phiên
            </span>
          </div>
          {/* Progress bar */}
          <div style={{ height: 10, background: "rgba(255,255,255,0.06)", borderRadius: 999, overflow: "hidden" }}>
            <div
              style={{
                height: "100%",
                width: `${completionRate}%`,
                background: "linear-gradient(90deg,#34d399,#22D3EE)",
                borderRadius: 999,
                transition: "width 1s ease",
              }}
            />
          </div>
          <div style={{ marginTop: 16 }}>
            <BarChart
              data={[
                { label: "Friction Events", value: metrics.research_metrics.friction_events, color: "#f59e0b" },
                { label: "Successful Reflections", value: metrics.research_metrics.successful_reflections, color: "#34d399" },
              ]}
            />
          </div>
          <div style={{ marginTop: 12, fontSize: 12, color: "#475569" }}>
            RQR: <span style={{ color: "#34d399", fontWeight: 700 }}>{metrics.research_metrics.reflection_quality_rate}</span>
            {" · "}ALR: <span style={{ color: "#f87171", fontWeight: 700 }}>{metrics.research_metrics.answer_leakage_rate}</span>
          </div>
        </div>

        {/* Knowledge Level Donut */}
        <div style={{ borderRadius: 14, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.04)", padding: "18px 20px" }}>
          <h3 style={{ margin: "0 0 16px", color: "#f1f5f9", fontSize: 14, fontWeight: 600 }}>
            🎓 Phân bổ trình độ
          </h3>
          {levelData.length > 0 ? (
            <DonutChart data={levelData} />
          ) : (
            <p style={{ color: "#334155", fontSize: 13, textAlign: "center", marginTop: 24 }}>
              Chưa có dữ liệu Knowledge Level
            </p>
          )}
        </div>
      </div>

      {/* Row 2: Agent Status Bar Chart */}
      <div style={{ borderRadius: 14, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.04)", padding: "18px 20px" }}>
        <h3 style={{ margin: "0 0 16px", color: "#f1f5f9", fontSize: 14, fontWeight: 600 }}>
          📊 Phân bổ trạng thái AI (Top 6)
        </h3>
        {statusData.length > 0 ? (
          <BarChart data={statusData} />
        ) : (
          <p style={{ color: "#334155", fontSize: 13, textAlign: "center" }}>Chưa có dữ liệu</p>
        )}
      </div>
    </div>
  );
}
