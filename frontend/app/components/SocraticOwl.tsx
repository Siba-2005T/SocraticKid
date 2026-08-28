"use client";

import React, { useEffect, useRef } from "react";
import Lottie, { LottieRefCurrentProps } from "lottie-react";

// ── Lottie asset imports ───────────────────────────────────────────────
import idleAnimation    from "@/assets/lottie/idle.json";
import thinkingAnimation from "@/assets/lottie/thinking.json";
import wrongAnimation   from "@/assets/lottie/wrong.json";
import reflectionAnimation from "@/assets/lottie/reflection.json";
import hintAnimation    from "@/assets/lottie/hint.json";
import correctAnimation from "@/assets/lottie/correct.json";

// ── Types ──────────────────────────────────────────────────────────────
export type OwlStatus =
  | "greeting"
  | "chat"
  | "off_topic"
  | "processing"
  | "wrong_first_attempt"
  | "reflection_required"
  | "reflection_weak"
  | "hint"
  | "correct"
  | "idle";

interface SocraticOwlProps {
  status?: OwlStatus;
  size?: number;
  className?: string;
}

// ── Status → animation mapping ─────────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getAnimation(status: OwlStatus): { data: any; loop: boolean } {
  switch (status) {
    case "processing":
      return { data: thinkingAnimation, loop: true };
    case "wrong_first_attempt":
      return { data: wrongAnimation, loop: true };
    case "reflection_required":
    case "reflection_weak":
      return { data: reflectionAnimation, loop: true };
    case "hint":
      return { data: hintAnimation, loop: true };
    case "correct":
      return { data: correctAnimation, loop: false };
    case "greeting":
    case "chat":
    case "off_topic":
    case "idle":
    default:
      return { data: idleAnimation, loop: true };
  }
}

// ── Outer ring color per status ────────────────────────────────────────
function getRingStyle(status: OwlStatus): React.CSSProperties {
  switch (status) {
    case "processing":
      return { boxShadow: "0 0 0 2px rgba(139,92,246,0.5), 0 0 24px rgba(139,92,246,0.3)" };
    case "hint":
      return { boxShadow: "0 0 0 2px rgba(34,211,238,0.6), 0 0 20px rgba(34,211,238,0.4)" };
    case "correct":
      return { boxShadow: "0 0 0 2px rgba(52,211,153,0.6), 0 0 24px rgba(52,211,153,0.5)" };
    case "wrong_first_attempt":
      return { boxShadow: "0 0 0 2px rgba(249,115,22,0.5), 0 0 16px rgba(249,115,22,0.3)" };
    case "reflection_required":
    case "reflection_weak":
      return { boxShadow: "0 0 0 2px rgba(168,85,247,0.5), 0 0 16px rgba(168,85,247,0.3)" };
    default:
      return { boxShadow: "0 0 0 2px rgba(99,102,241,0.3), 0 0 12px rgba(99,102,241,0.15)" };
  }
}

// ── Component ─────────────────────────────────────────────────────────
export default function SocraticOwl({
  status = "idle",
  size = 64,
  className = "",
}: SocraticOwlProps) {
  const lottieRef = useRef<LottieRefCurrentProps>(null);
  const { data, loop } = getAnimation(status);

  // Replay animation từ frame 0 khi status thay đổi
  useEffect(() => {
    if (lottieRef.current) {
      lottieRef.current.goToAndPlay(0, true);
    }
  }, [status]);

  return (
    <div
      className={`relative flex-shrink-0 rounded-full overflow-hidden transition-all duration-500 ${className}`}
      style={{
        width: size,
        height: size,
        background: "linear-gradient(135deg, #1E293B 0%, #263347 100%)",
        borderRadius: "50%",
        transition: "box-shadow 0.4s ease",
        ...getRingStyle(status),
      }}
    >
      {/* Fallback emoji (hiển thị nếu Lottie chưa load xong) */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: size * 0.45,
          zIndex: 0,
        }}
      >
        🦉
      </div>

      <Lottie
        lottieRef={lottieRef}
        animationData={data}
        loop={loop}
        autoplay
        style={{
          width: "100%",
          height: "100%",
          position: "relative",
          zIndex: 1,
        }}
      />
    </div>
  );
}
