import React, { useState } from 'react';
import { useCampus } from '../../context/CampusContext';
import { getAccessibleForeground, getContrastRatio } from '../../lib/contrast';
import { MessagingCenter } from '../MessagingCenter';
import { AdminToday } from './AdminToday';
import { AdminClassesTimetable, AdminExamsResults, AdminStaff, AdminStudents } from './AdminManagement';

export type AdminTab = 'today' | 'students' | 'staff' | 'classes' | 'exams' | 'messages' | 'notices' | 'settings';

export const AdminDashboard: React.FC<{ activeTab: AdminTab; onNavigate: (t: AdminTab) => void }> = ({ activeTab, onNavigate }) => {
  const { data, publishNotice, updateSettings } = useCampus();

  // Notices
  const [nTitle, setNTitle] = useState('');
  const [nBody, setNBody] = useState('');
  const [nAudience, setNAudience] = useState<'all' | 'staff' | 'classes'>('all');
  const [nClasses, setNClasses] = useState<string[]>(['X-B']);

  // Settings
  const [schoolName, setSchoolName] = useState(data.settings.schoolName);
  const [motto, setMotto] = useState(data.settings.motto);
  const [address, setAddress] = useState(data.settings.address);
  const [color, setColor] = useState(data.settings.schoolColor);
  const [startTime, setStartTime] = useState(data.settings.schoolStartTime);
  const [cutoff, setCutoff] = useState(data.settings.lateCutoffTime);
  const [showRank, setShowRank] = useState(data.settings.showRank);

  if (activeTab === 'today') return <AdminToday onNavigate={(t) => onNavigate(t)} />;
  if (activeTab === 'students') return <AdminStudents />;
  if (activeTab === 'staff') return <AdminStaff />;
  if (activeTab === 'classes') return <AdminClassesTimetable />;
  if (activeTab === 'exams') return <AdminExamsResults />;

  if (activeTab === 'messages') {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-[28px] font-serif-school font-semibold" style={{ color: 'var(--ink)' }}>Messages</h1>
          <p className="text-[14px]" style={{ color: 'var(--ink-muted)' }}>Audited school-wide communication record.</p>
        </div>
        <MessagingCenter role="admin" />
      </div>
    );
  }

  if (activeTab === 'notices') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-[28px] font-serif-school font-semibold" style={{ color: 'var(--ink)' }}>Notices</h1>
          <p className="text-[14px]" style={{ color: 'var(--ink-muted)' }}>Publish announcements to the whole school, staff, or selected classes.</p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!nTitle.trim() || !nBody.trim()) return;
            publishNotice(nTitle, nBody, nAudience, nAudience === 'classes' ? nClasses : []);
            setNTitle(''); setNBody('');
          }}
          className="panel p-5 space-y-4 max-w-2xl"
        >
          <h2 className="text-[16px] font-semibold" style={{ color: 'var(--ink)' }}>Write a notice</h2>
          <input required value={nTitle} onChange={(e) => setNTitle(e.target.value)} placeholder="Notice title" className="input-field w-full px-3" />
          <textarea required rows={3} value={nBody} onChange={(e) => setNBody(e.target.value)} placeholder="Write notice text..." className="input-field w-full p-3" />
          <div className="flex flex-wrap items-center gap-3">
            <select value={nAudience} onChange={(e) => setNAudience(e.target.value as 'all' | 'staff' | 'classes')} className="input-field px-3">
              <option value="all">Whole school</option>
              <option value="staff">Staff only</option>
              <option value="classes">Chosen classes</option>
            </select>
            {nAudience === 'classes' && (
              <div className="flex flex-wrap gap-2">
                {data.classes.map((c) => {
                  const active = nClasses.includes(c.classId);
                  return (
                    <button
                      type="button"
                      key={c.classId}
                      onClick={() => setNClasses((prev) => active ? prev.filter((x) => x !== c.classId) : [...prev, c.classId])}
                      className="px-3 py-1.5 rounded-[6px] border text-[13px] cursor-pointer"
                      style={active ? { backgroundColor: 'var(--school-color)', color: 'var(--school-color-fg)', borderColor: 'transparent' } : { borderColor: 'var(--border)', color: 'var(--ink-muted)' }}
                    >
                      {c.classId}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <button type="submit" className="btn-primary px-5 text-[14px] cursor-pointer">Publish notice</button>
        </form>

        <div className="panel divide-y overflow-hidden" style={{ borderColor: 'var(--border)' }}>
          {data.notices.map((n) => (
            <article key={n.noticeId} className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]" style={{ color: 'var(--ink-muted)' }}>
                <span>
                  {n.audience === 'all' ? 'Whole school' : n.audience === 'staff' ? 'Staff only' : `Classes ${n.targetClasses.join(', ')}`}
                  {' · '}{n.authorName}
                </span>
                <span className="tabular-nums">{n.publishedAt.slice(0, 10)}</span>
              </div>
              <h3 className="text-[16px] font-semibold mt-1" style={{ color: 'var(--ink)' }}>{n.title}</h3>
              <p className="text-[14px] mt-1 leading-relaxed" style={{ color: 'var(--ink-muted)' }}>{n.body}</p>
            </article>
          ))}
        </div>
      </div>
    );
  }

  // Settings + Activity Log
  const fgForColor = getAccessibleForeground(color);
  const ratio = getContrastRatio(color, fgForColor);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-serif-school font-semibold" style={{ color: 'var(--ink)' }}>Settings</h1>
        <p className="text-[14px]" style={{ color: 'var(--ink-muted)' }}>School identity, timing cutoffs, contrast-checked colour, grading bands, and activity log.</p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          updateSettings({ schoolName, motto, address, schoolColor: color, schoolStartTime: startTime, lateCutoffTime: cutoff, showRank });
        }}
        className="panel p-5 space-y-4 max-w-2xl"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[13px] font-medium mb-1" style={{ color: 'var(--ink-muted)' }}>School name</label>
            <input value={schoolName} onChange={(e) => setSchoolName(e.target.value)} className="input-field w-full px-3" />
          </div>
          <div>
            <label className="block text-[13px] font-medium mb-1" style={{ color: 'var(--ink-muted)' }}>Motto</label>
            <input value={motto} onChange={(e) => setMotto(e.target.value)} className="input-field w-full px-3" />
          </div>
        </div>
        <div>
          <label className="block text-[13px] font-medium mb-1" style={{ color: 'var(--ink-muted)' }}>Address</label>
          <input value={address} onChange={(e) => setAddress(e.target.value)} className="input-field w-full px-3" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-[13px] font-medium mb-1" style={{ color: 'var(--ink-muted)' }}>School colour</label>
            <div className="flex items-center gap-2">
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-10 w-12 rounded cursor-pointer border" style={{ borderColor: 'var(--border)' }} />
              <span className="text-[12px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                {color.toUpperCase()} · {ratio}:1
              </span>
            </div>
          </div>
          <div>
            <label className="block text-[13px] font-medium mb-1" style={{ color: 'var(--ink-muted)' }}>School start</label>
            <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="input-field w-full px-3" />
          </div>
          <div>
            <label className="block text-[13px] font-medium mb-1" style={{ color: 'var(--ink-muted)' }}>Late cutoff</label>
            <input type="time" value={cutoff} onChange={(e) => setCutoff(e.target.value)} className="input-field w-full px-3" />
          </div>
        </div>
        <label className="flex items-center gap-2 text-[14px] cursor-pointer" style={{ color: 'var(--ink)' }}>
          <input type="checkbox" checked={showRank} onChange={(e) => setShowRank(e.target.checked)} />
          Show class rank on report cards and Family Portal
        </label>
        <div className="flex items-center gap-3 pt-1">
          <button type="submit" className="px-5 min-h-[40px] rounded-[6px] text-[14px] font-semibold cursor-pointer" style={{ backgroundColor: color, color: fgForColor }}>
            Save settings
          </button>
          <span className="text-[12px]" style={{ color: 'var(--ink-muted)' }}>
            Button text automatically uses {fgForColor === '#FFFFFF' ? 'white' : 'ink'} for legibility.
          </span>
        </div>
      </form>

      {/* Activity Log */}
      <section className="panel overflow-hidden">
        <div className="px-5 py-3.5 border-b" style={{ borderColor: 'var(--border)' }}>
          <h2 className="text-[16px] font-semibold" style={{ color: 'var(--ink)' }}>Activity log</h2>
        </div>
        <div className="divide-y max-h-80 overflow-y-auto" style={{ borderColor: 'var(--border)' }}>
          {data.auditLog.map((log) => (
            <div key={log.logId} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[13px]">
              <span style={{ color: 'var(--ink)' }}>
                <strong>{log.actorName}</strong> — {log.action}
              </span>
              <span className="tabular-nums text-[12px] shrink-0" style={{ color: 'var(--ink-muted)' }}>
                {new Date(log.timestamp).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
