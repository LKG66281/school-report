import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from '../lib/firebase';
import { createFullSeedData } from '../data/seedData';
import { computeGrade, computeVerificationCode, getAccessibleForeground } from '../lib/contrast';
import type {
  AttendanceStatus,
  CampusData,
  FamilyAccount,
  LeaveStatus,
  LoginRole,
  SchoolSettings,
  StaffMember,
  StaffPresenceStatus,
  StudentRecord,
  ViewPersona,
  WeekDay,
} from '../types/campus';
import { TODAY_ISO } from '../types/campus';

const STORAGE_KEY = 'campusos_v2_institutional_v1';
const THEME_KEY = 'campusos_theme_v2';

export interface ToastItem {
  id: string;
  message: string;
  tone: 'ok' | 'info' | 'warn';
}

interface CampusContextValue {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  demoMode: boolean;
  setDemoMode: (v: boolean) => void;
  firebaseStatus: 'idle' | 'connected' | 'offline';
  firebaseUser: User | null;
  signInWithGoogle: () => Promise<void>;
  signOutFirebase: () => Promise<void>;
  seedStarterFirestore: () => Promise<void>;
  resetDemoData: () => void;
  persona: ViewPersona;
  setPersona: (p: ViewPersona) => void;
  data: CampusData;
  currentStaff: StaffMember;
  currentFamily: FamilyAccount;
  toasts: ToastItem[];
  dismissToast: (id: string) => void;
  notify: (message: string, tone?: ToastItem['tone']) => void;
  // Admin actions
  updateSettings: (patch: Partial<SchoolSettings>) => void;
  setStaffAttendance: (teacherUid: string, status: StaffPresenceStatus) => void;
  assignSubstitute: (params: {
    classId: string;
    period: number;
    subject: string;
    absentTeacherUid: string;
    substituteTeacherUid: string;
  }) => { ok: boolean; error?: string };
  remindClassTeacher: (classId: string) => void;
  addStudent: (payload: { name: string; classId: string; rollNo: number; familyName: string; phone: string }) => { admissionNo: string; loginId: string; pin: string };
  importStudentsCsv: (csvText: string, classId: string) => number;
  promoteClass: (fromClassId: string, toClassId: string) => void;
  resetFamilyPin: (familyUid: string) => string;
  addTeacher: (payload: { name: string; email: string; department: string; subjects: string[]; leaveQuota: number; classTeacherOf?: string }) => string;
  updateTeacherAssignment: (teacherUid: string, patch: Partial<Pick<StaffMember, 'classTeacherOf' | 'subjects' | 'leaveQuota'>>) => void;
  toggleTeacherActive: (teacherUid: string) => void;
  updateTimetableSlot: (classId: string, day: WeekDay, period: number, subject: string, teacherUid: string) => { ok: boolean; clashWith?: string };
  reviewLeave: (leaveId: string, status: LeaveStatus) => void;
  reviewUnlockRequest: (requestId: string, approve: boolean) => void;
  saveBoardMarks: (examId: string, classId: string, studentId: string, subject: string, score: number | null, isAbsent: boolean) => void;
  publishNotice: (title: string, body: string, audience: 'all' | 'staff' | 'classes', targetClasses: string[]) => void;
  // Teacher / Class teacher actions
  saveClassAttendance: (classId: string, entries: Record<string, 'P' | 'A' | 'L'>) => void;
  saveSubjectMarks: (params: {
    examId: string;
    classId: string;
    subject: string;
    entries: { studentId: string; score: number | null; isAbsent: boolean }[];
    submit: boolean;
    maxMarks: number;
  }) => void;
  requestMarksUnlock: (examId: string, classId: string, subject: string, reason: string) => void;
  publishReportCardForClass: (examId: string, classId: string, remarksByStudent: Record<string, string>) => number;
  submitLeaveRequest: (date: string, days: number, reason: string) => void;
  // Family actions
  submitAbsenceReason: (studentId: string, date: string, reason: string) => void;
  acknowledgeReportCard: (cardId: string) => void;
  // Messaging actions
  sendThreadMessage: (threadId: string, text: string, senderRole: LoginRole, senderUid: string, senderName: string) => void;
  startFamilyTeacherThread: (studentId: string, teacherUid: string, subject: string, initialText: string) => string;
  startStaffThread: (senderUid: string, otherTeacherUid: string, subject: string, initialText: string) => string;
  // Computed helpers
  getStudentAttendancePct: (studentId: string) => number;
  getStudentRegisterStrip: (studentId: string, count?: number) => { status: AttendanceStatus; label: string }[];
  getTodayStudentStatus: (studentId: string) => { state: 'unmarked' | 'present' | 'absent' | 'late' | 'holiday'; time?: string; reason?: string };
}

const CampusContext = createContext<CampusContextValue | null>(null);

function loadState(): CampusData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CampusData;
      if (parsed && parsed.settings && parsed.students?.length >= 25) return parsed;
    }
  } catch {
    // ignore corrupt storage
  }
  return createFullSeedData();
}

