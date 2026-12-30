import type {
  AuditLogDoc,
  CampusData,
  ClassAttendanceSummary,
  ClassRecord,
  ExamScheme,
  FamilyAccount,
  LeaveRequestDoc,
  MarkDoc,
  NoticeDoc,
  ReportCardDoc,
  StaffMember,
  StudentAttendanceDoc,
  StudentRecord,
  ThreadDoc,
  TimetableSlot,
  UnlockRequest,
  WeekDay,
} from '../types/campus';
import { TODAY_ISO } from '../types/campus';
import { computeGrade, computeVerificationCode } from '../lib/contrast';

const FIRST_NAMES = [
  'Aarav', 'Diya', 'Kabir', 'Ananya', 'Vihaan', 'Meera', 'Arjun', 'Saanvi',
  'Reyansh', 'Ishita', 'Rohan', 'Priya', 'Advait', 'Nisha', 'Dev', 'Tara',
  'Karan', 'Kavya', 'Siddharth', 'Riya', 'Pranav', 'Pooja', 'Nikhil', 'Aditi', 'Harsh',
];

const LAST_NAMES = [
  'Sharma', 'Iyer', 'Verma', 'Nair', 'Patel', 'Kulkarni', 'Mehta', 'Reddy',
  'Gupta', 'Deshmukh', 'Joshi', 'Kapoor', 'Rao', 'Bhat', 'Menon', 'Saxena',
  'Malhotra', 'Choudhary', 'Pandey', 'Srivastava',
];

function deterministicRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function getWorkingDaysLast3Months(): string[] {
  const days: string[] = [];
  const start = new Date('2026-10-01T00:00:00Z');
  const end = new Date('2026-12-29T00:00:00Z');
  const holidays = new Set(['2026-10-02', '2026-10-20', '2026-11-08', '2026-12-25']);
  for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const dow = d.getUTCDay();
    const iso = d.toISOString().slice(0, 10);
    if (dow !== 0 && !holidays.has(iso)) {
      days.push(iso);
    }
  }
  return days;
}

