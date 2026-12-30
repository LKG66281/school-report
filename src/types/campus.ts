export type LoginRole = 'admin' | 'staff' | 'family';
export type ViewPersona = 'admin' | 'classTeacher' | 'teacher' | 'family';

export type AttendanceStatus = 'P' | 'A' | 'L' | 'H' | 'U'; // Present, Absent, Late, Holiday, Unmarked
export type StaffPresenceStatus = 'present' | 'absent' | 'leave' | 'unmarked';
export type LeaveStatus = 'pending' | 'approved' | 'rejected';
export type MarkStatus = 'not_started' | 'draft' | 'submitted';
export type WeekDay = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri';

export interface GradingBand {
  grade: string;
  minPercent: number;
  label: string;
}

export interface SchoolSettings {
  schoolName: string;
  shortName: string;
  motto: string;
  address: string;
  crestDataUrl?: string;
  schoolColor: string;
  session: string;
  schoolStartTime: string;
  lateCutoffTime: string;
  holidays: string[]; // YYYY-MM-DD
  showRank: boolean;
  gradingBands: GradingBand[];
}

export interface AdminUser {
  uid: string;
  name: string;
  title: string;
  email: string;
  loginId: string;
  role: 'admin';
  active: boolean;
}

export interface StaffMember {
  uid: string;
  name: string;
  shortName: string;
  email: string;
  loginId: string;
  role: 'staff';
  department: string;
  subjects: string[];
  classIds: string[];
  classTeacherOf?: string;
  leaveQuota: number;
  leavesTaken: number;
  active: boolean;
  todayStatus: StaffPresenceStatus;
  affectedPeriods: number[];
  subsThisWeek: number;
  history: ('P' | 'A' | 'L' | 'H')[];
}

export interface FamilyAccount {
  uid: string;
  name: string;
  email: string;
  loginId: string;
  phone: string;
  pin: string; // 4-digit PIN for parent-protected actions on shared phone
  role: 'family';
  studentIds: string[];
  active: boolean;
}

export interface StudentRecord {
  studentId: string;
  name: string;
  classId: string; // e.g., 'VI-A', 'X-B'
  rollNo: number;
  admissionNo: string;
  familyUid: string;
  classTeacherUid: string;
  dob: string;
  active: boolean;
  historyNotes: { date: string; text: string }[];
}

export interface ClassRecord {
  classId: string; // e.g., 'X-B'
  grade: string;   // 'VI', 'X', 'XI', 'XII'
  section: string; // 'A', 'B'
  room: string;
  schemeId: string;
  classTeacherUid: string;
  subjects: string[];
  subjectTeachers: Record<string, string>; // subject -> staff uid
}

export interface TimetableSlot {
  slotId: string;
  classId: string;
  day: WeekDay;
  period: number; // 1..6
  subject: string;
  teacherUid: string;
}

export interface ExamItem {
  examId: string;
  name: string;
  maxMarks: number;
  deadline: string;
  weightage?: number;
  isBoard?: boolean;
  order: number;
}

export interface ExamScheme {
  schemeId: string;
  name: string;
  classIds: string[];
  exams: ExamItem[];
}

export interface StudentAttendanceDoc {
  recordId: string; // `${date}_${studentId}`
  date: string;
  classId: string;
  studentId: string;
  status: 'P' | 'A' | 'L';
  markedAt: string;
  markedBy: string;
  parentReason?: string;
  parentReasonAt?: string;
  lateTime?: string;
}

export interface ClassAttendanceSummary {
  summaryId: string; // `${date}_${classId}`
  date: string;
  classId: string;
  present: number;
  absent: number;
  late: number;
  markedAt: string;
  markedBy: string;
  remindedAt?: string;
}

export interface MarkDoc {
  markId: string; // `${examId}_${studentId}_${subject}`
  examId: string;
  classId: string;
  studentId: string;
  subject: string;
  teacherUid: string;
  maxMarks: number;
  score: number | null; // null when absent
  isAbsent: boolean;    // renders "AB", never 0
  status: MarkStatus;
  updatedAt: string;
  isBoardResult?: boolean;
}

