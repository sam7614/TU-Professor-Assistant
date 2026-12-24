import React, { useState, useEffect, useRef } from 'react';
import * as d3 from 'd3';
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell,
} from 'recharts';
import {
  Search,
  User,
  BrainCircuit,
  Network,
  GraduationCap,
  AlertTriangle,
  FileText,
  Calendar,
  Share2,
  Users,
  Filter,
  Database,
} from 'lucide-react';
import { useStudentData } from '../StudentData';
import { NetworkNode, NetworkLink } from '../types';

interface NetworkGraphProps {
  nodes: NetworkNode[];
  links: NetworkLink[];
  onNodeClick: (studentId: string) => void;
}

const ConsultationAdvisor: React.FC = () => {
  const {
    students: STUDENTS,
    networkNodes: NETWORK_NODES,
    networkLinks: NETWORK_LINKS,
    openConfigModal,
  } = useStudentData();
  const [activeView, setActiveView] = useState<'individual' | 'network'>('individual');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(STUDENTS[0]?.id || '');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedNetworkGrade, setSelectedNetworkGrade] = useState<string>('All');

  useEffect(() => {
    if (STUDENTS.length > 0 && !STUDENTS.some((s) => s.id === selectedStudentId)) {
      setSelectedStudentId(STUDENTS[0].id);
    }
  }, [STUDENTS, selectedStudentId]);

  if (STUDENTS.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center shadow-sm">
        <Database className="mx-auto text-emerald-600 mb-3" size={28} />
        <h3 className="text-lg font-bold text-slate-900">연결된 학생 데이터가 없습니다</h3>
        <p className="text-sm text-slate-500 mt-1">
          Supabase 학사 DB를 연결하면 개별 학생 상담 분석 및 학과 네트워크를 확인할 수 있습니다.
        </p>
        <button
          type="button"
          onClick={openConfigModal}
          className="mt-4 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
        >
          Supabase 연결 설정
        </button>
      </div>
    );
  }

  const selectedStudent = STUDENTS.find((s) => s.id === selectedStudentId) || STUDENTS[0];

  const filteredStudents = STUDENTS.filter(
    (s) =>
      s.name.includes(searchTerm) ||
      s.studentId.includes(searchTerm) ||
      s.department.includes(searchTerm)
  );

  const radarData = [
    { subject: '이수진도', A: selectedStudent.generalProgress, B: 60, fullMark: 100 },
    { subject: '모듈진도', A: selectedStudent.progress, B: 65, fullMark: 100 },
    { subject: '학업성취', A: selectedStudent.gradedCredits ? Math.round((selectedStudent.gpa / 4.5) * 100) : 75, B: 78, fullMark: 100 },
    { subject: '출석지표', A: selectedStudent.attendance, B: 88, fullMark: 100 },
    { subject: '자기설계', A: selectedStudent.participationScore, B: 72, fullMark: 100 },
    { subject: '상담참여', A: selectedStudent.socialScore, B: 70, fullMark: 100 },
  ];

  const barChartData = [
    { name: '전공이수', score: (selectedStudent.enrollments || []).filter((e) => e.category === 'major' && e.status === 'completed').reduce((sum, e) => sum + e.credits, 0) },
    { name: '교양이수', score: (selectedStudent.enrollments || []).filter((e) => e.category === 'general' && e.status === 'completed').reduce((sum, e) => sum + e.credits, 0) },
    { name: '비교과', score: (selectedStudent.enrollments || []).filter((e) => e.category === 'extra' && e.status === 'completed').reduce((sum, e) => sum + e.credits, 0) },
    { name: '현재수강', score: selectedStudent.takingCredits ?? 0 },
  ];

  const filteredNetworkNodes =
    selectedNetworkGrade === 'All'
      ? NETWORK_NODES
      : NETWORK_NODES.filter((n) => n.grade === parseInt(selectedNetworkGrade, 10));

  const filteredNodeIds = new Set(filteredNetworkNodes.map((n) => n.id));
  const filteredNetworkLinks = NETWORK_LINKS.filter(
    (l) => filteredNodeIds.has(l.source as string) && filteredNodeIds.has(l.target as string)
  );

  const uniqueDepartments = Array.from(new Set(STUDENTS.map((s) => s.department)));

  const NetworkGraph: React.FC<NetworkGraphProps> = ({ nodes, links, onNodeClick }) => {
    const svgRef = useRef<SVGSVGElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const [tooltipContent, setTooltipContent] = useState<{
      name: string;
      val: number;
      grade: number;
      department?: string;
      x: number;
      y: number;
    } | null>(null);

    useEffect(() => {
      if (!svgRef.current || !containerRef.current) return;
      const width = containerRef.current.clientWidth;
      const height = containerRef.current.clientHeight;
      d3.select(svgRef.current).selectAll('*').remove();

      const svg = d3
        .select(svgRef.current)
        .attr('width', width)
        .attr('height', height)
        .attr('viewBox', [0, 0, width, height]);

      const simulationNodes = JSON.parse(JSON.stringify(nodes));
      const simulationLinks = JSON.parse(JSON.stringify(links));

      const simulation = d3
        .forceSimulation<NetworkNode>(simulationNodes)
        .force('link', d3.forceLink<NetworkNode, NetworkLink>(simulationLinks).id((d) => d.id).distance(100))
        .force('charge', d3.forceManyBody().strength(-240))
        .force('center', d3.forceCenter(width / 2, height / 2))
        .force('collide', d3.forceCollide<NetworkNode>().radius((d) => d.val * 1.1 + 10));

      const link = svg
        .append('g')
        .attr('stroke', '#cbd5e1')
        .attr('stroke-opacity', 0.7)
        .selectAll('line')
        .data(simulationLinks)
        .join('line')
        .attr('stroke-width', 1.5);

      const node = svg
        .append('g')
        .attr('stroke', '#fff')
        .attr('stroke-width', 2)
        .selectAll('circle')
        .data(simulationNodes)
        .join('circle')
        .attr('r', (d: any) => Math.max(7, d.val * 0.8))
        .attr('fill', (d: any) => (d.group === 1 ? '#3b82f6' : d.group === 2 ? '#10b981' : '#f59e0b'))
        .call(
          d3
            .drag<SVGCircleElement, NetworkNode>()
            .on('start', (event: any) => {
              if (!event.active) simulation.alphaTarget(0.3).restart();
              event.subject.fx = event.subject.x;
              event.subject.fy = event.subject.y;
            })
            .on('drag', (event: any) => {
              event.subject.fx = event.x;
              event.subject.fy = event.y;
            })
            .on('end', (event: any) => {
              if (!event.active) simulation.alphaTarget(0);
              event.subject.fx = null;
              event.subject.fy = null;
            }) as any
        );

      const label = svg
        .append('g')
        .selectAll('text')
        .data(simulationNodes)
        .join('text')
        .text((d: any) => d.name)
        .attr('font-size', '11px')
        .attr('font-weight', '600')
        .attr('dx', 12)
        .attr('dy', 4)
        .attr('fill', '#374151');

      node
        .on('mouseover', (event, d: any) => {
          setTooltipContent({
            name: d.name,
            val: d.val,
            grade: d.grade,
            department: d.department,
            x: event.pageX,
            y: event.pageY,
          });
          if (event.currentTarget instanceof SVGCircleElement) {
            d3.select(event.currentTarget).attr('stroke', '#000').attr('stroke-width', 3);
          }
        })
        .on('mouseout', (event) => {
          setTooltipContent(null);
          if (event.currentTarget instanceof SVGCircleElement) {
            d3.select(event.currentTarget).attr('stroke', '#fff').attr('stroke-width', 2);
          }
        })
        .on('click', (_event, d: any) => {
          onNodeClick(d.id);
        });

      simulation.on('tick', () => {
        link
          .attr('x1', (d: any) => d.source.x)
          .attr('y1', (d: any) => d.source.y)
          .attr('x2', (d: any) => d.target.x)
          .attr('y2', (d: any) => d.target.y);

        node
          .attr('cx', (d: any) => Math.max(20, Math.min(width - 20, d.x)))
          .attr('cy', (d: any) => Math.max(20, Math.min(height - 20, d.y)));

        label
          .attr('x', (d: any) => Math.max(20, Math.min(width - 20, d.x)))
          .attr('y', (d: any) => Math.max(20, Math.min(height - 20, d.y)));
      });

      return () => {
        simulation.stop();
      };
    }, [nodes, links, onNodeClick]);

    return (
      <div
        className="relative w-full h-full bg-slate-50 rounded-2xl overflow-hidden shadow-inner border border-gray-200"
        ref={containerRef}
      >
        <div className="absolute top-4 left-4 z-10 bg-white/90 backdrop-blur p-3 rounded-lg border border-gray-200 shadow-sm pointer-events-none">
          <h4 className="text-sm font-bold text-gray-800 flex items-center gap-2">
            <Share2 size={16} className="text-blue-600" />
            학과 · 학년 코호트 맵
          </h4>
          <p className="text-xs text-gray-500 mt-1">노드 클릭 시 개별 학생 상담 화면으로 이동합니다.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {uniqueDepartments.slice(0, 3).map((dept, i) => (
              <div key={dept} className="flex items-center gap-1 text-[10px]">
                <span
                  className={`w-2 h-2 rounded-full ${
                    i === 0 ? 'bg-blue-500' : i === 1 ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                ></span>
                {dept}
              </div>
            ))}
          </div>
        </div>

        {nodes.length === 0 ? (
          <div className="w-full h-full flex items-center justify-center text-gray-400 text-sm">
            해당 학년의 데이터가 없습니다.
          </div>
        ) : (
          <svg ref={svgRef} className="w-full h-full cursor-grab active:cursor-grabbing"></svg>
        )}

        {tooltipContent && (
          <div
            className="fixed z-50 bg-gray-900 text-white text-xs p-3 rounded-lg shadow-xl pointer-events-none transform -translate-x-1/2 -translate-y-full mt-[-10px] min-w-[140px]"
            style={{ left: tooltipContent.x, top: tooltipContent.y }}
          >
            <p className="font-bold text-sm">{tooltipContent.name}</p>
            <p className="opacity-90 text-[11px]">
              {tooltipContent.department} · {tooltipContent.grade}학년
            </p>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full animate-[fadeIn_0.3s_ease-out]">
      {/* Top Controls */}
      <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 tracking-tight">학습/진로 상담 어드바이저</h2>
          <p className="text-gray-500 mt-1 text-sm">
            Supabase 학사 데이터·학생 프로필·모듈 설계안을 기반으로 상담 가이드를 제공합니다.
          </p>
        </div>

        <div className="bg-white p-1 rounded-xl border border-gray-200 shadow-sm flex">
          <button
            onClick={() => setActiveView('individual')}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition flex items-center gap-2 ${
              activeView === 'individual'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-gray-500 hover:bg-gray-50'
            }`}
          >
            <User size={16} />
            개별 학생 분석
          </button>
          <button
            onClick={() => setActiveView('network')}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition flex items-center gap-2 ${
              activeView === 'network'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-gray-500 hover:bg-gray-50'
            }`}
          >
            <Users size={16} />
            코호트 네트워크
          </button>
        </div>
      </div>

      <div className="flex h-full gap-6 flex-col lg:flex-row overflow-hidden pb-6">
        {activeView === 'individual' && (
          <div className="w-full lg:w-80 bg-white rounded-2xl shadow-sm border border-gray-100 flex flex-col h-[380px] lg:h-full overflow-hidden shrink-0">
            <div className="p-4 border-b border-gray-100">
              <h2 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
                <User size={18} className="text-blue-600" />
                상담 대상 선택 ({filteredStudents.length}명)
              </h2>
              <div className="relative">
                <input
                  type="text"
                  placeholder="이름, 학번, 학과 검색"
                  className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 transform -translate-y-1/2" />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar p-2">
              {filteredStudents.map((student) => (
                <div
                  key={student.id}
                  onClick={() => setSelectedStudentId(student.id)}
                  className={`p-3 rounded-xl mb-1 cursor-pointer transition-all flex items-center gap-3 border ${
                    selectedStudent.id === student.id
                      ? 'bg-blue-50 border-blue-200 shadow-sm'
                      : 'bg-white border-transparent hover:bg-gray-50'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-full ${student.avatarColor} flex items-center justify-center text-xs font-bold text-gray-700 shrink-0`}
                  >
                    {student.name.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-center mb-0.5">
                      <p
                        className={`font-bold text-sm truncate ${
                          selectedStudent.id === student.id ? 'text-blue-900' : 'text-gray-900'
                        }`}
                      >
                        {student.name} ({student.grade}학년)
                      </p>
                      {student.status === 'Warning' && (
                        <AlertTriangle size={14} className="text-red-500 shrink-0" />
                      )}
                      {student.status === 'Request' && (
                        <div className="w-2 h-2 rounded-full bg-amber-500 shrink-0"></div>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 truncate">
                      {student.studentId} · {student.department}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto custom-scrollbar h-full pr-1">
          {activeView === 'individual' ? (
            <>
              {/* Header Summary */}
              <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 mb-6">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div>
                    <div className="flex items-center gap-3 mb-1">
                      <h1 className="text-2xl font-bold text-gray-900">{selectedStudent.name}</h1>
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-bold ${
                          selectedStudent.status === 'Warning'
                            ? 'bg-red-100 text-red-700'
                            : selectedStudent.status === 'Request'
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-green-100 text-green-700'
                        }`}
                      >
                        {selectedStudent.status === 'Warning'
                          ? '집중관리필요'
                          : selectedStudent.status === 'Request'
                            ? '상담요청접수'
                            : '학업상태양호'}
                      </span>
                    </div>
                    <p className="text-gray-500 flex items-center gap-2 text-sm">
                      <GraduationCap size={16} />
                      {selectedStudent.department} {selectedStudent.grade}학년 · 주력 모듈:{' '}
                      {selectedStudent.module}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <div className="text-right px-4 py-2 bg-blue-50 rounded-xl">
                      <p className="text-xs text-blue-600 font-bold">희망 진로</p>
                      <p className="text-sm font-bold text-gray-900">{selectedStudent.careerGoal}</p>
                    </div>
                    <div className="text-right px-4 py-2 bg-gray-50 rounded-xl">
                      <p className="text-xs text-gray-500 font-bold">누적 평점 / 이수</p>
                      <p className="text-sm font-bold text-gray-900">
                        {selectedStudent.gradedCredits ? `${selectedStudent.gpa.toFixed(2)}/4.5` : '미산출'} ·{' '}
                        {selectedStudent.creditsEarned}학점
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Analytics Grid */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-6">
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col">
                  <h3 className="font-bold text-gray-900 mb-2 flex items-center gap-2">
                    <BrainCircuit size={20} className="text-purple-600" />
                    학습 · 이수 역량 균형
                  </h3>
                  <p className="text-xs text-gray-500 mb-4">
                    Supabase 학사 기록 기반 영역별 지표입니다.
                  </p>
                  <div className="h-64 w-full relative -ml-4">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart cx="50%" cy="50%" outerRadius="80%" data={radarData}>
                        <PolarGrid stroke="#e5e7eb" />
                        <PolarAngleAxis dataKey="subject" tick={{ fill: '#6b7280', fontSize: 12 }} />
                        <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                        <Radar
                          name={selectedStudent.name}
                          dataKey="A"
                          stroke="#2563eb"
                          fill="#3b82f6"
                          fillOpacity={0.45}
                        />
                        <Radar
                          name="기준선"
                          dataKey="B"
                          stroke="#9ca3af"
                          fill="#9ca3af"
                          fillOpacity={0.1}
                        />
                        <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', marginTop: '10px' }} />
                        <Tooltip />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col">
                  <h3 className="font-bold text-gray-900 mb-2 flex items-center gap-2">
                    <FileText size={20} className="text-blue-600" />
                    영역별 학점 이수 현황
                  </h3>
                  <p className="text-xs text-gray-500 mb-4">
                    student_enrollments 테이블에서 집계한 실제 전공/교양/비교과 이수 및 수강 학점입니다.
                  </p>
                  <div className="h-56 w-full mt-2">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={barChartData} barSize={40}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="name" fontSize={12} tickLine={false} axisLine={false} />
                        <YAxis fontSize={12} tickLine={false} axisLine={false} />
                        <Tooltip cursor={{ fill: '#f3f4f6' }} contentStyle={{ borderRadius: '8px' }} />
                        <Bar dataKey="score" name="학점" radius={[4, 4, 0, 0]}>
                          {barChartData.map((_entry, index) => (
                            <Cell
                              key={`cell-${index}`}
                              fill={['#2563eb', '#10b981', '#9333ea', '#f59e0b'][index % 4]}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="grid grid-cols-2 gap-3 mt-4">
                    <div className="bg-gray-50 p-3 rounded-lg text-center">
                      <span className="text-xs text-gray-500 block">총 이수 / 목표 학점</span>
                      <span className="text-base font-bold text-gray-900">
                        {selectedStudent.creditsEarned} / {selectedStudent.totalCredits}학점
                      </span>
                    </div>
                    <div className="bg-gray-50 p-3 rounded-lg text-center">
                      <span className="text-xs text-gray-500 block">등록 수강과목 수</span>
                      <span className="text-base font-bold text-gray-900">
                        {selectedStudent.enrollments?.length || 0}과목
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Profile & Consultation Guide */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 space-y-3">
                  <h3 className="font-bold text-gray-900 flex items-center gap-2">
                    <Network size={20} className="text-green-600" />
                    학생 프로필 요약
                  </h3>
                  <div className="text-xs space-y-2 text-gray-700">
                    <div>
                      <span className="font-bold text-gray-500 block">관심 분야</span>
                      <p className="mt-0.5">{selectedStudent.profile?.interests || '미입력'}</p>
                    </div>
                    <div>
                      <span className="font-bold text-gray-500 block">적성 / 강점</span>
                      <p className="mt-0.5">{selectedStudent.profile?.aptitude || '미입력'}</p>
                    </div>
                    <div>
                      <span className="font-bold text-gray-500 block">자기설계안 / 보관함</span>
                      <p className="mt-0.5">
                        설계안 {selectedStudent.curriculumPlans?.length || 0}건 · 보관함/신청{' '}
                        {selectedStudent.cartItems?.length || 0}건
                      </p>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-2 bg-gradient-to-br from-slate-800 to-slate-900 p-6 rounded-2xl shadow-lg text-white relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
                    <BrainCircuit size={120} />
                  </div>

                  <h3 className="font-bold text-lg mb-4 flex items-center gap-2 relative z-10">
                    <Calendar size={20} className="text-blue-400" />
                    맞춤형 상담 가이드
                  </h3>

                  <div className="space-y-4 relative z-10">
                    <div>
                      <p className="text-xs font-bold text-slate-400 uppercase mb-2">추천 상담 주제</p>
                      <div className="flex gap-2 flex-wrap">
                        {selectedStudent.consultationTopics.map((topic, idx) => (
                          <span
                            key={idx}
                            className="px-3 py-1.5 bg-white/10 text-blue-100 rounded-lg text-xs border border-white/10"
                          >
                            💬 {topic}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="bg-white/5 p-4 rounded-xl border border-white/10">
                      <p className="text-xs font-bold text-slate-400 uppercase mb-2">종합 분석 요약</p>
                      <p className="text-sm text-slate-200 leading-relaxed">{selectedStudent.analysis}</p>
                    </div>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="h-full bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex flex-col">
              <div className="flex flex-wrap justify-between items-start gap-3 mb-4">
                <div>
                  <h3 className="text-lg font-bold text-gray-900">학과 · 학년 코호트 네트워크</h3>
                  <p className="text-sm text-gray-500">Supabase 학생 데이터를 학과·학년별 그룹으로 시각화합니다</p>
                </div>

                <div className="flex items-center gap-2 bg-gray-50 p-1 rounded-lg border border-gray-200">
                  <div className="flex items-center px-2 text-gray-400">
                    <Filter size={14} />
                    <span className="text-xs font-bold ml-1">학년 필터</span>
                  </div>
                  {(['All', '1', '2', '3', '4'] as const).map((grade) => (
                    <button
                      key={grade}
                      onClick={() => setSelectedNetworkGrade(grade)}
                      className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
                        selectedNetworkGrade === grade
                          ? 'bg-white text-blue-600 shadow-sm border border-gray-100'
                          : 'text-gray-500 hover:bg-gray-100'
                      }`}
                    >
                      {grade === 'All' ? '전체' : `${grade}학년`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-3 mb-4">
                <div className="bg-blue-50 text-blue-800 px-3 py-1.5 rounded-lg text-xs font-bold border border-blue-100">
                  표시된 학생: {filteredNetworkNodes.length}명
                </div>
                <div className="bg-purple-50 text-purple-800 px-3 py-1.5 rounded-lg text-xs font-bold border border-purple-100">
                  코호트 연결: {filteredNetworkLinks.length}개
                </div>
              </div>

              <div className="flex-1 min-h-[500px] relative">
                <NetworkGraph
                  nodes={filteredNetworkNodes}
                  links={filteredNetworkLinks}
                  onNodeClick={(id) => {
                    setSelectedStudentId(id);
                    setActiveView('individual');
                  }}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ConsultationAdvisor;
