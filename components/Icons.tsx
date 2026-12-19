import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

function Base({ children, ...props }: IconProps) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

export function MicIcon(props: IconProps) {
  return (
    <Base {...props}>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" />
      <path d="M12 18v3M8.5 21h7" />
    </Base>
  );
}

export function MicOffIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M9 5.5A3 3 0 0 1 15 5v5.5M9 9v2a3 3 0 0 0 4.6 2.5" />
      <path d="M5.5 11.5a6.5 6.5 0 0 0 10 5.5M18.5 11.5a6.5 6.5 0 0 1-.7 2.9" />
      <path d="M12 18v3M8.5 21h7M4 4l16 16" />
    </Base>
  );
}

export function SoundOnIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M4 9.5h3l4.2-3.6v12.2L7 14.5H4z" />
      <path d="M15 9a4.2 4.2 0 0 1 0 6M17.8 6.5a7.8 7.8 0 0 1 0 11" />
    </Base>
  );
}

export function SoundOffIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M4 9.5h3l4.2-3.6v12.2L7 14.5H4z" />
      <path d="M15.5 9.5l5 5M20.5 9.5l-5 5" />
    </Base>
  );
}

export function CaptionsIcon(props: IconProps) {
  return (
    <Base {...props}>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="M10.2 10.2a2.6 2.6 0 1 0 0 3.6M17.2 10.2a2.6 2.6 0 1 0 0 3.6" />
    </Base>
  );
}

export function EndCallIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M4.2 14.2c4.7-4 10.9-4 15.6 0l1.1-2.1a1.7 1.7 0 0 0-.5-2.2 15.3 15.3 0 0 0-16.8 0 1.7 1.7 0 0 0-.5 2.2z" />
      <path d="M9 17.4l1.4-2.2M15 17.4l-1.4-2.2M12 18.2v-2.5" />
    </Base>
  );
}

export function PlayIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none" />
    </Base>
  );
}

export function StopIcon(props: IconProps) {
  return (
    <Base {...props}>
      <rect x="7" y="7" width="10" height="10" rx="1.6" fill="currentColor" stroke="none" />
    </Base>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M6 6l12 12M18 6L6 18" />
    </Base>
  );
}

export function MenuIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M4 8h16M4 16h16" />
    </Base>
  );
}

export function PhoneIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M6.6 3.8h2.9l1.5 4-2 1.5a12.4 12.4 0 0 0 5.7 5.7l1.5-2 4 1.5v2.9a2 2 0 0 1-2.2 2A16.7 16.7 0 0 1 4.6 6a2 2 0 0 1 2-2.2z" />
    </Base>
  );
}
