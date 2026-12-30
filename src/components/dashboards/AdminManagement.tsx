import React, { useMemo, useState } from 'react';
import { ArrowLeft, Plus, Upload, X } from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import { PERIOD_TIMES, type StudentRecord, type WeekDay } from '../../types/campus';
import { IdentityBlock } from '../ui/IdentityBlock';
import { RegisterStrip } from '../ui/RegisterStrip';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { PerformanceChart } from '../PerformanceChart';

export const AdminStudents: React.FC = () => {
  const {
    data,
    addStudent,
    importStudentsCsv,
    promoteClass,
    resetFamilyPin,
    getStudentAttendancePct,
    getStudentRegisterStrip,
  } = useCampus();

  const [classFilter, setClassFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<StudentRecord | null>(null);
  const [profileTab, setProfileTab] = useState<'overview' | 'attendance' | 'results' | 'family' | 'history'>('overview');

  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newClass, setNewClass] = useState('VI-A');
  const [newFamily, setNewFamily] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [issuedCred, setIssuedCred] = useState<{ admissionNo: string; loginId: string; pin: string } | null>(null);

  const [showCsv, setShowCsv] = useState(false);
  const [csvText, setCsvText] = useState('Name,Family\nRohan Nair,Nair Family\nKavya Menon,Menon Family');
  const [csvClass, setCsvClass] = useState('VI-A');

  const [showPromoteConfirm, setShowPromoteConfirm] = useState(false);
  const [promoteFrom, setPromoteFrom] = useState('X-B');
  const [promoteTo, setPromoteTo] = useState('XI-A');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.students
      .filter((s) => (classFilter === 'all' ? true : s.classId === classFilter))
      .filter((s) => !q || s.name.toLowerCase().includes(q) || s.admissionNo.toLowerCase().includes(q))
      .sort((a, b) => a.classId.localeCompare(b.classId) || a.rollNo - b.rollNo);
  }, [data.students, classFilter, search]);

  if (selectedStudent) {
    const fam = data.families.find((f) => f.uid === selectedStudent.familyUid);
    const ct = data.staff.find((t) => t.uid === selectedStudent.classTeacherUid);
    const stuReports = data.reportCards.filter((rc) => rc.studentId === selectedStudent.studentId);
    const pct = getStudentAttendancePct(selectedStudent.studentId);

    return (
      <div className="space-y-6">
        <button onClick={() => setSelectedStudent(null)} className="inline-flex items-center gap-1.5 text-[14px] font-medium cursor-pointer" style={{ color: 'var(--school-color)' }}>
          <ArrowLeft className="w-4 h-4" />
          Back to students
        </button>

        <div className="panel p-6">
          <IdentityBlock
            size="lg"
            name={selectedStudent.name}
            subtitle={`Class ${selectedStudent.classId}, Roll no. ${selectedStudent.rollNo}`}
            detail={`Admission no. ${selectedStudent.admissionNo}`}
            extra={`Class teacher: ${ct?.name ?? '—'}`}
          />
          <div className="mt-5 flex flex-wrap gap-1 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
            {(['overview', 'attendance', 'results', 'family', 'history'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setProfileTab(t)}
                className="px-3.5 py-2 rounded-[6px] text-[13px] font-medium capitalize cursor-pointer"
                style={
                  profileTab === t
                    ? { backgroundColor: 'var(--school-color)', color: 'var(--school-color-fg)' }
                    : { color: 'var(--ink-muted)' }
                }
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {profileTab === 'overview' && (
          <div className="space-y-4">
            <div className="panel p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[15px] font-semibold" style={{ color: 'var(--ink)' }}>Attendance this month</h3>
                <span className="text-[14px] font-semibold tabular-nums" style={{ color: 'var(--ink)' }}>{pct}%</span>
              </div>
              <RegisterStrip days={getStudentRegisterStrip(selectedStudent.studentId, 20)} />
            </div>
            <PerformanceChart studentId={selectedStudent.studentId} />
          </div>
        )}

        {profileTab === 'attendance' && (
          <div className="panel p-5 space-y-4">
            <h3 className="text-[15px] font-semibold" style={{ color: 'var(--ink)' }}>
              Recent register strip ({pct}% session attendance)
            </h3>
            <RegisterStrip days={getStudentRegisterStrip(selectedStudent.studentId, 30)} />
            <div className="divide-y pt-2" style={{ borderColor: 'var(--border)' }}>
              {data.attendance
                .filter((a) => a.studentId === selectedStudent.studentId && a.status !== 'P')
                .slice(-8)
                .reverse()
                .map((rec) => (
                  <div key={rec.recordId} className="py-2.5 flex items-center justify-between gap-4 text-[13px]">
                    <span className="tabular-nums font-medium" style={{ color: 'var(--ink)' }}>{rec.date}</span>
                    <span style={{ color: rec.status === 'A' ? 'var(--absent)' : 'var(--late)' }}>
                      {rec.status === 'A' ? 'Absent' : `Late (${rec.lateTime ?? 'after cutoff'})`}
                    </span>
                    <span style={{ color: 'var(--ink-muted)' }}>{rec.parentReason ?? 'No reason recorded'}</span>
                  </div>
                ))}
            </div>
          </div>
        )}

        {profileTab === 'results' && (
          <div className="panel overflow-hidden">
            {stuReports.length === 0 ? (
              <p className="p-6 text-[14px]" style={{ color: 'var(--ink-muted)' }}>
                No report cards published yet for {selectedStudent.name}.
              </p>
            ) : (
              <table className="w-full text-[14px]">
                <thead>
                  <tr className="border-b text-[13px]" style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}>
                    <th className="py-2.5 px-5 text-left font-medium">Exam</th>
                    <th className="py-2.5 px-4 text-right font-medium">Percentage</th>
                    <th className="py-2.5 px-4 text-right font-medium">Grade</th>
                    <th className="py-2.5 px-5 text-right font-medium">Parent signature</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
                  {stuReports.map((rc) => (
                    <tr key={rc.cardId}>
                      <td className="py-3 px-5 font-medium" style={{ color: 'var(--ink)' }}>{rc.examName}</td>
                      <td className="py-3 px-4 text-right tabular-nums">{rc.percentage.toFixed(1)}%</td>
                      <td className="py-3 px-4 text-right font-semibold">{rc.grade}</td>
                      <td className="py-3 px-5 text-right text-[13px]" style={{ color: rc.parentSigned ? 'var(--present)' : 'var(--late)' }}>
                        {rc.parentSigned ? 'Signed' : 'Pending'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {profileTab === 'family' && fam && (
          <div className="panel p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 text-[14px]">
              <p className="font-semibold" style={{ color: 'var(--ink)' }}>{fam.name}</p>
              <p className="tabular-nums" style={{ color: 'var(--ink-muted)' }}>Family login: {fam.loginId} · {fam.phone}</p>
              <p className="tabular-nums" style={{ color: 'var(--ink-muted)' }}>Current 4-digit parent PIN: <strong>{fam.pin}</strong></p>
            </div>
            <button onClick={() => resetFamilyPin(fam.uid)} className="btn-secondary px-4 text-[13px] cursor-pointer">
              Reset parent PIN
            </button>
          </div>
        )}

        {profileTab === 'history' && (
          <div className="panel p-5 space-y-2">
            {selectedStudent.historyNotes.map((h, i) => (
              <div key={i} className="text-[14px] flex items-start gap-3">
                <span className="tabular-nums text-[12px] shrink-0 mt-0.5" style={{ color: 'var(--ink-muted)' }}>{h.date}</span>
                <span style={{ color: 'var(--ink)' }}>{h.text}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-serif-school font-semibold" style={{ color: 'var(--ink)' }}>Students</h1>
          <p className="text-[14px]" style={{ color: 'var(--ink-muted)' }}>
            {filtered.length} students · Click any student to open their full record.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setShowCsv(true)} className="btn-secondary inline-flex items-center gap-1.5 px-3 text-[13px] cursor-pointer">
            <Upload className="w-4 h-4" />
            Import from Excel/CSV
          </button>
          <button onClick={() => setShowPromoteConfirm(true)} className="btn-secondary px-3 text-[13px] cursor-pointer">
            Promote class
          </button>
          <button onClick={() => setShowAdd(true)} className="btn-primary inline-flex items-center gap-1.5 px-3.5 text-[13px] cursor-pointer">
            <Plus className="w-4 h-4" />
            Add student
          </button>
        </div>
      </div>

      {issuedCred && (
        <div className="panel p-4 flex flex-wrap items-center justify-between gap-3" style={{ borderColor: 'var(--present)', backgroundColor: 'var(--present-bg)' }}>
          <p className="text-[13px] tabular-nums" style={{ color: 'var(--present)' }}>
            Family login issued: <strong>{issuedCred.loginId}</strong> · Admission no. <strong>{issuedCred.admissionNo}</strong> · Parent PIN <strong>{issuedCred.pin}</strong>
          </p>
          <button onClick={() => setIssuedCred(null)} className="p-1 cursor-pointer" style={{ color: 'var(--present)' }}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className="input-field px-3">
          <option value="all">All classes ({data.students.length})</option>
          {data.classes.map((c) => (
            <option key={c.classId} value={c.classId}>
              Class {c.classId} ({data.students.filter((s) => s.classId === c.classId).length})
            </option>
          ))}
        </select>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search student name or admission no."
          className="input-field px-3 flex-1 min-w-[220px]"
        />
      </div>

      <div className="panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-[14px]">
            <thead>
              <tr className="border-b text-[13px]" style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}>
                <th className="py-2.5 px-5 text-left font-medium">Student name</th>
                <th className="py-2.5 px-4 text-left font-medium">Class</th>
                <th className="py-2.5 px-4 text-right font-medium">Roll no.</th>
                <th className="py-2.5 px-4 text-left font-medium">Family login</th>
                <th className="py-2.5 px-5 text-right font-medium">Attendance %</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {filtered.slice(0, 50).map((s) => {
                const fam = data.families.find((f) => f.uid === s.familyUid);
                const pct = getStudentAttendancePct(s.studentId);
                return (
                  <tr
                    key={s.studentId}
                    onClick={() => { setSelectedStudent(s); setProfileTab('overview'); }}
                    className="cursor-pointer hover:opacity-85 transition-opacity"
                  >
                    <td className="py-3 px-5">
                      <span className="font-serif-school font-semibold text-[15px]" style={{ color: 'var(--ink)' }}>
                        {s.name}
                      </span>
                      <span className="ml-2 text-[12px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                        {s.admissionNo}
                      </span>
                    </td>
                    <td className="py-3 px-4">{s.classId}</td>
                    <td className="py-3 px-4 text-right tabular-nums">{s.rollNo}</td>
                    <td className="py-3 px-4 text-[13px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                      {fam?.loginId ?? '—'}
                    </td>
                    <td className="py-3 px-5 text-right font-semibold tabular-nums" style={{ color: pct < 80 ? 'var(--absent)' : 'var(--ink)' }}>
                      {pct}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filtered.length > 50 && (
          <p className="px-5 py-3 text-[12px] border-t" style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}>
            Showing first 50 of {filtered.length} students. Filter by class to see a full section.
          </p>
        )}
      </div>

      {/* Add Student Dialog */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-[10px] border p-6 shadow-xl" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
            <h3 className="text-[18px] font-semibold mb-4" style={{ color: 'var(--ink)' }}>Add student</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const roll = data.students.filter((s) => s.classId === newClass).length + 1;
                const cred = addStudent({ name: newName, classId: newClass, rollNo: roll, familyName: newFamily, phone: newPhone });
                setIssuedCred(cred);
                setNewName(''); setNewFamily(''); setNewPhone('');
                setShowAdd(false);
              }}
              className="space-y-3"
            >
              <input required placeholder="Student name" value={newName} onChange={(e) => setNewName(e.target.value)} className="input-field w-full px-3" />
              <select value={newClass} onChange={(e) => setNewClass(e.target.value)} className="input-field w-full px-3">
                {data.classes.map((c) => <option key={c.classId} value={c.classId}>Class {c.classId}</option>)}
              </select>
              <input placeholder="Family name (optional)" value={newFamily} onChange={(e) => setNewFamily(e.target.value)} className="input-field w-full px-3" />
              <input placeholder="Parent phone" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} className="input-field w-full px-3" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowAdd(false)} className="btn-secondary px-4 text-[13px] cursor-pointer">Cancel</button>
                <button type="submit" className="btn-primary px-4 text-[13px] cursor-pointer">Save student</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CSV Import Dialog */}
      {showCsv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-[10px] border p-6 shadow-xl" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
            <h3 className="text-[18px] font-semibold mb-2" style={{ color: 'var(--ink)' }}>Import from Excel/CSV</h3>
            <p className="text-[13px] mb-3" style={{ color: 'var(--ink-muted)' }}>Paste rows formatted as <code>Name, Family</code>.</p>
            <select value={csvClass} onChange={(e) => setCsvClass(e.target.value)} className="input-field w-full px-3 mb-3">
              {data.classes.map((c) => <option key={c.classId} value={c.classId}>Target Class {c.classId}</option>)}
            </select>
            <textarea rows={4} value={csvText} onChange={(e) => setCsvText(e.target.value)} className="input-field w-full p-3" />
            <div className="flex justify-end gap-2 pt-4">
              <button onClick={() => setShowCsv(false)} className="btn-secondary px-4 text-[13px] cursor-pointer">Cancel</button>
              <button onClick={() => { importStudentsCsv(csvText, csvClass); setShowCsv(false); }} className="btn-primary px-4 text-[13px] cursor-pointer">Import students</button>
            </div>
          </div>
        </div>
      )}

      {/* Promote Class Confirm Dialog */}
      <ConfirmDialog
        open={showPromoteConfirm}
        title="Promote class"
        body={`Move all active students from Class ${promoteFrom} into Class ${promoteTo}? This updates their class teacher assignment and records the promotion in each student's history.`}
        confirmLabel={`Promote ${promoteFrom} to ${promoteTo}`}
        onCancel={() => setShowPromoteConfirm(false)}
        onConfirm={() => { promoteClass(promoteFrom, promoteTo); setShowPromoteConfirm(false); }}
      />
      {/* Quick selectors for promotion */}
      {showPromoteConfirm && (
        <div className="fixed bottom-4 right-4 z-[60] panel p-3 flex items-center gap-2 shadow-lg">
          <select value={promoteFrom} onChange={(e) => setPromoteFrom(e.target.value)} className="input-field px-2 text-[12px]">
            {data.classes.map((c) => <option key={c.classId} value={c.classId}>From {c.classId}</option>)}
          </select>
          <select value={promoteTo} onChange={(e) => setPromoteTo(e.target.value)} className="input-field px-2 text-[12px]">
            {data.classes.map((c) => <option key={c.classId} value={c.classId}>To {c.classId}</option>)}
          </select>
        </div>
      )}
    </div>
  );
};

export const AdminStaff: React.FC = () => {
  const { data, addTeacher, toggleTeacherActive, reviewLeave } = useCampus();
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [dept, setDept] = useState('Mathematics');
  const [quota, setQuota] = useState(15);
  const [deactivateTarget, setDeactivateTarget] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-serif-school font-semibold" style={{ color: 'var(--ink)' }}>Staff</h1>
          <p className="text-[14px]" style={{ color: 'var(--ink-muted)' }}>{data.staff.length} teachers · Leave requests and account assignments</p>
        </div>
        <button onClick={() => setShowAdd(true)} className="btn-primary inline-flex items-center gap-1.5 px-3.5 text-[13px] cursor-pointer">
          <Plus className="w-4 h-4" />
          Add teacher
        </button>
      </div>

      {/* Pending Leave Requests */}
      <section className="panel overflow-hidden">
        <div className="px-5 py-3.5 border-b" style={{ borderColor: 'var(--border)' }}>
          <h2 className="text-[16px] font-semibold" style={{ color: 'var(--ink)' }}>Leave requests</h2>
        </div>
        <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
          {data.leaves.map((lv) => (
            <div key={lv.leaveId} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-[14px] font-semibold" style={{ color: 'var(--ink)' }}>
                  {lv.teacherName} · <span className="tabular-nums font-normal">{lv.date} ({lv.days} day{lv.days > 1 ? 's' : ''})</span>
                </p>
                <p className="text-[13px]" style={{ color: 'var(--ink-muted)' }}>{lv.reason}</p>
              </div>
              {lv.status === 'pending' ? (
                <div className="flex items-center gap-2 shrink-0">
                  <button onClick={() => reviewLeave(lv.leaveId, 'approved')} className="btn-primary px-3 text-[13px] cursor-pointer">Approve</button>
                  <button onClick={() => reviewLeave(lv.leaveId, 'rejected')} className="btn-secondary px-3 text-[13px] cursor-pointer">Reject</button>
                </div>
              ) : (
                <span className="text-[13px] font-semibold capitalize" style={{ color: lv.status === 'approved' ? 'var(--present)' : 'var(--absent)' }}>
                  {lv.status}
                </span>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Staff Directory */}
      <section className="panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-[14px]">
            <thead>
              <tr className="border-b text-[13px]" style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}>
                <th className="py-2.5 px-5 text-left font-medium">Teacher</th>
                <th className="py-2.5 px-4 text-left font-medium">Subjects &amp; class teacher</th>
                <th className="py-2.5 px-4 text-left font-medium">Recent strip</th>
                <th className="py-2.5 px-4 text-right font-medium">Leave (taken / left)</th>
                <th className="py-2.5 px-5 text-right font-medium">Account</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {data.staff.map((t) => (
                <tr key={t.uid} className={t.active ? '' : 'opacity-60'}>
                  <td className="py-3 px-5">
                    <p className="font-serif-school font-semibold text-[15px]" style={{ color: 'var(--ink)' }}>{t.name}</p>
                    <p className="text-[12px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>{t.loginId} · {t.department}</p>
                  </td>
                  <td className="py-3 px-4 text-[13px]" style={{ color: 'var(--ink-muted)' }}>
                    {t.subjects.join(', ')}
                    {t.classTeacherOf && <span className="block font-semibold" style={{ color: 'var(--ink)' }}>Class teacher: {t.classTeacherOf}</span>}
                  </td>
                  <td className="py-3 px-4">
                    <RegisterStrip compact days={t.history.slice(-8).map((s) => ({ status: s }))} />
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums text-[13px]">
                    {t.leavesTaken} / {Math.max(0, t.leaveQuota - t.leavesTaken)} left
                  </td>
                  <td className="py-3 px-5 text-right whitespace-nowrap">
                    <button
                      onClick={() => (t.active ? setDeactivateTarget(t.uid) : toggleTeacherActive(t.uid))}
                      className="btn-secondary px-3 text-[12px] cursor-pointer"
                    >
                      {t.active ? 'Deactivate' : 'Reactivate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(deactivateTarget)}
        title="Deactivate staff account"
        body="Deactivating keeps this teacher's attendance, marks, and message history intact while blocking further access."
        confirmLabel="Deactivate"
        danger
        onCancel={() => setDeactivateTarget(null)}
        onConfirm={() => { if (deactivateTarget) toggleTeacherActive(deactivateTarget); setDeactivateTarget(null); }}
      />

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-[10px] border p-6 shadow-xl" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
            <h3 className="text-[18px] font-semibold mb-4" style={{ color: 'var(--ink)' }}>Add teacher</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addTeacher({ name, email, department: dept, subjects: [dept], leaveQuota: quota });
                setName(''); setEmail(''); setShowAdd(false);
              }}
              className="space-y-3"
            >
              <input required placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} className="input-field w-full px-3" />
              <input required type="email" placeholder="School email" value={email} onChange={(e) => setEmail(e.target.value)} className="input-field w-full px-3" />
              <input required placeholder="Department / Subject" value={dept} onChange={(e) => setDept(e.target.value)} className="input-field w-full px-3" />
              <input type="number" min={0} max={60} value={quota} onChange={(e) => setQuota(Number(e.target.value))} className="input-field w-full px-3" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowAdd(false)} className="btn-secondary px-4 text-[13px] cursor-pointer">Cancel</button>
                <button type="submit" className="btn-primary px-4 text-[13px] cursor-pointer">Save teacher</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export const AdminClassesTimetable: React.FC = () => {
  const { data, updateTimetableSlot } = useCampus();
  const [selectedClass, setSelectedClass] = useState('X-B');
  const [clashMsg, setClashMsg] = useState('');
  const days: WeekDay[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  const cls = data.classes.find((c) => c.classId === selectedClass) ?? data.classes[0];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-serif-school font-semibold" style={{ color: 'var(--ink)' }}>
            Classes and Timetable
          </h1>
          <p className="text-[14px]" style={{ color: 'var(--ink-muted)' }}>
            Change any period to test live teacher clash detection.
          </p>
        </div>
        <select value={selectedClass} onChange={(e) => { setSelectedClass(e.target.value); setClashMsg(''); }} className="input-field px-3">
          {data.classes.map((c) => (
            <option key={c.classId} value={c.classId}>
              Class {c.classId} ({c.room})
            </option>
          ))}
        </select>
      </div>

      {clashMsg && (
        <div className="panel px-4 py-3 text-[13px] font-medium" style={{ backgroundColor: 'var(--absent-bg)', borderColor: 'var(--absent)', color: 'var(--absent)' }}>
          {clashMsg}
        </div>
      )}

      <div className="panel overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="border-b" style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}>
              <th className="py-3 px-4 text-left font-medium">Period</th>
              {days.map((d) => (
                <th key={d} className="py-3 px-3 text-left font-medium">{d}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {[1, 2, 3, 4, 5, 6].map((p) => (
              <tr key={p}>
                <td className="py-3 px-4 font-semibold tabular-nums whitespace-nowrap" style={{ color: 'var(--ink)' }}>
                  P{p}
                  <span className="block text-[11px] font-normal" style={{ color: 'var(--ink-muted)' }}>{PERIOD_TIMES[p]}</span>
                </td>
                {days.map((d) => {
                  const slot = data.timetable.find((s) => s.classId === cls.classId && s.day === d && s.period === p);
                  const teacher = data.staff.find((t) => t.uid === slot?.teacherUid);
                  return (
                    <td key={d} className="py-2.5 px-3 align-top min-w-[140px]">
                      <select
                        value={slot?.subject ?? cls.subjects[0]}
                        onChange={(e) => {
                          const nextSubj = e.target.value;
                          const nextTeacher = cls.subjectTeachers[nextSubj];
                          const res = updateTimetableSlot(cls.classId, d, p, nextSubj, nextTeacher);
                          if (!res.ok) {
                            const tName = data.staff.find((t) => t.uid === nextTeacher)?.name ?? 'Teacher';
                            setClashMsg(`Clash detected: ${tName} is already teaching Class ${res.clashWith} on ${d} Period ${p}.`);
                          } else {
                            setClashMsg('');
                          }
                        }}
                        className="input-field w-full px-2 text-[12px]"
                      >
                        {cls.subjects.map((subj) => (
                          <option key={subj} value={subj}>{subj}</option>
                        ))}
                      </select>
                      <p className="text-[11px] mt-1 truncate" style={{ color: 'var(--ink-muted)' }}>
                        {teacher?.shortName ?? '—'}
                      </p>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminExamsResults: React.FC = () => {
  const { data, reviewUnlockRequest, saveBoardMarks } = useCampus();
  const [boardClass, setBoardClass] = useState('X-B');
  const [boardSubject, setBoardSubject] = useState('Mathematics');
  const [unlockTarget, setUnlockTarget] = useState<string | null>(null);
  const [draftBoard, setDraftBoard] = useState<Record<string, string>>({});

  const boardCls = data.classes.find((c) => c.classId === boardClass) ?? data.classes[1];
  const boardStudents = data.students.filter((s) => s.classId === boardCls.classId).slice(0, 8);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-serif-school font-semibold" style={{ color: 'var(--ink)' }}>
          Exams and Results
        </h1>
        <p className="text-[14px]" style={{ color: 'var(--ink-muted)' }}>
          Exam schemes assigned per class group, completion tracking, unlock approvals, and official Board results.
        </p>
      </div>

      {/* Exam Schemes */}
      <section className="panel overflow-hidden">
        <div className="px-5 py-3.5 border-b" style={{ borderColor: 'var(--border)' }}>
          <h2 className="text-[16px] font-semibold" style={{ color: 'var(--ink)' }}>Exam schemes by class</h2>
        </div>
        <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
          {data.examSchemes.map((sc) => (
            <div key={sc.schemeId} className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-[14px] font-semibold" style={{ color: 'var(--ink)' }}>
                  {sc.name} · Classes {sc.classIds.join(', ')}
                </p>
                <p className="text-[13px]" style={{ color: 'var(--ink-muted)' }}>
                  {sc.exams.map((e) => e.name).join(' → ')}
                </p>
              </div>
              {sc.schemeId === 'scheme_xi' && (
                <span className="text-[12px]" style={{ color: 'var(--ink-muted)' }}>No Unit Test 1</span>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Unlock Requests */}
      <section className="panel overflow-hidden">
        <div className="px-5 py-3.5 border-b" style={{ borderColor: 'var(--border)' }}>
          <h2 className="text-[16px] font-semibold" style={{ color: 'var(--ink)' }}>Mark unlock requests</h2>
        </div>
        <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
          {data.unlockRequests.map((req) => (
            <div key={req.requestId} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-[14px] font-semibold" style={{ color: 'var(--ink)' }}>
                  {req.teacherName} · Class {req.classId} ({req.subject})
                </p>
                <p className="text-[13px]" style={{ color: 'var(--ink-muted)' }}>{req.reason}</p>
              </div>
              {req.status === 'pending' ? (
                <div className="flex gap-2 shrink-0">
                  <button onClick={() => setUnlockTarget(req.requestId)} className="btn-primary px-3 text-[13px] cursor-pointer">Unlock marks</button>
                  <button onClick={() => reviewUnlockRequest(req.requestId, false)} className="btn-secondary px-3 text-[13px] cursor-pointer">Reject</button>
                </div>
              ) : (
                <span className="text-[13px] font-semibold capitalize" style={{ color: req.status === 'approved' ? 'var(--present)' : 'var(--absent)' }}>
                  {req.status}
                </span>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Official Board Result Entry (Admin Only) */}
      <section className="panel overflow-hidden">
        <div className="px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3" style={{ borderColor: 'var(--border)' }}>
          <div>
            <h2 className="text-[16px] font-semibold" style={{ color: 'var(--ink)' }}>
              Board result entry (Admin only)
            </h2>
            <p className="text-[13px]" style={{ color: 'var(--ink-muted)' }}>
              Teachers cannot enter or edit official Board marks.
            </p>
          </div>
          <div className="flex gap-2">
            <select value={boardClass} onChange={(e) => setBoardClass(e.target.value)} className="input-field px-3">
              <option value="X-B">Class X-B</option>
              <option value="XII-A">Class XII-A</option>
            </select>
            <select value={boardSubject} onChange={(e) => setBoardSubject(e.target.value)} className="input-field px-3">
              {boardCls.subjects.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[14px]">
            <thead>
              <tr className="border-b text-[13px]" style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}>
                <th className="py-2.5 px-5 text-left font-medium">Roll no.</th>
                <th className="py-2.5 px-4 text-left font-medium">Student name</th>
                <th className="py-2.5 px-5 text-right font-medium">Board result (/100)</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {boardStudents.map((stu) => {
                const existing = data.marks.find((m) => m.examId === 'board' && m.studentId === stu.studentId && m.subject === boardSubject);
                const val = draftBoard[stu.studentId] ?? (existing?.score !== null && existing?.score !== undefined ? String(existing.score) : '');
                return (
                  <tr key={stu.studentId}>
                    <td className="py-2.5 px-5 tabular-nums">{stu.rollNo}</td>
                    <td className="py-2.5 px-4 font-serif-school font-medium">{stu.name}</td>
                    <td className="py-2.5 px-5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={val}
                          onChange={(e) => setDraftBoard((prev) => ({ ...prev, [stu.studentId]: e.target.value }))}
                          className="input-field w-20 px-2 text-right tabular-nums"
                        />
                        <button
                          onClick={() => {
                            const num = Number(val);
                            if (val !== '' && !Number.isNaN(num) && num >= 0 && num <= 100) {
                              saveBoardMarks('board', boardCls.classId, stu.studentId, boardSubject, num, false);
                            }
                          }}
                          className="btn-secondary px-3 text-[12px] cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(unlockTarget)}
        title="Unlock submitted marks"
        body="This allows the subject teacher to edit locked marks again. This action is recorded in the activity log."
        confirmLabel="Approve unlock"
        onCancel={() => setUnlockTarget(null)}
        onConfirm={() => { if (unlockTarget) reviewUnlockRequest(unlockTarget, true); setUnlockTarget(null); }}
      />
    </div>
  );
};
