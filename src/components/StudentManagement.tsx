import React, { useMemo, useState } from 'react';
import {
  Search,
  Filter,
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
    <div className="flex flex-col h-full animate-[fadeIn_0.3s_ease-out]">
      {/* Header */}
      <header className="mb-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-gray-900 tracking-tight">학생 관리</h2>
            <p className="text-gray-500 mt-1 text-sm">
              Supabase 학사 DB 연동 학생 {STUDENTS.length}명의 학적·이수·상담 현황을 관리합니다.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleDownloadCsv}
              disabled={filteredStudents.length === 0}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-xl hover:bg-gray-50 transition text-sm font-medium disabled:opacity-50"
            >
              <Download size={16} />
              CSV 다운로드
            </button>
          </div>
        </div>
      </header>

      {/* Filters & Search */}
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 mb-6 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="학생 단과대학"
            className="bg-gray-50 border border-gray-200 text-gray-700 py-2 px-3 rounded-xl text-sm font-medium"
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
            className="bg-gray-50 border border-gray-200 text-gray-700 py-2 px-3 rounded-xl text-sm font-medium"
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
            className="bg-gray-50 border border-gray-200 text-gray-700 py-2 px-3 rounded-xl text-sm font-medium"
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

          <div className="relative">
            <select
              aria-label="주력 모듈"
              className="appearance-none bg-gray-50 border border-gray-200 text-gray-700 py-2 pl-3 pr-8 rounded-xl text-sm font-medium"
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
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-gray-500">
              <Filter size={13} />
            </div>
          </div>

          <select
            aria-label="학생 상태"
            className="bg-gray-50 border border-gray-200 text-gray-700 py-2 px-3 rounded-xl text-sm font-medium"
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

        <div className="relative w-full lg:w-72 group">
          <input
            type="text"
            placeholder="이름, 학번, 진로 검색..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all text-sm"
          />
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 transform -translate-y-1/2 group-hover:text-blue-500 transition-colors" />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex-1 flex flex-col">
        <div className="overflow-x-auto custom-scrollbar flex-1">
          <table className="w-full text-left border-collapse">
            <thead className="bg-gray-50/80 text-gray-500 text-xs uppercase tracking-wider sticky top-0 z-10 backdrop-blur-sm">
              <tr>
                <th className="p-4 font-semibold pl-6 border-b">학생 정보</th>
                <th className="p-4 font-semibold border-b">학적 / 주력 모듈</th>
                <th className="p-4 font-semibold border-b">학점 · 평점 (GPA)</th>
                <th className="p-4 font-semibold border-b">희망 진로 / 설계안</th>
                <th className="p-4 font-semibold border-b">상태</th>
              </tr>
            </thead>
            <tbody className="text-sm divide-y divide-gray-50">
              {pagedStudents.length > 0 ? (
                pagedStudents.map((student) => (
                  <tr
                    key={student.id}
                    className="hover:bg-blue-50/30 transition duration-150 cursor-pointer group"
                    onClick={() => onOpenStudentModal(student)}
                  >
                    <td className="p-4 pl-6">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-10 h-10 rounded-full ${student.avatarColor} flex items-center justify-center text-xs font-bold text-gray-700 shadow-sm shrink-0`}
                        >
                          {student.name.charAt(0)}
                        </div>
                        <div>
                          <div className="font-bold text-gray-900 group-hover:text-blue-700 transition-colors">
                            {student.name}{' '}
                            <span className="text-xs font-normal text-gray-500">
                              ({student.grade}학년 · {student.enrollmentStatus || '재학'})
                            </span>
                          </div>
                          <div className="text-xs text-gray-500 font-mono flex items-center gap-2 mt-0.5">
                            <span>{student.studentId}</span>
                            <span className="inline-flex items-center gap-1 text-gray-400">
                              <Mail size={11} />
                              {student.email}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="text-gray-900 font-medium text-xs">
                        {student.college} · {student.department}
                      </div>
                      <span className="inline-block mt-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-100">
                        {student.module} ({student.progress}%)
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-gray-900">
                          {student.gradedCredits ? student.gpa.toFixed(2) : '미산출'}
                        </span>
                        {student.gradedCredits ? (
                          <span className="text-gray-400 text-xs">/ 4.5</span>
                        ) : null}
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        이수 {student.creditsEarned} / 수강 {student.takingCredits ?? 0} / 목표{' '}
                        {student.totalCredits}학점
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="text-xs font-medium text-gray-800 flex items-center gap-1.5">
                        <GraduationCap size={13} className="text-blue-500 shrink-0" />
                        <span className="truncate max-w-[200px]">{student.careerGoal}</span>
                      </div>
                      <div className="text-[11px] text-gray-500 mt-0.5">
                        설계안 {student.curriculumPlans?.length || 0}건 · 보관함{' '}
                        {student.cartItems?.length || 0}건 · 상담 {student.counselingRecords?.length || 0}건
                      </div>
                    </td>
                    <td className="p-4">
                      {student.status === 'Good' && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-green-50 text-green-700 border border-green-100">
                          <span className="w-1.5 h-1.5 rounded-full bg-green-600"></span> 양호
                        </span>
                      )}
                      {student.status === 'Warning' && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-red-50 text-red-700 border border-red-100">
                          <span className="w-1.5 h-1.5 rounded-full bg-red-600"></span> 상담필요
                        </span>
                      )}
                      {student.status === 'Waiting' && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-100">
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-600"></span> 상담진행
                        </span>
                      )}
                      {student.status === 'Request' && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-100">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-600"></span> 상담요청
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="p-12 text-center text-gray-500">
                    표시할 학생 데이터가 없습니다.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Working Pagination */}
        <div className="p-4 border-t border-gray-100 flex items-center justify-between bg-gray-50/50">
          <div className="text-xs text-gray-500">
            전체 <span className="font-bold text-gray-900">{filteredStudents.length}</span>명 중{' '}
            <span className="font-bold text-gray-900">
              {filteredStudents.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}-
              {Math.min(filteredStudents.length, safePage * PAGE_SIZE)}
            </span>
            명 표시
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              className="p-1.5 rounded-lg border border-gray-200 bg-white text-gray-600 disabled:opacity-40 hover:bg-gray-50 transition"
              aria-label="이전 페이지"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="px-3 py-1 rounded-lg bg-blue-600 text-white text-xs font-bold shadow-sm">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              className="p-1.5 rounded-lg border border-gray-200 bg-white text-gray-600 disabled:opacity-40 hover:bg-gray-50 transition"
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
