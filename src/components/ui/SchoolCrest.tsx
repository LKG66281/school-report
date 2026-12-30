import React from 'react';

interface Props {
  src?: string;
  shortName: string;
  color: string;
  size?: number;
}

export const SchoolCrest: React.FC<Props> = ({ src, shortName, color, size = 36 }) => {
  if (src) {
    return (
      <img
        src={src}
        alt={`${shortName} crest`}
        style={{ width: size, height: size }}
        className="rounded-md object-cover shrink-0 border border-white/20"
      />
    );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-label={`${shortName} crest`}
      className="shrink-0"
    >
      <path d="M20 3L5 8V19C5 28.5 11.4 35.4 20 38C28.6 35.4 35 28.5 35 19V8L20 3Z" fill={color} />
      <path d="M20 6L8 10V19C8 26.6 13 32.3 20 34.8C27 32.3 32 26.6 32 19V10L20 6Z" stroke="#FFFFFF" strokeWidth="1.4" strokeOpacity="0.6" />
      <text
        x="20"
        y="22.5"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="11"
        fontWeight="700"
        fontFamily="Source Serif 4, Georgia, serif"
      >
        {shortName.slice(0, 2).toUpperCase()}
      </text>
    </svg>
  );
};
