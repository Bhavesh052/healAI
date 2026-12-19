import type { SVGProps } from "react";

type BrandMarkProps = SVGProps<SVGSVGElement>;

/**
 * HealAI brand mark — "Echo".
 *
 * A warm, glowing orb (the voice) sends two soft arcs outward (being heard).
 * The outer arc is lighter than the inner one so the mark reads like an echo
 * fading into the room: calm and human, never clinical or like a signal icon.
 * The arcs inherit `currentColor`, so the mark works on paper and on the room.
 */
export default function BrandMark(props: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <circle cx="14.8" cy="20" r="8.6" fill="var(--accent, #f26a3d)" />
      <ellipse
        cx="11.9"
        cy="17"
        rx="3.2"
        ry="2.25"
        fill="#ffd9c4"
        fillOpacity="0.62"
        transform="rotate(-28 11.9 17)"
      />
      <path
        d="M23.64 11.16A12.5 12.5 0 0 1 23.64 28.84"
        stroke="currentColor"
        strokeWidth="2.9"
        strokeLinecap="round"
      />
      <path
        d="M27.6 7.2A18.1 18.1 0 0 1 27.6 32.8"
        stroke="currentColor"
        strokeOpacity="0.5"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
