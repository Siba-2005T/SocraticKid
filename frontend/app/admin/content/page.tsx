"use client";

import { useState, useEffect, FormEvent } from "react";

interface Content {
  id: string;
  title: string;
  subject: string;
  grade: number;
  problemText: string;
  correctSolution: string;
  isPublished: boolean;
  createdAt: string;
  _count: { chatSessions: number };
}

const EMPTY_FORM = { title: "", subject: "Math", grade: 6, problemText: "", correctSolution: "", isPublished: true };

export default function ContentManagement() {
  const [contents, setContents] = useState<Content[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ text: "", type: "" });

  const load = async () => {
    setIsLoading(true);
    const r = await fetch("/api/admin/content");
    if (r.ok) setContents(await r.json() as Content[]);
    setIsLoading(false);
  };

  useEffect(() => { load(); }, []);

  const notify = (text: string, type: "ok" | "err") => {
    setMsg({ text, type });
    setTimeout(() => setMsg({ text: "", type: "" }), 3000);
  };

  const openCreate = () => { setForm(EMPTY_FORM); setEditingId(null); setShowForm(true); };
  const openEdit = (c: Content) => {
    setForm({ title: c.title, subject: c.subject, grade: c.grade, problemText: c.problemText, correctSolution: c.correctSolution, isPublished: c.isPublished });
    setEditingId(c.id);
    setShowForm(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const method = editingId ? "PUT" : "POST";
    const body = editingId ? { id: editingId, ...form } : form;
    const r = await fetch("/api/admin/content", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    setSaving(false);
    if (r.ok) { notify(editingId ? "Đã cập nhật bài học!" : "Đã tạo bài học mới!", "ok"); setShowForm(false); load(); }
    else notify("Lỗi khi lưu bài học.", "err");
  };

  const handleDelete = async (id: string, title: string) => {
    if (!confirm(`Xóa bài "${title}"? Hành động này không thể hoàn tác.`)) return;
    const r = await fetch("/api/admin/content", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    if (r.ok) { notify("Đã xóa!", "ok"); load(); }
    else notify("Lỗi khi xóa.", "err");
  };

  const inputStyle = {
    width: "100%", padding: "10px 14px", borderRadius: 10,
    border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.06)",
    color: "#f1f5f9", fontSize: 13, outline: "none",
  };

  const labelStyle = { display: "block" as const, color: "#94a3b8", fontSize: 11, fontWeight: 600, marginBottom: 5, textTransform: "uppercase" as const, letterSpacing: "0.5px" };

  return (
    <div>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <div>
          <h2 style={{ margin: 0, color: "#fff", fontWeight: 700, fontSize: 22 }}>📚 Quản lý Nội dung</h2>
          <p style={{ margin: "4px 0 0", color: "#64748b", fontSize: 13 }}>Tạo và quản lý các bài toán / bài học cho hệ thống</p>
        </div>
        <button
          id="create-content-btn"
          onClick={openCreate}
          style={{ padding: "10px 20px", borderRadius: 12, border: "none", background: "linear-gradient(135deg,#6366f1,#8b5cf6)", color: "#fff", fontWeight: 600, fontSize: 13, cursor: "pointer", boxShadow: "0 4px 16px rgba(99,102,241,0.4)" }}
        >
          + Thêm bài mới
        </button>
      </div>

      {/* Notification */}
      {msg.text && (
        <div style={{ marginBottom: 16, padding: "12px 16px", borderRadius: 10, background: msg.type === "ok" ? "rgba(52,211,153,0.1)" : "rgba(239,68,68,0.1)", border: `1px solid ${msg.type === "ok" ? "rgba(52,211,153,0.3)" : "rgba(239,68,68,0.3)"}`, color: msg.type === "ok" ? "#34d399" : "#fca5a5", fontSize: 13 }}>
          {msg.type === "ok" ? "✅" : "⚠️"} {msg.text}
        </div>
      )}

      {/* Create/Edit Form */}
      {showForm && (
        <div style={{ marginBottom: 24, padding: "24px", borderRadius: 16, border: "1px solid rgba(99,102,241,0.3)", background: "rgba(99,102,241,0.06)" }}>
          <h3 style={{ margin: "0 0 20px", color: "#c7d2fe", fontSize: 16, fontWeight: 600 }}>
            {editingId ? "✏️ Chỉnh sửa bài học" : "➕ Tạo bài học mới"}
          </h3>
          <form onSubmit={handleSubmit} style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <div style={{ gridColumn: "1 / -1" }}>
              <label style={labelStyle}>Tiêu đề *</label>
              <input style={inputStyle} required value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="VD: Phân số lớp 5 — Bài 1" />
            </div>

            <div>
              <label style={labelStyle}>Môn học *</label>
              <select style={{ ...inputStyle }} value={form.subject} onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}>
                <option>Math</option><option>Science</option><option>English</option>
              </select>
            </div>
            <div>
              <label style={labelStyle}>Lớp *</label>
              <select style={{ ...inputStyle }} value={form.grade} onChange={(e) => setForm((f) => ({ ...f, grade: Number(e.target.value) }))}>
                {[4, 5, 6, 7, 8, 9].map((g) => <option key={g} value={g}>Lớp {g}</option>)}
              </select>
            </div>

            <div style={{ gridColumn: "1 / -1" }}>
              <label style={labelStyle}>Đề bài *</label>
              <textarea style={{ ...inputStyle, resize: "vertical", minHeight: 80 }} required value={form.problemText} onChange={(e) => setForm((f) => ({ ...f, problemText: e.target.value }))} placeholder="Nhập đề bài tập đầy đủ cho học sinh..." />
            </div>

            <div style={{ gridColumn: "1 / -1" }}>
              <label style={labelStyle}>Đáp án / Lời giải (NỘI BỘ - không hiển thị cho học sinh) *</label>
              <textarea style={{ ...inputStyle, resize: "vertical", minHeight: 80, borderColor: "rgba(245,158,11,0.3)" }} required value={form.correctSolution} onChange={(e) => setForm((f) => ({ ...f, correctSolution: e.target.value }))} placeholder="Lời giải đầy đủ từng bước — chỉ dùng cho AI..." />
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <input type="checkbox" id="is-published" checked={form.isPublished} onChange={(e) => setForm((f) => ({ ...f, isPublished: e.target.checked }))} style={{ width: 16, height: 16 }} />
              <label htmlFor="is-published" style={{ color: "#94a3b8", fontSize: 13, cursor: "pointer" }}>Xuất bản ngay</label>
            </div>

            <div style={{ gridColumn: "1 / -1", display: "flex", gap: 10, justifyContent: "flex-end" }}>
              <button type="button" onClick={() => setShowForm(false)} style={{ padding: "9px 18px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.1)", background: "transparent", color: "#94a3b8", cursor: "pointer", fontSize: 13 }}>Hủy</button>
              <button type="submit" disabled={saving} style={{ padding: "9px 20px", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#6366f1,#8b5cf6)", color: "#fff", fontWeight: 600, cursor: "pointer", fontSize: 13 }}>
                {saving ? "Đang lưu..." : editingId ? "Cập nhật" : "Tạo bài học"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Table */}
      {isLoading ? (
        <div style={{ textAlign: "center", color: "#818cf8", padding: 40 }}>Đang tải...</div>
      ) : (
        <div style={{ borderRadius: 16, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.04)", overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "rgba(255,255,255,0.03)" }}>
                {["Tiêu đề", "Môn / Lớp", "Phiên học", "Trạng thái", "Hành động"].map((h) => (
                  <th key={h} style={{ padding: "12px 16px", textAlign: "left", color: "#475569", fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.6px" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {contents.map((c) => (
                <tr key={c.id} style={{ borderTop: "1px solid rgba(255,255,255,0.05)" }}>
                  <td style={{ padding: "14px 16px" }}>
                    <div style={{ color: "#f1f5f9", fontSize: 13, fontWeight: 500 }}>{c.title}</div>
                    <div style={{ color: "#475569", fontSize: 11, marginTop: 2, maxWidth: 260, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.problemText}</div>
                  </td>
                  <td style={{ padding: "14px 16px" }}>
                    <span style={{ color: "#94a3b8", fontSize: 13 }}>{c.subject} · Lớp {c.grade}</span>
                  </td>
                  <td style={{ padding: "14px 16px", color: "#94a3b8", fontSize: 13 }}>{c._count.chatSessions}</td>
                  <td style={{ padding: "14px 16px" }}>
                    <span style={{ padding: "2px 8px", borderRadius: 999, fontSize: 11, fontWeight: 600, background: c.isPublished ? "rgba(52,211,153,0.12)" : "rgba(100,116,139,0.12)", color: c.isPublished ? "#34d399" : "#64748b" }}>
                      {c.isPublished ? "✅ Published" : "⏸ Draft"}
                    </span>
                  </td>
                  <td style={{ padding: "14px 16px" }}>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button onClick={() => openEdit(c)} style={{ padding: "5px 12px", borderRadius: 8, border: "1px solid rgba(99,102,241,0.3)", background: "rgba(99,102,241,0.1)", color: "#818cf8", fontSize: 12, cursor: "pointer" }}>Sửa</button>
                      <button onClick={() => handleDelete(c.id, c.title)} style={{ padding: "5px 12px", borderRadius: 8, border: "1px solid rgba(239,68,68,0.3)", background: "rgba(239,68,68,0.1)", color: "#fca5a5", fontSize: 12, cursor: "pointer" }}>Xóa</button>
                    </div>
                  </td>
                </tr>
              ))}
              {contents.length === 0 && (
                <tr><td colSpan={5} style={{ padding: "32px 16px", textAlign: "center", color: "#334155", fontSize: 13 }}>Chưa có bài học nào. Nhấn "+ Thêm bài mới" để bắt đầu.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
