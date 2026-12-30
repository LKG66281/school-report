import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useCampus } from '../context/CampusContext';

interface Props {
  studentId: string;
  compact?: boolean;
}

const PALETTE = ['#17264D', '#8E2C3B', '#1E7F5C', '#8F5F00', '#3B6EA5', '#6B5B95'];

export const PerformanceChart: React.FC<Props> = ({ studentId, compact = false }) => {
  const { data, theme } = useCampus();
  const [mode, setMode] = useState<'line' | 'bars' | 'yearly'>('line');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');

  const student = data.students.find((s) => s.studentId === studentId);
  const cls = data.classes.find((c) => c.classId === student?.classId);
  const scheme = data.examSchemes.find((sc) => sc.schemeId === cls?.schemeId);
  const exams = useMemo(() => (scheme?.exams ?? []).filter((e) => !e.isBoard), [scheme]);
  const subjects = useMemo(() => cls?.subjects ?? [], [cls]);

  // Overall & per-subject trajectory — missing exam is null (gap, never zero!)
  const examData = useMemo(() => {
    return exams.map((exam) => {
      const row: Record<string, string | number | null> = {
        exam: exam.name,
      };
      let totalPct = 0;
      let count = 0;
      for (const subj of subjects) {
        const m = data.marks.find(
          (mk) => mk.examId === exam.examId && mk.studentId === studentId && mk.subject === subj
        );
        if (m && !m.isAbsent && m.score !== null) {
          const pct = Math.round((m.score / m.maxMarks) * 1000) / 10;
          row[subj] = pct;
          totalPct += pct;
          count++;
        } else {
          row[subj] = null; // gap, never zero
        }
      }
      row.Overall = count > 0 ? Math.round((totalPct / count) * 10) / 10 : null;
      return row;
    });
  }, [exams, subjects, data.marks, studentId]);

  const yearlyData = useMemo(() => {
    const prev = data.previousYearResults[studentId] ?? [
      { session: '2024-25', percentage: 79.5 },
      { session: '2025-26', percentage: 82.1 },
    ];
    const valid = examData.filter((d) => typeof d.Overall === 'number') as { Overall: number }[];
    const currentAvg =
      valid.length > 0
        ? Math.round((valid.reduce((s, x) => s + x.Overall, 0) / valid.length) * 10) / 10
        : 0;
    return [...prev, { session: data.settings.session, percentage: currentAvg }];
  }, [data.previousYearResults, data.settings.session, studentId, examData]);

  // Plain-English takeaway sentence under the chart
  const summarySentence = useMemo(() => {
    if (mode === 'yearly' && yearlyData.length >= 2) {
      const first = yearlyData[yearlyData.length - 2];
      const latest = yearlyData[yearlyData.length - 1];
      const diff = Math.round((latest.percentage - first.percentage) * 10) / 10;
      if (diff > 0) return `Overall average rose ${diff} points compared with ${first.session}.`;
      if (diff < 0) return `Overall average changed by ${diff} points compared with ${first.session}.`;
      return `Overall average remained steady compared with ${first.session}.`;
    }
    const targetKey = subjectFilter === 'all' ? 'Overall' : subjectFilter;
    const populated = examData.filter((d) => typeof d[targetKey] === 'number');
    if (populated.length < 2) return `Not enough exams recorded yet to show a trend for ${targetKey}.`;
    const prev = populated[populated.length - 2];
    const last = populated[populated.length - 1];
    const diff = Math.round((Number(last[targetKey]) - Number(prev[targetKey])) * 10) / 10;
    if (diff > 0) return `${targetKey} rose ${diff} points since ${prev.exam}.`;
    if (diff < 0) return `${targetKey} fell ${Math.abs(diff)} points since ${prev.exam}.`;
    return `${targetKey} stayed unchanged since ${prev.exam}.`;
  }, [mode, yearlyData, examData, subjectFilter]);

  const gridColor = theme === 'dark' ? '#2C3854' : '#E2E7EE';
  const axisColor = theme === 'dark' ? '#9BA7C0' : '#52607D';
  const tooltipStyle = {
    backgroundColor: theme === 'dark' ? '#1B2438' : '#FFFFFF',
    borderColor: theme === 'dark' ? '#2C3854' : '#D9DFE8',
    borderRadius: '6px',
    fontSize: '13px',
    color: theme === 'dark' ? '#E6EAF5' : '#17264D',
  };

  return (
    <div className="panel p-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <h3 className="text-[18px] font-semibold" style={{ color: 'var(--ink)' }}>
          {compact ? 'Progress this session' : 'Academic progress'}
        </h3>

        {!compact && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              aria-label="Filter by subject"
              className="input-field px-3"
            >
              <option value="all">Overall average</option>
              {subjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <div className="inline-flex rounded-[6px] border p-0.5" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-subtle)' }}>
              {([
                { id: 'line', label: 'Line' },
                { id: 'bars', label: 'By subject' },
                { id: 'yearly', label: 'Year by year' },
              ] as const).map((t) => (
                <button
                  key={t.id}
                  onClick={() => setMode(t.id)}
                  className="px-3 py-1.5 text-[13px] font-medium rounded-[4px] cursor-pointer"
                  style={
                    mode === t.id
                      ? { backgroundColor: 'var(--surface)', color: 'var(--ink)' }
                      : { color: 'var(--ink-muted)' }
                  }
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className={compact ? 'h-52 w-full' : 'h-72 w-full'}>
        <ResponsiveContainer width="100%" height="100%">
          {mode === 'yearly' ? (
            <BarChart data={yearlyData} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="session" stroke={axisColor} tick={{ fontSize: 12 }} />
              <YAxis domain={[0, 100]} stroke={axisColor} tick={{ fontSize: 12 }} unit="%" />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar dataKey="percentage" name="Session average" fill={theme === 'dark' ? '#E0909C' : '#8E2C3B'} radius={[4, 4, 0, 0]} maxBarSize={44} />
            </BarChart>
          ) : mode === 'bars' ? (
            <BarChart data={examData} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="exam" stroke={axisColor} tick={{ fontSize: 12 }} />
              <YAxis domain={[0, 100]} stroke={axisColor} tick={{ fontSize: 12 }} unit="%" />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              {(subjectFilter === 'all' ? subjects : [subjectFilter]).map((subj, idx) => (
                <Bar key={subj} dataKey={subj} fill={PALETTE[idx % PALETTE.length]} radius={[3, 3, 0, 0]} maxBarSize={26} />
              ))}
            </BarChart>
          ) : (
            <LineChart data={examData} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="exam" stroke={axisColor} tick={{ fontSize: 12 }} />
              <YAxis domain={[0, 100]} stroke={axisColor} tick={{ fontSize: 12 }} unit="%" />
              <Tooltip contentStyle={tooltipStyle} />
              <Line
                type="monotone"
                dataKey={subjectFilter === 'all' ? 'Overall' : subjectFilter}
                stroke={theme === 'dark' ? '#E0909C' : '#8E2C3B'}
                strokeWidth={2.5}
                connectNulls={false}
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>

      <p className="mt-3 text-[13px]" style={{ color: 'var(--ink-muted)' }}>
        {summarySentence}
      </p>
    </div>
  );
};
