"use client";

import { useEffect } from "react";
import SocraticOwl from "./SocraticOwl";

export default function LoadingBubble() {
  useEffect(() => {}, []);

  return (
    <div style={{ display: "flex", gap: 10, alignItems: "flex-end", margin: "12px 0" }}>
      <SocraticOwl status="processing" size={36} />
      <div style={{
        padding: "14px 18px",
        borderRadius: "4px 20px 20px 20px",
        background: "rgba(30,41,59,0.9)",
        border: "1px solid rgba(99,102,241,0.2)",
        display: "flex",
        alignItems: "center",
        gap: 8,
      }}>
        <span className="shimmer-text" style={{ fontSize: 14 }}>Đang suy nghĩ...</span>
        <span className="dot" /><span className="dot" /><span className="dot" />
      </div>
    </div>
  );
}
