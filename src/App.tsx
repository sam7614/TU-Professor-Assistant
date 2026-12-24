import React, { useMemo, useRef, useState, useEffect } from 'react';
import {
  Users,
  LayoutDashboard,
  BarChart2,
  BrainCircuit,
  Database,
  Search,
  RefreshCw,
  Settings2,
  GraduationCap,
  X,
  Building2,
  ChevronDown,
} from 'lucide-react';
import StudentModal from './components/StudentModal';
import PrintableReport from './components/PrintableReport';
import Dashboard from './components/Dashboard';
import StudentManagement from './components/StudentManagement';
import ConsultationAdvisor from './components/ConsultationAdvisor';
import ModuleAnalytics from './components/ModuleAnalytics';

import { Student } from './types';
import { StudentSyncPanel, useStudentData } from './StudentData';

type ViewKey = 'dashboard' | 'students' | 'consultation' | 'analytics';

const NAV_ITEMS: { key: ViewKey; label: string; shortLabel: string; icon: React.ReactNode }[] = [
  { key: 'dashboard', label: '운영 대시보드', shortLabel: '대시보드', icon: <LayoutDashboard size={19} /> },
  { key: 'students', label: '학생 관리', shortLabel: '학생', icon: <Users size={19} /> },
  { key: 'consultation', label: '학습 · 진로 상담', shortLabel: '상담', icon: <BrainCircuit size={19} /> },
  { key: 'analytics', label: '모듈 교육과정', shortLabel: '모듈', icon: <BarChart2 size={19} /> },
];

