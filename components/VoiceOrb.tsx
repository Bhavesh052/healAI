"use client";

import { useEffect, useRef } from "react";

export type OrbMode =
  | "idle"
  | "connecting"
  | "listening"
  | "thinking"
  | "speaking"
  | "muted"
  | "ended";

interface VoiceOrbProps {
  mode: OrbMode;
  analyser?: AnalyserNode | null;
  className?: string;
}

function drawBlob(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  wobble: number,
  time: number,
  seed: number,
) {
  const points = 96;
  ctx.beginPath();
  for (let i = 0; i <= points; i += 1) {
    const angle = (i / points) * Math.PI * 2;
    const r =
      radius *
      (1 +
        wobble *
          (0.55 * Math.sin(3 * angle + time * 1.15 + seed) +
            0.3 * Math.sin(5 * angle - time * 0.85 + seed * 2) +
            0.15 * Math.sin(2 * angle + time * 1.7 + seed * 0.5)));
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/**
 * Canvas-drawn voice presence. During listening it reacts to the real
 * microphone signal; while speaking it moves on a gentle synthetic rhythm.
 * It is decorative (aria-hidden); the room's status text carries the meaning.
 */
export default function VoiceOrb({ mode, analyser = null, className }: VoiceOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modeRef = useRef<OrbMode>(mode);
  modeRef.current = mode;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const host = canvas.parentElement ?? canvas;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let raf = 0;
    let smooth = 0.08;
    let removed = false;

    const wave = new Uint8Array(256);
    const freq = new Uint8Array(128);

    const resize = () => {
      const rect = host.getBoundingClientRect();
      width = Math.max(0, rect.width);
      height = Math.max(0, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    const reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduced = reduceQuery.matches;
    const onReduceChange = (event: MediaQueryListEvent) => {
      reduced = event.matches;
    };
    reduceQuery.addEventListener("change", onReduceChange);

    const draw = (now: number) => {
      if (removed) return;
      raf = window.requestAnimationFrame(draw);
      if (width < 4 || height < 4) return;

      const m = modeRef.current;
      const t = reduced ? 0 : now / 1000;
      const cx = width / 2;
      const cy = height / 2;
      const base = Math.min(width, height) * 0.155;

      let target = 0.12 + 0.025 * Math.sin(t * 1.2);
      let frequencyEnergy = 0;

      if (m === "listening" && analyser) {
        analyser.getByteTimeDomainData(wave);
        let sum = 0;
        for (let i = 0; i < wave.length; i += 1) {
          const v = (wave[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / wave.length);
        target = Math.min(1, Math.max(0.04, rms * 5.2));
        analyser.getByteFrequencyData(freq);
        let sumF = 0;
        for (let i = 0; i < 48; i += 1) sumF += freq[i] ?? 0;
        frequencyEnergy = Math.min(1, sumF / 48 / 180);
      } else if (m === "speaking") {
        target = Math.min(
          1,
          0.42 + 0.22 * Math.sin(t * 7.1) + 0.14 * Math.sin(t * 11.3 + 1.2),
        );
        frequencyEnergy = target;
      } else if (m === "thinking") {
        target = 0.2 + 0.08 * Math.sin(t * 2.4);
      } else if (m === "muted" || m === "ended" || m === "connecting") {
        target = 0.05 + 0.02 * Math.sin(t * 0.8);
      }

      smooth += (target - smooth) * 0.16;
      const level = smooth;

      ctx.clearRect(0, 0, width, height);

      // Warm aura that breathes with the voice.
      const aura = ctx.createRadialGradient(
        cx,
        cy,
        base * 0.35,
        cx,
        cy,
        base * 3.25,
      );
      aura.addColorStop(0, `rgba(242, 106, 61, ${0.2 + 0.17 * level})`);
      aura.addColorStop(0.45, `rgba(242, 106, 61, ${0.055 + 0.05 * level})`);
      aura.addColorStop(1, "rgba(242, 106, 61, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, base * 3.25, 0, Math.PI * 2);
      ctx.fill();

      // Expanding ripples while there is speech energy.
      const energyForRipples =
        m === "speaking" ? 1 : m === "listening" ? Math.min(1, level * 2) : 0;
      if (energyForRipples > 0.2 && !reduced) {
        for (let k = 0; k < 3; k += 1) {
          const progress = (t * 0.5 + k / 3) % 1;
          const radius = base * (1.35 + progress * 1.75);
          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(244, 248, 242, ${
            (1 - progress) * 0.18 * energyForRipples
          })`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      // Two quiet orbit lines.
      ctx.lineWidth = 1;
      drawBlob(ctx, cx, cy, base * (2.45 + level * 0.14), 0.03, t, 0.7);
      ctx.strokeStyle = `rgba(244, 248, 242, ${0.1 + 0.08 * level})`;
      ctx.stroke();

      ctx.lineWidth = 1.2;
      drawBlob(ctx, cx, cy, base * (2.08 + level * 0.12), 0.038, t, 2.1);
      ctx.strokeStyle = `rgba(244, 248, 242, ${0.16 + 0.1 * level})`;
      ctx.stroke();

      // Radial voice bars around the core.
      const tickCount = 64;
      for (let i = 0; i < tickCount; i += 1) {
        const angle = (i / tickCount) * Math.PI * 2 - Math.PI / 2;
        const ringWave = 0.5 + 0.5 * Math.sin(i * 0.62 + t * 3.1);
        let value: number;
        if (m === "speaking") {
          value = Math.max(0.1, level * (0.45 + 0.55 * ringWave));
        } else if (m === "listening") {
          const bin = Math.min(
            freq.length - 1,
            Math.floor((i / tickCount) * 40) + 2,
          );
          const measured = (freq[bin] ?? 0) / 255;
          value = Math.max(0.04, measured * 0.9 + frequencyEnergy * 0.25);
        } else if (m === "thinking") {
          value = 0.1 + 0.18 * (0.5 + 0.5 * Math.sin(i * 0.45 - t * 2.6));
        } else {
          value = 0.06;
        }
        const r1 = base * (1.3 + level * 0.08);
        const r2 = r1 + base * (0.06 + value * 0.42);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
        ctx.lineTo(cx + Math.cos(angle) * r2, cy + Math.sin(angle) * r2);
        ctx.lineCap = "round";
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = `rgba(244, 248, 242, ${0.14 + value * 0.42})`;
        ctx.stroke();
      }

      // Core: a soft, slightly irregular sun.
      const dimmed = m === "muted" || m === "ended" || m === "connecting";
      ctx.save();
      if (dimmed) ctx.globalAlpha = m === "connecting" ? 0.7 : 0.52;

      const coreRadius = base * (1 + level * 0.075);
      drawBlob(ctx, cx, cy, coreRadius, 0.03 + level * 0.022, t, 0);

      ctx.shadowColor = "rgba(242, 106, 61, 0.42)";
      ctx.shadowBlur = base * 0.55;
      ctx.shadowOffsetY = base * 0.1;

      const core = ctx.createRadialGradient(
        cx - base * 0.34,
        cy - base * 0.4,
        base * 0.08,
        cx,
        cy,
        base * 1.26,
      );
      if (dimmed) {
        core.addColorStop(0, "rgb(214, 176, 154)");
        core.addColorStop(0.4, "rgb(174, 122, 98)");
        core.addColorStop(0.8, "rgb(126, 82, 66)");
        core.addColorStop(1, "rgb(74, 47, 39)");
      } else {
        core.addColorStop(0, "rgb(255, 229, 203)");
        core.addColorStop(0.38, "rgb(250, 148, 101)");
        core.addColorStop(0.78, "rgb(232, 92, 48)");
        core.addColorStop(1, "rgb(142, 45, 23)");
      }
      ctx.fillStyle = core;
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // Rim light.
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = dimmed
        ? "rgba(244, 248, 242, 0.12)"
        : "rgba(255, 238, 223, 0.34)";
      ctx.stroke();

      // Window highlight toward the upper-left light.
      const highlight = ctx.createRadialGradient(
        cx - base * 0.38,
        cy - base * 0.44,
        0,
        cx - base * 0.38,
        cy - base * 0.44,
        base * 0.78,
      );
      highlight.addColorStop(0, "rgba(255, 248, 240, 0.5)");
      highlight.addColorStop(0.5, "rgba(255, 248, 240, 0.1)");
      highlight.addColorStop(1, "rgba(255, 248, 240, 0)");
      ctx.fillStyle = highlight;
      ctx.beginPath();
      ctx.ellipse(
        cx - base * 0.34,
        cy - base * 0.4,
        base * 0.62,
        base * 0.48,
        -0.5,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.restore();
    };

    raf = window.requestAnimationFrame(draw);

    return () => {
      removed = true;
      window.cancelAnimationFrame(raf);
      observer.disconnect();
      reduceQuery.removeEventListener("change", onReduceChange);
    };
  }, [analyser]);

  return (
    <canvas ref={canvasRef} className={className} aria-hidden="true" />
  );
}