export function createFullSeedData(): CampusData {
  const rand = deterministicRand(20261230);

  const gradingBands = [
    { grade: 'A1', minPercent: 91, label: 'Outstanding' },
    { grade: 'A2', minPercent: 81, label: 'Excellent' },
    { grade: 'B1', minPercent: 71, label: 'Very Good' },
    { grade: 'B2', minPercent: 61, label: 'Good' },
    { grade: 'C', minPercent: 51, label: 'Satisfactory' },
    { grade: 'D', minPercent: 35, label: 'Pass' },
    { grade: 'E', minPercent: 0, label: 'Needs Support' },
  ];

  const settings: CampusData['settings'] = {
    schoolName: 'St. Vincent Public School',
    shortName: 'SVPS',
    motto: 'Discipline, Clarity, and Honest Effort',
    address: '14 Residency Road, Indiranagar, Bengaluru 560038',
    schoolColor: '#8E2C3B',
    session: '2026-27',
    schoolStartTime: '08:00',
    lateCutoffTime: '08:30',
    holidays: ['2026-10-02', '2026-10-20', '2026-11-08', '2026-12-25', '2027-01-26'],
    showRank: true,
    gradingBands,
  };

  const admin: CampusData['admin'] = {
    uid: 'adm_principal',
    name: 'Dr. Kavita Nair',
    title: 'Principal',
    email: 'principal@svps.edu.in',
    loginId: 'ADM-001',
    role: 'admin',
    active: true,
  };

  // 12 Staff Members (Teachers)
  const mkHistory = (absentCount: number, lateCount: number): ('P' | 'A' | 'L' | 'H')[] => {
    const arr: ('P' | 'A' | 'L' | 'H')[] = [];
    for (let i = 0; i < 20; i++) {
      if (i % 7 === 0) arr.push('H');
      else if (absentCount > 0 && i === 12) { arr.push('A'); absentCount--; }
      else if (absentCount > 0 && i === 5) { arr.push('A'); absentCount--; }
      else if (lateCount > 0 && i === 9) { arr.push('L'); lateCount--; }
      else arr.push('P');
    }
    return arr;
  };

  const staff: StaffMember[] = [
    {
      uid: 't_neha', name: 'Mrs. Neha Verma', shortName: 'N. Verma', email: 'n.verma@svps.edu.in', loginId: 'STF-101',
      role: 'staff', department: 'Mathematics', subjects: ['Mathematics'], classIds: ['X-B', 'XII-A'], classTeacherOf: 'X-B',
      leaveQuota: 15, leavesTaken: 3, active: true, todayStatus: 'present', affectedPeriods: [], subsThisWeek: 1, history: mkHistory(0, 1),
    },
    {
      uid: 't_khan', name: 'Mr. Tariq Khan', shortName: 'T. Khan', email: 't.khan@svps.edu.in', loginId: 'STF-102',
      role: 'staff', department: 'Science', subjects: ['Science', 'Physics'], classIds: ['X-B', 'XI-A', 'XII-A'],
      leaveQuota: 15, leavesTaken: 4, active: true, todayStatus: 'present', affectedPeriods: [], subsThisWeek: 0, history: mkHistory(1, 0),
    },
    {
      uid: 't_rsingh', name: 'Mr. Rajesh Singh', shortName: 'R. Singh', email: 'r.singh@svps.edu.in', loginId: 'STF-103',
      role: 'staff', department: 'English', subjects: ['English'], classIds: ['X-B', 'VI-A', 'XI-A'],
      leaveQuota: 15, leavesTaken: 7, active: true, todayStatus: 'absent', affectedPeriods: [2, 3, 5], subsThisWeek: 0, history: mkHistory(2, 1),
    },
    {
      uid: 't_pyadav', name: 'Ms. Priya Yadav', shortName: 'P. Yadav', email: 'p.yadav@svps.edu.in', loginId: 'STF-104',
      role: 'staff', department: 'Social Science', subjects: ['Social Science', 'History'], classIds: ['VI-A', 'X-B'],
      leaveQuota: 15, leavesTaken: 6, active: true, todayStatus: 'leave', affectedPeriods: [1, 2, 3, 4, 5, 6], subsThisWeek: 0, history: mkHistory(2, 0),
    },
    {
      uid: 't_anita', name: 'Mrs. Anita Rao', shortName: 'A. Rao', email: 'a.rao@svps.edu.in', loginId: 'STF-105',
      role: 'staff', department: 'Hindi', subjects: ['Hindi'], classIds: ['VI-A', 'X-B'], classTeacherOf: 'VI-A',
      leaveQuota: 15, leavesTaken: 2, active: true, todayStatus: 'present', affectedPeriods: [], subsThisWeek: 2, history: mkHistory(0, 0),
    },
    {
      uid: 't_daniel', name: 'Mr. Daniel George', shortName: 'D. George', email: 'd.george@svps.edu.in', loginId: 'STF-106',
      role: 'staff', department: 'Computer Science', subjects: ['Computer Science'], classIds: ['X-B', 'XI-A', 'XII-A'],
      leaveQuota: 15, leavesTaken: 1, active: true, todayStatus: 'present', affectedPeriods: [], subsThisWeek: 0, history: mkHistory(0, 0),
    },
    {
      uid: 't_meera', name: 'Ms. Meera Kulkarni', shortName: 'M. Kulkarni', email: 'm.kulkarni@svps.edu.in', loginId: 'STF-107',
      role: 'staff', department: 'Chemistry', subjects: ['Chemistry', 'Science'], classIds: ['VI-A', 'XI-A', 'XII-A'], classTeacherOf: 'XI-A',
      leaveQuota: 15, leavesTaken: 3, active: true, todayStatus: 'present', affectedPeriods: [], subsThisWeek: 1, history: mkHistory(0, 1),
    },
    {
      uid: 't_vikram', name: 'Mr. Vikram Joshi', shortName: 'V. Joshi', email: 'v.joshi@svps.edu.in', loginId: 'STF-108',
      role: 'staff', department: 'Mathematics', subjects: ['Mathematics'], classIds: ['VI-A', 'XI-A'],
      leaveQuota: 15, leavesTaken: 5, active: true, todayStatus: 'present', affectedPeriods: [], subsThisWeek: 0, history: mkHistory(1, 0),
    },
    {
      uid: 't_sarah', name: 'Mrs. Sarah Mathew', shortName: 'S. Mathew', email: 's.mathew@svps.edu.in', loginId: 'STF-109',
      role: 'staff', department: 'English', subjects: ['English'], classIds: ['XII-A'], classTeacherOf: 'XII-A',
      leaveQuota: 15, leavesTaken: 2, active: true, todayStatus: 'present', affectedPeriods: [], subsThisWeek: 1, history: mkHistory(0, 0),
    },
    {
      uid: 't_sanjay', name: 'Mr. Sanjay Menon', shortName: 'S. Menon', email: 's.menon@svps.edu.in', loginId: 'STF-110',
      role: 'staff', department: 'Economics', subjects: ['Economics'], classIds: ['XI-A', 'XII-A'],
      leaveQuota: 15, leavesTaken: 3, active: true, todayStatus: 'present', affectedPeriods: [], subsThisWeek: 2, history: mkHistory(0, 1),
    },
    {
      uid: 't_sunita', name: 'Ms. Sunita Patel', shortName: 'S. Patel', email: 's.patel@svps.edu.in', loginId: 'STF-111',
      role: 'staff', department: 'Biology', subjects: ['Biology'], classIds: ['XI-A', 'XII-A'],
      leaveQuota: 15, leavesTaken: 4, active: true, todayStatus: 'unmarked', affectedPeriods: [], subsThisWeek: 0, history: mkHistory(1, 0),
    },
    {
      uid: 't_farhan', name: 'Mr. Farhan Ali', shortName: 'F. Ali', email: 'f.ali@svps.edu.in', loginId: 'STF-112',
      role: 'staff', department: 'Physical Education', subjects: ['Physical Education'], classIds: ['VI-A', 'X-B'],
      leaveQuota: 15, leavesTaken: 1, active: true, todayStatus: 'present', affectedPeriods: [], subsThisWeek: 1, history: mkHistory(0, 0),
    },
  ];

  const examSchemes: ExamScheme[] = [
    {
      schemeId: 'scheme_default',
      name: 'Middle School (Default)',
      classIds: ['VI-A'],
      exams: [
        { examId: 'ut1', name: 'Unit Test 1', maxMarks: 50, deadline: '2026-07-20', order: 1 },
        { examId: 'ut2', name: 'Unit Test 2', maxMarks: 50, deadline: '2026-08-28', order: 2 },
        { examId: 'hy', name: 'Half Yearly', maxMarks: 100, deadline: '2026-10-12', order: 3 },
        { examId: 'ut3', name: 'Unit Test 3', maxMarks: 50, deadline: '2026-12-08', order: 4 },
        { examId: 'ann', name: 'Annual', maxMarks: 100, deadline: '2027-02-28', order: 5 },
      ],
    },
    {
      schemeId: 'scheme_board',
      name: 'Board Classes (X & XII)',
      classIds: ['X-B', 'XII-A'],
      exams: [
        { examId: 'ut1', name: 'Unit Test 1', maxMarks: 50, deadline: '2026-07-18', order: 1 },
        { examId: 'ut2', name: 'Unit Test 2', maxMarks: 50, deadline: '2026-08-25', order: 2 },
        { examId: 'hy', name: 'Half Yearly', maxMarks: 100, deadline: '2026-10-10', order: 3 },
        { examId: 'pb', name: 'Pre-Board', maxMarks: 100, deadline: '2026-12-28', order: 4 },
        { examId: 'board', name: 'Board', maxMarks: 100, deadline: '2027-03-31', isBoard: true, order: 5 },
      ],
    },
    {
      schemeId: 'scheme_xi',
      name: 'Class XI (No Unit Test 1)',
      classIds: ['XI-A'],
      exams: [
        { examId: 'ut2', name: 'Unit Test 2', maxMarks: 50, deadline: '2026-09-05', order: 1 },
        { examId: 'hy', name: 'Half Yearly', maxMarks: 100, deadline: '2026-10-18', order: 2 },
        { examId: 'ut3', name: 'Unit Test 3', maxMarks: 50, deadline: '2026-12-12', order: 3 },
        { examId: 'ann', name: 'Annual', maxMarks: 100, deadline: '2027-03-05', order: 4 },
      ],
    },
  ];

  const classes: ClassRecord[] = [
    {
      classId: 'VI-A', grade: 'VI', section: 'A', room: 'Room 104', schemeId: 'scheme_default', classTeacherUid: 't_anita',
      subjects: ['Mathematics', 'Science', 'English', 'Social Science', 'Hindi'],
      subjectTeachers: { Mathematics: 't_vikram', Science: 't_meera', English: 't_rsingh', 'Social Science': 't_pyadav', Hindi: 't_anita' },
    },
    {
      classId: 'X-B', grade: 'X', section: 'B', room: 'Room 208', schemeId: 'scheme_board', classTeacherUid: 't_neha',
      subjects: ['Mathematics', 'Science', 'English', 'Social Science', 'Computer Science', 'Hindi'],
      subjectTeachers: {
        Mathematics: 't_neha', Science: 't_khan', English: 't_rsingh', 'Social Science': 't_pyadav',
        'Computer Science': 't_daniel', Hindi: 't_anita',
      },
    },
    {
      classId: 'XI-A', grade: 'XI', section: 'A', room: 'Room 302', schemeId: 'scheme_xi', classTeacherUid: 't_meera',
      subjects: ['Mathematics', 'Physics', 'Chemistry', 'English', 'Computer Science'],
      subjectTeachers: { Mathematics: 't_vikram', Physics: 't_khan', Chemistry: 't_meera', English: 't_rsingh', 'Computer Science': 't_daniel' },
    },
    {
      classId: 'XII-A', grade: 'XII', section: 'A', room: 'Room 305', schemeId: 'scheme_board', classTeacherUid: 't_sarah',
      subjects: ['Mathematics', 'Physics', 'Chemistry', 'English', 'Economics'],
      subjectTeachers: { Mathematics: 't_neha', Physics: 't_khan', Chemistry: 't_meera', English: 't_sarah', Economics: 't_sanjay' },
    },
  ];

  // Build 100 students (25 per class) + family accounts (with Aarav Sharma & sibling Ananya Sharma in one family!)
  const families: FamilyAccount[] = [];
  const students: StudentRecord[] = [];

  // Primary demo family with two siblings: Aarav Sharma (X-B, roll 14) & Ananya Sharma (VI-A, roll 4)
  families.push({
    uid: 'fam_sharma',
    name: 'Mr. & Mrs. Sharma',
    email: 'sharma.family@example.com',
    loginId: 'FAM-101',
    phone: '+91 98450 22104',
    pin: '1234',
    role: 'family',
    studentIds: ['stu_aarav', 'stu_ananya'],
    active: true,
  });

  let admCounter = 400;
  for (const cls of classes) {
    for (let roll = 1; roll <= 25; roll++) {
      admCounter++;
      const isAarav = cls.classId === 'X-B' && roll === 14;
      const isAnanya = cls.classId === 'VI-A' && roll === 4;

      const studentId = isAarav ? 'stu_aarav' : isAnanya ? 'stu_ananya' : `stu_${cls.classId.toLowerCase().replace('-', '')}_${roll}`;
      const fName = isAarav ? 'Aarav' : isAnanya ? 'Ananya' : FIRST_NAMES[(roll - 1 + cls.grade.length * 3) % FIRST_NAMES.length];
      const lName = isAarav || isAnanya ? 'Sharma' : LAST_NAMES[(roll + admCounter) % LAST_NAMES.length];

      let familyUid = 'fam_sharma';
      if (!isAarav && !isAnanya) {
        familyUid = `fam_${cls.classId.toLowerCase().replace('-', '')}_${roll}`;
        families.push({
          uid: familyUid,
          name: `${lName} Family`,
          email: `${lName.toLowerCase()}.${admCounter}@example.com`,
          loginId: `FAM-${admCounter}`,
          phone: `+91 98450 ${String(10000 + admCounter)}`,
          pin: '1234',
          role: 'family',
          studentIds: [studentId],
          active: true,
        });
      }

      students.push({
        studentId,
        name: `${fName} ${lName}`,
        classId: cls.classId,
        rollNo: roll,
        admissionNo: `2021/${String(admCounter).padStart(4, '0')}`,
        familyUid,
        classTeacherUid: cls.classTeacherUid,
        dob: `201${cls.grade === 'VI' ? '5' : cls.grade === 'X' ? '1' : cls.grade === 'XI' ? '0' : '9'}-${String((roll % 12) + 1).padStart(2, '0')}-${String((roll % 25) + 1).padStart(2, '0')}`,
        active: true,
        historyNotes: [
          { date: '2026-04-06', text: `Enrolled in Class ${cls.classId} for Session 2026-27.` },
        ],
      });
    }
  }

  // Full weekly timetable across 4 classes (Mon–Fri, Periods 1–6) avoiding teacher clashes
  const timetable: TimetableSlot[] = [];
  const days: WeekDay[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  for (const day of days) {
    const dayIdx = days.indexOf(day);
    for (let period = 1; period <= 6; period++) {
      const busyTeachers = new Set<string>();
      classes.forEach((cls, cIdx) => {
        const ordered = [...cls.subjects];
        const offset = (period + dayIdx + cIdx * 2) % ordered.length;
        // Pick first subject whose teacher isn't busy in this period
        let chosenSubj = ordered[offset];
        for (let k = 0; k < ordered.length; k++) {
          const candidate = ordered[(offset + k) % ordered.length];
          const tUid = cls.subjectTeachers[candidate];
          if (!busyTeachers.has(tUid)) {
            chosenSubj = candidate;
            busyTeachers.add(tUid);
            break;
          }
        }
        timetable.push({
          slotId: `${cls.classId}_${day}_${period}`,
          classId: cls.classId,
          day,
          period,
          subject: chosenSubj,
          teacherUid: cls.subjectTeachers[chosenSubj],
        });
      });
    }
  }
  // Ensure R. Singh is scheduled on Wednesday periods 2, 3, 5 in X-B / VI-A / XI-A so substitute panel matches
  const setSlot = (classId: string, day: WeekDay, period: number, subject: string, teacherUid: string) => {
    const s = timetable.find((t) => t.classId === classId && t.day === day && t.period === period);
    if (s) { s.subject = subject; s.teacherUid = teacherUid; }
  };
  setSlot('X-B', 'Wed', 2, 'English', 't_rsingh');
  setSlot('VI-A', 'Wed', 3, 'English', 't_rsingh');
  setSlot('XI-A', 'Wed', 5, 'English', 't_rsingh');
  setSlot('X-B', 'Wed', 4, 'Social Science', 't_pyadav');
  setSlot('VI-A', 'Wed', 1, 'Social Science', 't_pyadav');

  // 3 months of attendance history (Oct–Dec 2026)
  const attendance: StudentAttendanceDoc[] = [];
  const classSummaries: ClassAttendanceSummary[] = [];
  const workingDays = getWorkingDaysLast3Months();

  for (const stu of students) {
    for (const date of workingDays) {
      const r = rand();
      let status: 'P' | 'A' | 'L' = 'P';
      if (r < 0.055) status = 'A';
      else if (r < 0.09) status = 'L';
      // Ensure Aarav has clear believable pattern
      if (stu.studentId === 'stu_aarav') {
        if (date === '2026-12-10' || date === '2026-12-18') status = 'A';
        else if (date === '2026-12-15') status = 'L';
        else if (date.startsWith('2026-12')) status = 'P';
      }
      attendance.push({
        recordId: `${date}_${stu.studentId}`,
        date,
        classId: stu.classId,
        studentId: stu.studentId,
        status,
        markedAt: `${date}T08:14:00.000Z`,
        markedBy: stu.classTeacherUid,
        parentReason: status === 'A' && stu.studentId === 'stu_aarav' && date === '2026-12-10'
          ? 'Fever and doctor consultation; resting at home.'
          : undefined,
        lateTime: status === 'L' ? '08:47 AM' : undefined,
      });
    }
  }

  // TODAY (Wednesday, 30 December 2026):
  // - VI-A, X-B, XII-A marked; XI-A NOT YET MARKED (so Admin sees 3 of 4 marked + [Remind]!)
  // - In X-B: Aarav Sharma = Present (8:12 AM), roll 3 = Absent, roll 7 = Late
  // - In VI-A: Ananya Sharma (Aarav's sibling!) = Absent after cutoff so parent can test PIN reason immediately!
  for (const cls of classes) {
    if (cls.classId === 'XI-A') continue; // Intentionally unmarked!
    let p = 0, a = 0, l = 0;
    const clsStudents = students.filter((s) => s.classId === cls.classId);
    for (const stu of clsStudents) {
      let status: 'P' | 'A' | 'L' = 'P';
      let lateTime: string | undefined;
      if (stu.studentId === 'stu_aarav') status = 'P';
      else if (stu.studentId === 'stu_ananya') status = 'A';
      else if (cls.classId === 'X-B' && stu.rollNo === 3) status = 'A';
      else if (cls.classId === 'X-B' && stu.rollNo === 7) { status = 'L'; lateTime = '08:47 AM'; }
      else if (cls.classId === 'XII-A' && stu.rollNo === 11) status = 'A';
      else if (cls.classId === 'VI-A' && stu.rollNo === 12) { status = 'L'; lateTime = '08:42 AM'; }

      if (status === 'P') p++;
      else if (status === 'A') a++;
      else l++;

      attendance.push({
        recordId: `${TODAY_ISO}_${stu.studentId}`,
        date: TODAY_ISO,
        classId: cls.classId,
        studentId: stu.studentId,
        status,
        markedAt: `${TODAY_ISO}T08:12:00.000Z`,
        markedBy: cls.classTeacherUid,
        lateTime,
      });
    }
    classSummaries.push({
      summaryId: `${TODAY_ISO}_${cls.classId}`,
      date: TODAY_ISO,
      classId: cls.classId,
      present: p,
      absent: a,
      late: l,
      markedAt: '08:12 AM',
      markedBy: cls.classTeacherUid,
    });
  }

  // Marks following each class's exact exam scheme!
  const marks: MarkDoc[] = [];
  for (const cls of classes) {
    const scheme = examSchemes.find((s) => s.schemeId === cls.schemeId)!;
    const clsStudents = students.filter((s) => s.classId === cls.classId);

    for (const exam of scheme.exams) {
      if (exam.isBoard || exam.examId === 'ann') continue; // Board & Annual pending

      for (const subj of cls.subjects) {
        const teacherUid = cls.subjectTeachers[subj];
        // Leave VI-A UT3 Science in draft to show mixed completion states
        const isDraftSlice = cls.classId === 'VI-A' && exam.examId === 'ut3' && subj === 'Science';
        // Notice: X-B Pre-Board has ALL 6 subjects SUBMITTED -> Report Card Ready to publish!
        const status = isDraftSlice ? 'draft' : 'submitted';

        for (const stu of clsStudents) {
          const base = 62 + ((stu.rollNo * 7 + subj.length * 5) % 28);
          const growth = exam.order * 3;
          let rawPct = Math.min(98, Math.max(40, base + growth));
          // Make Aarav's Math rise clearly across exams (+8 from UT2 to HY/PB)
          if (stu.studentId === 'stu_aarav' && subj === 'Mathematics') {
            rawPct = exam.examId === 'ut1' ? 76 : exam.examId === 'ut2' ? 78 : exam.examId === 'hy' ? 86 : 91;
          }
          if (stu.studentId === 'stu_aarav' && subj === 'Science') {
            rawPct = exam.examId === 'ut1' ? 74 : exam.examId === 'ut2' ? 79 : exam.examId === 'hy' ? 82 : 88;
          }
          const isAbsent = !stu.studentId.startsWith('stu_aarav') && stu.rollNo === 19 && exam.examId === 'ut2' && subj === 'English';
          const score = isAbsent ? null : Math.round((rawPct / 100) * exam.maxMarks);

          marks.push({
            markId: `${exam.examId}_${stu.studentId}_${subj}`,
            examId: exam.examId,
            classId: cls.classId,
            studentId: stu.studentId,
            subject: subj,
            teacherUid,
            maxMarks: exam.maxMarks,
            score,
            isAbsent,
            status,
            updatedAt: '2026-12-27T14:20:00.000Z',
          });
        }
      }
    }
  }

  // Published Report Cards for X-B Half Yearly (so Aarav & all X-B have 1 published report card)
  // X-B Pre-Board is intentionally NOT published yet -> shows "Report Card Ready"!
  const reportCards: ReportCardDoc[] = [];
  const xb = classes.find((c) => c.classId === 'X-B')!;
  const xbStudents = students.filter((s) => s.classId === 'X-B');
  const xbScores = xbStudents.map((stu) => {
    const subs = xb.subjects.map((subj) => {
      const m = marks.find((mk) => mk.examId === 'hy' && mk.studentId === stu.studentId && mk.subject === subj);
      const pct = m && !m.isAbsent && m.score !== null ? (m.score / m.maxMarks) * 100 : 0;
      return {
        subject: subj,
        maxMarks: m?.maxMarks ?? 100,
        score: m?.score ?? null,
        isAbsent: m?.isAbsent ?? false,
        grade: m?.isAbsent ? 'AB' : computeGrade(pct, gradingBands),
      };
    });
    const total = subs.reduce((a, s) => a + (s.score ?? 0), 0);
    const max = subs.reduce((a, s) => a + s.maxMarks, 0);
    const percentage = Math.round((total / max) * 1000) / 10;
    return { stu, subs, total, max, percentage };
  }).sort((a, b) => b.percentage - a.percentage);

  xbScores.forEach((row, idx) => {
    const rank = idx > 0 && row.percentage === xbScores[idx - 1].percentage ? reportCards[idx - 1].rank : idx + 1;
    const cardId = `hy_${row.stu.studentId}`;
    reportCards.push({
      cardId,
      examId: 'hy',
      examName: 'Half Yearly',
      session: settings.session,
      classId: 'X-B',
      studentId: row.stu.studentId,
      studentName: row.stu.name,
      admissionNo: row.stu.admissionNo,
      rollNo: row.stu.rollNo,
      version: 1,
      published: true,
      publishedAt: '2026-10-18T11:30:00.000Z',
      verifiedBy: 'Mrs. Neha Verma',
      verifiedByUid: 't_neha',
      remarks: row.stu.studentId === 'stu_aarav'
        ? 'Consistent analytical progress in Mathematics and steady participation in class discussions.'
        : 'Demonstrates sincere effort. Focus on time management during long-answer papers.',
      percentage: row.percentage,
      totalMarks: row.total,
      maxMarks: row.max,
      grade: computeGrade(row.percentage, gradingBands),
      rank,
      classSize: xbStudents.length,
      attendancePercent: row.stu.studentId === 'stu_aarav' ? 94 : 91,
      parentSigned: row.stu.studentId !== 'stu_aarav' && row.stu.rollNo % 2 === 0,
      parentSignedBy: row.stu.rollNo % 2 === 0 ? 'Parent' : undefined,
      parentSignedAt: row.stu.rollNo % 2 === 0 ? '2026-10-20T18:10:00.000Z' : undefined,
      verificationCode: computeVerificationCode(cardId, row.percentage),
      subjects: row.subs,
    });
  });

  const leaves: LeaveRequestDoc[] = [
    {
      leaveId: 'lv_1', teacherUid: 't_pyadav', teacherName: 'Ms. Priya Yadav', date: TODAY_ISO, days: 1,
      reason: 'Scheduled dental procedure — full day leave.', status: 'approved', requestedAt: '2026-12-27T09:10:00.000Z',
    },
    {
      leaveId: 'lv_2', teacherUid: 't_khan', teacherName: 'Mr. Tariq Khan', date: '2027-01-04', days: 1,
      reason: 'Family wedding out of station.', status: 'pending', requestedAt: '2026-12-29T16:40:00.000Z',
    },
    {
      leaveId: 'lv_3', teacherUid: 't_vikram', teacherName: 'Mr. Vikram Joshi', date: '2027-01-08', days: 2,
      reason: 'State mathematics olympiad judging duty.', status: 'pending', requestedAt: '2026-12-29T17:15:00.000Z',
    },
    {
      leaveId: 'lv_4', teacherUid: 't_daniel', teacherName: 'Mr. Daniel George', date: '2027-01-12', days: 1,
      reason: 'Personal paperwork renewal.', status: 'pending', requestedAt: '2026-12-30T07:50:00.000Z',
    },
  ];

  const unlockRequests: UnlockRequest[] = [
    {
      requestId: 'ur_1',
      examId: 'pb',
      classId: 'X-B',
      subject: 'English',
      teacherUid: 't_rsingh',
      teacherName: 'Mr. Rajesh Singh',
      reason: 'Re-totaling correction of 2 marks on Roll no. 9 answer script.',
      status: 'pending',
      requestedAt: '2026-12-29T15:20:00.000Z',
    },
  ];

  const threads: ThreadDoc[] = [
    {
      threadId: 'th_sharma_neha',
      kind: 'family-teacher',
      classId: 'X-B',
      studentId: 'stu_aarav',
      studentName: 'Aarav Sharma',
      familyUid: 'fam_sharma',
      teacherUid: 't_neha',
      subject: 'Aarav Sharma — Pre-Board Mathematics readiness',
      readOnly: false,
      participants: ['fam_sharma', 't_neha'],
      participantNames: ['Mr. & Mrs. Sharma', 'Mrs. Neha Verma'],
      lastMessageAt: '2026-12-29T14:15:00.000Z',
      messages: [
        {
          messageId: 'm1', senderUid: 't_neha', senderName: 'Mrs. Neha Verma', senderRole: 'staff',
          text: 'Good afternoon. Aarav scored 91 out of 100 in Pre-Board Mathematics. His geometry proofs improved noticeably.',
          sentAt: '2026-12-29T11:20:00.000Z',
        },
        {
          messageId: 'm2', senderUid: 'fam_sharma', senderName: 'Mr. & Mrs. Sharma', senderRole: 'family',
          text: 'Thank you for the update, ma’am. We will also review and sign the Half Yearly report card today.',
          sentAt: '2026-12-29T14:15:00.000Z',
        },
      ],
    },
    {
      threadId: 'th_staff_neha_khan',
      kind: 'staff-staff',
      classId: 'X-B',
      teacherUid: 't_neha',
      otherTeacherUid: 't_khan',
      subject: 'Class X-B Pre-Board marks verification',
      readOnly: false,
      participants: ['t_neha', 't_khan'],
      participantNames: ['Mrs. Neha Verma', 'Mr. Tariq Khan'],
      lastMessageAt: '2026-12-28T16:40:00.000Z',
      messages: [
        {
          messageId: 'm3', senderUid: 't_neha', senderName: 'Mrs. Neha Verma', senderRole: 'staff',
          text: 'Hi Tariq, all six subjects for Class X-B Pre-Board are now submitted. I will publish after final review.',
          sentAt: '2026-12-28T16:05:00.000Z',
        },
        {
          messageId: 'm4', senderUid: 't_khan', senderName: 'Mr. Tariq Khan', senderRole: 'staff',
          text: 'Confirmed from Science. All practical and theory totals are locked.',
          sentAt: '2026-12-28T16:40:00.000Z',
        },
      ],
    },
  ];

  const notices: NoticeDoc[] = [
    {
      noticeId: 'not_1',
      title: 'Winter Break Schedule & Reopening',
      body: 'School closes for winter break after classes on 31 December 2026 and reopens on Monday, 11 January 2027 at 08:00 AM sharp.',
      audience: 'all',
      targetClasses: [],
      authorName: 'Dr. Kavita Nair, Principal',
      publishedAt: '2026-12-28T10:00:00.000Z',
    },
    {
      noticeId: 'not_2',
      title: 'Class X-B Pre-Board Report Cards',
      body: 'Pre-Board evaluation is complete across all six subjects. Parents will receive report cards in the Family Portal after Class Teacher sign-off.',
      audience: 'classes',
      targetClasses: ['X-B'],
      authorName: 'Dr. Kavita Nair, Principal',
      publishedAt: '2026-12-29T12:30:00.000Z',
    },
    {
      noticeId: 'not_3',
      title: 'Staff Meeting — Term Planning',
      body: 'All teaching staff are requested to gather in the Seminar Hall at 01:15 PM today to finalize January substitution rosters.',
      audience: 'staff',
      targetClasses: [],
      authorName: 'Dr. Kavita Nair, Principal',
      publishedAt: '2026-12-30T07:35:00.000Z',
    },
  ];

  const auditLog: AuditLogDoc[] = [
    { logId: 'al_1', actorName: 'Mrs. Neha Verma', actorRole: 'staff', category: 'attendance', action: 'Saved morning attendance for Class X-B (23 present, 1 absent, 1 late)', timestamp: '2026-12-30T08:12:00.000Z' },
    { logId: 'al_2', actorName: 'Dr. Kavita Nair', actorRole: 'admin', category: 'leave', action: 'Approved full-day leave for Ms. Priya Yadav (2026-12-30)', timestamp: '2026-12-29T18:05:00.000Z' },
    { logId: 'al_3', actorName: 'Mr. Tariq Khan', actorRole: 'staff', category: 'marks', action: 'Submitted Pre-Board Science marks for Class X-B', timestamp: '2026-12-28T16:38:00.000Z' },
    { logId: 'al_4', actorName: 'Mrs. Neha Verma', actorRole: 'staff', category: 'report_card', action: 'Published Half Yearly report cards for Class X-B (25 students)', timestamp: '2026-10-18T11:30:00.000Z' },
  ];

  const previousYearResults: CampusData['previousYearResults'] = {
    stu_aarav: [
      { session: '2023-24', percentage: 78.4 },
      { session: '2024-25', percentage: 81.2 },
      { session: '2025-26', percentage: 84.0 },
    ],
    stu_ananya: [
      { session: '2024-25', percentage: 82.0 },
      { session: '2025-26', percentage: 85.6 },
    ],
  };

  return {
    settings,
    admin,
    staff,
    families,
    students,
    classes,
    timetable,
    examSchemes,
    attendance,
    classSummaries,
    marks,
    unlockRequests,
    reportCards,
    substitutions: [],
    leaves,
    threads,
    notices,
    auditLog,
    previousYearResults,
  };
}
