import React from 'react';

interface Props {
  name: string;
  subtitle?: string;
  detail?: string;
  extra?: string;
  size?: 'sm' | 'md' | 'lg';
}

function getInitials(name: string): string {
  const parts = name
    .replace(/^(Dr\.|Mr\.|Mrs\.|Ms\.)\s+/i, '')
    .trim()
    .split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts[parts.length - 1]?.[0] ?? '')).toUpperCase();
}

export const IdentityBlock: React.FC<Props> = ({ name, subtitle, detail, extra, size = 'md' }) => {
  const avatarDim = size === 'lg' ? 'w-14 h-14 text-lg' : size === 'sm' ? 'w-8 h-8 text-xs' : 'w-11 h-11 text-sm';
  const nameSize = size === 'lg' ? 'text-[22px]' : size === 'sm' ? 'text-[14px]' : 'text-[17px]';

  return (
    <div className="flex items-start gap-3 min-w-0">
      <div
        className={`${avatarDim} rounded-[6px] flex items-center justify-center font-serif-school font-semibold shrink-0 border`}
        style={{
          backgroundColor: 'var(--surface-subtle)',
          borderColor: 'var(--border)',
          color: 'var(--ink)',
        }}
        aria-hidden="true"
      >
        {getInitials(name)}
      </div>
      <div className="min-w-0 leading-snug">
        <div className={`font-serif-school font-semibold truncate ${nameSize}`} style={{ color: 'var(--ink)' }}>
          {name}
        </div>
        {subtitle && (
          <div className="text-[13px] truncate" style={{ color: 'var(--ink-muted)' }}>
            {subtitle}
          </div>
        )}
        {detail && (
          <div className="text-[13px] tabular-nums truncate" style={{ color: 'var(--ink-muted)' }}>
            {detail}
          </div>
        )}
        {extra && (
          <div className="text-[13px] truncate" style={{ color: 'var(--ink-muted)' }}>
            {extra}
          </div>
        )}
      </div>
    </div>
  );
};
