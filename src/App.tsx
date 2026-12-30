import React, { useMemo, useState } from 'react';
import {
  Bell,
  BookOpen,
  CalendarDays,
  CalendarOff,
  ClipboardList,
  Database,
  FileCheck2,
  Home,
  LineChart,
  Megaphone,
  MessageSquare,
  Moon,
  MoreHorizontal,
  PenSquare,
  Search,
  Settings,
  Sun,
  UserCircle2,
  Users,
  X,
} from 'lucide-react';
import { CampusProvider, useCampus } from './context/CampusContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SignInModal } from './components/SignInModal';
import { FirebaseGuideModal } from './components/FirebaseGuideModal';
import { SchoolCrest } from './components/ui/SchoolCrest';
import { AdminDashboard, type AdminTab } from './components/dashboards/AdminDashboard';
import { TeacherDashboard, type TeacherTab } from './components/dashboards/TeacherDashboard';
import { ParentDashboard, type FamilyTab } from './components/dashboards/ParentDashboard';
import { TODAY_LABEL, type ViewPersona } from './types/campus';

interface NavItem {
  id: string;
  label: string;
  icon: React.FC<{ className?: string }>;
}

const ADMIN_NAV: NavItem[] = [
  { id: 'today', label: 'Today', icon: Home },
  { id: 'students', label: 'Students', icon: Users },
  { id: 'staff', label: 'Staff', icon: BookOpen },
  { id: 'classes', label: 'Classes and Timetable', icon: CalendarDays },
  { id: 'exams', label: 'Exams and Results', icon: ClipboardList },
  { id: 'messages', label: 'Messages', icon: MessageSquare },
  { id: 'notices', label: 'Notices', icon: Megaphone },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const CLASS_TEACHER_NAV: NavItem[] = [
  { id: 'today', label: 'Today', icon: Home },
  { id: 'myClass', label: 'My Class', icon: Users },
  { id: 'marks', label: 'Enter marks', icon: PenSquare },
  { id: 'messages', label: 'Messages', icon: MessageSquare },
  { id: 'leave', label: 'My leave', icon: CalendarOff },
  { id: 'notices', label: 'Notices', icon: Megaphone },
];

const TEACHER_NAV: NavItem[] = [
  { id: 'today', label: 'Today', icon: Home },
  { id: 'marks', label: 'Enter marks', icon: PenSquare },
  { id: 'leave', label: 'My leave', icon: CalendarOff },
  { id: 'messages', label: 'Messages', icon: MessageSquare },
  { id: 'notices', label: 'Notices', icon: Megaphone },
];

const FAMILY_NAV: NavItem[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'attendance', label: 'Attendance', icon: CalendarDays },
  { id: 'progress', label: 'Progress', icon: LineChart },
  { id: 'reports', label: 'Report cards', icon: FileCheck2 },
  { id: 'messages', label: 'Messages', icon: MessageSquare },
];

const PERSONA_OPTIONS: { id: ViewPersona; label: string }[] = [
  { id: 'admin', label: 'Admin' },
  { id: 'classTeacher', label: 'Class teacher' },
  { id: 'teacher', label: 'Subject teacher' },
  { id: 'family', label: 'Family' },
];

