"use client";

interface TexugoIconProps {
  size?: number;
}

export default function TexugoIcon({ size = 32 }: TexugoIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Texugo"
    >
      {/* corpo/cabeça */}
      <ellipse cx="32" cy="36" rx="22" ry="20" fill="#313244" />
      {/* orelhas */}
      <ellipse cx="16" cy="20" rx="6" ry="8" fill="#45475a" />
      <ellipse cx="48" cy="20" rx="6" ry="8" fill="#45475a" />
      <ellipse cx="16" cy="20" rx="4" ry="5" fill="#f5c2e7" />
      <ellipse cx="48" cy="20" rx="4" ry="5" fill="#f5c2e7" />
      {/* faixa branca central */}
      <path d="M28 16 L32 8 L36 16 L36 48 L28 48 Z" fill="#cdd6f4" />
      {/* faixas laterais escuras */}
      <path d="M20 22 Q24 20 28 24 L28 42 Q24 44 20 40 Z" fill="#181825" />
      <path d="M44 22 Q40 20 36 24 L36 42 Q40 44 44 40 Z" fill="#181825" />
      {/* olhos */}
      <circle cx="25" cy="32" r="4" fill="#1e1e2e" />
      <circle cx="39" cy="32" r="4" fill="#1e1e2e" />
      <circle cx="26" cy="31" r="1.5" fill="#89b4fa" />
      <circle cx="40" cy="31" r="1.5" fill="#89b4fa" />
      {/* focinho */}
      <ellipse cx="32" cy="40" rx="5" ry="3" fill="#a6adc8" />
      <ellipse cx="32" cy="39" rx="2.5" ry="1.5" fill="#1e1e2e" />
      {/* bochecha */}
      <circle cx="22" cy="38" r="2" fill="#f38ba8" opacity="0.4" />
      <circle cx="42" cy="38" r="2" fill="#f38ba8" opacity="0.4" />
    </svg>
  );
}