function App() {
  const [currentView, setCurrentView] = useState<ViewKey>('dashboard');
  const {
    students,
    catalog,
    source,
    loading,
    lastApplied,
    activeDepartment,
    openDepartmentSelector,
    refresh,
    openConfigModal,
  } = useStudentData();
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [globalQuery, setGlobalQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement>(null);

  const selectedStudent = students.find((student) => student.id === selectedStudentId) || null;
  const isConnected = source === 'supabase' || source === 'supabase-api';

  const openCounselingCount = useMemo(
    () =>
      students.reduce(
        (sum, s) =>
          sum +
          (s.counselingRecords || []).filter((c) => c.status === '접수' || c.status === '진행중').length,
        0
      ),
    [students]
  );

  // Global search results (students + modules)
  const searchResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return { students: [], modules: [] };
    const matchedStudents = students
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.studentId.toLowerCase().includes(q) ||
          s.department.toLowerCase().includes(q) ||
          s.module.toLowerCase().includes(q) ||
          s.careerGoal.toLowerCase().includes(q)
      )
      .slice(0, 6);
    const matchedModules = catalog.modules
      .filter(
        (m) =>
          m.moduleName.toLowerCase().includes(q) ||
          m.departmentName.toLowerCase().includes(q) ||
          m.courseNames.some((c) => c.toLowerCase().includes(q))
      )
      .slice(0, 4);
    return { students: matchedStudents, modules: matchedModules };
  }, [globalQuery, students, catalog.modules]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const handleOpenModal = (student: Student) => {
    setSelectedStudentId(student.id);
    setSearchFocused(false);
  };

  const handleCloseModal = () => {
    setSelectedStudentId(null);
  };

  const handlePrint = () => {
    window.print();
  };

  const showDropdown =
    searchFocused &&
    globalQuery.trim().length > 0 &&
    (searchResults.students.length > 0 || searchResults.modules.length > 0);

  return (
    <>
      <div className="lc-shell print:hidden">
        {/* Desktop Floating Left Navigation Rail */}
        <nav className="lc-nav lc-nav-rail" aria-label="주요 메뉴">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setCurrentView(item.key)}
              aria-current={currentView === item.key ? 'page' : undefined}
              title={item.label}
              aria-label={item.label}
              className="lc-nav-btn"
            >
              {item.icon}
              {item.key === 'consultation' && openCounselingCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#c7502e] text-[#fffaf2] text-[10px] font-extrabold flex items-center justify-center shadow">
                  {openCounselingCount > 99 ? '99+' : openCounselingCount}
                </span>
              )}
            </button>
          ))}
        </nav>

        {/* Mobile / Tablet Floating Bottom Dock */}
        <nav className="lc-nav lc-nav-dock" aria-label="하단 메뉴">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setCurrentView(item.key)}
              aria-current={currentView === item.key ? 'page' : undefined}
              className="lc-nav-btn"
            >
              <span>{item.shortLabel}</span>
              {item.key === 'consultation' && openCounselingCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#c7502e] text-[#fffaf2] text-[10px] font-extrabold">
                  {openCounselingCount}
                </span>
              )}
            </button>
          ))}
        </nav>

        {/* Floating Espresso Glass Topbar */}
        <header className="lc-topbar">
          <button
            type="button"
            onClick={() => setCurrentView('dashboard')}
            className="flex items-center gap-2.5 text-left bg-transparent border-0 text-inherit p-0"
          >
            <span className="lc-brand-mark">
              <GraduationCap size={21} />
            </span>
            <span>
              <span className="block text-[15px] font-extrabold tracking-tight leading-tight">
                TU 교수자 학습설계
              </span>
              <span className="block text-[11px] text-[#f2e3d2]/90">
                동명대학교 · {activeDepartment && activeDepartment !== 'ALL' ? activeDepartment : '전체 학과 통합'}
              </span>
            </span>
          </button>

          {/* Global Search Capsule */}
          <div ref={searchWrapRef} className="relative flex-1 min-w-[200px] max-w-[460px]">
            <div className="lc-search-box">
              <Search size={16} className="opacity-80 shrink-0" />
              <input
                type="text"
                value={globalQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setGlobalQuery(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder="학생 이름·학번·학과·모듈 통합 검색..."
                aria-label="통합 검색"
              />
              {globalQuery && (
                <button
                  type="button"
                  onClick={() => setGlobalQuery('')}
                  className="p-1 rounded-full hover:bg-white/15 text-[#fffaf2]"
                  aria-label="검색어 지우기"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {showDropdown && (
              <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-40 rounded-2xl border border-[var(--glass-edge)] bg-[var(--surface)] text-[var(--text)] shadow-2xl overflow-hidden">
                {searchResults.students.length > 0 && (
                  <div className="p-2">
                    <p className="px-2.5 py-1 text-[11px] font-extrabold text-[var(--muted)]">
                      지도 학생 ({searchResults.students.length})
                    </p>
                    {searchResults.students.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => handleOpenModal(s)}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-[var(--primary-soft)] flex items-center justify-between gap-2 transition"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-[var(--text)] truncate">
                            {s.name}{' '}
                            <span className="font-mono font-normal text-[var(--muted)]">
                              ({s.studentId})
                            </span>
                          </div>
                          <div className="text-[11px] text-[var(--muted)] truncate">
                            {s.department} {s.grade}학년 · {s.module}
                          </div>
                        </div>
                        <span className="lc-badge lc-badge-teal shrink-0">{s.progress}%</span>
                      </button>
                    ))}
                  </div>
                )}
                {searchResults.modules.length > 0 && (
                  <div className="p-2 border-t border-[var(--line)]">
                    <p className="px-2.5 py-1 text-[11px] font-extrabold text-[var(--muted)]">
                      모듈 교육과정 ({searchResults.modules.length})
                    </p>
                    {searchResults.modules.map((m) => (
                      <button
                        key={m.moduleId}
                        type="button"
                        onClick={() => {
                          setCurrentView('analytics');
                          setSearchFocused(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-[var(--primary-soft)] flex items-center justify-between gap-2 transition"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[var(--text)] truncate">{m.moduleName}</div>
                          <div className="text-[11px] text-[var(--muted)] truncate">
                            {m.departmentName} · {m.moduleType}
                          </div>
                        </div>
                        <span className="lc-badge shrink-0">{m.totalCredits}학점</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: Department Switcher + Supabase Status & Quick Actions */}
          <div className="flex items-center gap-2">
            {students.length > 0 && (
              <button
                type="button"
                onClick={openDepartmentSelector}
                className="lc-btn lc-btn-topbar text-xs"
                title="담당 학과 변경"
              >
                <Building2 size={13} className="text-[#78e0c9]" />
                <span>
                  {activeDepartment && activeDepartment !== 'ALL' ? activeDepartment : '전체 학과'}
                </span>
                <ChevronDown size={13} className="opacity-75" />
              </button>
            )}
            <button
              type="button"
              onClick={openConfigModal}
              className="lc-btn lc-btn-topbar text-xs"
              title={lastApplied ? `최근 반영: ${new Date(lastApplied).toLocaleTimeString('ko-KR')}` : 'Supabase 연결 설정'}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isConnected ? 'bg-[#46d3a5] shadow-[0_0_8px_#46d3a5]' : 'bg-[#f5b041]'
                }`}
              />
              <Database size={13} />
              <span className="hidden md:inline">
                {isConnected ? `Supabase · ${students.length}명` : 'Supabase 연결'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void refresh()}
              disabled={loading}
              className="lc-btn lc-btn-topbar w-9 h-9 p-0"
              title="지금 동기화"
              aria-label="지금 동기화"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            </button>
            <button
              type="button"
              onClick={openConfigModal}
              className="lc-btn lc-btn-topbar w-9 h-9 p-0 hidden sm:inline-flex"
              title="Supabase 설정"
              aria-label="Supabase 설정"
            >
              <Settings2 size={14} />
            </button>
          </div>
        </header>

        {/* Main Frosted Glass Canvas */}
        <main className="lc-main">
          <StudentSyncPanel />
          {currentView === 'dashboard' && (
            <Dashboard
              onOpenStudentModal={handleOpenModal}
              onViewAllStudents={() => setCurrentView('students')}
            />
          )}
          {currentView === 'students' && (
            <StudentManagement onOpenStudentModal={handleOpenModal} />
          )}
          {currentView === 'consultation' && <ConsultationAdvisor />}
          {currentView === 'analytics' && <ModuleAnalytics />}

          {/* Official Academic Boundary Notice (Layer 6 · T3-P01) */}
          <footer className="mt-8 pt-4 border-t border-[var(--line)] flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[var(--muted)]">
            <p>
              <strong>공식 학사 경계 안내 (T3-P01):</strong> 본 시스템의 이수 현황·AI 제안·교수 검토는
              학습설계 어드바이징 지원용이며, 대학 공식 수강신청·대체/중복 학점 인정·졸업 판정을 대체하지 않습니다.
            </p>
            <p className="font-mono text-[11px]">
              미확인 규정(개설·시간표·선수과목)은 대학 학사포털 확인 필요
            </p>
          </footer>
        </main>
      </div>

      {selectedStudent && (
        <StudentModal
          student={selectedStudent}
          onClose={handleCloseModal}
          onPrint={handlePrint}
        />
      )}

      {selectedStudent && <PrintableReport student={selectedStudent} />}
    </>
  );
}

export default App;