const CampusShell: React.FC = () => {
  const {
    theme,
    toggleTheme,
    demoMode,
    persona,
    setPersona,
    data,
    currentStaff,
    currentFamily,
    toasts,
    dismissToast,
  } = useCampus();

  const [adminTab, setAdminTab] = useState<AdminTab>('today');
  const [teacherTab, setTeacherTab] = useState<TeacherTab>('today');
  const [familyTab, setFamilyTab] = useState<FamilyTab>('home');

  const [signInOpen, setSignInOpen] = useState(false);
  const [firebaseOpen, setFirebaseOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const navItems = useMemo(() => {
    if (persona === 'admin') return ADMIN_NAV;
    if (persona === 'classTeacher') return CLASS_TEACHER_NAV;
    if (persona === 'teacher') return TEACHER_NAV;
    return FAMILY_NAV;
  }, [persona]);

  const activeTabId =
    persona === 'admin' ? adminTab : persona === 'family' ? familyTab : teacherTab;

  const selectTab = (id: string) => {
    setMoreOpen(false);
    if (persona === 'admin') setAdminTab(id as AdminTab);
    else if (persona === 'family') setFamilyTab(id as FamilyTab);
    else setTeacherTab(id as TeacherTab);
  };

  const handlePersonaChange = (next: ViewPersona) => {
    setPersona(next);
    setMoreOpen(false);
    setSearchQuery('');
    if (next === 'admin') setAdminTab('today');
    else if (next === 'family') setFamilyTab('home');
    else setTeacherTab('today');
  };

  // Mobile bottom nav: strictly at most 5 items; overflow goes under "More"
  const mobilePrimary = navItems.length > 5 ? navItems.slice(0, 4) : navItems;
  const mobileOverflow = navItems.length > 5 ? navItems.slice(4) : [];

  // Notifications popover pulls real recent records (no dead decorative bell!)
  const recentAlerts = useMemo(() => {
    const items: { id: string; title: string; subtitle: string }[] = [];
    const pendingLeaves = data.leaves.filter((l) => l.status === 'pending').length;
    const pendingUnlocks = data.unlockRequests.filter((u) => u.status === 'pending').length;
    if (persona === 'admin') {
      if (pendingLeaves > 0) {
        items.push({ id: 'lv', title: `${pendingLeaves} leave request(s) pending`, subtitle: 'Review under Staff' });
      }
      if (pendingUnlocks > 0) {
        items.push({ id: 'ur', title: `${pendingUnlocks} marks unlock request(s)`, subtitle: 'Review under Exams and Results' });
      }
      data.substitutions.slice(0, 2).forEach((s) => {
        items.push({
          id: s.subId,
          title: `Substitute assigned for ${s.classId} P${s.period}`,
          subtitle: s.subject,
        });
      });
    } else if (persona === 'family') {
      data.notices
        .filter((n) => n.audience === 'all' || n.audience === 'classes')
        .slice(0, 3)
        .forEach((n) => items.push({ id: n.noticeId, title: n.title, subtitle: n.publishedAt.slice(0, 10) }));
    } else {
      data.substitutions
        .filter((s) => s.substituteTeacherUid === currentStaff.uid)
        .forEach((s) =>
          items.push({
            id: s.subId,
            title: `Substitution: Class ${s.classId} Period ${s.period}`,
            subtitle: s.subject,
          })
        );
      data.notices
        .filter((n) => n.audience === 'all' || n.audience === 'staff')
        .slice(0, 2)
        .forEach((n) => items.push({ id: n.noticeId, title: n.title, subtitle: n.publishedAt.slice(0, 10) }));
    }
    return items.slice(0, 5);
  }, [data, persona, currentStaff.uid]);

  // Role-scoped quick search (hidden for Family per Section 9!)
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || persona === 'family') return [];
    const results: { id: string; label: string; sub: string; go: () => void }[] = [];
    const allowedStudents =
      persona === 'admin'
        ? data.students
        : data.students.filter((s) => currentStaff.classIds.includes(s.classId));
    allowedStudents
      .filter((s) => s.name.toLowerCase().includes(q) || s.admissionNo.toLowerCase().includes(q))
      .slice(0, 5)
      .forEach((s) =>
        results.push({
          id: s.studentId,
          label: s.name,
          sub: `Class ${s.classId}, Roll ${s.rollNo}`,
          go: () => {
            setSearchQuery('');
            if (persona === 'admin') setAdminTab('students');
            else if (persona === 'classTeacher') setTeacherTab('myClass');
            else setTeacherTab('marks');
          },
        })
      );
    if (persona === 'admin') {
      data.staff
        .filter((t) => t.name.toLowerCase().includes(q))
        .slice(0, 3)
        .forEach((t) =>
          results.push({
            id: t.uid,
            label: t.name,
            sub: t.department,
            go: () => {
              setSearchQuery('');
              setAdminTab('staff');
            },
          })
        );
    }
    return results;
  }, [searchQuery, persona, data.students, data.staff, currentStaff.classIds]);

  const accountLabel =
    persona === 'admin'
      ? data.admin.name
      : persona === 'family'
        ? currentFamily.name
        : currentStaff.name;

  const accountSub =
    persona === 'admin'
      ? data.admin.title
      : persona === 'classTeacher'
        ? `Class teacher · ${currentStaff.classTeacherOf}`
        : persona === 'teacher'
          ? 'Subject teacher'
          : 'Family Portal';

  return (
    <div className="min-h-screen flex" style={{ backgroundColor: 'var(--page)', color: 'var(--ink)' }}>
      {/* Desktop Left Sidebar (240px) */}
      <aside
        className="no-print hidden md:flex md:w-[240px] md:shrink-0 md:flex-col fixed inset-y-0 left-0 z-30 text-white"
        style={{ backgroundColor: 'var(--sidebar)' }}
      >
        <div className="px-4 py-5 flex items-center gap-3 border-b border-white/10">
          <SchoolCrest
            src={data.settings.crestDataUrl}
            shortName={data.settings.shortName}
            color={data.settings.schoolColor}
            size={38}
          />
          <div className="min-w-0">
            <p className="font-serif-school text-[16px] font-semibold leading-tight truncate text-white">
              {data.settings.schoolName}
            </p>
            <p className="text-[12px] text-white/70 tabular-nums">Session {data.settings.session}</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTabId === item.id;
            return (
              <button
                key={item.id}
                onClick={() => selectTab(item.id)}
                className="w-full flex items-center gap-3 px-3 min-h-[42px] rounded-[6px] text-[14px] font-medium transition-colors cursor-pointer text-left"
                style={
                  active
                    ? { backgroundColor: 'var(--school-color)', color: 'var(--school-color-fg)' }
                    : { color: 'rgba(255,255,255,0.82)' }
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Demo-only role switcher (hidden when demoMode === false) */}
        {demoMode && (
          <div className="p-3 border-t border-white/10 space-y-2">
            <p className="text-[12px] text-white/65 px-1">Demo role view</p>
            <div className="grid grid-cols-2 gap-1.5">
              {PERSONA_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => handlePersonaChange(opt.id)}
                  className="px-2 py-1.5 rounded-[5px] text-[12px] font-medium cursor-pointer border transition-colors"
                  style={
                    persona === opt.id
                      ? { backgroundColor: '#FFFFFF', color: '#17264D', borderColor: '#FFFFFF' }
                      : { backgroundColor: 'transparent', color: 'rgba(255,255,255,0.8)', borderColor: 'rgba(255,255,255,0.2)' }
                  }
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="p-3 border-t border-white/10 flex items-center justify-between gap-2">
          <button
            onClick={() => setFirebaseOpen(true)}
            className="flex-1 inline-flex items-center gap-2 px-2.5 py-2 rounded-[6px] text-[12px] text-white/80 hover:bg-white/10 cursor-pointer"
          >
            <Database className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{demoMode ? 'Demo mode' : 'Live Firebase'}</span>
          </button>
          <button
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="p-2 rounded-[6px] text-white/80 hover:bg-white/10 cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex-1 md:pl-[240px] flex flex-col min-w-0">
        {/* Top bar */}
        <header
          className="no-print sticky top-0 z-20 border-b px-4 sm:px-6 py-3 flex items-center justify-between gap-3"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="md:hidden shrink-0">
              <SchoolCrest
                src={data.settings.crestDataUrl}
                shortName={data.settings.shortName}
                color={data.settings.schoolColor}
                size={34}
              />
            </div>
            <div className="min-w-0">
              <p className="font-serif-school text-[16px] sm:text-[18px] font-semibold truncate md:hidden" style={{ color: 'var(--ink)' }}>
                {data.settings.schoolName}
              </p>
              <p className="text-[13px] sm:text-[14px] font-medium truncate" style={{ color: 'var(--ink)' }}>
                {TODAY_LABEL}{' '}
                <span className="font-normal tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                  · Session {data.settings.session}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Quick search (hidden for Family!) */}
            {persona !== 'family' && (
              <div className="relative hidden lg:block">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--ink-muted)' }} />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search students or staff..."
                  className="input-field pl-9 pr-3 w-56 text-[13px]"
                />
                {searchResults.length > 0 && (
                  <div
                    className="absolute right-0 mt-1.5 w-72 rounded-[8px] border shadow-lg py-1 z-40"
                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                  >
                    {searchResults.map((r) => (
                      <button
                        key={r.id}
                        onClick={r.go}
                        className="w-full text-left px-3 py-2 text-[13px] hover:bg-black/5 cursor-pointer"
                      >
                        <p className="font-semibold" style={{ color: 'var(--ink)' }}>{r.label}</p>
                        <p className="text-[12px]" style={{ color: 'var(--ink-muted)' }}>{r.sub}</p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <PWAInstallButton />

            <button
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="md:hidden btn-secondary p-2 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifications"
                className="btn-secondary p-2 relative cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {recentAlerts.length > 0 && (
                  <span
                    className="absolute -top-1 -right-1 w-4 h-4 rounded-full text-[10px] font-bold flex items-center justify-center text-white"
                    style={{ backgroundColor: 'var(--absent)' }}
                  >
                    {recentAlerts.length}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div
                  className="absolute right-0 mt-2 w-72 rounded-[10px] border shadow-xl p-3 z-40"
                  style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                >
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-[13px] font-semibold" style={{ color: 'var(--ink)' }}>
                      Alerts
                    </p>
                    <button onClick={() => setNotifOpen(false)} aria-label="Close" className="p-0.5 cursor-pointer" style={{ color: 'var(--ink-muted)' }}>
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {recentAlerts.length === 0 ? (
                    <p className="text-[13px] py-2" style={{ color: 'var(--ink-muted)' }}>No new alerts.</p>
                  ) : (
                    <ul className="divide-y" style={{ borderColor: 'var(--border)' }}>
                      {recentAlerts.map((a) => (
                        <li key={a.id} className="py-2">
                          <p className="text-[13px] font-medium" style={{ color: 'var(--ink)' }}>{a.title}</p>
                          <p className="text-[12px]" style={{ color: 'var(--ink-muted)' }}>{a.subtitle}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Account button */}
            <button
              onClick={() => setSignInOpen(true)}
              className="btn-secondary inline-flex items-center gap-2 px-3 text-[13px] cursor-pointer"
            >
              <UserCircle2 className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline max-w-[140px] truncate">{accountLabel}</span>
            </button>
          </div>
        </header>

        {/* Mobile demo role switcher bar (only in demoMode) */}
        {demoMode && (
          <div
            className="no-print md:hidden px-4 py-2 border-b flex items-center gap-1.5 overflow-x-auto"
            style={{ backgroundColor: 'var(--surface-subtle)', borderColor: 'var(--border)' }}
          >
            <span className="text-[12px] shrink-0 mr-1" style={{ color: 'var(--ink-muted)' }}>Demo:</span>
            {PERSONA_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                onClick={() => handlePersonaChange(opt.id)}
                className="px-2.5 py-1 rounded-[5px] text-[12px] font-medium whitespace-nowrap cursor-pointer border"
                style={
                  persona === opt.id
                    ? { backgroundColor: 'var(--school-color)', color: 'var(--school-color-fg)', borderColor: 'transparent' }
                    : { backgroundColor: 'var(--surface)', color: 'var(--ink)', borderColor: 'var(--border)' }
                }
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        <OfflineIndicator />

        {/* Page Content */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-5 pb-24 md:pb-8">
          {persona === 'admin' && (
            <AdminDashboard activeTab={adminTab} onNavigate={(t) => setAdminTab(t)} />
          )}
          {(persona === 'classTeacher' || persona === 'teacher') && (
            <TeacherDashboard activeTab={teacherTab} setActiveTab={setTeacherTab} />
          )}
          {persona === 'family' && (
            <ParentDashboard activeTab={familyTab} setActiveTab={setFamilyTab} />
          )}
        </main>

        <footer
          className="no-print hidden md:flex items-center justify-between px-6 py-3 border-t text-[12px]"
          style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}
        >
          <span>{data.settings.schoolName} · {accountSub}</span>
          <span>Session {data.settings.session}</span>
        </footer>
      </div>

      {/* Mobile Bottom Nav Bar (max 5 items!) */}
      <nav
        className="no-print md:hidden fixed bottom-0 inset-x-0 z-30 border-t grid"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
          gridTemplateColumns: `repeat(${mobilePrimary.length + (mobileOverflow.length > 0 ? 1 : 0)}, minmax(0, 1fr))`,
        }}
      >
        {mobilePrimary.map((item) => {
          const Icon = item.icon;
          const active = activeTabId === item.id;
          return (
            <button
              key={item.id}
              onClick={() => selectTab(item.id)}
              className="flex flex-col items-center justify-center gap-0.5 py-2 min-h-[56px] text-[11px] font-medium cursor-pointer"
              style={{ color: active ? 'var(--school-color)' : 'var(--ink-muted)' }}
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-[68px]">{item.label.split(' ')[0]}</span>
            </button>
          );
        })}
        {mobileOverflow.length > 0 && (
          <button
            onClick={() => setMoreOpen((v) => !v)}
            className="flex flex-col items-center justify-center gap-0.5 py-2 min-h-[56px] text-[11px] font-medium cursor-pointer"
            style={{ color: mobileOverflow.some((o) => o.id === activeTabId) ? 'var(--school-color)' : 'var(--ink-muted)' }}
          >
            <MoreHorizontal className="w-5 h-5" />
            <span>More</span>
          </button>
        )}
      </nav>

      {/* Mobile "More" menu sheet */}
      {moreOpen && mobileOverflow.length > 0 && (
        <div
          className="no-print md:hidden fixed inset-0 z-40 bg-black/40 flex items-end"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full rounded-t-[12px] border-t p-4 space-y-1 shadow-xl"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-[12px] font-semibold px-3 pb-1" style={{ color: 'var(--ink-muted)' }}>
              More
            </p>
            {mobileOverflow.map((item) => {
              const Icon = item.icon;
              const active = activeTabId === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => selectTab(item.id)}
                  className="w-full flex items-center gap-3 px-3 min-h-[44px] rounded-[6px] text-[14px] font-medium cursor-pointer"
                  style={
                    active
                      ? { backgroundColor: 'var(--surface-subtle)', color: 'var(--school-color)' }
                      : { color: 'var(--ink)' }
                  }
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
            <button
              onClick={() => {
                setMoreOpen(false);
                setFirebaseOpen(true);
              }}
              className="w-full flex items-center gap-3 px-3 min-h-[44px] rounded-[6px] text-[14px] font-medium cursor-pointer"
              style={{ color: 'var(--ink-muted)' }}
            >
              <Database className="w-4 h-4" />
              <span>{demoMode ? 'Demo mode / Firebase setup' : 'Live Firebase'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Toasts */}
      <div className="no-print fixed bottom-20 md:bottom-5 right-4 z-50 space-y-2 max-w-sm">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="flex items-center justify-between gap-3 px-4 py-3 rounded-[8px] border shadow-lg text-[13px] font-medium"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor:
                t.tone === 'warn' ? 'var(--absent)' : t.tone === 'ok' ? 'var(--present)' : 'var(--border)',
              color: 'var(--ink)',
            }}
          >
            <span>{t.message}</span>
            <button onClick={() => dismissToast(t.id)} aria-label="Dismiss" className="p-0.5 cursor-pointer" style={{ color: 'var(--ink-muted)' }}>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      <SignInModal open={signInOpen} onClose={() => setSignInOpen(false)} />
      <FirebaseGuideModal open={firebaseOpen} onClose={() => setFirebaseOpen(false)} />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <CampusProvider>
        <CampusShell />
      </CampusProvider>
    </ErrorBoundary>
  );
}
