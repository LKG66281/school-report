import React from 'react';
import { X } from 'lucide-react';

interface Props {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<Props> = ({
  open,
  title,
  body,
  confirmLabel,
  cancelLabel = 'Cancel',
  danger = false,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
      <div
        className="w-full max-w-md rounded-[10px] border p-6 shadow-xl"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-[18px] font-semibold" style={{ color: 'var(--ink)' }}>
            {title}
          </h3>
          <button
            onClick={onCancel}
            aria-label="Close dialog"
            className="p-1 cursor-pointer"
            style={{ color: 'var(--ink-muted)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="mt-2 text-[14px] leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
          {body}
        </p>
        <div className="mt-6 flex items-center justify-end gap-2">
          <button onClick={onCancel} className="btn-secondary px-4 text-[13px] cursor-pointer">
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            className="px-4 min-h-[40px] rounded-[6px] text-[13px] font-semibold text-white cursor-pointer"
            style={{
              backgroundColor: danger ? 'var(--absent)' : 'var(--school-color)',
              color: danger ? '#FFFFFF' : 'var(--school-color-fg)',
            }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
