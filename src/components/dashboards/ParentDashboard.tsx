import React, { useMemo, useState } from 'react';
import { Check, MessageSquare, Users, X } from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import { TODAY_ISO } from '../../types/campus';
import type { ReportCardDoc } from '../../types/campus';
import { IdentityBlock } from '../ui/IdentityBlock';
import { RegisterStrip } from '../ui/RegisterStrip';
import { PinDialog } from '../ui/PinDialog';
import { ReportCardView } from '../ReportCardView';
import { PerformanceChart } from '../PerformanceChart';
import { MessagingCenter } from '../MessagingCenter';

export type FamilyTab = 'home' | 'attendance' | 'progress' | 'reports' | 'messages';

interface Props {
  activeTab: FamilyTab;
  setActiveTab: (tab: FamilyTab) => void;
}

export const ParentDashboard: React.FC<Props> = ({ activeTab, setActiveTab }) => {
  const {
    data,
    demoMode,
    currentFamily,
    submitAbsenceReason,
    acknowledgeReportCard,
    getStudentAttendancePct,
    getStudentRegisterStrip,
    getTodayStudentStatus,
  } = useCampus();

  const children = useMemo(
    () => data.students.filter((s) => currentFamily.studentIds.includes(s.studentId)),
    [data.students, currentFamily.studentIds]
  );
  const [selectedChildId, setSelectedChildId] = useState<string>(children[0]?.studentId ?? '');
  const activeChild = children.find((c) => c.studentId === selectedChildId) ?? children[0];

  const [viewingCard, setViewingCard] = useState<ReportCardDoc | null>(null);
  const [reasonModalDate, setReasonModalDate] = useState<string | null>(null);
  const [reasonText, setReasonText] = useState('');

  const [pinState, setPinState] = useState<{ open: boolean; label: string; action: (() => void) | null }>({
    open: false,
    label: '',
    action: null,
  });

  if (!activeChild) {
    return (
      <div className="panel p-6 text-[14px]" style={{ color: 'var(--ink-muted)' }}>
        No student profiles are linked to this family account yet. Contact the school office for assistance.
      </div>
    );
  }

  const classTeacher = data.staff.find((t) => t.uid === activeChild.classTeacherUid);
  const todayStatus = getTodayStudentStatus(activeChild.studentId);
  const attendancePct = getStudentAttendancePct(activeChild.studentId);
  const registerDays = getStudentRegisterStrip(activeChild.studentId, 16);

  const publishedCards = data.reportCards
    .filter((rc) => rc.studentId === activeChild.studentId && rc.published)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const latestCard = publishedCards[0] ?? null;

  const childNotices = data.notices.filter(
    (n) => n.audience === 'all' || (n.audience === 'classes' && n.targetClasses.includes(activeChild.classId))
  );

  // December 2026 calendar grid for Attendance tab
  const decRecords = data.attendance.filter(
    (a) => a.studentId === activeChild.studentId && a.date.startsWith('2026-12-')
  );
  const decAbsences = data.attendance
    .filter((a) => a.studentId === activeChild.studentId && a.status === 'A')
    .sort((a, b) => b.date.localeCompare(a.date));

  const requestPin = (label: string, action: () => void) => {
    setPinState({ open: true, label, action });
  };

  const openReasonModal = (date: string) => {
    setReasonText('');
    setReasonModalDate(date);
  };

  // Status banner copy strictly per Section 6.5 (never show absent when unmarked!)
  const renderStatusBanner = () => {
    const firstName = activeChild.name.split(' ')[0];
    if (todayStatus.state === 'holiday') {
      return (
        <div className="panel p-4 border-l-4" style={{ borderLeftColor: 'var(--holiday)' }}>
          <p className="text-[15px] font-semibold" style={{ color: 'var(--ink)' }}>
            School is closed today.
          </p>
        </div>
      );
    }
    if (todayStatus.state === 'unmarked') {
      return (
        <div className="panel p-4 border-l-4" style={{ borderLeftColor: 'var(--border)' }}>
          <p className="text-[15px] font-semibold" style={{ color: 'var(--ink)' }}>
            Attendance has not been marked yet.
          </p>
          <p className="text-[13px] mt-0.5" style={{ color: 'var(--ink-muted)' }}>
            Today’s register for Class {activeChild.classId} has not been saved yet.
          </p>
        </div>
      );
    }
    if (todayStatus.state === 'present') {
      return (
        <div className="panel p-4 border-l-4" style={{ borderLeftColor: 'var(--present)' }}>
          <p className="text-[15px] font-semibold" style={{ color: 'var(--present)' }}>
            {firstName} reached school safely.
          </p>
          <p className="text-[13px] mt-0.5 tabular-nums" style={{ color: 'var(--ink-muted)' }}>
            Marked present at {todayStatus.time ?? '8:12 AM'}.
          </p>
        </div>
      );
    }
    if (todayStatus.state === 'late') {
      return (
        <div className="panel p-4 border-l-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3" style={{ borderLeftColor: 'var(--late)' }}>
          <div>
            <p className="text-[15px] font-semibold" style={{ color: 'var(--late)' }}>
              {firstName} arrived late, at {todayStatus.time ?? '8:47 AM'}.
            </p>
            {todayStatus.reason && (
              <p className="text-[13px] mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                Note shared: {todayStatus.reason}
              </p>
            )}
          </div>
          {!todayStatus.reason && (
            <button onClick={() => openReasonModal(TODAY_ISO)} className="btn-secondary px-4 text-[13px] shrink-0 cursor-pointer">
              Add a note (PIN)
            </button>
          )}
        </div>
      );
    }
    // absent after cutoff
    return (
      <div className="panel p-4 border-l-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3" style={{ borderLeftColor: 'var(--absent)' }}>
        <div>
          <p className="text-[15px] font-semibold" style={{ color: 'var(--absent)' }}>
            {firstName} has not reached school today.
          </p>
          {todayStatus.reason ? (
            <p className="text-[13px] mt-0.5" style={{ color: 'var(--ink-muted)' }}>
              Reason submitted: {todayStatus.reason}
            </p>
          ) : (
            <p className="text-[13px] mt-0.5" style={{ color: 'var(--ink-muted)' }}>
              Please share a short reason for the class teacher.
            </p>
          )}
        </div>
        {!todayStatus.reason && (
          <button onClick={() => openReasonModal(TODAY_ISO)} className="btn-primary px-4 text-[13px] shrink-0 cursor-pointer">
            Give a reason (PIN)
          </button>
        )}
      </div>
    );
  };

  // Sibling Switcher Header
  const childHeader = (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <IdentityBlock
        name={activeChild.name}
        subtitle={`Class ${activeChild.classId}, Roll no. ${activeChild.rollNo}`}
        detail={`Admission no. ${activeChild.admissionNo}`}
        extra={classTeacher ? `Class teacher: ${classTeacher.name}` : undefined}
        size="lg"
      />
      {children.length > 1 && (
        <div className="flex items-center gap-2 shrink-0">
          <Users className="w-4 h-4" style={{ color: 'var(--ink-muted)' }} />
          <label htmlFor="child-switcher" className="text-[13px]" style={{ color: 'var(--ink-muted)' }}>
            Switch child
          </label>
          <select
            id="child-switcher"
            value={activeChild.studentId}
            onChange={(e) => {
              setSelectedChildId(e.target.value);
              setViewingCard(null);
            }}
            className="input-field px-3"
          >
            {children.map((c) => (
              <option key={c.studentId} value={c.studentId}>
                {c.name} ({c.classId})
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );

  // If viewing a specific report card inline
  if (viewingCard) {
    const liveCard = data.reportCards.find((rc) => rc.cardId === viewingCard.cardId) ?? viewingCard;
    return (
      <div className="space-y-4">
        <button
          onClick={() => setViewingCard(null)}
          className="btn-secondary inline-flex items-center gap-1.5 px-3 text-[13px] cursor-pointer no-print"
        >
          <X className="w-4 h-4" />
          Back to {activeTab === 'home' ? 'Home' : 'Report cards'}
        </button>
        <ReportCardView
          card={liveCard}
          onRequestSign={
            liveCard.parentSigned
              ? undefined
              : () =>
                  requestPin(`sign ${activeChild.name}’s ${liveCard.examName} report card`, () =>
                    acknowledgeReportCard(liveCard.cardId)
                  )
          }
        />
        <PinDialog
          open={pinState.open}
          actionLabel={pinState.label}
          expectedPin={currentFamily.pin}
          isDemoMode={demoMode}
          onCancel={() => setPinState({ open: false, label: '', action: null })}
          onSuccess={() => {
            const fn = pinState.action;
            setPinState({ open: false, label: '', action: null });
            fn?.();
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {activeTab !== 'messages' && childHeader}

      {activeTab === 'home' && (
        <>
          {renderStatusBanner()}

          {/* Register strip + attendance % */}
          <div className="panel p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-2">
              <p className="text-[13px] font-semibold" style={{ color: 'var(--ink)' }}>
                This month
              </p>
              <RegisterStrip days={registerDays} />
            </div>
            <div className="sm:text-right">
              <p className="text-[13px]" style={{ color: 'var(--ink-muted)' }}>Attendance</p>
              <p className="text-[28px] font-bold tabular-nums leading-tight" style={{ color: 'var(--ink)' }}>
                {attendancePct}%
              </p>
            </div>
          </div>

          {/* Latest published result */}
          <div className="panel p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            {latestCard ? (
              <>
                <div>
                  <p className="text-[13px]" style={{ color: 'var(--ink-muted)' }}>Latest result</p>
                  <p className="text-[18px] font-semibold mt-0.5 tabular-nums" style={{ color: 'var(--ink)' }}>
                    {latestCard.examName} · {latestCard.percentage.toFixed(1)}% · Grade {latestCard.grade}
                    {data.settings.showRank && latestCard.rank !== null
                      ? ` · Rank ${latestCard.rank} of ${latestCard.classSize}`
                      : ''}
                  </p>
                  <p className="text-[13px] mt-0.5" style={{ color: latestCard.parentSigned ? 'var(--present)' : 'var(--late)' }}>
                    {latestCard.parentSigned
                      ? `Signed by ${latestCard.parentSignedBy}`
                      : 'Parent acknowledgement pending'}
                  </p>
                </div>
                <button
                  onClick={() => setViewingCard(latestCard)}
                  className="btn-secondary px-4 text-[13px] whitespace-nowrap cursor-pointer"
                >
                  View report card
                </button>
              </>
            ) : (
              <p className="text-[14px]" style={{ color: 'var(--ink-muted)' }}>
                No report cards have been published for {activeChild.name} yet.
              </p>
            )}
          </div>

          <PerformanceChart studentId={activeChild.studentId} compact />

          {/* Notices & Class teacher contact */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 panel p-5">
              <h3 className="text-[18px] font-semibold mb-3" style={{ color: 'var(--ink)' }}>
                Notices
              </h3>
              {childNotices.length === 0 ? (
                <p className="text-[13px]" style={{ color: 'var(--ink-muted)' }}>
                  No active notices for Class {activeChild.classId}.
                </p>
              ) : (
                <ul className="divide-y" style={{ borderColor: 'var(--border)' }}>
                  {childNotices.slice(0, 3).map((n) => (
                    <li key={n.noticeId} className="py-2.5">
                      <p className="text-[14px] font-semibold" style={{ color: 'var(--ink)' }}>
                        {n.title}
                      </p>
                      <p className="text-[13px] mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                        {n.body}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="lg:col-span-4 panel p-5 flex flex-col justify-between gap-4">
              <div>
                <p className="text-[13px]" style={{ color: 'var(--ink-muted)' }}>Class teacher</p>
                <p className="text-[18px] font-semibold mt-0.5" style={{ color: 'var(--ink)' }}>
                  {classTeacher?.name ?? 'Assigned teacher'}
                </p>
                <p className="text-[13px]" style={{ color: 'var(--ink-muted)' }}>
                  Class {activeChild.classId}
                </p>
              </div>
              <button
                onClick={() => setActiveTab('messages')}
                className="btn-primary inline-flex items-center justify-center gap-2 px-4 text-[13px] cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" />
                Message
              </button>
            </div>
          </div>
        </>
      )}

      {activeTab === 'attendance' && (
        <div className="space-y-4">
          <div className="panel p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
              <h3 className="text-[18px] font-semibold" style={{ color: 'var(--ink)' }}>
                December 2026
              </h3>
              <p className="text-[14px] font-semibold tabular-nums" style={{ color: 'var(--ink)' }}>
                Session attendance: {attendancePct}%
              </p>
            </div>
            <div className="grid grid-cols-7 gap-2 text-center text-[12px] mb-2" style={{ color: 'var(--ink-muted)' }}>
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-2">
              {/* Dec 1, 2026 is Tuesday (index 2) */}
              <div />
              <div />
              {Array.from({ length: 31 }, (_, i) => {
                const dayNum = i + 1;
                const iso = `2026-12-${String(dayNum).padStart(2, '0')}`;
                const rec = decRecords.find((r) => r.date === iso);
                const isHol = data.settings.holidays.includes(iso);
                const label = isHol ? 'H' : rec?.status ?? '–';
                const color =
                  label === 'P'
                    ? 'var(--present)'
                    : label === 'A'
                      ? 'var(--absent)'
                      : label === 'L'
                        ? 'var(--late)'
                        : 'var(--ink-muted)';
                return (
                  <div
                    key={iso}
                    className="aspect-square rounded-[6px] border flex flex-col items-center justify-center text-[12px] tabular-nums"
                    style={{
                      borderColor: iso === TODAY_ISO ? 'var(--school-color)' : 'var(--border)',
                      backgroundColor: label === '–' ? 'var(--surface-subtle)' : 'var(--surface)',
                    }}
                  >
                    <span style={{ color: 'var(--ink-muted)' }}>{dayNum}</span>
                    <span className="font-bold" style={{ color }}>
                      {label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="panel p-5">
            <h3 className="text-[18px] font-semibold mb-3" style={{ color: 'var(--ink)' }}>
              Absences and reasons given
            </h3>
            {decAbsences.length === 0 ? (
              <p className="text-[13px]" style={{ color: 'var(--ink-muted)' }}>
                No absences recorded this session.
              </p>
            ) : (
              <ul className="divide-y" style={{ borderColor: 'var(--border)' }}>
                {decAbsences.map((ab) => (
                  <li key={ab.recordId} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[14px]">
                    <div>
                      <span className="font-semibold tabular-nums" style={{ color: 'var(--ink)' }}>
                        {ab.date}
                      </span>
                      <p className="text-[13px] mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                        {ab.parentReason ?? 'No reason submitted yet.'}
                      </p>
                    </div>
                    {!ab.parentReason && (
                      <button
                        onClick={() => openReasonModal(ab.date)}
                        className="btn-secondary px-3 text-[13px] shrink-0 cursor-pointer"
                      >
                        Give a reason (PIN)
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {activeTab === 'progress' && <PerformanceChart studentId={activeChild.studentId} />}

      {activeTab === 'reports' && (
        <div className="panel divide-y" style={{ borderColor: 'var(--border)' }}>
          {publishedCards.length === 0 ? (
            <p className="p-6 text-[14px]" style={{ color: 'var(--ink-muted)' }}>
              No report cards have been published for {activeChild.name} yet.
            </p>
          ) : (
            publishedCards.map((card) => (
              <div key={card.cardId} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-[18px] font-semibold" style={{ color: 'var(--ink)' }}>
                    {card.examName} ({card.session})
                  </h3>
                  <p className="text-[13px] tabular-nums mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                    {card.percentage.toFixed(1)}% · Grade {card.grade}
                    {data.settings.showRank && card.rank !== null ? ` · Rank ${card.rank} of ${card.classSize}` : ''}
                  </p>
                  <p className="text-[13px] mt-1" style={{ color: card.parentSigned ? 'var(--present)' : 'var(--late)' }}>
                    {card.parentSigned
                      ? `Acknowledged and signed by ${card.parentSignedBy} on ${card.parentSignedAt ? new Date(card.parentSignedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : ''}`
                      : 'Awaiting parent acknowledgement'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => setViewingCard(card)}
                    className="btn-secondary px-4 text-[13px] cursor-pointer"
                  >
                    View / Download PDF
                  </button>
                  {!card.parentSigned && (
                    <button
                      onClick={() =>
                        requestPin(`sign ${activeChild.name}’s ${card.examName} report card`, () =>
                          acknowledgeReportCard(card.cardId)
                        )
                      }
                      className="btn-primary inline-flex items-center gap-1.5 px-4 text-[13px] cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      Acknowledge and sign (PIN)
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'messages' && (
        <div className="space-y-4">
          {children.length > 1 && (
            <div className="flex items-center gap-2">
              <span className="text-[13px]" style={{ color: 'var(--ink-muted)' }}>Showing teachers for:</span>
              <select
                value={activeChild.studentId}
                onChange={(e) => setSelectedChildId(e.target.value)}
                className="input-field px-3"
              >
                {children.map((c) => (
                  <option key={c.studentId} value={c.studentId}>
                    {c.name} ({c.classId})
                  </option>
                ))}
              </select>
            </div>
          )}
          <MessagingCenter role="family" studentIdForFamily={activeChild.studentId} />
        </div>
      )}

      {/* Absence / Late Reason Modal */}
      {reasonModalDate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-[10px] border p-6 shadow-xl" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[18px] font-semibold" style={{ color: 'var(--ink)' }}>
                Submit reason for {reasonModalDate}
              </h3>
              <button onClick={() => setReasonModalDate(null)} aria-label="Close" className="p-1 cursor-pointer" style={{ color: 'var(--ink-muted)' }}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[13px] mb-3" style={{ color: 'var(--ink-muted)' }}>
              Your note will be shared with {classTeacher?.name ?? 'the class teacher'} and the school office.
            </p>
            <textarea
              rows={3}
              value={reasonText}
              onChange={(e) => setReasonText(e.target.value)}
              placeholder="e.g., Mild fever, staying home to rest."
              className="input-field w-full p-3"
            />
            <div className="flex justify-end gap-2 mt-4">
              <button onClick={() => setReasonModalDate(null)} className="btn-secondary px-4 text-[13px] cursor-pointer">
                Cancel
              </button>
              <button
                disabled={!reasonText.trim()}
                onClick={() => {
                  const dt = reasonModalDate;
                  const txt = reasonText;
                  setReasonModalDate(null);
                  requestPin(`submit an absence reason for ${activeChild.name}`, () =>
                    submitAbsenceReason(activeChild.studentId, dt, txt)
                  );
                }}
                className="btn-primary px-4 text-[13px] cursor-pointer"
              >
                Continue (PIN)
              </button>
            </div>
          </div>
        </div>
      )}

      <PinDialog
        open={pinState.open}
        actionLabel={pinState.label}
        expectedPin={currentFamily.pin}
        isDemoMode={demoMode}
        onCancel={() => setPinState({ open: false, label: '', action: null })}
        onSuccess={() => {
          const fn = pinState.action;
          setPinState({ open: false, label: '', action: null });
          fn?.();
        }}
      />
    </div>
  );
};
