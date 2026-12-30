import React, { useMemo, useState } from 'react';
import { Eye, Plus, Send, X } from 'lucide-react';
import { useCampus } from '../context/CampusContext';
import type { LoginRole } from '../types/campus';
import { BLUEPRINT_LIMITS } from '../types/campus';
import { PinDialog } from './ui/PinDialog';

interface Props {
  role: LoginRole;
  studentIdForFamily?: string;
}

export const MessagingCenter: React.FC<Props> = ({ role, studentIdForFamily }) => {
  const {
    data,
    demoMode,
    currentStaff,
    currentFamily,
    sendThreadMessage,
    startFamilyTeacherThread,
    startStaffThread,
  } = useCampus();

  const [selectedId, setSelectedId] = useState('');
  const [draft, setDraft] = useState('');
  const [adminTeacherFilter, setAdminTeacherFilter] = useState('all');
  const [adminClassFilter, setAdminClassFilter] = useState('all');
  const [adminDateFilter, setAdminDateFilter] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [newTeacherUid, setNewTeacherUid] = useState('');
  const [newSubject, setNewSubject] = useState('');
  const [newText, setNewText] = useState('');
  const [pendingPinAction, setPendingPinAction] = useState<(() => void) | null>(null);
  const [pinLabel, setPinLabel] = useState('send a message');

  const threads = useMemo(() => {
    let list = [...data.threads];
    if (role === 'admin') {
      if (adminTeacherFilter !== 'all') {
        list = list.filter((t) => t.teacherUid === adminTeacherFilter || t.otherTeacherUid === adminTeacherFilter);
      }
      if (adminClassFilter !== 'all') {
        list = list.filter((t) => t.classId === adminClassFilter);
      }
      if (adminDateFilter) {
        list = list.filter((t) => t.lastMessageAt.slice(0, 10) === adminDateFilter);
      }
    } else if (role === 'family') {
      list = list.filter((t) => t.familyUid === currentFamily.uid && (!studentIdForFamily || t.studentId === studentIdForFamily));
    } else {
      list = list.filter((t) => t.participants.includes(currentStaff.uid));
    }
    return list.sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
  }, [data.threads, role, adminTeacherFilter, adminClassFilter, adminDateFilter, currentFamily.uid, studentIdForFamily, currentStaff.uid]);

  const activeThread = threads.find((t) => t.threadId === selectedId) ?? threads[0] ?? null;

  // Recipients strictly scoped per Section 8:
  // Families see ONLY teachers who teach the selected child (no search box, no student directory!)
  const familyChildTeachers = useMemo(() => {
    if (role !== 'family' || !studentIdForFamily) return [];
    const stu = data.students.find((s) => s.studentId === studentIdForFamily);
    const cls = data.classes.find((c) => c.classId === stu?.classId);
    if (!cls) return [];
    const uids = new Set(Object.values(cls.subjectTeachers));
    uids.add(cls.classTeacherUid);
    return data.staff
      .filter((t) => t.active && uids.has(t.uid))
      .map((t) => {
        const subjectsTaught = Object.entries(cls.subjectTeachers)
          .filter(([, uid]) => uid === t.uid)
          .map(([subj]) => subj);
        return { ...t, subjectsLabel: subjectsTaught.join(', ') || 'Class teacher' };
      });
  }, [role, studentIdForFamily, data.students, data.classes, data.staff]);

  const staffPeers = useMemo(
    () => data.staff.filter((t) => t.active && t.uid !== currentStaff.uid),
    [data.staff, currentStaff.uid]
  );

  const performSend = () => {
    if (!activeThread || !draft.trim() || role === 'admin') return;
    if (role === 'family') {
      sendThreadMessage(activeThread.threadId, draft, 'family', currentFamily.uid, currentFamily.name);
    } else {
      sendThreadMessage(activeThread.threadId, draft, 'staff', currentStaff.uid, currentStaff.name);
    }
    setDraft('');
  };

  const handleSendSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    if (role === 'family') {
      setPinLabel('send a message to this teacher');
      setPendingPinAction(() => performSend);
    } else {
      performSend();
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTeacherUid || !newSubject.trim() || !newText.trim()) return;
    const run = () => {
      const id =
        role === 'family' && studentIdForFamily
          ? startFamilyTeacherThread(studentIdForFamily, newTeacherUid, newSubject, newText)
          : startStaffThread(currentStaff.uid, newTeacherUid, newSubject, newText);
      setSelectedId(id);
      setNewSubject('');
      setNewText('');
      setShowNew(false);
    };
    if (role === 'family') {
      setPinLabel('start a message with this teacher');
      setPendingPinAction(() => run);
    } else {
      run();
    }
  };

  return (
    <div className="space-y-4">
      {/* Banner */}
      <div
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-[10px] border text-[13px]"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--ink)' }}
      >
        <div className="flex items-center gap-2">
          {role === 'admin' && <Eye className="w-4 h-4 shrink-0" style={{ color: 'var(--school-color)' }} />}
          <span>
            {role === 'admin'
              ? 'Viewing as admin — read-only record of all school conversations. Replies are disabled.'
              : 'Messages are visible to the school administration and cannot be edited or deleted.'}
          </span>
        </div>

        {role !== 'admin' && (
          <button
            onClick={() => {
              const first = role === 'family' ? familyChildTeachers[0]?.uid : staffPeers[0]?.uid;
              setNewTeacherUid(first ?? '');
              setShowNew(true);
            }}
            className="btn-primary inline-flex items-center justify-center gap-1.5 px-3.5 text-[13px] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New message
          </button>
        )}
      </div>

      {/* Admin Filters */}
      {role === 'admin' && (
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={adminTeacherFilter}
            onChange={(e) => setAdminTeacherFilter(e.target.value)}
            aria-label="Filter by teacher"
            className="input-field px-3"
          >
            <option value="all">All teachers</option>
            {data.staff.map((t) => (
              <option key={t.uid} value={t.uid}>
                {t.name}
              </option>
            ))}
          </select>
          <select
            value={adminClassFilter}
            onChange={(e) => setAdminClassFilter(e.target.value)}
            aria-label="Filter by class"
            className="input-field px-3"
          >
            <option value="all">All classes</option>
            {data.classes.map((c) => (
              <option key={c.classId} value={c.classId}>
                Class {c.classId}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={adminDateFilter}
            onChange={(e) => setAdminDateFilter(e.target.value)}
            aria-label="Filter by date"
            className="input-field px-3"
          />
          {adminDateFilter && (
            <button onClick={() => setAdminDateFilter('')} className="btn-secondary px-3 text-[13px] cursor-pointer">
              Clear date
            </button>
          )}
        </div>
      )}

      {/* Family teacher shortcut list (no search box!) */}
      {role === 'family' && familyChildTeachers.length > 0 && (
        <div className="panel p-4">
          <p className="text-[13px] font-semibold mb-2.5" style={{ color: 'var(--ink)' }}>
            Your child’s teachers
          </p>
          <div className="flex flex-wrap gap-2">
            {familyChildTeachers.map((t) => (
              <button
                key={t.uid}
                onClick={() => {
                  setNewTeacherUid(t.uid);
                  setShowNew(true);
                }}
                className="btn-secondary px-3 text-[13px] cursor-pointer"
              >
                {t.name} · {t.subjectsLabel}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Split Panel */}
      <div className="panel grid grid-cols-1 lg:grid-cols-12 overflow-hidden min-h-[440px]">
        <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r divide-y max-h-[240px] lg:max-h-[540px] overflow-y-auto" style={{ borderColor: 'var(--border)' }}>
          {threads.length === 0 ? (
            <p className="p-5 text-[13px]" style={{ color: 'var(--ink-muted)' }}>
              No conversations yet. {role !== 'admin' ? 'Use "New message" to start one.' : 'Try clearing a filter.'}
            </p>
          ) : (
            threads.map((t) => {
              const active = activeThread?.threadId === t.threadId;
              return (
                <button
                  key={t.threadId}
                  onClick={() => setSelectedId(t.threadId)}
                  className="w-full text-left p-4 transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--surface-subtle)' : 'transparent',
                    borderBottomColor: 'var(--border)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 text-[12px]" style={{ color: 'var(--ink-muted)' }}>
                    <span>{t.kind === 'family-teacher' ? `Family · Class ${t.classId ?? '—'}` : 'Staff'}</span>
                    <span className="tabular-nums">{t.lastMessageAt.slice(0, 10)}</span>
                  </div>
                  <p className="text-[14px] font-semibold mt-0.5 truncate" style={{ color: 'var(--ink)' }}>
                    {t.subject}
                  </p>
                  <p className="text-[12px] truncate mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                    {t.participantNames.join(' · ')}
                  </p>
                </button>
              );
            })
          )}
        </div>

        <div className="lg:col-span-8 flex flex-col">
          {!activeThread ? (
            <div className="flex-1 flex items-center justify-center p-6 text-[13px]" style={{ color: 'var(--ink-muted)' }}>
              Select a conversation to read messages.
            </div>
          ) : (
            <>
              <div className="px-5 py-3.5 border-b" style={{ borderColor: 'var(--border)' }}>
                <h4 className="text-[15px] font-semibold" style={{ color: 'var(--ink)' }}>
                  {activeThread.subject}
                </h4>
                <p className="text-[12px]" style={{ color: 'var(--ink-muted)' }}>
                  {activeThread.participantNames.join(' · ')}
                  {activeThread.readOnly ? ' · Read-only (archived teacher assignment)' : ''}
                </p>
              </div>

              <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[360px]">
                {activeThread.messages.map((m) => {
                  const mine =
                    (role === 'family' && m.senderUid === currentFamily.uid) ||
                    (role === 'staff' && m.senderUid === currentStaff.uid);
                  return (
                    <div key={m.messageId} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                      <span className="text-[12px] mb-1 tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                        {m.senderName} · {new Date(m.sentAt).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}
                      </span>
                      <div
                        className="max-w-[85%] px-4 py-2.5 rounded-[8px] text-[14px] leading-relaxed border"
                        style={
                          mine
                            ? { backgroundColor: 'var(--school-color)', color: 'var(--school-color-fg)', borderColor: 'transparent' }
                            : { backgroundColor: 'var(--surface-subtle)', color: 'var(--ink)', borderColor: 'var(--border)' }
                        }
                      >
                        {m.text}
                      </div>
                    </div>
                  );
                })}
              </div>

              {role === 'admin' || activeThread.readOnly ? (
                <div className="px-5 py-3 border-t text-[12px]" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-subtle)', color: 'var(--ink-muted)' }}>
                  {role === 'admin' ? 'Viewing as admin — reply box disabled.' : 'This conversation is read-only.'}
                </div>
              ) : (
                <form onSubmit={handleSendSubmit} className="p-3 border-t flex items-center gap-2" style={{ borderColor: 'var(--border)' }}>
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    maxLength={BLUEPRINT_LIMITS.MAX_MESSAGE_LENGTH}
                    placeholder={role === 'family' ? 'Write a message (PIN required to send)...' : 'Write a message...'}
                    className="input-field flex-1 px-3"
                  />
                  <button type="submit" disabled={!draft.trim()} className="btn-primary inline-flex items-center gap-1.5 px-4 text-[13px] cursor-pointer">
                    <Send className="w-4 h-4" />
                    <span className="hidden sm:inline">Send</span>
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </div>

      {/* New message dialog */}
      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-[10px] border p-6 shadow-xl" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[18px] font-semibold" style={{ color: 'var(--ink)' }}>
                New message
              </h3>
              <button onClick={() => setShowNew(false)} aria-label="Close" className="p-1 cursor-pointer" style={{ color: 'var(--ink-muted)' }}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateSubmit} className="space-y-3.5">
              <div>
                <label className="block text-[13px] font-medium mb-1" style={{ color: 'var(--ink-muted)' }}>
                  {role === 'family' ? 'Select your child’s teacher' : 'Select staff colleague'}
                </label>
                <select
                  value={newTeacherUid}
                  onChange={(e) => setNewTeacherUid(e.target.value)}
                  className="input-field w-full px-3"
                >
                  {role === 'family'
                    ? familyChildTeachers.map((t) => (
                        <option key={t.uid} value={t.uid}>
                          {t.name} — {t.subjectsLabel}
                        </option>
                      ))
                    : staffPeers.map((t) => (
                        <option key={t.uid} value={t.uid}>
                          {t.name} — {t.department}
                        </option>
                      ))}
                </select>
              </div>
              <div>
                <label className="block text-[13px] font-medium mb-1" style={{ color: 'var(--ink-muted)' }}>
                  Subject
                </label>
                <input
                  required
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  placeholder="e.g., Homework query"
                  className="input-field w-full px-3"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium mb-1" style={{ color: 'var(--ink-muted)' }}>
                  Message
                </label>
                <textarea
                  required
                  rows={3}
                  value={newText}
                  onChange={(e) => setNewText(e.target.value)}
                  placeholder="Write your message..."
                  className="input-field w-full p-3"
                />
              </div>
              <p className="text-[12px]" style={{ color: 'var(--ink-muted)' }}>
                Messages are visible to the school administration.
              </p>
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setShowNew(false)} className="btn-secondary px-4 text-[13px] cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="btn-primary px-4 text-[13px] cursor-pointer">
                  {role === 'family' ? 'Continue (PIN)' : 'Send message'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <PinDialog
        open={Boolean(pendingPinAction)}
        actionLabel={pinLabel}
        expectedPin={currentFamily.pin}
        isDemoMode={demoMode}
        onCancel={() => setPendingPinAction(null)}
        onSuccess={() => {
          const fn = pendingPinAction;
          setPendingPinAction(null);
          fn?.();
        }}
      />
    </div>
  );
};
