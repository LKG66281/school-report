import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Lock,
  Unlock,
  X,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import { PERIOD_TIMES, TODAY_ISO, TODAY_LABEL } from '../../types/campus';
import type { ReportCardDoc } from '../../types/campus';
import { IdentityBlock } from '../ui/IdentityBlock';
import { RegisterStrip } from '../ui/RegisterStrip';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { ReportCardView } from '../ReportCardView';
import { MessagingCenter } from '../MessagingCenter';

export type TeacherTab = 'today' | 'myClass' | 'marks' | 'leave' | 'messages' | 'notices';

interface Props {
  activeTab: TeacherTab;
  setActiveTab: (tab: TeacherTab) => void;
}

export const TeacherDashboard: React.FC<Props> = ({ activeTab, setActiveTab }) => {
  const {
    data,
    currentStaff,
    saveClassAttendance,
    saveSubjectMarks,
    requestMarksUnlock,
    publishReportCardForClass,
    submitLeaveRequest,
    getStudentAttendancePct,
    getStudentRegisterStrip,
    notify,
  } = useCampus();

  const isClassTeacher = Boolean(currentStaff.classTeacherOf);
  const myClassId = currentStaff.classTeacherOf;
  const myClass = useMemo(
    () => data.classes.find((c) => c.classId === myClassId) ?? null,
    [data.classes, myClassId]
  );
  const myClassStudents = useMemo(
    () =>
      myClassId
        ? data.students.filter((s) => s.classId === myClassId && s.active).sort((a, b) => a.rollNo - b.rollNo)
        : [],
    [data.students, myClassId]
  );

  // Attendance taking view
  const [takingAttendance, setTakingAttendance] = useState(false);
  const [attendanceDraft, setAttendanceDraft] = useState<Record<string, 'P' | 'A' | 'L'>>({});
  const [confirmAttendanceOpen, setConfirmAttendanceOpen] = useState(false);

  // My Class sub-tab
  const [classSubTab, setClassSubTab] = useState<'students' | 'marks' | 'reports'>('students');
  const myClassScheme = useMemo(
    () => data.examSchemes.find((sc) => sc.schemeId === myClass?.schemeId) ?? null,
    [data.examSchemes, myClass]
  );
  const [overviewExamId, setOverviewExamId] = useState<string>('');
  const selectedOverviewExamId =
    overviewExamId && myClassScheme?.exams.some((e) => e.examId === overviewExamId)
      ? overviewExamId
      : myClassScheme?.exams.find((e) => e.name === 'Pre-Board')?.examId ??
        myClassScheme?.exams[0]?.examId ??
        '';

  const [remarksByStudent, setRemarksByStudent] = useState<Record<string, string>>({});
  const [previewCard, setPreviewCard] = useState<ReportCardDoc | null>(null);
  const [confirmPublishOpen, setConfirmPublishOpen] = useState(false);

  // Enter marks (strictly blind — only assigned class/subject)
  const teacherClassOptions = useMemo(
    () => data.classes.filter((c) => currentStaff.classIds.includes(c.classId)),
    [data.classes, currentStaff.classIds]
  );
  const [marksClassId, setMarksClassId] = useState<string>(teacherClassOptions[0]?.classId ?? '');
  const activeMarksClass =
    teacherClassOptions.find((c) => c.classId === marksClassId) ?? teacherClassOptions[0] ?? null;

  const teacherSubjectsForClass = useMemo(() => {
    if (!activeMarksClass) return [];
    return Object.entries(activeMarksClass.subjectTeachers)
      .filter(([, uid]) => uid === currentStaff.uid)
      .map(([subj]) => subj);
  }, [activeMarksClass, currentStaff.uid]);
  const [marksSubject, setMarksSubject] = useState<string>('');
  const activeMarksSubject = teacherSubjectsForClass.includes(marksSubject)
    ? marksSubject
    : teacherSubjectsForClass[0] ?? '';

  const marksExamOptions = useMemo(() => {
    if (!activeMarksClass) return [];
    const sc = data.examSchemes.find((s) => s.schemeId === activeMarksClass.schemeId);
    return (sc?.exams ?? []).filter((e) => !e.isBoard);
  }, [activeMarksClass, data.examSchemes]);
  const [marksExamId, setMarksExamId] = useState<string>('');
  const activeMarksExam =
    marksExamOptions.find((e) => e.examId === marksExamId) ??
    marksExamOptions.find((e) => e.name === 'Pre-Board') ??
    marksExamOptions[0] ??
    null;

  const marksStudents = useMemo(
    () =>
      activeMarksClass
        ? data.students
            .filter((s) => s.classId === activeMarksClass.classId && s.active)
            .sort((a, b) => a.rollNo - b.rollNo)
        : [],
    [data.students, activeMarksClass]
  );

  const [markInputs, setMarkInputs] = useState<Record<string, { raw: string; absent: boolean }>>({});
  const [confirmSubmitMarks, setConfirmSubmitMarks] = useState(false);
  const [unlockModalOpen, setUnlockModalOpen] = useState(false);
  const [unlockReason, setUnlockReason] = useState('');
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Leave form
  const [leaveDate, setLeaveDate] = useState('2027-01-05');
  const [leaveDays, setLeaveDays] = useState(1);
  const [leaveReason, setLeaveReason] = useState('');

  // Load draft values for current exam/class/subject
  const currentSubjectMarkDocs = useMemo(() => {
    if (!activeMarksClass || !activeMarksExam || !activeMarksSubject) return [];
    return data.marks.filter(
      (m) =>
        m.examId === activeMarksExam.examId &&
        m.classId === activeMarksClass.classId &&
        m.subject === activeMarksSubject
    );
  }, [data.marks, activeMarksClass, activeMarksExam, activeMarksSubject]);

  const isSubjectSubmitted = useMemo(
    () =>
      currentSubjectMarkDocs.length > 0 &&
      currentSubjectMarkDocs.every((m) => m.status === 'submitted'),
    [currentSubjectMarkDocs]
  );

  const getRowInput = (studentId: string) => {
    const key = `${activeMarksExam?.examId}_${activeMarksClass?.classId}_${activeMarksSubject}_${studentId}`;
    if (markInputs[key]) return markInputs[key];
    const existing = currentSubjectMarkDocs.find((m) => m.studentId === studentId);
    if (!existing) return { raw: '', absent: false };
    return {
      raw: existing.isAbsent || existing.score === null ? '' : String(existing.score),
      absent: existing.isAbsent,
    };
  };

  const setRowInput = (studentId: string, patch: Partial<{ raw: string; absent: boolean }>) => {
    const key = `${activeMarksExam?.examId}_${activeMarksClass?.classId}_${activeMarksSubject}_${studentId}`;
    const current = getRowInput(studentId);
    setMarkInputs((prev) => ({
      ...prev,
      [key]: { ...current, ...patch },
    }));
  };

  const openAttendanceScreen = () => {
    if (!myClassId) return;
    const initial: Record<string, 'P' | 'A' | 'L'> = {};
    myClassStudents.forEach((stu) => {
      const existing = data.attendance.find((a) => a.date === TODAY_ISO && a.studentId === stu.studentId);
      initial[stu.studentId] = existing?.status ?? 'P';
    });
    setAttendanceDraft(initial);
    setTakingAttendance(true);
  };

  const todaySummary = myClassId
    ? data.classSummaries.find((cs) => cs.date === TODAY_ISO && cs.classId === myClassId)
    : undefined;

  const todayParentReasons = useMemo(() => {
    if (!myClassId) return [];
    return data.attendance
      .filter((a) => a.date === TODAY_ISO && a.classId === myClassId && a.parentReason)
      .map((a) => ({
        ...a,
        studentName: data.students.find((s) => s.studentId === a.studentId)?.name ?? a.studentId,
      }));
  }, [data.attendance, data.students, myClassId]);

  const todayPeriods = useMemo(
    () =>
      data.timetable
        .filter((slot) => slot.day === 'Wed' && slot.teacherUid === currentStaff.uid)
        .sort((a, b) => a.period - b.period),
    [data.timetable, currentStaff.uid]
  );

  const todaySubs = useMemo(
    () =>
      data.substitutions
        .filter((sub) => sub.date === TODAY_ISO && sub.substituteTeacherUid === currentStaff.uid)
        .sort((a, b) => a.period - b.period),
    [data.substitutions, currentStaff.uid]
  );

  const marksDueTasks = useMemo(() => {
    const tasks: { classId: string; examId: string; examName: string; subject: string; status: string; deadline: string }[] = [];
    for (const cls of teacherClassOptions) {
      const sc = data.examSchemes.find((s) => s.schemeId === cls.schemeId);
      const mySubjs = Object.entries(cls.subjectTeachers)
        .filter(([, uid]) => uid === currentStaff.uid)
        .map(([subj]) => subj);
      for (const exam of (sc?.exams ?? []).filter((e) => !e.isBoard)) {
        for (const subj of mySubjs) {
          const docs = data.marks.filter(
            (m) => m.examId === exam.examId && m.classId === cls.classId && m.subject === subj
          );
          const allSubmitted = docs.length > 0 && docs.every((m) => m.status === 'submitted');
          if (!allSubmitted) {
            tasks.push({
              classId: cls.classId,
              examId: exam.examId,
              examName: exam.name,
              subject: subj,
              status: docs.length > 0 ? 'Draft saved' : 'Not started',
              deadline: exam.deadline,
            });
          }
        }
      }
    }
    return tasks.slice(0, 6);
  }, [teacherClassOptions, data.examSchemes, data.marks, currentStaff.uid]);

  // Class teacher readiness helper
  const readiness = useMemo(() => {
    if (!myClass || !selectedOverviewExamId) return { done: 0, total: 0, missing: [] as { subject: string; teacher: string }[] };
    const missing: { subject: string; teacher: string }[] = [];
    let done = 0;
    for (const subj of myClass.subjects) {
      const docs = data.marks.filter(
        (m) => m.examId === selectedOverviewExamId && m.classId === myClass.classId && m.subject === subj
      );
      const isComplete = docs.length >= myClassStudents.length && docs.every((m) => m.status === 'submitted');
      if (isComplete) {
        done++;
      } else {
        const tUid = myClass.subjectTeachers[subj];
        const tName = data.staff.find((s) => s.uid === tUid)?.shortName ?? 'Assigned teacher';
        missing.push({ subject: subj, teacher: tName });
      }
    }
    return { done, total: myClass.subjects.length, missing };
  }, [myClass, selectedOverviewExamId, data.marks, data.staff, myClassStudents.length]);

  const alreadyPublishedForOverview = useMemo(
    () =>
      Boolean(
        myClass &&
          selectedOverviewExamId &&
          data.reportCards.some((rc) => rc.examId === selectedOverviewExamId && rc.classId === myClass.classId && rc.published)
      ),
    [data.reportCards, myClass, selectedOverviewExamId]
  );

  // Full-screen attendance marking flow for class teacher
  if (takingAttendance && myClassId) {
    const presentCount = Object.values(attendanceDraft).filter((s) => s === 'P').length;
    const absentCount = Object.values(attendanceDraft).filter((s) => s === 'A').length;
    const lateCount = Object.values(attendanceDraft).filter((s) => s === 'L').length;

    return (
      <div className="space-y-4 pb-24">
        <div className="flex items-center justify-between gap-3">
          <button
            onClick={() => setTakingAttendance(false)}
            className="btn-secondary inline-flex items-center gap-2 px-3 text-[13px] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <p className="text-[13px]" style={{ color: 'var(--ink-muted)' }}>
            {TODAY_LABEL} · Class {myClassId}
          </p>
        </div>

        <div className="panel p-4">
          <h2 className="text-[22px] font-semibold" style={{ color: 'var(--ink)' }}>
            Morning attendance — Class {myClassId}
          </h2>
          <p className="text-[13px] mt-1" style={{ color: 'var(--ink-muted)' }}>
            Every student starts as Present. Tap A for absent or L for late only for exceptions. Edits after today require school administrator approval.
          </p>
        </div>

        <div className="panel divide-y" style={{ borderColor: 'var(--border)' }}>
          {myClassStudents.map((stu) => {
            const st = attendanceDraft[stu.studentId] ?? 'P';
            return (
              <div
                key={stu.studentId}
                className="flex items-center justify-between gap-3 px-4 py-3"
                style={{ borderBottomColor: 'var(--border)' }}
              >
                <div className="min-w-0">
                  <p className="text-[15px] font-medium truncate" style={{ color: 'var(--ink)' }}>
                    <span className="tabular-nums text-[13px] mr-2" style={{ color: 'var(--ink-muted)' }}>
                      {stu.rollNo}.
                    </span>
                    {stu.name}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {(['P', 'A', 'L'] as const).map((code) => {
                    const active = st === code;
                    const bg =
                      code === 'P' ? 'var(--present)' : code === 'A' ? 'var(--absent)' : 'var(--late)';
                    return (
                      <button
                        key={code}
                        onClick={() => setAttendanceDraft((prev) => ({ ...prev, [stu.studentId]: code }))}
                        aria-label={`Mark ${stu.name} ${code === 'P' ? 'Present' : code === 'A' ? 'Absent' : 'Late'}`}
                        className="w-11 h-11 rounded-[6px] border text-[13px] font-bold cursor-pointer transition-colors"
                        style={
                          active
                            ? { backgroundColor: bg, color: '#FFFFFF', borderColor: 'transparent' }
                            : { backgroundColor: 'var(--surface-subtle)', color: 'var(--ink-muted)', borderColor: 'var(--border)' }
                        }
                      >
                        {code}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Sticky bottom summary bar */}
        <div
          className="fixed bottom-16 md:bottom-0 left-0 md:left-[240px] right-0 z-30 border-t px-4 py-3 flex flex-wrap items-center justify-between gap-3"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <p className="text-[14px] font-semibold tabular-nums" style={{ color: 'var(--ink)' }}>
            {presentCount} present, {absentCount} absent, {lateCount} late
          </p>
          <button
            onClick={() => setConfirmAttendanceOpen(true)}
            className="btn-primary px-5 text-[14px] cursor-pointer"
          >
            Save attendance
          </button>
        </div>

        <ConfirmDialog
          open={confirmAttendanceOpen}
          title={`Save attendance for Class ${myClassId}?`}
          body={`You are recording ${presentCount} present, ${absentCount} absent, and ${lateCount} late for ${TODAY_LABEL}. Families will see this status immediately.`}
          confirmLabel="Save attendance"
          onCancel={() => setConfirmAttendanceOpen(false)}
          onConfirm={() => {
            saveClassAttendance(myClassId, attendanceDraft);
            setConfirmAttendanceOpen(false);
            setTakingAttendance(false);
          }}
        />
      </div>
    );
  }

  // Build preview card for class teacher
  const openPreviewForStudent = (studentId: string) => {
    if (!myClass || !selectedOverviewExamId) return;
    const exam = myClassScheme?.exams.find((e) => e.examId === selectedOverviewExamId);
    const stu = myClassStudents.find((s) => s.studentId === studentId);
    if (!exam || !stu) return;

    const existing = data.reportCards.find(
      (rc) => rc.examId === selectedOverviewExamId && rc.studentId === studentId
    );
    if (existing) {
      setPreviewCard(existing);
      return;
    }

    const subs = myClass.subjects.map((subj) => {
      const m = data.marks.find(
        (mk) => mk.examId === selectedOverviewExamId && mk.studentId === studentId && mk.subject === subj
      );
      const pct = m && !m.isAbsent && m.score !== null ? (m.score / m.maxMarks) * 100 : 0;
      const band =
        data.settings.gradingBands.find((b) => pct >= b.minPercent)?.grade ?? 'D';
      return {
        subject: subj,
        maxMarks: m?.maxMarks ?? exam.maxMarks,
        score: m?.score ?? null,
        isAbsent: m?.isAbsent ?? false,
        grade: m?.isAbsent ? 'AB' : band,
        isBoardResult: m?.isBoardResult,
      };
    });
    const total = subs.reduce((a, s) => a + (s.score ?? 0), 0);
    const max = subs.reduce((a, s) => a + s.maxMarks, 0);
    const pct = max > 0 ? Math.round((total / max) * 1000) / 10 : 0;
    const grade = data.settings.gradingBands.find((b) => pct >= b.minPercent)?.grade ?? 'D';
    setPreviewCard({
      cardId: `preview_${studentId}`,
      examId: exam.examId,
      examName: exam.name,
      session: data.settings.session,
      classId: myClass.classId,
      studentId: stu.studentId,
      studentName: stu.name,
      admissionNo: stu.admissionNo,
      rollNo: stu.rollNo,
      version: 1,
      published: false,
      publishedAt: new Date().toISOString(),
      verifiedBy: currentStaff.name,
      verifiedByUid: currentStaff.uid,
      remarks: remarksByStudent[stu.studentId]?.trim() || 'Steady effort shown throughout this examination term.',
      percentage: pct,
      totalMarks: total,
      maxMarks: max,
      grade,
      rank: null,
      classSize: myClassStudents.length,
      attendancePercent: getStudentAttendancePct(stu.studentId),
      parentSigned: false,
      verificationCode: 'PREVIEW',
      subjects: subs,
    });
  };

  if (activeTab === 'messages') {
    return <MessagingCenter role="staff" />;
  }

  if (activeTab === 'notices') {
    const visibleNotices = data.notices.filter(
      (n) =>
        n.audience === 'all' ||
        n.audience === 'staff' ||
        n.targetClasses.some((cid) => currentStaff.classIds.includes(cid))
    );
    return (
      <div className="space-y-4">
        <h2 className="text-[22px] font-semibold" style={{ color: 'var(--ink)' }}>
          Notices
        </h2>
        {visibleNotices.length === 0 ? (
          <div className="panel p-6 text-[14px]" style={{ color: 'var(--ink-muted)' }}>
            No notices have been posted for your classes yet.
          </div>
        ) : (
          <div className="space-y-3">
            {visibleNotices.map((n) => (
              <article key={n.noticeId} className="panel p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-[16px] font-semibold" style={{ color: 'var(--ink)' }}>
                    {n.title}
                  </h3>
                  <span className="text-[12px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                    {n.publishedAt.slice(0, 10)}
                  </span>
                </div>
                <p className="mt-2 text-[14px] leading-relaxed" style={{ color: 'var(--ink)' }}>
                  {n.body}
                </p>
                <p className="mt-2 text-[12px]" style={{ color: 'var(--ink-muted)' }}>
                  {n.authorName} · Audience: {n.audience === 'classes' ? n.targetClasses.join(', ') : n.audience}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (activeTab === 'leave') {
    const remaining = Math.max(0, currentStaff.leaveQuota - currentStaff.leavesTaken);
    const pct = Math.min(100, Math.round((currentStaff.leavesTaken / Math.max(1, currentStaff.leaveQuota)) * 100));
    const myLeaves = data.leaves.filter((l) => l.teacherUid === currentStaff.uid);

    return (
      <div className="space-y-5">
        <h2 className="text-[22px] font-semibold" style={{ color: 'var(--ink)' }}>
          My leave
        </h2>

        <div className="panel p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <p className="text-[13px]" style={{ color: 'var(--ink-muted)' }}>
                Annual leave balance ({data.settings.session})
              </p>
              <p className="text-[28px] font-bold tabular-nums mt-0.5" style={{ color: 'var(--ink)' }}>
                {remaining} days left
              </p>
            </div>
            <p className="text-[14px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>
              {currentStaff.leavesTaken} taken of {currentStaff.leaveQuota} annual quota
            </p>
          </div>
          <div className="mt-3 h-2.5 w-full rounded-[4px] overflow-hidden" style={{ backgroundColor: 'var(--surface-subtle)' }}>
            <div className="h-full" style={{ width: `${pct}%`, backgroundColor: 'var(--school-color)' }} />
          </div>
        </div>

        <div className="panel p-5">
          <h3 className="text-[18px] font-semibold mb-3" style={{ color: 'var(--ink)' }}>
            Request leave
          </h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!leaveReason.trim()) return;
              submitLeaveRequest(leaveDate, leaveDays, leaveReason);
              setLeaveReason('');
            }}
            className="grid grid-cols-1 sm:grid-cols-12 gap-3"
          >
            <div className="sm:col-span-3">
              <label className="block text-[13px] mb-1" style={{ color: 'var(--ink-muted)' }}>Date</label>
              <input type="date" value={leaveDate} onChange={(e) => setLeaveDate(e.target.value)} className="input-field w-full px-3" required />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[13px] mb-1" style={{ color: 'var(--ink-muted)' }}>Days</label>
              <input type="number" min={1} max={10} value={leaveDays} onChange={(e) => setLeaveDays(Number(e.target.value))} className="input-field w-full px-3 tabular-nums" required />
            </div>
            <div className="sm:col-span-5">
              <label className="block text-[13px] mb-1" style={{ color: 'var(--ink-muted)' }}>Reason</label>
              <input value={leaveReason} onChange={(e) => setLeaveReason(e.target.value)} placeholder="Medical appointment, family event..." className="input-field w-full px-3" required />
            </div>
            <div className="sm:col-span-2 flex items-end">
              <button type="submit" className="btn-primary w-full px-4 text-[13px] cursor-pointer">
                Send for review
              </button>
            </div>
          </form>
        </div>

        <div className="panel overflow-x-auto">
          <table className="w-full text-[14px]">
            <thead>
              <tr className="border-b text-[13px]" style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}>
                <th className="py-3 px-4 text-left font-semibold">Date</th>
                <th className="py-3 px-4 text-left font-semibold">Days</th>
                <th className="py-3 px-4 text-left font-semibold">Reason</th>
                <th className="py-3 px-4 text-right font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {myLeaves.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 px-4 text-center text-[13px]" style={{ color: 'var(--ink-muted)' }}>
                    No leave requests logged yet.
                  </td>
                </tr>
              ) : (
                myLeaves.map((l) => (
                  <tr key={l.leaveId}>
                    <td className="py-3 px-4 tabular-nums" style={{ color: 'var(--ink)' }}>{l.date}</td>
                    <td className="py-3 px-4 tabular-nums" style={{ color: 'var(--ink)' }}>{l.days}</td>
                    <td className="py-3 px-4" style={{ color: 'var(--ink-muted)' }}>{l.reason}</td>
                    <td
                      className="py-3 px-4 text-right font-semibold capitalize"
                      style={{
                        color:
                          l.status === 'approved'
                            ? 'var(--present)'
                            : l.status === 'rejected'
                              ? 'var(--absent)'
                              : 'var(--late)',
                      }}
                    >
                      {l.status}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (activeTab === 'marks') {
    const handleSave = (submit: boolean) => {
      if (!activeMarksClass || !activeMarksExam || !activeMarksSubject) return;
      const entries: { studentId: string; score: number | null; isAbsent: boolean }[] = [];
      for (const stu of marksStudents) {
        const val = getRowInput(stu.studentId);
        if (val.absent) {
          entries.push({ studentId: stu.studentId, score: null, isAbsent: true });
          continue;
        }
        if (val.raw === '') {
          if (submit) {
            notify(`Enter marks or mark AB for ${stu.name} before submitting.`, 'warn');
            return;
          }
          entries.push({ studentId: stu.studentId, score: null, isAbsent: false });
          continue;
        }
        const num = Number(val.raw);
        if (Number.isNaN(num) || num < 0 || num > activeMarksExam.maxMarks) {
          notify(`Marks for ${stu.name} must be between 0 and ${activeMarksExam.maxMarks}.`, 'warn');
          return;
        }
        entries.push({ studentId: stu.studentId, score: num, isAbsent: false });
      }
      saveSubjectMarks({
        examId: activeMarksExam.examId,
        classId: activeMarksClass.classId,
        subject: activeMarksSubject,
        entries,
        submit,
        maxMarks: activeMarksExam.maxMarks,
      });
    };

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[22px] font-semibold" style={{ color: 'var(--ink)' }}>
              Enter marks
            </h2>
            <p className="text-[13px] mt-0.5" style={{ color: 'var(--ink-muted)' }}>
              Blind subject entry: only classes, exams, and subjects assigned to you appear here. Other subjects’ marks, totals, and ranks are hidden.
            </p>
          </div>
          {isSubjectSubmitted && (
            <button
              onClick={() => setUnlockModalOpen(true)}
              className="btn-secondary inline-flex items-center gap-1.5 px-3.5 text-[13px] cursor-pointer"
            >
              <Unlock className="w-4 h-4" />
              Request unlock
            </button>
          )}
        </div>

        {/* Selectors */}
        <div className="panel p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[13px] mb-1" style={{ color: 'var(--ink-muted)' }}>Class</label>
            <select
              value={activeMarksClass?.classId ?? ''}
              onChange={(e) => setMarksClassId(e.target.value)}
              className="input-field w-full px-3"
            >
              {teacherClassOptions.map((c) => (
                <option key={c.classId} value={c.classId}>
                  Class {c.classId}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[13px] mb-1" style={{ color: 'var(--ink-muted)' }}>Exam</label>
            <select
              value={activeMarksExam?.examId ?? ''}
              onChange={(e) => setMarksExamId(e.target.value)}
              className="input-field w-full px-3"
            >
              {marksExamOptions.map((ex) => (
                <option key={ex.examId} value={ex.examId}>
                  {ex.name} (out of {ex.maxMarks})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[13px] mb-1" style={{ color: 'var(--ink-muted)' }}>Subject</label>
            <select
              value={activeMarksSubject}
              onChange={(e) => setMarksSubject(e.target.value)}
              className="input-field w-full px-3"
            >
              {teacherSubjectsForClass.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {isSubjectSubmitted && (
          <div
            className="flex items-center gap-2 px-4 py-3 rounded-[8px] border text-[13px]"
            style={{ backgroundColor: 'var(--surface-subtle)', borderColor: 'var(--border)', color: 'var(--ink)' }}
          >
            <Lock className="w-4 h-4 shrink-0" style={{ color: 'var(--present)' }} />
            Submitted and locked. Use "Request unlock" if a correction is needed.
          </div>
        )}

        <div className="panel overflow-x-auto">
          <table className="w-full text-[14px]">
            <thead>
              <tr className="border-b text-[13px]" style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}>
                <th className="py-3 px-4 text-left font-semibold w-16">Roll</th>
                <th className="py-3 px-4 text-left font-semibold">Student name</th>
                <th className="py-3 px-4 text-right font-semibold w-36">
                  Marks / {activeMarksExam?.maxMarks ?? 100}
                </th>
                <th className="py-3 px-4 text-center font-semibold w-28">Absent</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {marksStudents.map((stu, idx) => {
                const val = getRowInput(stu.studentId);
                const parsed = val.raw !== '' ? Number(val.raw) : null;
                const invalid =
                  !val.absent &&
                  parsed !== null &&
                  (Number.isNaN(parsed) || parsed < 0 || parsed > (activeMarksExam?.maxMarks ?? 100));
                return (
                  <tr key={stu.studentId}>
                    <td className="py-2.5 px-4 tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                      {stu.rollNo}
                    </td>
                    <td className="py-2.5 px-4 font-medium" style={{ color: 'var(--ink)' }}>
                      {stu.name}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      {val.absent ? (
                        <span className="inline-block px-3 py-1.5 rounded-[6px] font-bold text-[13px]" style={{ color: 'var(--absent)', backgroundColor: 'var(--surface-subtle)' }}>
                          AB
                        </span>
                      ) : (
                        <input
                          ref={(el) => {
                            inputRefs.current[idx] = el;
                          }}
                          type="number"
                          min={0}
                          max={activeMarksExam?.maxMarks ?? 100}
                          disabled={isSubjectSubmitted}
                          value={val.raw}
                          onChange={(e) => setRowInput(stu.studentId, { raw: e.target.value })}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              inputRefs.current[idx + 1]?.focus();
                            }
                          }}
                          className="input-field w-24 px-2.5 text-right tabular-nums"
                          style={invalid ? { borderColor: 'var(--absent)' } : undefined}
                        />
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-center">
                      <button
                        type="button"
                        disabled={isSubjectSubmitted}
                        onClick={() => setRowInput(stu.studentId, { absent: !val.absent, raw: '' })}
                        className="px-3 min-h-[36px] rounded-[6px] border text-[13px] font-semibold cursor-pointer disabled:opacity-50"
                        style={
                          val.absent
                            ? { backgroundColor: 'var(--absent)', color: '#FFFFFF', borderColor: 'transparent' }
                            : { backgroundColor: 'var(--surface-subtle)', color: 'var(--ink-muted)', borderColor: 'var(--border)' }
                        }
                      >
                        AB
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {!isSubjectSubmitted && activeMarksExam && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button onClick={() => handleSave(false)} className="btn-secondary px-4 text-[13px] cursor-pointer">
              Save draft
            </button>
            <button onClick={() => setConfirmSubmitMarks(true)} className="btn-primary px-5 text-[13px] cursor-pointer">
              Submit marks
            </button>
          </div>
        )}

        <ConfirmDialog
          open={confirmSubmitMarks}
          title={`Submit ${activeMarksSubject} marks for Class ${activeMarksClass?.classId}?`}
          body="After submitting, marks are locked and sent to the class teacher for report card preparation. Corrections will require administrator approval."
          confirmLabel="Submit marks"
          onCancel={() => setConfirmSubmitMarks(false)}
          onConfirm={() => {
            setConfirmSubmitMarks(false);
            handleSave(true);
          }}
        />

        {unlockModalOpen && activeMarksClass && activeMarksExam && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
            <div className="w-full max-w-md rounded-[10px] border p-6 shadow-xl" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-[18px] font-semibold" style={{ color: 'var(--ink)' }}>
                  Request marks unlock
                </h3>
                <button onClick={() => setUnlockModalOpen(false)} aria-label="Close" className="p-1 cursor-pointer" style={{ color: 'var(--ink-muted)' }}>
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[13px] mb-3" style={{ color: 'var(--ink-muted)' }}>
                Explain why {activeMarksSubject} marks for Class {activeMarksClass.classId} ({activeMarksExam.name}) need to be reopened.
              </p>
              <textarea
                rows={3}
                value={unlockReason}
                onChange={(e) => setUnlockReason(e.target.value)}
                placeholder="e.g., Recount error found for Roll no. 11"
                className="input-field w-full p-3"
              />
              <div className="flex justify-end gap-2 mt-4">
                <button onClick={() => setUnlockModalOpen(false)} className="btn-secondary px-4 text-[13px] cursor-pointer">
                  Cancel
                </button>
                <button
                  disabled={!unlockReason.trim()}
                  onClick={() => {
                    requestMarksUnlock(activeMarksExam.examId, activeMarksClass.classId, activeMarksSubject, unlockReason);
                    setUnlockReason('');
                    setUnlockModalOpen(false);
                  }}
                  className="btn-primary px-4 text-[13px] cursor-pointer"
                >
                  Send request
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeTab === 'myClass' && myClass) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[22px] font-semibold" style={{ color: 'var(--ink)' }}>
              My Class — {myClass.classId}
            </h2>
            <p className="text-[13px]" style={{ color: 'var(--ink-muted)' }}>
              Room {myClass.room} · {myClassStudents.length} students
            </p>
          </div>
          <button onClick={openAttendanceScreen} className="btn-primary px-4 text-[13px] cursor-pointer">
            {todaySummary ? 'Review attendance' : 'Take attendance'}
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="inline-flex rounded-[6px] border p-0.5" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-subtle)' }}>
          {([
            { id: 'students', label: 'Students' },
            { id: 'marks', label: 'Marks overview' },
            { id: 'reports', label: 'Report cards' },
          ] as const).map((t) => (
            <button
              key={t.id}
              onClick={() => setClassSubTab(t.id)}
              className="px-4 py-2 text-[13px] font-medium rounded-[4px] cursor-pointer"
              style={
                classSubTab === t.id
                  ? { backgroundColor: 'var(--surface)', color: 'var(--ink)' }
                  : { color: 'var(--ink-muted)' }
              }
            >
              {t.label}
            </button>
          ))}
        </div>

        {classSubTab === 'students' && (
          <div className="panel divide-y" style={{ borderColor: 'var(--border)' }}>
            {myClassStudents.map((stu) => (
              <div key={stu.studentId} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <IdentityBlock
                  name={stu.name}
                  subtitle={`Class ${stu.classId}, Roll no. ${stu.rollNo}`}
                  detail={`Admission no. ${stu.admissionNo}`}
                  extra={`Class teacher: ${currentStaff.name}`}
                  size="sm"
                />
                <div className="flex flex-wrap items-center gap-4">
                  <RegisterStrip days={getStudentRegisterStrip(stu.studentId, 14)} />
                  <span className="text-[14px] font-semibold tabular-nums min-w-[46px] text-right" style={{ color: 'var(--ink)' }}>
                    {getStudentAttendancePct(stu.studentId)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {(classSubTab === 'marks' || classSubTab === 'reports') && (
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-[13px]" style={{ color: 'var(--ink-muted)' }}>Exam</label>
            <select
              value={selectedOverviewExamId}
              onChange={(e) => setOverviewExamId(e.target.value)}
              className="input-field px-3"
            >
              {(myClassScheme?.exams ?? []).map((ex) => (
                <option key={ex.examId} value={ex.examId}>
                  {ex.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {classSubTab === 'marks' && (
          <div className="panel overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}>
                  <th className="py-3 px-4 text-left font-semibold">Student</th>
                  {myClass.subjects.map((subj) => (
                    <th key={subj} className="py-3 px-3 text-left font-semibold whitespace-nowrap">
                      {subj}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
                {myClassStudents.map((stu) => (
                  <tr key={stu.studentId}>
                    <td className="py-2.5 px-4 font-medium whitespace-nowrap" style={{ color: 'var(--ink)' }}>
                      {stu.rollNo}. {stu.name}
                    </td>
                    {myClass.subjects.map((subj) => {
                      const m = data.marks.find(
                        (mk) =>
                          mk.examId === selectedOverviewExamId &&
                          mk.studentId === stu.studentId &&
                          mk.subject === subj
                      );
                      const status = !m ? 'Not started' : m.status === 'submitted' ? 'Submitted' : 'Draft';
                      const color =
                        status === 'Submitted'
                          ? 'var(--present)'
                          : status === 'Draft'
                            ? 'var(--late)'
                            : 'var(--ink-muted)';
                      return (
                        <td key={subj} className="py-2.5 px-3 font-medium whitespace-nowrap" style={{ color }}>
                          {status}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {classSubTab === 'reports' && (
          <div className="space-y-4">
            <div className="panel p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-[15px] font-semibold" style={{ color: 'var(--ink)' }}>
                    {readiness.done === readiness.total && readiness.total > 0
                      ? 'Report Card Ready'
                      : `${readiness.done} of ${readiness.total} subjects submitted`}
                  </p>
                  <p className="text-[13px] mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                    {readiness.missing.length === 0
                      ? 'All subject teachers have submitted and locked marks. Review remarks and publish when ready.'
                      : `Waiting for ${readiness.missing.map((m) => `${m.subject}: ${m.teacher}`).join(' · ')}`}
                  </p>
                </div>

                {readiness.done === readiness.total && readiness.total > 0 && !alreadyPublishedForOverview && (
                  <button
                    onClick={() => setConfirmPublishOpen(true)}
                    className="btn-primary px-5 text-[13px] whitespace-nowrap cursor-pointer"
                  >
                    Publish report card
                  </button>
                )}
                {alreadyPublishedForOverview && (
                  <span className="text-[13px] font-semibold" style={{ color: 'var(--present)' }}>
                    Published to families
                  </span>
                )}
              </div>

              <div className="mt-3 h-2.5 w-full rounded-[4px] overflow-hidden" style={{ backgroundColor: 'var(--surface-subtle)' }}>
                <div
                  className="h-full"
                  style={{
                    width: `${readiness.total > 0 ? Math.round((readiness.done / readiness.total) * 100) : 0}%`,
                    backgroundColor: readiness.done === readiness.total ? 'var(--present)' : 'var(--school-color)',
                  }}
                />
              </div>
            </div>

            <div className="panel divide-y" style={{ borderColor: 'var(--border)' }}>
              {myClassStudents.map((stu) => (
                <div key={stu.studentId} className="p-4 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-semibold" style={{ color: 'var(--ink)' }}>
                      {stu.rollNo}. {stu.name}
                    </p>
                    <input
                      value={remarksByStudent[stu.studentId] ?? ''}
                      onChange={(e) =>
                        setRemarksByStudent((prev) => ({ ...prev, [stu.studentId]: e.target.value }))
                      }
                      disabled={alreadyPublishedForOverview}
                      placeholder="Optional class teacher remarks..."
                      className="input-field w-full mt-1.5 px-3 text-[13px]"
                    />
                  </div>
                  <button
                    onClick={() => openPreviewForStudent(stu.studentId)}
                    className="btn-secondary px-4 text-[13px] whitespace-nowrap cursor-pointer"
                  >
                    Preview
                  </button>
                </div>
              ))}
            </div>

            <ConfirmDialog
              open={confirmPublishOpen}
              title={`Publish report cards for Class ${myClass.classId}?`}
              body="Once published, report cards cannot be edited. Any later correction must be approved by the school administrator as a new version."
              confirmLabel="Publish report card"
              onCancel={() => setConfirmPublishOpen(false)}
              onConfirm={() => {
                setConfirmPublishOpen(false);
                publishReportCardForClass(selectedOverviewExamId, myClass.classId, remarksByStudent);
              }}
            />

            {previewCard && (
              <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 p-4" role="dialog" aria-modal="true">
                <div className="max-w-4xl mx-auto my-4">
                  <div className="flex justify-end mb-2 no-print">
                    <button
                      onClick={() => setPreviewCard(null)}
                      className="btn-secondary inline-flex items-center gap-1.5 px-3 text-[13px] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                      Close preview
                    </button>
                  </div>
                  <ReportCardView card={previewCard} />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // Default: TODAY (ordered blocks per Section 6.3)
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-[22px] font-semibold" style={{ color: 'var(--ink)' }}>
          {TODAY_LABEL}
        </h2>
        <p className="text-[13px]" style={{ color: 'var(--ink-muted)' }}>
          {currentStaff.name}
          {isClassTeacher ? ` · Class teacher of Class ${myClassId}` : ` · ${currentStaff.department} department`}
        </p>
      </div>

      {/* Block 1: Take attendance (Class teacher first!) */}
      {isClassTeacher && myClassId && (
        <section className="panel p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ClipboardCheck className="w-5 h-5 mt-0.5 shrink-0" style={{ color: todaySummary ? 'var(--present)' : 'var(--late)' }} />
            <div>
              <h3 className="text-[18px] font-semibold" style={{ color: 'var(--ink)' }}>
                Class {myClassId} attendance
              </h3>
              {todaySummary ? (
                <p className="text-[13px] tabular-nums mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                  Marked at {todaySummary.markedAt} · {todaySummary.present} present, {todaySummary.absent} absent, {todaySummary.late} late
                </p>
              ) : (
                <p className="text-[13px] mt-0.5" style={{ color: 'var(--late)' }}>
                  Attendance has not been marked yet for today.
                </p>
              )}
            </div>
          </div>
          <button onClick={openAttendanceScreen} className="btn-primary px-5 text-[13px] whitespace-nowrap cursor-pointer">
            {todaySummary ? 'Review attendance' : 'Take attendance'}
          </button>
        </section>
      )}

      {/* Block 2: Parent absence reasons (for class teacher) */}
      {isClassTeacher && (
        <section className="panel p-5">
          <h3 className="text-[18px] font-semibold mb-2" style={{ color: 'var(--ink)' }}>
            Parent absence reasons
          </h3>
          {todayParentReasons.length === 0 ? (
            <p className="text-[13px]" style={{ color: 'var(--ink-muted)' }}>
              No absence notes have been submitted by families for Class {myClassId} today.
            </p>
          ) : (
            <ul className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {todayParentReasons.map((r) => (
                <li key={r.recordId} className="py-2.5 text-[14px]">
                  <span className="font-semibold" style={{ color: 'var(--ink)' }}>{r.studentName}:</span>{' '}
                  <span style={{ color: 'var(--ink-muted)' }}>{r.parentReason}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Block 3: Today's periods and substitutions */}
      <section className="panel p-5">
        <div className="flex items-center gap-2 mb-3">
          <CalendarClock className="w-5 h-5" style={{ color: 'var(--school-color)' }} />
          <h3 className="text-[18px] font-semibold" style={{ color: 'var(--ink)' }}>
            Today’s periods and substitutions
          </h3>
        </div>
        {todayPeriods.length === 0 && todaySubs.length === 0 ? (
          <p className="text-[13px]" style={{ color: 'var(--ink-muted)' }}>
            No periods scheduled for today.
          </p>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {todayPeriods.map((slot) => (
              <div key={slot.slotId} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-[14px]">
                <div>
                  <span className="font-semibold tabular-nums" style={{ color: 'var(--ink)' }}>
                    Period {slot.period}
                  </span>{' '}
                  <span className="text-[13px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                    ({PERIOD_TIMES[slot.period]})
                  </span>
                </div>
                <span style={{ color: 'var(--ink)' }}>
                  Class {slot.classId} · {slot.subject}
                </span>
              </div>
            ))}
            {todaySubs.map((sub) => (
              <div key={sub.subId} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-[14px]">
                <div>
                  <span className="font-semibold tabular-nums" style={{ color: 'var(--late)' }}>
                    Substitute · Period {sub.period}
                  </span>{' '}
                  <span className="text-[13px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                    ({PERIOD_TIMES[sub.period]})
                  </span>
                </div>
                <span style={{ color: 'var(--ink)' }}>
                  Class {sub.classId} · {sub.subject}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Block 4: Marks due */}
      <section className="panel p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="text-[18px] font-semibold" style={{ color: 'var(--ink)' }}>
            Marks due
          </h3>
          <button
            onClick={() => setActiveTab('marks')}
            className="text-[13px] font-semibold underline cursor-pointer"
            style={{ color: 'var(--school-color)' }}
          >
            Enter marks
          </button>
        </div>
        {marksDueTasks.length === 0 ? (
          <div className="flex items-center gap-2 text-[14px]" style={{ color: 'var(--present)' }}>
            <CheckCircle2 className="w-4 h-4" />
            All assigned marks are submitted.
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {marksDueTasks.map((task) => (
              <button
                key={`${task.classId}_${task.examId}_${task.subject}`}
                onClick={() => {
                  setMarksClassId(task.classId);
                  setMarksExamId(task.examId);
                  setMarksSubject(task.subject);
                  setActiveTab('marks');
                }}
                className="w-full py-2.5 flex flex-wrap items-center justify-between gap-2 text-left text-[14px] cursor-pointer"
              >
                <div>
                  <span className="font-semibold" style={{ color: 'var(--ink)' }}>
                    Class {task.classId} · {task.subject}
                  </span>
                  <span className="ml-2 text-[13px]" style={{ color: 'var(--ink-muted)' }}>
                    {task.examName}
                  </span>
                </div>
                <span className="text-[13px] font-medium" style={{ color: 'var(--late)' }}>
                  {task.status} · Due {task.deadline}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