export const CampusProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  });
  const [demoMode, setDemoMode] = useState(true);
  const [firebaseStatus, setFirebaseStatus] = useState<'idle' | 'connected' | 'offline'>('idle');
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [persona, setPersona] = useState<ViewPersona>('admin');
  const [data, setData] = useState<CampusData>(() => loadState());
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback((message: string, tone: ToastItem['tone'] = 'ok') => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const appendLog = useCallback(
    (prev: CampusData, actorName: string, actorRole: LoginRole, category: CampusData['auditLog'][number]['category'], action: string) => [
      {
        logId: `al_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        actorName,
        actorRole,
        category,
        action,
        timestamp: new Date().toISOString(),
      },
      ...prev.auditLog.slice(0, 79),
    ],
    []
  );

  // Sync light/dark theme + school colour with WCAG contrast check
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem(THEME_KEY, theme);

    const activeColor = theme === 'dark' && data.settings.schoolColor === '#8E2C3B'
      ? '#E0909C'
      : data.settings.schoolColor;
    root.style.setProperty('--school-color', activeColor);
    root.style.setProperty('--school-color-fg', getAccessibleForeground(activeColor));
  }, [theme, data.settings.schoolColor]);

  // Persist demo state locally (demo mode never writes to live Firestore)
  useEffect(() => {
    if (!demoMode) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore storage quota errors
    }
  }, [data, demoMode]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setFirebaseUser(u));
    testConnection().then((s) => setFirebaseStatus(s === 'offline' ? 'offline' : 'connected'));
    return unsub;
  }, []);

  const toggleTheme = useCallback(() => setTheme((t) => (t === 'light' ? 'dark' : 'light')), []);

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      setDemoMode(false);
      notify('Signed in with Google. Connected to live Firebase project.', 'ok');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Sign-in cancelled.', 'warn');
    }
  }, [notify]);

  const signOutFirebase = useCallback(async () => {
    await signOut(auth);
    setDemoMode(true);
    notify('Signed out. Returned to demo mode.', 'info');
  }, [notify]);

  const seedStarterFirestore = useCallback(async () => {
    if (!firebaseUser) {
      notify('Sign in with Google first to seed Firestore.', 'warn');
      return;
    }
    try {
      const adminRef = doc(db, 'admins', firebaseUser.uid);
      const exists = await getDoc(adminRef);
      const batch = writeBatch(db);
      if (!exists.exists()) {
        batch.set(adminRef, {
          uid: firebaseUser.uid,
          email: firebaseUser.email ?? data.admin.email,
          name: firebaseUser.displayName ?? data.admin.name,
          title: 'Principal',
          createdAt: serverTimestamp(),
        });
      }
      batch.set(doc(db, 'settings', 'school'), {
        schoolName: data.settings.schoolName,
        session: data.settings.session,
        schoolColor: data.settings.schoolColor,
        showRank: data.settings.showRank,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      notify('Starter school settings saved to live Firestore.', 'ok');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/school');
    }
  }, [firebaseUser, data, notify]);

  const resetDemoData = useCallback(() => {
    const fresh = createFullSeedData();
    setData(fresh);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    notify('Demo school records reset to defaults.', 'info');
  }, [notify]);

  // Active persona profiles
  const currentStaff = useMemo(() => {
    if (persona === 'classTeacher') {
      return data.staff.find((s) => s.uid === 't_neha') ?? data.staff[0];
    }
    return data.staff.find((s) => s.uid === 't_khan') ?? data.staff[1];
  }, [data.staff, persona]);

  const currentFamily = useMemo(
    () => data.families.find((f) => f.uid === 'fam_sharma') ?? data.families[0],
    [data.families]
  );

  // Admin: update settings
  const updateSettings = useCallback(
    (patch: Partial<SchoolSettings>) => {
      setData((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
        auditLog: appendLog(prev, prev.admin.name, 'admin', 'settings', `Updated school settings (${Object.keys(patch).join(', ')})`),
      }));
      notify('School settings saved.', 'ok');
    },
    [appendLog, notify]
  );

  // Admin: mark staff presence
  const setStaffAttendance = useCallback(
    (teacherUid: string, status: StaffPresenceStatus) => {
      setData((prev) => {
        const t = prev.staff.find((s) => s.uid === teacherUid);
        return {
          ...prev,
          staff: prev.staff.map((s) => (s.uid === teacherUid ? { ...s, todayStatus: status } : s)),
          auditLog: appendLog(prev, prev.admin.name, 'admin', 'attendance', `Marked ${t?.name ?? teacherUid} as ${status} today`),
        };
      });
      notify(`Staff presence updated to ${status}.`, 'ok');
    },
    [appendLog, notify]
  );

  // Admin: assign substitute (prevents double-booking!)
  const assignSubstitute = useCallback(
    (params: { classId: string; period: number; subject: string; absentTeacherUid: string; substituteTeacherUid: string }) => {
      const alreadyBusyInTimetable = data.timetable.find(
        (slot) => slot.day === 'Wed' && slot.period === params.period && slot.teacherUid === params.substituteTeacherUid
      );
      const alreadySubbing = data.substitutions.find(
        (sub) => sub.date === TODAY_ISO && sub.period === params.period && sub.substituteTeacherUid === params.substituteTeacherUid
      );
      if (alreadyBusyInTimetable || alreadySubbing) {
        return { ok: false, error: 'This teacher is already scheduled during that period.' };
      }
      const subStaff = data.staff.find((s) => s.uid === params.substituteTeacherUid);
      const absStaff = data.staff.find((s) => s.uid === params.absentTeacherUid);
      if (!subStaff || !absStaff) return { ok: false, error: 'Staff member not found.' };

      setData((prev) => ({
        ...prev,
        substitutions: [
          {
            subId: `sub_${Date.now()}`,
            date: TODAY_ISO,
            classId: params.classId,
            period: params.period,
            subject: params.subject,
            absentTeacherUid: params.absentTeacherUid,
            substituteTeacherUid: params.substituteTeacherUid,
            assignedBy: prev.admin.name,
            assignedAt: new Date().toISOString(),
          },
          ...prev.substitutions.filter(
            (s) => !(s.date === TODAY_ISO && s.classId === params.classId && s.period === params.period)
          ),
        ],
        staff: prev.staff.map((s) =>
          s.uid === params.substituteTeacherUid ? { ...s, subsThisWeek: s.subsThisWeek + 1 } : s
        ),
        auditLog: appendLog(
          prev,
          prev.admin.name,
          'admin',
          'substitution',
          `Assigned ${subStaff.name} to cover ${params.classId} Period ${params.period} (${params.subject}) for ${absStaff.name}`
        ),
      }));
      notify(`Substitute assigned: ${subStaff.name} notified for ${params.classId} Period ${params.period}.`, 'ok');
      return { ok: true };
    },
    [data.timetable, data.substitutions, data.staff, appendLog, notify]
  );

  const remindClassTeacher = useCallback(
    (classId: string) => {
      setData((prev) => {
        const cls = prev.classes.find((c) => c.classId === classId);
        const ct = prev.staff.find((s) => s.uid === cls?.classTeacherUid);
        return {
          ...prev,
          auditLog: appendLog(prev, prev.admin.name, 'admin', 'attendance', `Sent attendance reminder to ${ct?.name ?? classId}`),
        };
      });
      notify(`Reminder sent to Class ${classId} teacher.`, 'info');
    },
    [appendLog, notify]
  );

  const addStudent = useCallback(
    (payload: { name: string; classId: string; rollNo: number; familyName: string; phone: string }) => {
      const admissionNo = `2026/${Math.floor(1000 + Math.random() * 8999)}`;
      const familyUid = `fam_${Date.now()}`;
      const studentId = `stu_${Date.now()}`;
      const loginId = `FAM-${Math.floor(600 + Math.random() * 399)}`;
      const pin = String(Math.floor(1000 + Math.random() * 8999));

      setData((prev) => {
        const cls = prev.classes.find((c) => c.classId === payload.classId);
        const newStudent: StudentRecord = {
          studentId,
          name: payload.name.trim(),
          classId: payload.classId,
          rollNo: payload.rollNo,
          admissionNo,
          familyUid,
          classTeacherUid: cls?.classTeacherUid ?? prev.staff[0].uid,
          dob: '2012-05-14',
          active: true,
          historyNotes: [{ date: TODAY_ISO, text: `Admitted to Class ${payload.classId} (Session ${prev.settings.session}).` }],
        };
        const newFamily: FamilyAccount = {
          uid: familyUid,
          name: payload.familyName.trim() || `${payload.name.split(' ').slice(-1)[0]} Family`,
          email: `${loginId.toLowerCase()}@family.svps.edu.in`,
          loginId,
          phone: payload.phone.trim() || '+91 98450 00000',
          pin,
          role: 'family',
          studentIds: [studentId],
          active: true,
        };
        return {
          ...prev,
          students: [newStudent, ...prev.students],
          families: [newFamily, ...prev.families],
          auditLog: appendLog(prev, prev.admin.name, 'admin', 'account', `Added student ${newStudent.name} to Class ${payload.classId}`),
        };
      });
      notify(`Student added: ${payload.name} (${payload.classId}).`, 'ok');
      return { admissionNo, loginId, pin };
    },
    [appendLog, notify]
  );

  const importStudentsCsv = useCallback(
    (csvText: string, classId: string) => {
      const lines = csvText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      let imported = 0;
      setData((prev) => {
        const cls = prev.classes.find((c) => c.classId === classId);
        const currentMaxRoll = Math.max(0, ...prev.students.filter((s) => s.classId === classId).map((s) => s.rollNo));
        const newStudents: StudentRecord[] = [];
        const newFamilies: FamilyAccount[] = [];
        lines.forEach((line, idx) => {
          const [namePart, familyPart] = line.split(',').map((s) => s.trim());
          if (!namePart || namePart.toLowerCase() === 'name') return;
          const sid = `stu_imp_${Date.now()}_${idx}`;
          const fid = `fam_imp_${Date.now()}_${idx}`;
          imported++;
          newStudents.push({
            studentId: sid,
            name: namePart,
            classId,
            rollNo: currentMaxRoll + imported,
            admissionNo: `2026/${Math.floor(2000 + Math.random() * 7000)}`,
            familyUid: fid,
            classTeacherUid: cls?.classTeacherUid ?? prev.staff[0].uid,
            dob: '2012-03-10',
            active: true,
            historyNotes: [{ date: TODAY_ISO, text: `Imported via CSV into Class ${classId}.` }],
          });
          newFamilies.push({
            uid: fid,
            name: familyPart || `${namePart.split(' ').slice(-1)[0]} Family`,
            email: `family.${idx}.${Date.now() % 999}@example.com`,
            loginId: `FAM-${Math.floor(700 + Math.random() * 299)}`,
            phone: '+91 98450 11111',
            pin: '1234',
            role: 'family',
            studentIds: [sid],
            active: true,
          });
        });
        return {
          ...prev,
          students: [...newStudents, ...prev.students],
          families: [...newFamilies, ...prev.families],
          auditLog: appendLog(prev, prev.admin.name, 'admin', 'account', `Imported ${imported} students into Class ${classId} via CSV`),
        };
      });
      notify(`Imported ${imported} students into Class ${classId}.`, 'ok');
      return imported;
    },
    [appendLog, notify]
  );

  const promoteClass = useCallback(
    (fromClassId: string, toClassId: string) => {
      setData((prev) => {
        const targetCls = prev.classes.find((c) => c.classId === toClassId);
        if (!targetCls) return prev;
        let count = 0;
        const updatedStudents = prev.students.map((s) => {
          if (s.classId === fromClassId && s.active) {
            count++;
            return {
              ...s,
              classId: toClassId,
              classTeacherUid: targetCls.classTeacherUid,
              historyNotes: [...s.historyNotes, { date: TODAY_ISO, text: `Promoted from ${fromClassId} to ${toClassId}.` }],
            };
          }
          return s;
        });
        return {
          ...prev,
          students: updatedStudents,
          auditLog: appendLog(prev, prev.admin.name, 'admin', 'account', `Promoted ${count} students from ${fromClassId} to ${toClassId}`),
        };
      });
      notify(`Promoted Class ${fromClassId} to Class ${toClassId}.`, 'ok');
    },
    [appendLog, notify]
  );

  const resetFamilyPin = useCallback(
    (familyUid: string) => {
      const nextPin = String(Math.floor(1000 + Math.random() * 8999));
      setData((prev) => ({
        ...prev,
        families: prev.families.map((f) => (f.uid === familyUid ? { ...f, pin: nextPin } : f)),
        auditLog: appendLog(prev, prev.admin.name, 'admin', 'account', `Reset parent PIN for family account ${familyUid}`),
      }));
      notify(`Parent PIN reset to ${nextPin}.`, 'info');
      return nextPin;
    },
    [appendLog, notify]
  );

  const addTeacher = useCallback(
    (payload: { name: string; email: string; department: string; subjects: string[]; leaveQuota: number; classTeacherOf?: string }) => {
      const loginId = `STF-${Math.floor(200 + Math.random() * 799)}`;
      const uid = `t_${Date.now()}`;
      setData((prev) => {
        const newStaff: StaffMember = {
          uid,
          name: payload.name.trim(),
          shortName: payload.name.trim().split(' ').slice(0, 2).join(' '),
          email: payload.email.trim(),
          loginId,
          role: 'staff',
          department: payload.department.trim() || 'General',
          subjects: payload.subjects,
          classIds: payload.classTeacherOf ? [payload.classTeacherOf] : [],
          classTeacherOf: payload.classTeacherOf || undefined,
          leaveQuota: payload.leaveQuota,
          leavesTaken: 0,
          active: true,
          todayStatus: 'present',
          affectedPeriods: [],
          subsThisWeek: 0,
          history: ['P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P'],
        };
        return {
          ...prev,
          staff: [...prev.staff, newStaff],
          auditLog: appendLog(prev, prev.admin.name, 'admin', 'account', `Added teacher ${newStaff.name} (${loginId})`),
        };
      });
      notify(`Added teacher ${payload.name} (${loginId}).`, 'ok');
      return loginId;
    },
    [appendLog, notify]
  );

  const updateTeacherAssignment = useCallback(
    (teacherUid: string, patch: Partial<Pick<StaffMember, 'classTeacherOf' | 'subjects' | 'leaveQuota'>>) => {
      setData((prev) => ({
        ...prev,
        staff: prev.staff.map((s) => (s.uid === teacherUid ? { ...s, ...patch } : s)),
        classes: patch.classTeacherOf
          ? prev.classes.map((c) => (c.classId === patch.classTeacherOf ? { ...c, classTeacherUid: teacherUid } : c))
          : prev.classes,
        auditLog: appendLog(prev, prev.admin.name, 'admin', 'account', `Updated staff assignment for ${teacherUid}`),
      }));
      notify('Staff assignment saved.', 'ok');
    },
    [appendLog, notify]
  );

  const toggleTeacherActive = useCallback(
    (teacherUid: string) => {
      setData((prev) => {
        const target = prev.staff.find((s) => s.uid === teacherUid);
        const nextActive = target ? !target.active : true;
        return {
          ...prev,
          staff: prev.staff.map((s) => (s.uid === teacherUid ? { ...s, active: nextActive } : s)),
          auditLog: appendLog(prev, prev.admin.name, 'admin', 'account', `${nextActive ? 'Reactivated' : 'Deactivated'} staff account ${target?.name ?? teacherUid}`),
        };
      });
      notify('Staff account status updated.', 'info');
    },
    [appendLog, notify]
  );

  const updateTimetableSlot = useCallback(
    (classId: string, day: WeekDay, period: number, subject: string, teacherUid: string) => {
      const clash = data.timetable.find(
        (s) => s.day === day && s.period === period && s.teacherUid === teacherUid && s.classId !== classId
      );
      if (clash) {
        return { ok: false, clashWith: clash.classId };
      }
      setData((prev) => ({
        ...prev,
        timetable: prev.timetable.map((s) =>
          s.classId === classId && s.day === day && s.period === period
            ? { ...s, subject, teacherUid }
            : s
        ),
        auditLog: appendLog(prev, prev.admin.name, 'admin', 'settings', `Updated timetable: ${classId} ${day} Period ${period} → ${subject}`),
      }));
      notify(`Timetable updated for ${classId} ${day} Period ${period}.`, 'ok');
      return { ok: true };
    },
    [data.timetable, appendLog, notify]
  );

  const reviewLeave = useCallback(
    (leaveId: string, status: LeaveStatus) => {
      setData((prev) => {
        const lv = prev.leaves.find((l) => l.leaveId === leaveId);
        if (!lv) return prev;
        const delta = lv.status !== 'approved' && status === 'approved' ? lv.days : 0;
        return {
          ...prev,
          leaves: prev.leaves.map((l) => (l.leaveId === leaveId ? { ...l, status } : l)),
          staff: prev.staff.map((s) =>
            s.uid === lv.teacherUid
              ? {
                  ...s,
                  leavesTaken: s.leavesTaken + delta,
                  todayStatus: status === 'approved' && lv.date === TODAY_ISO ? 'leave' : s.todayStatus,
                }
              : s
          ),
          auditLog: appendLog(prev, prev.admin.name, 'admin', 'leave', `Marked leave request for ${lv.teacherName} as ${status}`),
        };
      });
      notify(`Leave request ${status}.`, 'ok');
    },
    [appendLog, notify]
  );

  const reviewUnlockRequest = useCallback(
    (requestId: string, approve: boolean) => {
      setData((prev) => {
        const req = prev.unlockRequests.find((r) => r.requestId === requestId);
        if (!req) return prev;
        return {
          ...prev,
          unlockRequests: prev.unlockRequests.map((r) =>
            r.requestId === requestId ? { ...r, status: approve ? 'approved' : 'rejected' } : r
          ),
          marks: approve
            ? prev.marks.map((m) =>
                m.examId === req.examId && m.classId === req.classId && m.subject === req.subject
                  ? { ...m, status: 'draft' }
                  : m
              )
            : prev.marks,
          auditLog: appendLog(prev, prev.admin.name, 'admin', 'marks', `${approve ? 'Approved' : 'Rejected'} marks unlock for ${req.classId} ${req.subject}`),
        };
      });
      notify(approve ? 'Marks unlocked for teacher revision.' : 'Unlock request rejected.', 'ok');
    },
    [appendLog, notify]
  );

  const saveBoardMarks = useCallback(
    (examId: string, classId: string, studentId: string, subject: string, score: number | null, isAbsent: boolean) => {
      const markId = `${examId}_${studentId}_${subject}`;
      setData((prev) => {
        const exists = prev.marks.some((m) => m.markId === markId);
        const docItem = {
          markId,
          examId,
          classId,
          studentId,
          subject,
          teacherUid: prev.admin.uid,
          maxMarks: 100,
          score: isAbsent ? null : score,
          isAbsent,
          status: 'submitted' as const,
          updatedAt: new Date().toISOString(),
          isBoardResult: true,
        };
        return {
          ...prev,
          marks: exists ? prev.marks.map((m) => (m.markId === markId ? docItem : m)) : [...prev.marks, docItem],
          auditLog: appendLog(prev, prev.admin.name, 'admin', 'marks', `Saved Board result for ${studentId} (${subject})`),
        };
      });
    },
    [appendLog]
  );

  const publishNotice = useCallback(
    (title: string, body: string, audience: 'all' | 'staff' | 'classes', targetClasses: string[]) => {
      setData((prev) => ({
        ...prev,
        notices: [
          {
            noticeId: `not_${Date.now()}`,
            title: title.trim(),
            body: body.trim(),
            audience,
            targetClasses,
            authorName: `${prev.admin.name}, ${prev.admin.title}`,
            publishedAt: new Date().toISOString(),
          },
          ...prev.notices,
        ],
        auditLog: appendLog(prev, prev.admin.name, 'admin', 'notice', `Published notice: ${title.trim()}`),
      }));
      notify('Notice published.', 'ok');
    },
    [appendLog, notify]
  );

  // Class Teacher: Save Attendance
  const saveClassAttendance = useCallback(
    (classId: string, entries: Record<string, 'P' | 'A' | 'L'>) => {
      setData((prev) => {
        let p = 0, a = 0, l = 0;
        const nowIso = new Date().toISOString();
        const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const kept = prev.attendance.filter((rec) => !(rec.date === TODAY_ISO && rec.classId === classId));
        const added = Object.entries(entries).map(([studentId, status]) => {
          if (status === 'P') p++;
          else if (status === 'A') a++;
          else l++;
          return {
            recordId: `${TODAY_ISO}_${studentId}`,
            date: TODAY_ISO,
            classId,
            studentId,
            status,
            markedAt: nowIso,
            markedBy: currentStaff.uid,
            lateTime: status === 'L' ? nowTime : undefined,
          };
        });
        const keptSummaries = prev.classSummaries.filter((cs) => !(cs.date === TODAY_ISO && cs.classId === classId));
        return {
          ...prev,
          attendance: [...kept, ...added],
          classSummaries: [
            ...keptSummaries,
            {
              summaryId: `${TODAY_ISO}_${classId}`,
              date: TODAY_ISO,
              classId,
              present: p,
              absent: a,
              late: l,
              markedAt: nowTime,
              markedBy: currentStaff.uid,
            },
          ],
          auditLog: appendLog(prev, currentStaff.name, 'staff', 'attendance', `Attendance saved for Class ${classId} (${p} present, ${a} absent, ${l} late)`),
        };
      });
      notify(`Attendance saved for ${classId}.`, 'ok');
    },
    [currentStaff, appendLog, notify]
  );

  // Subject Teacher: Save draft or Submit marks (locks fields!)
  const saveSubjectMarks = useCallback(
    (params: {
      examId: string;
      classId: string;
      subject: string;
      entries: { studentId: string; score: number | null; isAbsent: boolean }[];
      submit: boolean;
      maxMarks: number;
    }) => {
      setData((prev) => {
        const nowIso = new Date().toISOString();
        const others = prev.marks.filter(
          (m) => !(m.examId === params.examId && m.classId === params.classId && m.subject === params.subject)
        );
        const updated = params.entries.map((entry) => ({
          markId: `${params.examId}_${entry.studentId}_${params.subject}`,
          examId: params.examId,
          classId: params.classId,
          studentId: entry.studentId,
          subject: params.subject,
          teacherUid: currentStaff.uid,
          maxMarks: params.maxMarks,
          score: entry.isAbsent ? null : entry.score,
          isAbsent: entry.isAbsent,
          status: params.submit ? ('submitted' as const) : ('draft' as const),
          updatedAt: nowIso,
        }));
        return {
          ...prev,
          marks: [...others, ...updated],
          auditLog: appendLog(
            prev,
            currentStaff.name,
            'staff',
            'marks',
            `${params.submit ? 'Submitted' : 'Saved draft'} ${params.subject} marks for ${params.classId}`
          ),
        };
      });
      notify(params.submit ? `Marks submitted and locked for ${params.classId} ${params.subject}.` : `Draft saved for ${params.classId} ${params.subject}.`, 'ok');
    },
    [currentStaff, appendLog, notify]
  );

  const requestMarksUnlock = useCallback(
    (examId: string, classId: string, subject: string, reason: string) => {
      setData((prev) => ({
        ...prev,
        unlockRequests: [
          {
            requestId: `ur_${Date.now()}`,
            examId,
            classId,
            subject,
            teacherUid: currentStaff.uid,
            teacherName: currentStaff.name,
            reason: reason.trim(),
            status: 'pending',
            requestedAt: new Date().toISOString(),
          },
          ...prev.unlockRequests,
        ],
        auditLog: appendLog(prev, currentStaff.name, 'staff', 'marks', `Requested unlock for ${classId} ${subject}`),
      }));
      notify('Unlock request sent to the school administrator.', 'info');
    },
    [currentStaff, appendLog, notify]
  );

  const publishReportCardForClass = useCallback(
    (examId: string, classId: string, remarksByStudent: Record<string, string>) => {
      let publishedCount = 0;
      setData((prev) => {
        const cls = prev.classes.find((c) => c.classId === classId);
        const scheme = prev.examSchemes.find((s) => s.schemeId === cls?.schemeId);
        const exam = scheme?.exams.find((e) => e.examId === examId);
        if (!cls || !exam) return prev;

        const clsStudents = prev.students.filter((s) => s.classId === classId);
        const computed = clsStudents
          .map((stu) => {
            const subs = cls.subjects.map((subj) => {
              const m = prev.marks.find((mk) => mk.examId === examId && mk.studentId === stu.studentId && mk.subject === subj);
              const pct = m && !m.isAbsent && m.score !== null ? (m.score / m.maxMarks) * 100 : 0;
              return {
                subject: subj,
                maxMarks: m?.maxMarks ?? exam.maxMarks,
                score: m?.score ?? null,
                isAbsent: m?.isAbsent ?? false,
                grade: m?.isAbsent ? 'AB' : computeGrade(pct, prev.settings.gradingBands),
                isBoardResult: m?.isBoardResult,
              };
            });
            const total = subs.reduce((a, s) => a + (s.score ?? 0), 0);
            const max = subs.reduce((a, s) => a + s.maxMarks, 0);
            const percentage = max > 0 ? Math.round((total / max) * 1000) / 10 : 0;
            return { stu, subs, total, max, percentage };
          })
          .sort((a, b) => b.percentage - a.percentage);

        const nowIso = new Date().toISOString();
        const others = prev.reportCards.filter((rc) => !(rc.examId === examId && rc.classId === classId));
        const newCards: CampusData['reportCards'] = [];

        computed.forEach((row, idx) => {
          const rank = idx > 0 && row.percentage === computed[idx - 1].percentage ? newCards[idx - 1].rank : idx + 1;
          const cardId = `${examId}_${row.stu.studentId}`;
          const stuAtt = prev.attendance.filter((a) => a.studentId === row.stu.studentId);
          const attPct = stuAtt.length > 0 ? Math.round((stuAtt.filter((a) => a.status !== 'A').length / stuAtt.length) * 100) : 100;
          publishedCount++;
          newCards.push({
            cardId,
            examId,
            examName: exam.name,
            session: prev.settings.session,
            classId,
            studentId: row.stu.studentId,
            studentName: row.stu.name,
            admissionNo: row.stu.admissionNo,
            rollNo: row.stu.rollNo,
            version: 1,
            published: true,
            publishedAt: nowIso,
            verifiedBy: currentStaff.name,
            verifiedByUid: currentStaff.uid,
            remarks: remarksByStudent[row.stu.studentId]?.trim() || 'Steady effort shown throughout this examination term.',
            percentage: row.percentage,
            totalMarks: row.total,
            maxMarks: row.max,
            grade: computeGrade(row.percentage, prev.settings.gradingBands),
            rank,
            classSize: clsStudents.length,
            attendancePercent: attPct,
            parentSigned: false,
            verificationCode: computeVerificationCode(cardId, row.percentage),
            subjects: row.subs,
          });
        });

        return {
          ...prev,
          reportCards: [...newCards, ...others],
          auditLog: appendLog(prev, currentStaff.name, 'staff', 'report_card', `Published ${exam.name} report cards for Class ${classId} (${publishedCount} students)`),
        };
      });
      notify(`Report cards published for Class ${classId}.`, 'ok');
      return publishedCount;
    },
    [currentStaff, appendLog, notify]
  );

  const submitLeaveRequest = useCallback(
    (date: string, days: number, reason: string) => {
      setData((prev) => ({
        ...prev,
        leaves: [
          {
            leaveId: `lv_${Date.now()}`,
            teacherUid: currentStaff.uid,
            teacherName: currentStaff.name,
            date,
            days,
            reason: reason.trim(),
            status: 'pending',
            requestedAt: new Date().toISOString(),
          },
          ...prev.leaves,
        ],
        auditLog: appendLog(prev, currentStaff.name, 'staff', 'leave', `Submitted leave request for ${date} (${days} day)`),
      }));
      notify('Leave request sent to the Principal.', 'ok');
    },
    [currentStaff, appendLog, notify]
  );

  // Family: Submit absence reason (PIN protected in UI)
  const submitAbsenceReason = useCallback(
    (studentId: string, date: string, reason: string) => {
      setData((prev) => {
        const stu = prev.students.find((s) => s.studentId === studentId);
        return {
          ...prev,
          attendance: prev.attendance.map((rec) =>
            rec.studentId === studentId && rec.date === date
              ? { ...rec, parentReason: reason.trim(), parentReasonAt: new Date().toISOString() }
              : rec
          ),
          auditLog: appendLog(prev, currentFamily.name, 'family', 'attendance', `Submitted absence/late reason for ${stu?.name ?? studentId} (${date})`),
        };
      });
      notify('Reason saved and shared with the class teacher.', 'ok');
    },
    [currentFamily.name, appendLog, notify]
  );

  // Family: Acknowledge & sign report card (PIN protected in UI)
  const acknowledgeReportCard = useCallback(
    (cardId: string) => {
      const nowIso = new Date().toISOString();
      setData((prev) => ({
        ...prev,
        reportCards: prev.reportCards.map((rc) =>
          rc.cardId === cardId
            ? { ...rc, parentSigned: true, parentSignedBy: currentFamily.name, parentSignedAt: nowIso }
            : rc
        ),
        auditLog: appendLog(prev, currentFamily.name, 'family', 'report_card', `Signed and acknowledged report card ${cardId}`),
      }));
      notify('Report card acknowledged and signed.', 'ok');
    },
    [currentFamily.name, appendLog, notify]
  );

  const sendThreadMessage = useCallback(
    (threadId: string, text: string, senderRole: LoginRole, senderUid: string, senderName: string) => {
      const nowIso = new Date().toISOString();
      setData((prev) => ({
        ...prev,
        threads: prev.threads.map((t) =>
          t.threadId === threadId && !t.readOnly
            ? {
                ...t,
                lastMessageAt: nowIso,
                messages: [
                  ...t.messages,
                  { messageId: `m_${Date.now()}`, senderUid, senderName, senderRole, text: text.trim(), sentAt: nowIso },
                ],
              }
            : t
        ),
      }));
      notify('Message sent.', 'ok');
    },
    [notify]
  );

  const startFamilyTeacherThread = useCallback(
    (studentId: string, teacherUid: string, subject: string, initialText: string) => {
      const stu = data.students.find((s) => s.studentId === studentId);
      const teacher = data.staff.find((s) => s.uid === teacherUid);
      const threadId = `th_${Date.now()}`;
      const nowIso = new Date().toISOString();
      setData((prev) => ({
        ...prev,
        threads: [
          {
            threadId,
            kind: 'family-teacher',
            classId: stu?.classId,
            studentId,
            studentName: stu?.name,
            familyUid: currentFamily.uid,
            teacherUid,
            subject: subject.trim(),
            readOnly: false,
            participants: [currentFamily.uid, teacherUid],
            participantNames: [currentFamily.name, teacher?.name ?? 'Teacher'],
            lastMessageAt: nowIso,
            messages: [
              {
                messageId: `m_${Date.now()}`,
                senderUid: currentFamily.uid,
                senderName: currentFamily.name,
                senderRole: 'family',
                text: initialText.trim(),
                sentAt: nowIso,
              },
            ],
          },
          ...prev.threads,
        ],
      }));
      notify('Message sent to teacher.', 'ok');
      return threadId;
    },
    [data.students, data.staff, currentFamily, notify]
  );

  const startStaffThread = useCallback(
    (senderUid: string, otherTeacherUid: string, subject: string, initialText: string) => {
      const sender = data.staff.find((s) => s.uid === senderUid);
      const other = data.staff.find((s) => s.uid === otherTeacherUid);
      const threadId = `th_${Date.now()}`;
      const nowIso = new Date().toISOString();
      setData((prev) => ({
        ...prev,
        threads: [
          {
            threadId,
            kind: 'staff-staff',
            teacherUid: senderUid,
            otherTeacherUid,
            subject: subject.trim(),
            readOnly: false,
            participants: [senderUid, otherTeacherUid],
            participantNames: [sender?.name ?? 'Staff', other?.name ?? 'Staff'],
            lastMessageAt: nowIso,
            messages: [
              {
                messageId: `m_${Date.now()}`,
                senderUid,
                senderName: sender?.name ?? 'Staff',
                senderRole: 'staff',
                text: initialText.trim(),
                sentAt: nowIso,
              },
            ],
          },
          ...prev.threads,
        ],
      }));
      notify('Staff message sent.', 'ok');
      return threadId;
    },
    [data.staff, notify]
  );

  // Computed helpers
  const getStudentAttendancePct = useCallback(
    (studentId: string) => {
      const records = data.attendance.filter((a) => a.studentId === studentId);
      if (records.length === 0) return 100;
      const presentOrLate = records.filter((a) => a.status === 'P' || a.status === 'L').length;
      return Math.round((presentOrLate / records.length) * 100);
    },
    [data.attendance]
  );

  const getStudentRegisterStrip = useCallback(
    (studentId: string, count = 16) => {
      const records = data.attendance
        .filter((a) => a.studentId === studentId)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(-count);
      return records.map((r) => ({ status: r.status, label: r.date }));
    },
    [data.attendance]
  );

  const getTodayStudentStatus = useCallback(
    (studentId: string): { state: 'unmarked' | 'present' | 'absent' | 'late' | 'holiday'; time?: string; reason?: string } => {
      if (data.settings.holidays.includes(TODAY_ISO)) return { state: 'holiday' };
      const rec = data.attendance.find((a) => a.date === TODAY_ISO && a.studentId === studentId);
      if (!rec) return { state: 'unmarked' };
      if (rec.status === 'P') return { state: 'present', time: '8:12 AM' };
      if (rec.status === 'L') return { state: 'late', time: rec.lateTime ?? '8:47 AM', reason: rec.parentReason };
      return { state: 'absent', reason: rec.parentReason };
    },
    [data.attendance, data.settings.holidays]
  );

  const value = useMemo<CampusContextValue>(
    () => ({
      theme,
      toggleTheme,
      demoMode,
      setDemoMode,
      firebaseStatus,
      firebaseUser,
      signInWithGoogle,
      signOutFirebase,
      seedStarterFirestore,
      resetDemoData,
      persona,
      setPersona,
      data,
      currentStaff,
      currentFamily,
      toasts,
      dismissToast,
      notify,
      updateSettings,
      setStaffAttendance,
      assignSubstitute,
      remindClassTeacher,
      addStudent,
      importStudentsCsv,
      promoteClass,
      resetFamilyPin,
      addTeacher,
      updateTeacherAssignment,
      toggleTeacherActive,
      updateTimetableSlot,
      reviewLeave,
      reviewUnlockRequest,
      saveBoardMarks,
      publishNotice,
      saveClassAttendance,
      saveSubjectMarks,
      requestMarksUnlock,
      publishReportCardForClass,
      submitLeaveRequest,
      submitAbsenceReason,
      acknowledgeReportCard,
      sendThreadMessage,
      startFamilyTeacherThread,
      startStaffThread,
      getStudentAttendancePct,
      getStudentRegisterStrip,
      getTodayStudentStatus,
    }),
    [
      theme, toggleTheme, demoMode, firebaseStatus, firebaseUser, signInWithGoogle, signOutFirebase,
      seedStarterFirestore, resetDemoData, persona, data, currentStaff, currentFamily, toasts,
      dismissToast, notify, updateSettings, setStaffAttendance, assignSubstitute, remindClassTeacher,
      addStudent, importStudentsCsv, promoteClass, resetFamilyPin, addTeacher, updateTeacherAssignment,
      toggleTeacherActive, updateTimetableSlot, reviewLeave, reviewUnlockRequest, saveBoardMarks,
      publishNotice, saveClassAttendance, saveSubjectMarks, requestMarksUnlock, publishReportCardForClass,
      submitLeaveRequest, submitAbsenceReason, acknowledgeReportCard, sendThreadMessage,
      startFamilyTeacherThread, startStaffThread, getStudentAttendancePct, getStudentRegisterStrip,
      getTodayStudentStatus,
    ]
  );

  return <CampusContext.Provider value={value}>{children}</CampusContext.Provider>;
};

export function useCampus(): CampusContextValue {
  const ctx = useContext(CampusContext);
  if (!ctx) throw new Error('useCampus must be used inside CampusProvider');
  return ctx;
}
