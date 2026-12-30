import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import { PERIOD_TIMES, TODAY_ISO, TODAY_LABEL } from '../../types/campus';
import type { StaffMember, StaffPresenceStatus } from '../../types/campus';

interface Props {
  onNavigate: (tab: 'students' | 'staff' | 'classes' | 'exams' | 'messages' | 'notices' | 'settings') => void;
}

export const AdminToday: React.FC<Props> = ({ onNavigate }) => {
  const { data, setStaffAttendance, assignSubstitute, remindClassTeacher } = useCampus();
  const [staffFilter, setStaffFilter] = useState<'all' | StaffPresenceStatus>('all');
  const [markingStaff, setMarkingStaff] = useState(false);
  const [subDrawerTeacher, setSubDrawerTeacher] = useState<StaffMember | null>(null);
  const [subError, setSubError] = useState('');

  const activeStaff = data.staff.filter((s) => s.active);
  const counts = useMemo(() => {
    return {
      present: activeStaff.filter((s) => s.todayStatus === 'present').length,
      absent: activeStaff.filter((s) => s.todayStatus === 'absent').length,
      leave: activeStaff.filter((s) => s.todayStatus === 'leave').length,
      unmarked: activeStaff.filter((s) => s.todayStatus === 'unmarked').length,
    };
  }, [activeStaff]);

  const filteredStaff = useMemo(() => {
    if (staffFilter === 'all') {
      // Surface exceptions first on the register
      return [...activeStaff].sort((a, b) => {
        const rank = { absent: 0, leave: 1, unmarked: 2, present: 3 };
        return rank[a.todayStatus] - rank[b.todayStatus];
      });
    }
    return activeStaff.filter((s) => s.todayStatus === staffFilter);
  }, [activeStaff, staffFilter]);

  const classesMarked = data.classSummaries.filter((cs) => cs.date === TODAY_ISO).length;
  const pendingLeaves = data.leaves.filter((l) => l.status === 'pending').length;
  const pendingUnlocks = data.unlockRequests.filter((u) => u.status === 'pending').length;
  const parentReasonsToday = data.attendance.filter((a) => a.date === TODAY_ISO && a.parentReason).length;
  const pendingReportCards = data.classes.filter((cls) => {
    const scheme = data.examSchemes.find((sc) => sc.schemeId === cls.schemeId);
    const nonBoard = scheme?.exams.find((e) => !e.isBoard && e.examId !== 'ann' && e.examId !== 'hy');
    return nonBoard && !data.reportCards.some((rc) => rc.classId === cls.classId && rc.examId === nonBoard.examId && rc.published);
  }).length;

  // Slots taught by the absent/leave teacher on Wednesday (today)
  const affectedSlots = useMemo(() => {
    if (!subDrawerTeacher) return [];
    return data.timetable
      .filter((s) => s.day === 'Wed' && s.teacherUid === subDrawerTeacher.uid)
      .sort((a, b) => a.period - b.period);
  }, [subDrawerTeacher, data.timetable]);

  // Only teachers who are PRESENT and FREE during the given period (not in timetable & not already subbing!)
  const getFreeTeachersForPeriod = (period: number) => {
    return activeStaff
      .filter((t) => {
        if (t.todayStatus !== 'present') return false;
        const busyInTimetable = data.timetable.some(
          (slot) => slot.day === 'Wed' && slot.period === period && slot.teacherUid === t.uid
        );
        const busySubbing = data.substitutions.some(
          (sub) => sub.date === TODAY_ISO && sub.period === period && sub.substituteTeacherUid === t.uid
        );
        return !busyInTimetable && !busySubbing;
      })
      .sort((a, b) => a.subsThisWeek - b.subsThisWeek);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-serif-school font-semibold leading-tight" style={{ color: 'var(--ink)' }}>
          Today
        </h1>
        <p className="text-[14px] mt-0.5" style={{ color: 'var(--ink-muted)' }}>
          {TODAY_LABEL} · Session {data.settings.session}
        </p>
      </div>

      {/* 1. STAFF TODAY — always first block */}
      <section className="panel overflow-hidden">
        <div className="p-5 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3" style={{ borderColor: 'var(--border)' }}>
          <div>
            <h2 className="text-[18px] font-semibold" style={{ color: 'var(--ink)' }}>
              Staff today
            </h2>
            <p className="text-[13px] mt-0.5 tabular-nums" style={{ color: 'var(--ink-muted)' }}>
              <button onClick={() => setStaffFilter('present')} className="hover:underline cursor-pointer" style={{ color: 'var(--present)' }}>
                {counts.present} present
              </button>
              {' · '}
              <button onClick={() => setStaffFilter('absent')} className="hover:underline cursor-pointer" style={{ color: 'var(--absent)' }}>
                {counts.absent} absent
              </button>
              {' · '}
              <button onClick={() => setStaffFilter('leave')} className="hover:underline cursor-pointer" style={{ color: 'var(--late)' }}>
                {counts.leave} on leave
              </button>
              {' · '}
              <button onClick={() => setStaffFilter('unmarked')} className="hover:underline cursor-pointer">
                {counts.unmarked} not marked
              </button>
            </p>
          </div>

          <button
            onClick={() => setMarkingStaff((v) => !v)}
            className={markingStaff ? 'btn-primary px-3.5 text-[13px] cursor-pointer' : 'btn-secondary px-3.5 text-[13px] cursor-pointer'}
          >
            {markingStaff ? 'Done marking' : 'Mark staff attendance'}
          </button>
        </div>

        {/* Filter bar */}
        <div className="px-5 py-2.5 border-b flex flex-wrap items-center gap-1.5" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-subtle)' }}>
          {([
            { id: 'all', label: `All (${activeStaff.length})` },
            { id: 'absent', label: `Absent (${counts.absent})` },
            { id: 'leave', label: `On leave (${counts.leave})` },
            { id: 'unmarked', label: `Not marked (${counts.unmarked})` },
            { id: 'present', label: `Present (${counts.present})` },
          ] as const).map((f) => (
            <button
              key={f.id}
              onClick={() => setStaffFilter(f.id)}
              className="px-3 py-1 rounded-[6px] text-[13px] font-medium cursor-pointer border"
              style={
                staffFilter === f.id
                  ? { backgroundColor: 'var(--surface)', color: 'var(--ink)', borderColor: 'var(--border)' }
                  : { backgroundColor: 'transparent', color: 'var(--ink-muted)', borderColor: 'transparent' }
              }
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[14px]">
            <thead>
              <tr className="border-b text-[13px]" style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}>
                <th className="py-2.5 px-5 text-left font-medium">Teacher</th>
                <th className="py-2.5 px-4 text-left font-medium">Status</th>
                <th className="py-2.5 px-4 text-left font-medium">Affected periods</th>
                <th className="py-2.5 px-5 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {filteredStaff.map((t) => {
                const slots = data.timetable.filter((s) => s.day === 'Wed' && s.teacherUid === t.uid);
                const coveredCount = data.substitutions.filter((sub) => sub.date === TODAY_ISO && sub.absentTeacherUid === t.uid).length;
                const needsSub = t.todayStatus === 'absent' || t.todayStatus === 'leave';

                return (
                  <tr key={t.uid} style={{ borderBottomColor: 'var(--border)' }}>
                    <td className="py-3 px-5">
                      <p className="font-semibold" style={{ color: 'var(--ink)' }}>{t.name}</p>
                      <p className="text-[12px]" style={{ color: 'var(--ink-muted)' }}>{t.department}</p>
                    </td>
                    <td className="py-3 px-4">
                      {markingStaff ? (
                        <div className="inline-flex gap-1">
                          {(['present', 'absent', 'leave'] as const).map((st) => (
                            <button
                              key={st}
                              onClick={() => setStaffAttendance(t.uid, st)}
                              className="px-2.5 py-1 rounded-[4px] border text-[12px] font-medium capitalize cursor-pointer"
                              style={
                                t.todayStatus === st
                                  ? st === 'present'
                                    ? { backgroundColor: 'var(--present-bg)', color: 'var(--present)', borderColor: 'var(--present)' }
                                    : st === 'absent'
                                      ? { backgroundColor: 'var(--absent-bg)', color: 'var(--absent)', borderColor: 'var(--absent)' }
                                      : { backgroundColor: 'var(--late-bg)', color: 'var(--late)', borderColor: 'var(--late)' }
                                  : { backgroundColor: 'transparent', color: 'var(--ink-muted)', borderColor: 'var(--border)' }
                              }
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <span
                          className="font-semibold capitalize text-[13px]"
                          style={{
                            color:
                              t.todayStatus === 'present'
                                ? 'var(--present)'
                                : t.todayStatus === 'absent'
                                  ? 'var(--absent)'
                                  : t.todayStatus === 'leave'
                                    ? 'var(--late)'
                                    : 'var(--ink-muted)',
                          }}
                        >
                          {t.todayStatus === 'leave' ? 'On leave' : t.todayStatus === 'unmarked' ? 'Not marked' : t.todayStatus}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 tabular-nums text-[13px]" style={{ color: 'var(--ink-muted)' }}>
                      {needsSub && slots.length > 0
                        ? `Periods ${slots.map((s) => s.period).join(', ')} (${coveredCount} of ${slots.length} covered)`
                        : '—'}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      {needsSub ? (
                        <button
                          onClick={() => {
                            setSubError('');
                            setSubDrawerTeacher(t);
                          }}
                          className="btn-primary px-3.5 text-[13px] cursor-pointer"
                        >
                          Assign substitute
                        </button>
                      ) : (
                        <span className="text-[12px]" style={{ color: 'var(--ink-muted)' }}>
                          {t.subsThisWeek} sub{t.subsThisWeek === 1 ? '' : 's'} this week
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. STUDENTS TODAY */}
      <section className="panel overflow-hidden">
        <div className="p-5 border-b flex items-center justify-between gap-3" style={{ borderColor: 'var(--border)' }}>
          <h2 className="text-[18px] font-semibold" style={{ color: 'var(--ink)' }}>
            Students today
          </h2>
          <span className="text-[13px] font-medium tabular-nums" style={{ color: 'var(--ink-muted)' }}>
            Classes marked: <strong style={{ color: 'var(--ink)' }}>{classesMarked} of {data.classes.length}</strong>
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[14px]">
            <thead>
              <tr className="border-b text-[13px]" style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}>
                <th className="py-2.5 px-5 text-left font-medium">Class</th>
                <th className="py-2.5 px-4 text-left font-medium">Class teacher</th>
                <th className="py-2.5 px-3 text-right font-medium">Present</th>
                <th className="py-2.5 px-3 text-right font-medium">Absent</th>
                <th className="py-2.5 px-3 text-right font-medium">Late</th>
                <th className="py-2.5 px-5 text-right font-medium">Register</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {data.classes.map((cls) => {
                const ct = data.staff.find((s) => s.uid === cls.classTeacherUid);
                const sum = data.classSummaries.find((cs) => cs.date === TODAY_ISO && cs.classId === cls.classId);
                return (
                  <tr key={cls.classId}>
                    <td className="py-3 px-5 font-semibold" style={{ color: 'var(--ink)' }}>
                      Class {cls.classId}
                    </td>
                    <td className="py-3 px-4" style={{ color: 'var(--ink-muted)' }}>
                      {ct?.name ?? '—'}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums" style={{ color: 'var(--present)' }}>
                      {sum ? sum.present : '—'}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums" style={{ color: 'var(--absent)' }}>
                      {sum ? sum.absent : '—'}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums" style={{ color: 'var(--late)' }}>
                      {sum ? sum.late : '—'}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      {sum ? (
                        <span className="text-[13px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                          Marked {sum.markedAt}
                        </span>
                      ) : (
                        <div className="inline-flex items-center gap-2.5">
                          <span className="text-[13px] font-medium" style={{ color: 'var(--late)' }}>
                            Not marked
                          </span>
                          <button
                            onClick={() => remindClassTeacher(cls.classId)}
                            className="btn-secondary px-3 text-[13px] cursor-pointer"
                          >
                            Remind
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. NEEDS YOUR DECISION */}
      <section className="panel p-5">
        <h2 className="text-[18px] font-semibold mb-3" style={{ color: 'var(--ink)' }}>
          Needs your decision
        </h2>
        <div className="flex flex-wrap gap-3">
          <button onClick={() => onNavigate('staff')} className="btn-secondary px-4 text-[14px] tabular-nums cursor-pointer">
            Leave requests ({pendingLeaves})
          </button>
          <button onClick={() => onNavigate('exams')} className="btn-secondary px-4 text-[14px] tabular-nums cursor-pointer">
            Report cards pending ({pendingReportCards} classes)
          </button>
          <button onClick={() => onNavigate('exams')} className="btn-secondary px-4 text-[14px] tabular-nums cursor-pointer">
            Mark unlock requests ({pendingUnlocks})
          </button>
          <button onClick={() => onNavigate('students')} className="btn-secondary px-4 text-[14px] tabular-nums cursor-pointer">
            Parent absence reasons ({parentReasonsToday})
          </button>
        </div>
      </section>

      {/* Substitute Assignment Side Panel */}
      {subDrawerTeacher && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45" role="dialog" aria-modal="true">
          <div
            className="w-full max-w-md h-full overflow-y-auto border-l p-6 shadow-xl flex flex-col"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-start justify-between gap-3 pb-4 border-b" style={{ borderColor: 'var(--border)' }}>
              <div>
                <h3 className="text-[18px] font-semibold" style={{ color: 'var(--ink)' }}>
                  Assign substitute
                </h3>
                <p className="text-[13px]" style={{ color: 'var(--ink-muted)' }}>
                  Covering for {subDrawerTeacher.name} ({TODAY_LABEL})
                </p>
              </div>
              <button onClick={() => setSubDrawerTeacher(null)} aria-label="Close panel" className="p-1 cursor-pointer" style={{ color: 'var(--ink-muted)' }}>
                <X className="w-5 h-5" />
              </button>
            </div>

            {subError && (
              <p className="mt-3 text-[13px] font-medium" style={{ color: 'var(--absent)' }}>
                {subError}
              </p>
            )}

            <div className="mt-4 space-y-5 flex-1">
              {affectedSlots.length === 0 ? (
                <p className="text-[14px]" style={{ color: 'var(--ink-muted)' }}>
                  No scheduled periods today for {subDrawerTeacher.name}.
                </p>
              ) : (
                affectedSlots.map((slot) => {
                  const existingSub = data.substitutions.find(
                    (s) => s.date === TODAY_ISO && s.classId === slot.classId && s.period === slot.period
                  );
                  const assignedTeacher = existingSub
                    ? data.staff.find((t) => t.uid === existingSub.substituteTeacherUid)
                    : null;
                  const freeList = getFreeTeachersForPeriod(slot.period);

                  return (
                    <div key={slot.slotId} className="pb-4 border-b" style={{ borderColor: 'var(--border)' }}>
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[14px] font-semibold" style={{ color: 'var(--ink)' }}>
                          Period {slot.period} · Class {slot.classId} ({slot.subject})
                        </p>
                        <span className="text-[12px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                          {PERIOD_TIMES[slot.period]}
                        </span>
                      </div>

                      {assignedTeacher ? (
                        <p className="mt-2 text-[13px] font-medium" style={{ color: 'var(--present)' }}>
                          Assigned to {assignedTeacher.name} (both teachers notified)
                        </p>
                      ) : (
                        <div className="mt-2.5 space-y-1.5">
                          <p className="text-[12px]" style={{ color: 'var(--ink-muted)' }}>
                            Present and free in Period {slot.period}:
                          </p>
                          {freeList.length === 0 ? (
                            <p className="text-[13px]" style={{ color: 'var(--absent)' }}>
                              No free teachers available for this period.
                            </p>
                          ) : (
                            freeList.map((cand) => (
                              <div
                                key={cand.uid}
                                className="flex items-center justify-between gap-2 px-3 py-2 rounded-[6px] border"
                                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-subtle)' }}
                              >
                                <div className="min-w-0">
                                  <p className="text-[13px] font-semibold truncate" style={{ color: 'var(--ink)' }}>
                                    {cand.name}
                                  </p>
                                  <p className="text-[12px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                                    {cand.department} · {cand.subsThisWeek} sub{cand.subsThisWeek === 1 ? '' : 's'} this week
                                  </p>
                                </div>
                                <button
                                  onClick={() => {
                                    const res = assignSubstitute({
                                      classId: slot.classId,
                                      period: slot.period,
                                      subject: slot.subject,
                                      absentTeacherUid: subDrawerTeacher.uid,
                                      substituteTeacherUid: cand.uid,
                                    });
                                    if (!res.ok) setSubError(res.error ?? 'Could not assign teacher.');
                                    else setSubError('');
                                  }}
                                  className="btn-primary px-3 text-[12px] cursor-pointer shrink-0"
                                >
                                  Assign
                                </button>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
