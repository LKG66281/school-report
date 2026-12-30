import React, { useState } from 'react';
import { KeyRound, X } from 'lucide-react';

interface Props {
  open: boolean;
  actionLabel: string;
  expectedPin: string;
  isDemoMode: boolean;
  onSuccess: () => void;
  onCancel: () => void;
}

export const PinDialog: React.FC<Props> = ({
  open,
  actionLabel,
  expectedPin,
  isDemoMode,
  onSuccess,
  onCancel,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pin !== expectedPin) {
      setError('Incorrect 4-digit parent PIN. Ask the school office if you need a reset.');
      return;
    }
    setPin('');
    setError('');
    onSuccess();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
      <div
        className="w-full max-w-sm rounded-[10px] border p-6 shadow-xl"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5" style={{ color: 'var(--school-color)' }} />
            <h3 className="text-[18px] font-semibold" style={{ color: 'var(--ink)' }}>
              Parent PIN required
            </h3>
          </div>
          <button onClick={() => { setPin(''); setError(''); onCancel(); }} aria-label="Close" className="p-1 cursor-pointer" style={{ color: 'var(--ink-muted)' }}>
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="mt-2 text-[13px]" style={{ color: 'var(--ink-muted)' }}>
          Enter your 4-digit parent PIN to <strong>{actionLabel}</strong>. This prevents a child using a shared phone from acting as the parent.
        </p>
        {isDemoMode && (
          <p className="mt-2 text-[12px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>
            Demo PIN: <strong>{expectedPin}</strong>
          </p>
        )}
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <input
            type="password"
            inputMode="numeric"
            maxLength={4}
            autoFocus
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder="4-digit PIN"
            className="input-field w-full px-3 text-center text-[20px] tracking-[0.4em] tabular-nums"
          />
          {error && (
            <p className="text-[13px]" style={{ color: 'var(--absent)' }}>
              {error}
            </p>
          )}
          <div className="flex items-center justify-end gap-2 pt-2">
            <button type="button" onClick={() => { setPin(''); setError(''); onCancel(); }} className="btn-secondary px-4 text-[13px] cursor-pointer">
              Cancel
            </button>
            <button type="submit" disabled={pin.length !== 4} className="btn-primary px-4 text-[13px] cursor-pointer">
              Verify PIN
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
