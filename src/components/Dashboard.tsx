import React, { useMemo, useState } from 'react';
import {
  Users,
  MessageSquare,
  Search,
  ChevronRight,
  TrendingUp,
  AlertCircle,
  Clock,
  Database,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import StatCard from './StatCard';
import { useStudentData } from '../StudentData';
import { CounselingRecord, Student } from '../types';

interface DashboardProps {
  onOpenStudentModal: (student: Student) => void;
  onViewAllStudents?: () => void;
}

const Dashboard: React.FC<DashboardProps> = ({ onOpenStudentModal, onViewAllStudents }) => {
  const { students: STUDENTS, chartData: CHART_DATA, openConfigModal } = useStudentData();
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'near-complete' | 'warning' | 'counseling'>('all');

  const filteredStudents = useMemo(() => {
    return STUDENTS.filter((s) => {
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.studentId.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q) ||
        s.module.toLowerCase().includes(q);
      if (!matchesSearch) return false;
      if (filterMode === 'near-complete') return s.progress >= 70;
      if (filterMode === 'warning') return s.status === 'Warning' || s.progress < 30;
      if (filterMode === 'counseling') return s.status === 'Request' || s.status === 'Waiting';
      return true;
    });
  }, [STUDENTS, searchQuery, filterMode]);

  const displayStudents = filteredStudents.slice(0, 8);

  const avgProgress = STUDENTS.length
    ? Math.round(STUDENTS.reduce((sum, student) => sum + student.progress, 0) / STUDENTS.length)
    : 0;

  const warningCount = STUDENTS.filter(
    (student) => student.status === 'Warning' || student.progress < 30
  ).length;

  const pendingCounselingStudents = STUDENTS.filter(
    (student) => student.status === 'Request' || student.status === 'Waiting'
  ).length;

  const recentCounseling = useMemo(() => {
    const items: { record: CounselingRecord; student: Student }[] = [];
    for (const student of STUDENTS) {
      for (const record of student.counselingRecords || []) {
        items.push({ record, student });
      }
    }
    items.sort((a, b) => {
      const priority = (status: CounselingRecord['status']) =>
        status === '접수' ? 0 : status === '진행중' ? 1 : 2;
      const diff = priority(a.record.status) - priority(b.record.status);
      if (diff !== 0) return diff;
      return (b.record.requestedDate || '').localeCompare(a.record.requestedDate || '');
    });
    return items.slice(0, 5);
  }, [STUDENTS]);

  if (STUDENTS.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center shadow-sm">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
          <Database size={28} />
        </div>
        <h2 className="text-xl font-bold text-slate-900">Supabase 학사 데이터를 연결해 주세요</h2>
        <p className="text-sm text-slate-600 mt-2 max-w-lg mx-auto leading-relaxed">
          기존 구글시트 연동이 제거되고 Supabase 학사 DB 연동으로 전환되었습니다. 상단{' '}
          <strong>[Supabase 연결 설정]</strong>에서 Project URL과 Anon/Publishable Key를 입력하면
          학생 학적·수강내역·모듈 이수·상담 기록이 즉시 표시됩니다.
        </p>
        <button
          type="button"
          onClick={openConfigModal}
          className="mt-6 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-md transition"
        >
          Supabase 연결 설정 열기
        </button>
      </div>
    );
  }

  return (
    <>
      {/* Header */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 tracking-tight">지도 학생 학사 · 모듈 현황</h2>
          <p className="text-gray-500 mt-1 text-sm">
            Supabase 학사 DB 연동 · 총 {STUDENTS.length}명 ({CHART_DATA.length}개 학과)
          </p>
        </div>
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative w-full md:w-72 group">
            <input
              type="text"
              placeholder="이름, 학번, 학과, 모듈 검색"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all shadow-sm group-hover:shadow-md"
            />
            <Search className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 transform -translate-y-1/2 group-hover:text-blue-500 transition-colors" />
          </div>
        </div>
      </header>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <StatCard
          metric={{
            label: '총 지도 학생',
            value: STUDENTS.length,
            unit: '명',
            trend: `${CHART_DATA.length}개 학과 연동`,
            colorClass: 'bg-blue-50 text-blue-600',
            icon: <Users size={24} />,
          }}
        />
        <StatCard
          metric={{
            label: '평균 주력모듈 이수율',
            value: avgProgress,
            unit: '%',
            trend: 'Supabase 모듈 이수 기준',
            colorClass: 'bg-green-50 text-green-600',
            icon: <TrendingUp size={24} />,
          }}
        />
        <StatCard
          metric={{
            label: '집중 관리 대상',
            value: warningCount,
            unit: '명',
            trend: '평점/이수 진도 점검 필요',
            colorClass: 'bg-red-50 text-red-600',
            icon: <AlertCircle size={24} />,
          }}
        />
        <StatCard
          metric={{
            label: '상담 접수 · 진행중',
            value: pendingCounselingStudents,
            unit: '명',
            trend: '학생 상담 신청 및 진행 건',
            colorClass: 'bg-purple-50 text-purple-600',
            icon: <Clock size={24} />,
          }}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Student Table */}
        <div className="xl:col-span-2 bg-white rounded-2xl shadow-sm border border-gray-100 flex flex-col overflow-hidden">
          <div className="p-6 border-b border-gray-100 flex flex-wrap justify-between items-center gap-3 bg-white">
            <h3 className="font-bold text-lg text-gray-900">학생별 모듈 이수 현황</h3>
            <div className="flex gap-2">
              <select
                aria-label="학생 현황 필터"
                value={filterMode}
                onChange={(e) => setFilterMode(e.target.value as typeof filterMode)}
                className="text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50"
              >
                <option value="all">전체 보기 ({STUDENTS.length})</option>
                <option value="near-complete">이수 완료 임박 (70%+)</option>
                <option value="warning">집중 관리 필요</option>
                <option value="counseling">상담 요청 · 진행중</option>
              </select>
            </div>
          </div>
          <div className="overflow-x-auto flex-1 custom-scrollbar">
            <table className="w-full text-left border-collapse">
              <thead className="bg-gray-50/50 text-gray-500 text-xs uppercase tracking-wider">
                <tr>
                  <th className="p-4 font-semibold pl-6">이름/학번</th>
                  <th className="p-4 font-semibold">학과 · 학년</th>
                  <th className="p-4 font-semibold">주력 모듈</th>
                  <th className="p-4 font-semibold">이수 진행률</th>
                  <th className="p-4 font-semibold">최근 상담</th>
                  <th className="p-4 font-semibold">상태</th>
                  <th className="p-4 font-semibold text-center pr-6">상세</th>
                </tr>
              </thead>
              <tbody className="text-sm divide-y divide-gray-50">
                {displayStudents.map((student) => (
                  <tr
                    key={student.id}
                    className="hover:bg-blue-50/50 transition cursor-pointer group"
                    onClick={() => onOpenStudentModal(student)}
                  >
                    <td className="p-4 pl-6">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-10 h-10 rounded-full ${student.avatarColor} flex items-center justify-center text-xs font-bold text-gray-700 shadow-sm group-hover:shadow transition-all shrink-0`}
                        >
                          {student.name.charAt(0)}
                        </div>
                        <div>
                          <div className="font-bold text-gray-900">{student.name}</div>
                          <div className="text-xs text-gray-500 font-mono">{student.studentId}</div>
                        </div>
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="text-xs font-semibold text-gray-800">{student.department}</div>
                      <div className="text-[11px] text-gray-500">
                        {student.grade}학년 · GPA {student.gradedCredits ? student.gpa.toFixed(2) : '-'}
                      </div>
                    </td>
                    <td className="p-4">
                      <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-100">
                        {student.module}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-20 bg-gray-100 rounded-full h-2 overflow-hidden">
                          <div
                            className={`h-2 rounded-full ${
                              student.progress < 30
                                ? 'bg-red-500'
                                : student.progress < 60
                                  ? 'bg-amber-500'
                                  : 'bg-blue-600'
                            }`}
                            style={{ width: `${student.progress}%` }}
                          ></div>
                        </div>
                        <span
                          className={`text-xs font-medium ${
                            student.progress < 30 ? 'text-red-600' : 'text-gray-600'
                          }`}
                        >
                          {student.progress}%
                        </span>
                      </div>
                    </td>
                    <td className="p-4 text-gray-500 text-xs">{student.lastConsultation || '-'}</td>
                    <td className="p-4">
                      {student.status === 'Good' && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800 border border-green-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-green-600"></span> 양호
                        </span>
                      )}
                      {student.status === 'Warning' && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800 border border-red-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-red-600"></span> 상담필요
                        </span>
                      )}
                      {student.status === 'Waiting' && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800 border border-blue-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-600"></span> 상담진행
                        </span>
                      )}
                      {student.status === 'Request' && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800 border border-amber-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-600"></span> 상담요청
                        </span>
                      )}
                    </td>
                    <td className="p-4 pr-6 text-center">
                      <button
                        type="button"
                        aria-label={`${student.name} 상세 보기`}
                        className="text-gray-400 hover:text-blue-600 hover:bg-blue-50 p-2 rounded-lg transition-all"
                      >
                        <ChevronRight size={18} />
                      </button>
                    </td>
                  </tr>
                ))}
                {displayStudents.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-10 text-center text-gray-500 text-sm">
                      조건에 해당하는 학생이 없습니다.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="p-4 border-t border-gray-100 text-center bg-gray-50/50">
            <button
              type="button"
              onClick={onViewAllStudents}
              className="text-sm text-gray-600 hover:text-blue-600 font-medium transition-colors"
            >
              전체 학생 명단 보기 ({filteredStudents.length}명) →
            </button>
          </div>
        </div>

        {/* Right Side Widgets */}
        <div className="flex flex-col gap-6">
          {/* Department Distribution Chart */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
            <h3 className="font-bold text-gray-900 mb-6">학과별 학생 분포</h3>
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={CHART_DATA}>
                  <XAxis
                    dataKey="name"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    interval={0}
                    tick={{ fill: '#6b7280' }}
                  />
                  <YAxis hide />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '8px',
                      border: 'none',
                      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                    }}
                    cursor={{ fill: 'transparent' }}
                  />
                  <Bar dataKey="count" name="학생 수" radius={[4, 4, 0, 0]} barSize={36}>
                    {CHART_DATA.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Live Counseling Requests Widget */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex-1 flex flex-col">
            <div className="flex justify-between items-center mb-5">
              <h3 className="font-bold text-gray-900">최근 상담 신청 · 기록</h3>
              <span className="text-xs text-gray-400">Supabase 실시간</span>
            </div>
            {recentCounseling.length === 0 ? (
              <p className="text-xs text-gray-400 py-6 text-center">등록된 상담 이력이 없습니다.</p>
            ) : (
              <ul className="space-y-4 flex-1">
                {recentCounseling.map(({ record, student }) => (
                  <li
                    key={record.id}
                    onClick={() => onOpenStudentModal(student)}
                    className="flex gap-3 group cursor-pointer p-2 -mx-2 rounded-xl hover:bg-blue-50/50 transition"
                  >
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 ${
                        record.status === '접수'
                          ? 'bg-amber-100 text-amber-700'
                          : record.status === '진행중'
                            ? 'bg-blue-100 text-blue-600'
                            : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      <MessageSquare size={16} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex justify-between items-center gap-2">
                        <p className="text-xs font-bold text-gray-900 truncate">
                          {student.name} ({student.department})
                        </p>
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-gray-100 text-gray-600 shrink-0">
                          {record.status}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-gray-700 truncate mt-0.5">{record.title}</p>
                      <p className="text-[11px] text-gray-500 mt-0.5 line-clamp-1">{record.content}</p>
                      <p className="text-[10px] text-gray-400 mt-1">{record.requestedDate}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default Dashboard;