export interface UnlockRequest {
  requestId: string;
  examId: string;
  classId: string;
  subject: string;
  teacherUid: string;
  teacherName: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  requestedAt: string;
}

export interface ReportCardDoc {
  cardId: string; // `${examId}_${studentId}`
  examId: string;
  examName: string;
  session: string;
  classId: string;
  studentId: string;
  studentName: string;
  admissionNo: string;
  rollNo: number;
  version: number;
  published: boolean;
  publishedAt: string;
  verifiedBy: string;
  verifiedByUid: string;
  remarks: string;
  percentage: number;
  totalMarks: number;
  maxMarks: number;
  grade: string;
  rank: number | null;
  classSize: number;
  attendancePercent: number;
  parentSigned: boolean;
  parentSignedBy?: string;
  parentSignedAt?: string;
  verificationCode: string;
  subjects: {
    subject: string;
    maxMarks: number;
    score: number | null;
    isAbsent: boolean;
    grade: string;
    isBoardResult?: boolean;
  }[];
}

export interface SubstitutionDoc {
  subId: string;
  date: string;
  classId: string;
  period: number;
  subject: string;
  absentTeacherUid: string;
  substituteTeacherUid: string;
  assignedBy: string;
  assignedAt: string;
}

export interface LeaveRequestDoc {
  leaveId: string;
  teacherUid: string;
  teacherName: string;
  date: string;
  days: number;
  reason: string;
  status: LeaveStatus;
  requestedAt: string;
}

export interface MessageItem {
  messageId: string;
  senderUid: string;
  senderName: string;
  senderRole: LoginRole;
  text: string;
  sentAt: string;
}

export interface ThreadDoc {
  threadId: string;
  kind: 'family-teacher' | 'staff-staff';
  classId?: string;
  studentId?: string;
  studentName?: string;
  familyUid?: string;
  teacherUid: string;
  otherTeacherUid?: string;
  subject: string;
  readOnly: boolean;
  participants: string[];
  participantNames: string[];
  lastMessageAt: string;
  messages: MessageItem[];
}

export interface NoticeDoc {
  noticeId: string;
  title: string;
  body: string;
  audience: 'all' | 'staff' | 'classes';
  targetClasses: string[];
  authorName: string;
  publishedAt: string;
}

export interface AuditLogDoc {
  logId: string;
  actorName: string;
  actorRole: LoginRole;
  category: 'attendance' | 'marks' | 'report_card' | 'account' | 'settings' | 'substitution' | 'notice' | 'leave';
  action: string;
  timestamp: string;
}

export interface CampusData {
  settings: SchoolSettings;
  admin: AdminUser;
  staff: StaffMember[];
  families: FamilyAccount[];
  students: StudentRecord[];
  classes: ClassRecord[];
  timetable: TimetableSlot[];
  examSchemes: ExamScheme[];
  attendance: StudentAttendanceDoc[];
  classSummaries: ClassAttendanceSummary[];
  marks: MarkDoc[];
  unlockRequests: UnlockRequest[];
  reportCards: ReportCardDoc[];
  substitutions: SubstitutionDoc[];
  leaves: LeaveRequestDoc[];
  threads: ThreadDoc[];
  notices: NoticeDoc[];
  auditLog: AuditLogDoc[];
  previousYearResults: Record<string, { session: string; percentage: number }[]>;
}

export const TODAY_ISO = '2026-12-30';
export const TODAY_LABEL = 'Wednesday, 30 December';
export const PERIOD_TIMES: Record<number, string> = {
  1: '08:15 – 08:55',
  2: '08:55 – 09:35',
  3: '09:35 – 10:15',
  4: '10:35 – 11:15',
  5: '11:15 – 11:55',
  6: '11:55 – 12:35',
};

export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  MAX_NAME_LENGTH: 120,
  MAX_REASON_LENGTH: 400,
  MAX_MESSAGE_LENGTH: 1000,
  MAX_REMARKS_LENGTH: 400,
} as const;
