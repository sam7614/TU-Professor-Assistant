import React, { useMemo, useState } from 'react';
import {
  Search,
  Mail,
  ChevronLeft,
  ChevronRight,
  Download,
  GraduationCap,
} from 'lucide-react';
import { useStudentData } from '../StudentData';
import { Student } from '../types';

interface StudentManagementProps {
  onOpenStudentModal: (student: Student) => void;
}

const PAGE_SIZE = 15;

const StudentManagement: React.FC<StudentManagementProps> = ({ onOpenStudentModal }) => {
  const { students: STUDENTS } = useStudentData();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCollege, setSelectedCollege] = useState('All');
  const [selectedDepartment, setSelectedDepartment] = useState('All');
  const [selectedGrade, setSelectedGrade] = useState('All');
  const [selectedModule, setSelectedModule] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');
  const [page, setPage] = useState(1);

  const colleges = useMemo(
    () => Array.from(new Set(STUDENTS.map((s) => s.college).filter(Boolean) as string[])),
    [STUDENTS]
  );
  const departments = useMemo(
    () =>
      Array.from(
        new Set(
          STUDENTS.filter((s) => selectedCollege === 'All' || s.college === selectedCollege).map(
            (s) => s.department
          )
        )
      ),
    [STUDENTS, selectedCollege]
  );
  const modules = useMemo(
    () =>
      Array.from(
        new Set(
          STUDENTS.filter(
            (s) =>
              (selectedCollege === 'All' || s.college === selectedCollege) &&
              (selectedDepartment === 'All' || s.department === selectedDepartment)
          ).map((s) => s.module)
        )
      ),
    [STUDENTS, selectedCollege, selectedDepartment]
  );

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return STUDENTS.filter((student) => {
      const matchesSearch =
        !q ||
        student.name.toLowerCase().includes(q) ||
        student.studentId.toLowerCase().includes(q) ||
        student.department.toLowerCase().includes(q) ||
        student.careerGoal.toLowerCase().includes(q);
      const matchesCollege = selectedCollege === 'All' || student.college === selectedCollege;
      const matchesDept = selectedDepartment === 'All' || student.department === selectedDepartment;
      const matchesGrade = selectedGrade === 'All' || String(student.grade) === selectedGrade;
      const matchesModule = selectedModule === 'All' || student.module === selectedModule;
      const matchesStatus = selectedStatus === 'All' || student.status === selectedStatus;
      return (
        matchesSearch &&
        matchesCollege &&
        matchesDept &&
        matchesGrade &&
        matchesModule &&
        matchesStatus
      );
    });
  }, [
    STUDENTS,
    searchQuery,
    selectedCollege,
    selectedDepartment,
    selectedGrade,
    selectedModule,
    selectedStatus,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedStudents = filteredStudents.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleDownloadCsv = () => {
    const headers = [
      '학번',
      '이름',
      '단과대학',
      '학과',
      '학년',
      '학적상태',
      '주력모듈',
      '모듈진행률(%)',
      '이수학점',
      '수강학점',
      '목표학점',
      '평점(GPA)',
      '희망진로',
      '최근상담일',
      '상태',
    ];
    const escape = (v: unknown) => `"${String(v ?? '').replaceAll('"', '""')}"`;
    const rows = filteredStudents.map((s) =>
      [
        s.studentId,
        s.name,
        s.college || '',
        s.department,
        s.grade,
        s.enrollmentStatus || '재학',
        s.module,
        s.progress,
        s.creditsEarned,
        s.takingCredits ?? 0,
        s.totalCredits,
        s.gradedCredits ? s.gpa.toFixed(2) : '',
        s.careerGoal,
        s.lastConsultation || '',
        s.status,
      ]
        .map(escape)
        .join(',')
    );
    const csv = '\uFEFF' + [headers.map(escape).join(','), ...rows].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tu-students-supabase-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 animate-[fadeIn_0.3s_ease-out]">
      {/* Page Heading */}
      <div className="lc-page-heading">
        <div>
          <p className="lc-kicker">학생 학적 · 이수 · 상담 통합 관리</p>
          <h1 className="lc-title">지도 학생 관리</h1>
          <p className="lc-subtitle">
            Supabase 학사 DB 연동 학생 {STUDENTS.length}명 중 현재 {filteredStudents.length}명 표시
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadCsv}
          disabled={filteredStudents.length === 0}
          className="lc-btn lc-btn-secondary h-10 px-4"
        >
          <Download size={15} />
          필터 결과 CSV 다운로드
        </button>
      </div>

      {/* Filters Panel */}
      <div className="lc-panel p-4 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="학생 단과대학"
            className="lc-select h-10 px-3 font-semibold"
            value={selectedCollege}
            onChange={(e) => {
              setSelectedCollege(e.target.value);
              setSelectedDepartment('All');
              setSelectedModule('All');
              setPage(1);
            }}
          >
            <option value="All">전체 단과대학</option>
            {colleges.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="학생 학과"
            className="lc-select h-10 px-3 font-semibold"
            value={selectedDepartment}
            onChange={(e) => {
              setSelectedDepartment(e.target.value);
              setSelectedModule('All');
              setPage(1);
            }}
          >
            <option value="All">전체 학과</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            aria-label="학생 학년"
            className="lc-select h-10 px-3 font-semibold"
            value={selectedGrade}
            onChange={(e) => {
              setSelectedGrade(e.target.value);
              setPage(1);
            }}
          >
            <option value="All">전체 학년</option>
            <option value="1">1학년</option>
            <option value="2">2학년</option>
            <option value="3">3학년</option>
            <option value="4">4학년</option>
          </select>

          <select
            aria-label="주력 모듈"
            className="lc-select h-10 px-3 font-semibold"
            value={selectedModule}
            onChange={(e) => {
              setSelectedModule(e.target.value);
              setPage(1);
            }}
          >
            <option value="All">모든 모듈</option>
            {modules.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            aria-label="학생 상태"
            className="lc-select h-10 px-3 font-semibold"
            value={selectedStatus}
            onChange={(e) => {
              setSelectedStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="All">모든 상태</option>
            <option value="Good">양호</option>
            <option value="Warning">상담필요</option>
            <option value="Waiting">상담진행</option>
            <option value="Request">상담요청</option>
          </select>
        </div>

        <div className="relative w-full lg:w-72">
          <input
            type="text"
            placeholder="이름, 학번, 진로 검색..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            className="lc-input w-full h-10 pl-9 pr-3"
          />
          <Search className="w-4 h-4 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2" />
        </div>
      </div>

      {/* Table Panel */}
      <div className="lc-panel overflow-hidden flex flex-col">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="lc-table">
            <thead>
              <tr>
                <th className="pl-5">학생 정보</th>
                <th>학적 / 주력 모듈</th>
                <th>학점 · 평점 (GPA)</th>
                <th>희망 진로 / 2차 입력</th>
                <th className="pr-5">상태</th>
              </tr>
            </thead>
            <tbody>
              {pagedStudents.length > 0 ? (
                pagedStudents.map((student) => (
                  <tr
                    key={student.id}
                    className="cursor-pointer group"
                    onClick={() => onOpenStudentModal(student)}
                  >
                    <td className="pl-5">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-[#e3f5f1] border border-[#bce4dc] text-[#0d645b] flex items-center justify-center text-xs font-extrabold shrink-0">
                          {student.name.charAt(0)}
                        </div>
                        <div>
                          <div className="font-extrabold text-[var(--text)] group-hover:text-[#0d645b] transition-colors">
                            {student.name}{' '}
                            <span className="text-xs font-normal text-[var(--muted)]">
                              ({student.grade}학년 · {student.enrollmentStatus || '재학'})
                            </span>
                          </div>
                          <div className="text-[11px] text-[var(--muted)] font-mono flex items-center gap-2 mt-0.5">
                            <span>{student.studentId}</span>
                            <span className="inline-flex items-center gap-1">
                              <Mail size={11} />
                              {student.email}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="text-xs font-bold text-[var(--text)]">
                        {student.college} · {student.department}
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="lc-badge lc-badge-teal text-[11px]">{student.module}</span>
                        <span className="text-[11px] font-extrabold text-[var(--muted)]">
                          {student.progress}%
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="flex items-baseline gap-1">
                        <span className="font-extrabold text-[var(--text)]">
                          {student.gradedCredits ? student.gpa.toFixed(2) : '미산출'}
                        </span>
                        {student.gradedCredits ? (
                          <span className="text-[11px] text-[var(--muted)]">/ 4.5</span>
                        ) : null}
                      </div>
                      <div className="text-[11px] text-[var(--muted)] mt-0.5">
                        이수 {student.creditsEarned} · 수강 {student.takingCredits ?? 0} / 목표{' '}
                        {student.totalCredits}
                      </div>
                    </td>
                    <td>
                      <div className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5">
                        <GraduationCap size={13} className="text-[#147c70] shrink-0" />
                        <span className="truncate max-w-[200px]">{student.careerGoal}</span>
                      </div>
                      <div className="text-[11px] text-[var(--muted)] mt-0.5">
                        설계안 {student.curriculumPlans?.length || 0}건 · 보관함{' '}
                        {student.cartItems?.length || 0}건 · 상담{' '}
                        {student.counselingRecords?.length || 0}건
                      </div>
                    </td>
                    <td className="pr-5">
                      {student.status === 'Good' && (
                        <span className="lc-badge lc-badge-success">양호</span>
                      )}
                      {student.status === 'Warning' && (
                        <span className="lc-badge lc-badge-danger">상담필요</span>
                      )}
                      {student.status === 'Waiting' && (
                        <span className="lc-badge lc-badge-teal">상담진행</span>
                      )}
                      {student.status === 'Request' && (
                        <span className="lc-badge lc-badge-warning">상담요청</span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="p-12 text-center text-[var(--muted)]">
                    표시할 학생 데이터가 없습니다.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="p-4 border-t border-[var(--line)] flex items-center justify-between bg-[#fffaf3]/45">
          <div className="text-xs text-[var(--muted)]">
            전체 <strong className="text-[var(--text)]">{filteredStudents.length}</strong>명 중{' '}
            <strong className="text-[var(--text)]">
              {filteredStudents.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}-
              {Math.min(filteredStudents.length, safePage * PAGE_SIZE)}
            </strong>
            명 표시
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              className="lc-btn lc-btn-secondary w-9 h-9 p-0"
              aria-label="이전 페이지"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="px-3.5 py-1.5 rounded-full bg-[var(--primary)] text-[#fffaf2] text-xs font-extrabold">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              className="lc-btn lc-btn-secondary w-9 h-9 p-0"
              aria-label="다음 페이지"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StudentManagement;
