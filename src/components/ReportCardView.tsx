import React from 'react';
import { Check, Printer } from 'lucide-react';
import { useCampus } from '../context/CampusContext';
import type { ReportCardDoc } from '../types/campus';
import { SchoolCrest } from './ui/SchoolCrest';

interface Props {
  card: ReportCardDoc;
  onRequestSign?: () => void;
}

/**
 * Printable A4 Paper Report Card.
 * Intentionally renders as crisp white institutional paper in BOTH light and dark themes.
 */
export const ReportCardView: React.FC<Props> = ({ card, onRequestSign }) => {
  const { data } = useCampus();
  const { settings } = data;
  const student = data.students.find((s) => s.studentId === card.studentId);
  const ct = data.staff.find((t) => t.uid === student?.classTeacherUid);

  return (
    <div className="space-y-3">
      {/* Action bar outside paper */}
      <div className="no-print flex flex-wrap items-center justify-end gap-2">
        <button onClick={() => window.print()} className="btn-secondary inline-flex items-center gap-2 px-4 text-[13px] cursor-pointer">
          <Printer className="w-4 h-4" />
          Download PDF / Print
        </button>
        {onRequestSign && !card.parentSigned && (
          <button onClick={onRequestSign} className="btn-primary inline-flex items-center gap-2 px-4 text-[13px] cursor-pointer">
            <Check className="w-4 h-4" />
            Acknowledge and sign (PIN)
          </button>
        )}
      </div>

      {/* Crisp A4 paper surface */}
      <article className="paper-card p-6 sm:p-10 mx-auto max-w-3xl">
        {/* School header */}
        <header className="flex flex-col sm:flex-row items-center sm:items-start justify-between gap-4 pb-5 border-b-2" style={{ borderColor: '#17264D' }}>
          <div className="flex items-center gap-3.5 text-center sm:text-left">
            <SchoolCrest src={settings.crestDataUrl} shortName={settings.shortName} color={settings.schoolColor} size={48} />
            <div>
              <h2 className="font-serif-school text-[22px] font-bold leading-tight text-[#17264D]">
                {settings.schoolName}
              </h2>
              <p className="text-[13px] text-[#52607D] mt-0.5">{settings.address}</p>
            </div>
          </div>
          <div className="text-center sm:text-right shrink-0">
            <p className="text-[13px] font-semibold text-[#17264D]">{card.examName} Report Card</p>
            <p className="text-[13px] text-[#52607D] tabular-nums">Session {card.session}</p>
          </div>
        </header>

        {/* Student identity block */}
        <div className="py-5 border-b border-[#D4DBE6] grid grid-cols-1 sm:grid-cols-2 gap-4 text-[14px]">
          <div>
            <p className="font-serif-school text-[22px] font-semibold text-[#17264D] leading-snug">
              {card.studentName}
            </p>
            <p className="text-[#52607D] mt-0.5">Class {card.classId}, Roll no. {card.rollNo}</p>
            <p className="text-[#52607D] tabular-nums">Admission no. {card.admissionNo}</p>
          </div>
          <div className="sm:text-right space-y-0.5 text-[13px] text-[#52607D]">
            <p>Class teacher: <span className="font-medium text-[#17264D]">{ct?.name ?? card.verifiedBy}</span></p>
            <p>Attendance: <span className="font-semibold text-[#17264D] tabular-nums">{card.attendancePercent}%</span></p>
            <p>Report version: <span className="tabular-nums">v{card.version}</span></p>
          </div>
        </div>

        {/* Marks Table */}
        <div className="py-5 overflow-x-auto">
          <table className="w-full text-[14px] border-collapse">
            <thead>
              <tr className="border-b-2 border-[#17264D] text-[13px] text-[#52607D]">
                <th className="py-2 pr-3 text-left font-semibold">Subject</th>
                <th className="py-2 px-3 text-right font-semibold">Max marks</th>
                <th className="py-2 px-3 text-right font-semibold">Marks obtained</th>
                <th className="py-2 pl-3 text-right font-semibold">Grade</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4DBE6]">
              {card.subjects.map((subj) => (
                <tr key={subj.subject}>
                  <td className="py-2.5 pr-3 font-medium text-[#17264D]">
                    {subj.subject}
                    {subj.isBoardResult && (
                      <span className="ml-2 text-[12px] text-[#52607D]">(Board result)</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums text-[#52607D]">{subj.maxMarks}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-[#17264D]">
                    {subj.isAbsent ? 'AB' : subj.score ?? '—'}
                  </td>
                  <td className="py-2.5 pl-3 text-right tabular-nums font-semibold text-[#17264D]">{subj.grade}</td>
                </tr>
              ))}
              <tr className="border-t-2 border-[#17264D] font-bold text-[#17264D]">
                <td className="py-3 pr-3">Total</td>
                <td className="py-3 px-3 text-right tabular-nums">{card.maxMarks}</td>
                <td className="py-3 px-3 text-right tabular-nums">{card.totalMarks}</td>
                <td className="py-3 pl-3 text-right tabular-nums">{card.grade}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Summary strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 py-4 px-4 border border-[#D4DBE6] rounded-[6px] bg-[#F8FAFC] text-[13px]">
          <div>
            <p className="text-[#52607D]">Overall percentage</p>
            <p className="text-[20px] font-bold tabular-nums text-[#17264D]">{card.percentage.toFixed(1)}%</p>
          </div>
          <div>
            <p className="text-[#52607D]">Grade</p>
            <p className="text-[20px] font-bold text-[#17264D]">{card.grade}</p>
          </div>
          {settings.showRank && card.rank !== null && (
            <div>
              <p className="text-[#52607D]">Class rank</p>
              <p className="text-[20px] font-bold tabular-nums text-[#17264D]">
                {card.rank} of {card.classSize}
              </p>
            </div>
          )}
        </div>

        {/* Remarks */}
        <div className="py-5 border-b border-[#D4DBE6]">
          <p className="text-[13px] font-semibold text-[#52607D]">Class teacher remarks</p>
          <p className="text-[14px] text-[#17264D] mt-1 leading-relaxed">{card.remarks}</p>
        </div>

        {/* Verification & Parent Signature */}
        <footer className="pt-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-[13px]">
          <div>
            <p className="text-[#52607D]">
              Verified by <strong className="text-[#17264D]">{card.verifiedBy}</strong>
            </p>
            <p className="text-[#52607D] tabular-nums">
              {new Date(card.publishedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
            </p>
            <p className="text-[12px] text-[#52607D] mt-1 tabular-nums">
              Verification code: <strong className="text-[#17264D]">{card.verificationCode}</strong>
            </p>
          </div>

          <div className="sm:text-right">
            <p className="text-[#52607D]">Parent acknowledgement</p>
            {card.parentSigned ? (
              <>
                <p className="font-semibold text-[#1E7F5C]">{card.parentSignedBy ?? 'Parent'}</p>
                <p className="text-[12px] text-[#52607D] tabular-nums">
                  Signed {card.parentSignedAt ? new Date(card.parentSignedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : ''}
                </p>
              </>
            ) : (
              <p className="text-[#8F5F00] font-medium">Awaiting signature</p>
            )}
          </div>
        </footer>
      </article>
    </div>
  );
};
