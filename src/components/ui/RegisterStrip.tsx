import React from 'react';
import type { AttendanceStatus } from '../../types/campus';

interface Props {
  days: { status: AttendanceStatus; label?: string }[];
  compact?: boolean;
}

/**
 * CampusOS signature element: the Register Strip.
 * Always displays BOTH the letter (P, A, L, H, –) AND the colour for accessibility.
 */
export const RegisterStrip: React.FC<Props> = ({ days, compact = false }) => {
  const sizeClass = compact ? 'w-5 h-5 text-[11px]' : 'w-6 h-6 text-[12px]';
  return (
    <div className="flex flex-wrap items-center gap-1" role="list" aria-label="Attendance register strip">
      {days.map((d, i) => {
        const letter = d.status === 'U' ? '–' : d.status;
        const style: React.CSSProperties =
          d.status === 'P'
            ? { backgroundColor: 'var(--present-bg)', color: 'var(--present)', borderColor: 'var(--present)' }
            : d.status === 'A'
              ? { backgroundColor: 'var(--absent-bg)', color: 'var(--absent)', borderColor: 'var(--absent)' }
              : d.status === 'L'
                ? { backgroundColor: 'var(--late-bg)', color: 'var(--late)', borderColor: 'var(--late)' }
                : { backgroundColor: 'var(--holiday-bg)', color: 'var(--holiday)', borderColor: 'var(--border)' };

        const fullLabel =
          d.status === 'P'
            ? 'Present'
            : d.status === 'A'
              ? 'Absent'
              : d.status === 'L'
                ? 'Late'
                : d.status === 'H'
                  ? 'Holiday'
                  : 'Not marked';

        return (
          <span
            key={i}
            role="listitem"
            title={d.label ? `${d.label}: ${fullLabel}` : fullLabel}
            style={style}
            className={`${sizeClass} inline-flex items-center justify-center rounded-[4px] border font-semibold tabular-nums leading-none shrink-0`}
          >
            {letter}
          </span>
        );
      })}
    </div>
  );
};
