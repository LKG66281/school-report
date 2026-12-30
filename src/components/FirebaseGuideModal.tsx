import React from 'react';
import { Database, LogOut, RefreshCw, X } from 'lucide-react';
import { useCampus } from '../context/CampusContext';

interface Props {
  open: boolean;
  onClose: () => void;
}

export const FirebaseGuideModal: React.FC<Props> = ({ open, onClose }) => {
  const {
    demoMode,
    setDemoMode,
    firebaseStatus,
    firebaseUser,
    signInWithGoogle,
    signOutFirebase,
    seedStarterFirestore,
    resetDemoData,
  } = useCampus();

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4" role="dialog" aria-modal="true">
      <div
        className="w-full max-w-lg rounded-[10px] border p-6 shadow-xl space-y-4"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5" style={{ color: 'var(--school-color)' }} />
            <h2 className="text-[18px] font-semibold" style={{ color: 'var(--ink)' }}>
              Data mode and Firebase setup
            </h2>
          </div>
          <button onClick={onClose} aria-label="Close" className="p-1 cursor-pointer" style={{ color: 'var(--ink-muted)' }}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 rounded-[8px] border space-y-2 text-[13px]" style={{ backgroundColor: 'var(--surface-subtle)', borderColor: 'var(--border)' }}>
          <div className="flex items-center justify-between gap-3">
            <span className="font-semibold" style={{ color: 'var(--ink)' }}>Demo mode</span>
            <button
              onClick={() => setDemoMode(!demoMode)}
              className="btn-secondary px-3 min-h-[34px] text-[13px] cursor-pointer"
            >
              {demoMode ? 'On (local only)' : 'Off (live Firebase)'}
            </button>
          </div>
          <p style={{ color: 'var(--ink-muted)' }}>
            Demo mode never writes to your live Firestore database. When turned off, changes require an authenticated live Firebase session.
          </p>
        </div>

        <div className="text-[13px] space-y-1.5" style={{ color: 'var(--ink-muted)' }}>
          <p>
            Connection: <strong style={{ color: 'var(--ink)' }}>{firebaseStatus}</strong>
          </p>
          <p>
            Signed in account:{' '}
            <strong style={{ color: 'var(--ink)' }}>
              {firebaseUser ? firebaseUser.email : 'Not signed in with Google'}
            </strong>
          </p>
          <p>
            Manual ID/password logins for Staff and Families require enabling <strong>Email/Password</strong> inside Firebase Console → Authentication → Sign-in method.
          </p>
          <p>
            On the $0 free plan, alerts appear inside the app only (closed-app push requires Blaze Cloud Functions).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2">
          {firebaseUser ? (
            <>
              <button onClick={seedStarterFirestore} className="btn-primary px-4 text-[13px] cursor-pointer">
                Save starter settings to Firestore
              </button>
              <button onClick={signOutFirebase} className="btn-secondary inline-flex items-center gap-1.5 px-4 text-[13px] cursor-pointer">
                <LogOut className="w-4 h-4" />
                Sign out
              </button>
            </>
          ) : (
            <button onClick={signInWithGoogle} className="btn-primary px-4 text-[13px] cursor-pointer">
              Sign in with Google
            </button>
          )}
          <button
            onClick={() => {
              resetDemoData();
              onClose();
            }}
            className="btn-secondary inline-flex items-center gap-1.5 px-4 text-[13px] cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Reset demo data
          </button>
        </div>
      </div>
    </div>
  );
};
