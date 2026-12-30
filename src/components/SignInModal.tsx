import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useCampus } from '../context/CampusContext';
import type { ViewPersona } from '../types/campus';
import { SchoolCrest } from './ui/SchoolCrest';

interface Props {
  open: boolean;
  onClose: () => void;
}

export const SignInModal: React.FC<Props> = ({ open, onClose }) => {
  const {
    data,
    demoMode,
    setDemoMode,
    setPersona,
    signInWithGoogle,
    notify,
  } = useCampus();

  const [loginId, setLoginId] = useState('ADM-001');
  const [password, setPassword] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = loginId.trim().toUpperCase();
    let target: ViewPersona | null = null;
    if (id.startsWith('ADM')) target = 'admin';
    else if (id === 'STF-101') target = 'classTeacher';
    else if (id.startsWith('STF')) target = 'teacher';
    else if (id.startsWith('FAM')) target = 'family';

    if (!target) {
      notify('Enter an official ID issued by the school office (ADM-001, STF-101, STF-102, or FAM-101).', 'warn');
      return;
    }

    setDemoMode(true);
    setPersona(target);
    notify(`Signed in as ${id}.`, 'ok');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true">
      <div
        className="w-full max-w-3xl rounded-[10px] border overflow-hidden shadow-2xl grid grid-cols-1 md:grid-cols-12"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        {/* Left: Campus photo + School identity */}
        <div className="md:col-span-5 relative min-h-[180px] flex flex-col justify-between p-6 text-white bg-[#17264D]">
          <img
            src="/src/assets/images/campus_architecture_hero_1798645272756.jpg"
            alt={`${data.settings.schoolName} campus`}
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
          <div className="relative z-10 flex items-center gap-3">
            <SchoolCrest
              src={data.settings.crestDataUrl}
              shortName={data.settings.shortName}
              color={data.settings.schoolColor}
              size={44}
            />
            <div>
              <p className="font-serif-school text-[18px] font-semibold leading-tight">
                {data.settings.schoolName}
              </p>
              <p className="text-[12px] text-white/80">Session {data.settings.session}</p>
            </div>
          </div>
          <div className="relative z-10 mt-8">
            <p className="font-serif-school text-[16px] italic leading-snug text-white/95">
              “{data.settings.motto}”
            </p>
            <p className="text-[12px] text-white/75 mt-2">{data.settings.address}</p>
          </div>
        </div>

        {/* Right: Login form (NO public sign-up!) */}
        <div className="md:col-span-7 p-6 sm:p-7">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-[22px] font-semibold" style={{ color: 'var(--ink)' }}>
                Official School Portal
              </h2>
              <p className="text-[13px] mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                Accounts are issued by the school administration only. There is no public registration.
              </p>
            </div>
            <button onClick={onClose} aria-label="Close" className="p-1 cursor-pointer" style={{ color: 'var(--ink-muted)' }}>
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            <div>
              <label className="block text-[13px] font-medium mb-1" style={{ color: 'var(--ink-muted)' }}>
                Login ID
              </label>
              <input
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                placeholder="ADM-001, STF-101, STF-102, or FAM-101"
                className="input-field w-full px-3"
                required
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium mb-1" style={{ color: 'var(--ink-muted)' }}>
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={demoMode ? 'Any password works in demo mode' : 'Enter issued password'}
                className="input-field w-full px-3"
              />
            </div>
            <button type="submit" className="btn-primary w-full px-4 text-[14px] cursor-pointer">
              Sign in
            </button>
          </form>

          <div className="mt-4 pt-4 border-t space-y-3" style={{ borderColor: 'var(--border)' }}>
            <button
              onClick={async () => {
                await signInWithGoogle();
                onClose();
              }}
              className="btn-secondary w-full px-4 text-[13px] cursor-pointer"
            >
              Sign in with Google (Administrator)
            </button>
            <div className="text-[12px] space-y-1" style={{ color: 'var(--ink-muted)' }}>
              <p className="font-semibold" style={{ color: 'var(--ink)' }}>Demo credentials</p>
              <p className="tabular-nums">Admin: ADM-001 · Class teacher: STF-101 · Teacher: STF-102 · Family: FAM-101 (PIN 1234)</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
