import React, { useState, useEffect, useRef, useCallback } from 'react';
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
  ZoomIn,
  ZoomOut,
  Maximize2,
} from 'lucide-react';
import { useStudentData } from '../StudentData';
import { NetworkNode, NetworkLink } from '../types';

interface NetworkGraphProps {
  nodes: NetworkNode[];
  links: NetworkLink[];
  onNodeClick: (studentId: string) => void;
}

const NODE_COLORS = ['#147c70', '#c7502e', '#6953a4'];

const CohortNetworkGraph: React.FC<NetworkGraphProps> = React.memo(({ nodes, links, onNodeClick }) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const zoomApiRef = useRef<{
    zoomIn: () => void;
    zoomOut: () => void;
    fitAll: () => void;
  } | null>(null);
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
    if (nodes.length === 0) {
      d3.select(svgRef.current).selectAll('*').remove();
      return;
    }

    const container = containerRef.current;
    const width = Math.max(640, container.clientWidth || 960);
    const height = Math.max(620, container.clientHeight || 680);

    d3.select(svgRef.current).selectAll('*').remove();

    const svg = d3
      .select(svgRef.current)
      .attr('width', '100%')
      .attr('height', '100%')
      .attr('viewBox', `0 0 ${width} ${height}`);

    const graphLayer = svg.append('g').attr('class', 'graph-layer');

    const simulationNodes: NetworkNode[] = nodes.map((n) => ({ ...n }));
    const simulationLinks: any[] = links.map((l) => ({ ...l }));

    const isSmall = simulationNodes.length <= 16;
    const nodeRadius = (d: NetworkNode) =>
      isSmall ? Math.max(15, Math.min(22, d.val * 1.15)) : Math.max(10, Math.min(16, d.val * 0.85));

    const simulation = d3
      .forceSimulation<NetworkNode>(simulationNodes)
      .force(
        'link',
        d3
          .forceLink<NetworkNode, NetworkLink>(simulationLinks)
          .id((d) => d.id)
          .distance(isSmall ? 145 : 95)
          .strength(0.55)
      )
      .force('charge', d3.forceManyBody().strength(isSmall ? -520 : -280))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('x', d3.forceX(width / 2).strength(0.06))
      .force('y', d3.forceY(height / 2).strength(0.08))
      .force(
        'collide',
        d3.forceCollide<NetworkNode>().radius((d) => nodeRadius(d) + (isSmall ? 40 : 28)).iterations(3)
      );

    // Pre-stabilize layout so nodes & edges appear cleanly arranged immediately
    simulation.stop();
    for (let i = 0; i < 180; i++) {
      simulation.tick();
    }

    const link = graphLayer
      .append('g')
      .attr('stroke', '#9e8469')
      .attr('stroke-opacity', 0.72)
      .attr('stroke-linecap', 'round')
      .selectAll('line')
      .data(simulationLinks)
      .join('line')
      .attr('stroke-width', isSmall ? 2.2 : 1.5);

    const nodeGroup = graphLayer
      .append('g')
      .selectAll<SVGGElement, NetworkNode>('g')
      .data(simulationNodes)
      .join('g')
      .style('cursor', 'pointer');

    nodeGroup
      .append('circle')
      .attr('r', (d) => nodeRadius(d))
      .attr('fill', (d) => NODE_COLORS[(d.group - 1) % NODE_COLORS.length])
      .attr('stroke', '#fffaf2')
      .attr('stroke-width', 2.5)
      .style('filter', 'drop-shadow(0 3px 6px rgba(52, 41, 35, 0.16))');

    nodeGroup
      .append('text')
      .text((d) => d.name)
      .attr('text-anchor', 'middle')
      .attr('y', (d) => nodeRadius(d) + 16)
      .attr('font-size', isSmall ? '13px' : '11.5px')
      .attr('font-weight', '700')
      .attr('fill', '#26201b')
      .style('paint-order', 'stroke')
      .style('stroke', '#fffaf3')
      .style('stroke-width', '4px')
      .style('stroke-linejoin', 'round')
      .style('pointer-events', 'none');

    const updatePositions = () => {
      link
        .attr('x1', (d: any) => d.source.x ?? 0)
        .attr('y1', (d: any) => d.source.y ?? 0)
        .attr('x2', (d: any) => d.target.x ?? 0)
        .attr('y2', (d: any) => d.target.y ?? 0);

      nodeGroup.attr('transform', (d) => `translate(${d.x ?? 0},${d.y ?? 0})`);
    };

    updatePositions();

    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.35, 3])
      .on('zoom', (event) => {
        graphLayer.attr('transform', event.transform.toString());
      });

    svg.call(zoom);

    const fitAll = (animate = true) => {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const n of simulationNodes) {
        const r = nodeRadius(n) + 36;
        const x = n.x ?? width / 2;
        const y = n.y ?? height / 2;
        if (x - r < minX) minX = x - r;
        if (x + r > maxX) maxX = x + r;
        if (y - r < minY) minY = y - r;
        if (y + r > maxY) maxY = y + r;
      }
      if (!Number.isFinite(minX)) return;
      const boundsW = Math.max(120, maxX - minX);
      const boundsH = Math.max(120, maxY - minY);
      const pad = 44;
      const scale = Math.min(
        1.45,
        Math.max(0.45, Math.min((width - pad * 2) / boundsW, (height - pad * 2) / boundsH))
      );
      const midX = (minX + maxX) / 2;
      const midY = (minY + maxY) / 2;
      const transform = d3.zoomIdentity
        .translate(width / 2 - midX * scale, height / 2 - midY * scale)
        .scale(scale);

      if (animate) {
        svg.transition().duration(320).call(zoom.transform, transform);
      } else {
        svg.call(zoom.transform, transform);
      }
    };

    fitAll(false);

    zoomApiRef.current = {
      zoomIn: () => svg.transition().duration(200).call(zoom.scaleBy, 1.25),
      zoomOut: () => svg.transition().duration(200).call(zoom.scaleBy, 0.8),
      fitAll: () => fitAll(true),
    };

    nodeGroup.call(
      d3
        .drag<SVGGElement, NetworkNode>()
        .on('start', (event, d) => {
          if (!event.active) simulation.alphaTarget(0.25).restart();
          d.fx = d.x;
          d.fy = d.y;
        })
        .on('drag', (event, d) => {
          d.fx = event.x;
          d.fy = event.y;
        })
        .on('end', (event, d) => {
          if (!event.active) simulation.alphaTarget(0);
          d.fx = null;
          d.fy = null;
        })
    );

    nodeGroup
      .on('mouseover', (event, d) => {
        setTooltipContent({
          name: d.name,
          val: d.val,
          grade: d.grade,
          department: d.department,
          x: event.clientX,
          y: event.clientY,
        });
        if (event.currentTarget instanceof SVGGElement) {
          d3.select(event.currentTarget)
            .select('circle')
            .attr('stroke', '#342923')
            .attr('stroke-width', 3.5);
        }
      })
      .on('mousemove', (event, d) => {
        setTooltipContent({
          name: d.name,
          val: d.val,
          grade: d.grade,
          department: d.department,
          x: event.clientX,
          y: event.clientY,
        });
      })
      .on('mouseout', (event) => {
        setTooltipContent(null);
        if (event.currentTarget instanceof SVGGElement) {
          d3.select(event.currentTarget)
            .select('circle')
            .attr('stroke', '#fffaf2')
            .attr('stroke-width', 2.5);
        }
      })
      .on('click', (_event, d) => {
        onNodeClick(d.id);
      });

    simulation.on('tick', updatePositions);

    return () => {
      simulation.stop();
    };
  }, [nodes, links, onNodeClick]);

  return (
    <div
      className="relative w-full h-[640px] lg:h-[740px] bg-[#fffaf3]/80 rounded-2xl overflow-hidden border border-[var(--line)]"
      ref={containerRef}
    >
      {/* Zoom / Fit Floating Controls */}
      <div className="absolute top-3.5 right-3.5 z-10 flex items-center gap-1.5 bg-[#fffaf3]/95 backdrop-blur p-1.5 rounded-full border border-[var(--line)] shadow-sm">
        <button
          type="button"
          onClick={() => zoomApiRef.current?.zoomIn()}
          className="w-8 h-8 rounded-full hover:bg-[var(--primary-soft)] text-[var(--text)] flex items-center justify-center transition"
          title="확대"
          aria-label="확대"
        >
          <ZoomIn size={16} />
        </button>
        <button
          type="button"
          onClick={() => zoomApiRef.current?.zoomOut()}
          className="w-8 h-8 rounded-full hover:bg-[var(--primary-soft)] text-[var(--text)] flex items-center justify-center transition"
          title="축소"
          aria-label="축소"
        >
          <ZoomOut size={16} />
        </button>
        <button
          type="button"
          onClick={() => zoomApiRef.current?.fitAll()}
          className="px-2.5 h-8 rounded-full hover:bg-[var(--primary-soft)] text-[var(--text)] text-xs font-bold flex items-center gap-1 transition"
          title="전체 노드 화면에 맞추기"
        >
          <Maximize2 size={13} />
          전체 맞추기
        </button>
      </div>

      {/* Subtle Interaction Hint */}
      <div className="absolute bottom-3.5 left-4 z-10 pointer-events-none text-[11px] font-semibold text-[var(--muted)] bg-[#fffaf3]/85 px-3 py-1 rounded-full border border-[var(--line)]">
        마우스 휠로 확대/축소 · 배경 드래그로 이동 · 노드 클릭 시 개별 학생 분석 이동
      </div>

      {nodes.length === 0 ? (
        <div className="w-full h-full flex items-center justify-center text-[var(--muted)] text-sm">
          해당 학년의 데이터가 없습니다.
        </div>
      ) : (
        <svg ref={svgRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
      )}

      {tooltipContent && (
        <div
          className="fixed z-50 bg-[#342923] text-[#fffaf2] text-xs p-3 rounded-xl shadow-xl pointer-events-none transform -translate-x-1/2 -translate-y-full mt-[-14px] min-w-[140px]"
          style={{ left: tooltipContent.x, top: tooltipContent.y }}
        >
          <p className="font-extrabold text-sm">{tooltipContent.name}</p>
          <p className="opacity-85 text-[11px]">
            {tooltipContent.department} · {tooltipContent.grade}학년
          </p>
        </div>
      )}
    </div>
  );
});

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

  const handleSelectNode = useCallback((id: string) => {
    setSelectedStudentId(id);
    setActiveView('individual');
  }, []);

  if (STUDENTS.length === 0) {
    return (
      <div className="lc-panel p-10 text-center">
        <Database className="mx-auto text-[#0d645b] mb-3" size={28} />
        <h3 className="text-lg font-extrabold text-[var(--text)]">연결된 학생 데이터가 없습니다</h3>
        <p className="text-sm text-[var(--muted)] mt-1">
          Supabase 학사 DB를 연결하면 개별 학생 상담 분석 및 코호트 네트워크를 확인할 수 있습니다.
        </p>
        <button type="button" onClick={openConfigModal} className="lc-btn lc-btn-accent mt-4">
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
    {
      subject: '학업성취',
      A: selectedStudent.gradedCredits ? Math.round((selectedStudent.gpa / 4.5) * 100) : 75,
      B: 78,
      fullMark: 100,
    },
    { subject: '출석지표', A: selectedStudent.attendance, B: 88, fullMark: 100 },
    { subject: '자기설계', A: selectedStudent.participationScore, B: 72, fullMark: 100 },
    { subject: '상담참여', A: selectedStudent.socialScore, B: 70, fullMark: 100 },
  ];

  const barChartData = [
    {
      name: '전공이수',
      score: (selectedStudent.enrollments || [])
        .filter((e) => e.category === 'major' && e.status === 'completed')
        .reduce((sum, e) => sum + e.credits, 0),
    },
    {
      name: '교양이수',
      score: (selectedStudent.enrollments || [])
        .filter((e) => e.category === 'general' && e.status === 'completed')
        .reduce((sum, e) => sum + e.credits, 0),
    },
    {
      name: '비교과',
      score: (selectedStudent.enrollments || [])
        .filter((e) => e.category === 'extra' && e.status === 'completed')
        .reduce((sum, e) => sum + e.credits, 0),
    },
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

  return (
    <div className="space-y-5 animate-[fadeIn_0.3s_ease-out]">
      {/* Page Heading */}
      <div className="lc-page-heading">
        <div>
          <p className="lc-kicker">AI 기반 학습 · 진로 어드바이징</p>
          <h1 className="lc-title">학습 · 진로 상담 어드바이저</h1>
          <p className="lc-subtitle">
            Supabase 학사 데이터·학생 프로필·모듈 설계안을 기반으로 맞춤형 상담 가이드를 제공합니다.
          </p>
        </div>

        <div className="lc-segment">
          <button
            type="button"
            onClick={() => setActiveView('individual')}
            className={`lc-segment-btn flex items-center gap-1.5 ${
              activeView === 'individual' ? 'is-active' : ''
            }`}
          >
            <User size={15} />
            개별 학생 분석
          </button>
          <button
            type="button"
            onClick={() => setActiveView('network')}
            className={`lc-segment-btn flex items-center gap-1.5 ${
              activeView === 'network' ? 'is-active' : ''
            }`}
          >
            <Users size={15} />
            코호트 네트워크
          </button>
        </div>
      </div>

      <div className="flex gap-5 flex-col lg:flex-row">
        {activeView === 'individual' && (
          <div className="w-full lg:w-80 lc-panel flex flex-col max-h-[680px] overflow-hidden shrink-0">
            <div className="p-4 border-b border-[var(--line)]">
              <h2 className="font-extrabold text-[var(--text)] mb-3 flex items-center gap-2 text-sm">
                <User size={16} className="text-[#147c70]" />
                상담 대상 선택 ({filteredStudents.length}명)
              </h2>
              <div className="relative">
                <input
                  type="text"
                  placeholder="이름, 학번, 학과 검색"
                  className="lc-input w-full pl-9 pr-3 py-2"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
                <Search className="w-4 h-4 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-1">
              {filteredStudents.map((student) => (
                <button
                  key={student.id}
                  type="button"
                  onClick={() => setSelectedStudentId(student.id)}
                  className={`w-full text-left p-2.5 rounded-xl transition flex items-center gap-2.5 border ${
                    selectedStudent.id === student.id
                      ? 'bg-[#fffdfa] border-[var(--primary)] shadow-sm'
                      : 'bg-transparent border-transparent hover:bg-[#fffaf3]/70'
                  }`}
                >
                  <div className="w-9 h-9 rounded-full bg-[#e3f5f1] border border-[#bce4dc] text-[#0d645b] flex items-center justify-center text-xs font-extrabold shrink-0">
                    {student.name.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-center">
                      <p className="font-extrabold text-xs text-[var(--text)] truncate">
                        {student.name} ({student.grade}학년)
                      </p>
                      {student.status === 'Warning' && (
                        <AlertTriangle size={13} className="text-[#b92e3e] shrink-0" />
                      )}
                      {student.status === 'Request' && (
                        <span className="w-2 h-2 rounded-full bg-[#c7502e] shrink-0" />
                      )}
                    </div>
                    <p className="text-[11px] text-[var(--muted)] truncate">
                      {student.studentId} · {student.department}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex-1 min-w-0 space-y-5">
          {activeView === 'individual' ? (
            <>
              {/* Student Header Card */}
              <div
                className="lc-panel p-5"
                style={{ background: 'linear-gradient(115deg, rgba(226, 238, 225, 0.7), rgba(255, 248, 238, 0.65) 75%)' }}
              >
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div>
                    <div className="flex items-center gap-2.5 mb-1">
                      <h2 className="text-2xl font-extrabold text-[var(--text)]">
                        {selectedStudent.name}
                      </h2>
                      <span
                        className={`lc-badge ${
                          selectedStudent.status === 'Warning'
                            ? 'lc-badge-danger'
                            : selectedStudent.status === 'Request'
                              ? 'lc-badge-warning'
                              : 'lc-badge-success'
                        }`}
                      >
                        {selectedStudent.status === 'Warning'
                          ? '집중관리필요'
                          : selectedStudent.status === 'Request'
                            ? '상담요청접수'
                            : '학업상태양호'}
                      </span>
                    </div>
                    <p className="text-[var(--muted)] flex items-center gap-1.5 text-sm">
                      <GraduationCap size={16} />
                      {selectedStudent.department} {selectedStudent.grade}학년 · 주력 모듈:{' '}
                      <strong className="text-[var(--text)]">{selectedStudent.module}</strong>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <div className="text-right px-4 py-2 rounded-2xl bg-[#fffaf3]/85 border border-[var(--line)]">
                      <p className="text-[11px] text-[#0d645b] font-extrabold">희망 진로</p>
                      <p className="text-sm font-extrabold text-[var(--text)]">
                        {selectedStudent.careerGoal}
                      </p>
                    </div>
                    <div className="text-right px-4 py-2 rounded-2xl bg-[#fffaf3]/85 border border-[var(--line)]">
                      <p className="text-[11px] text-[var(--muted)] font-extrabold">누적 평점 / 이수</p>
                      <p className="text-sm font-extrabold text-[var(--text)]">
                        {selectedStudent.gradedCredits
                          ? `${selectedStudent.gpa.toFixed(2)}/4.5`
                          : '미산출'}{' '}
                        · {selectedStudent.creditsEarned}학점
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Charts Grid */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                <div className="lc-panel p-5 flex flex-col">
                  <h3 className="font-extrabold text-[var(--text)] mb-1 flex items-center gap-2 text-base">
                    <BrainCircuit size={18} className="text-[#147c70]" />
                    학습 · 이수 역량 균형
                  </h3>
                  <p className="text-xs text-[var(--muted)] mb-3">
                    Supabase 학사 기록 기반 영역별 지표
                  </p>
                  <div className="h-64 w-full bg-[#fffaf3]/60 rounded-2xl p-2">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart cx="50%" cy="50%" outerRadius="76%" data={radarData}>
                        <PolarGrid stroke="rgba(107,76,57,0.22)" />
                        <PolarAngleAxis dataKey="subject" tick={{ fill: '#5b5047', fontSize: 12 }} />
                        <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                        <Radar
                          name={selectedStudent.name}
                          dataKey="A"
                          stroke="#147c70"
                          fill="#147c70"
                          fillOpacity={0.38}
                        />
                        <Radar
                          name="기준선"
                          dataKey="B"
                          stroke="#a16a24"
                          fill="#a16a24"
                          fillOpacity={0.12}
                        />
                        <Legend iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
                        <Tooltip />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lc-panel p-5 flex flex-col">
                  <h3 className="font-extrabold text-[var(--text)] mb-1 flex items-center gap-2 text-base">
                    <FileText size={18} className="text-[#c7502e]" />
                    영역별 학점 이수 현황
                  </h3>
                  <p className="text-xs text-[var(--muted)] mb-3">
                    student_enrollments 집계 전공 · 교양 · 비교과 · 현재수강 학점
                  </p>
                  <div className="h-56 w-full bg-[#fffaf3]/60 rounded-2xl p-2">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={barChartData} barSize={38}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(107,76,57,0.16)" />
                        <XAxis dataKey="name" fontSize={12} tickLine={false} axisLine={false} tick={{ fill: '#5b5047' }} />
                        <YAxis fontSize={12} tickLine={false} axisLine={false} tick={{ fill: '#5b5047' }} />
                        <Tooltip cursor={{ fill: 'rgba(240,230,217,0.4)' }} contentStyle={{ borderRadius: '12px' }} />
                        <Bar dataKey="score" name="학점" radius={[6, 6, 0, 0]}>
                          {barChartData.map((_entry, index) => (
                            <Cell
                              key={`cell-${index}`}
                              fill={['#147c70', '#c7502e', '#6953a4', '#a16a24'][index % 4]}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 mt-3">
                    <div className="bg-[#fffaf3]/80 border border-[var(--line)] p-2.5 rounded-xl text-center">
                      <span className="text-[11px] text-[var(--muted)] block font-semibold">
                        총 이수 / 목표 학점
                      </span>
                      <span className="text-sm font-extrabold text-[var(--text)]">
                        {selectedStudent.creditsEarned} / {selectedStudent.totalCredits}학점
                      </span>
                    </div>
                    <div className="bg-[#fffaf3]/80 border border-[var(--line)] p-2.5 rounded-xl text-center">
                      <span className="text-[11px] text-[var(--muted)] block font-semibold">
                        등록 수강과목 수
                      </span>
                      <span className="text-sm font-extrabold text-[var(--text)]">
                        {selectedStudent.enrollments?.length || 0}과목
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Profile + Deep Espresso Coaching Card */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="lc-panel p-5 space-y-3">
                  <h3 className="font-extrabold text-[var(--text)] flex items-center gap-2 text-base">
                    <Network size={18} className="text-[#148565]" />
                    학생 프로필 요약
                  </h3>
                  <div className="text-xs space-y-2.5 text-[var(--text)]">
                    <div>
                      <span className="font-extrabold text-[var(--muted)] block">관심 분야</span>
                      <p className="mt-0.5">{selectedStudent.profile?.interests || '미입력'}</p>
                    </div>
                    <div>
                      <span className="font-extrabold text-[var(--muted)] block">적성 / 강점</span>
                      <p className="mt-0.5">{selectedStudent.profile?.aptitude || '미입력'}</p>
                    </div>
                    <div>
                      <span className="font-extrabold text-[var(--muted)] block">자기설계안 / 보관함</span>
                      <p className="mt-0.5">
                        설계안 {selectedStudent.curriculumPlans?.length || 0}건 · 보관함/신청{' '}
                        {selectedStudent.cartItems?.length || 0}건
                      </p>
                    </div>
                  </div>
                </div>

                <div
                  className="lg:col-span-2 rounded-[22px] p-6 shadow-lg text-[#fffaf2] relative overflow-hidden border border-white/20"
                  style={{ background: 'linear-gradient(135deg, #342923 0%, #483426 55%, #14483f 100%)' }}
                >
                  <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
                    <BrainCircuit size={110} />
                  </div>
                  <h3 className="font-extrabold text-base mb-4 flex items-center gap-2 relative z-10">
                    <Calendar size={18} className="text-[#78e0c9]" />
                    맞춤형 상담 가이드
                  </h3>
                  <div className="space-y-4 relative z-10">
                    <div>
                      <p className="text-[11px] font-bold text-[#f2e3d2]/80 uppercase mb-2">
                        추천 상담 주제
                      </p>
                      <div className="flex gap-2 flex-wrap">
                        {selectedStudent.consultationTopics.map((topic, idx) => (
                          <span
                            key={idx}
                            className="px-3 py-1.5 bg-white/10 text-[#fffaf2] rounded-full text-xs border border-white/15 font-semibold"
                          >
                            💬 {topic}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="bg-black/20 p-4 rounded-2xl border border-white/10">
                      <p className="text-[11px] font-bold text-[#f2e3d2]/80 uppercase mb-1.5">
                        종합 분석 요약
                      </p>
                      <p className="text-sm text-[#fffaf2]/95 leading-relaxed">
                        {selectedStudent.analysis}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="lc-panel p-5 flex flex-col">
              <div className="flex flex-wrap justify-between items-start gap-3 mb-4">
                <div>
                  <h3 className="text-lg font-extrabold text-[var(--text)]">
                    학과 · 학년 코호트 네트워크
                  </h3>
                  <p className="text-xs text-[var(--muted)]">
                    Supabase 학생 데이터를 학과·학년별 그룹으로 시각화합니다
                  </p>
                </div>

                <div className="lc-segment">
                  <span className="flex items-center px-2 text-[var(--muted)] text-xs font-bold gap-1">
                    <Filter size={13} />
                    학년
                  </span>
                  {(['All', '1', '2', '3', '4'] as const).map((grade) => (
                    <button
                      key={grade}
                      type="button"
                      onClick={() => setSelectedNetworkGrade(grade)}
                      className={`lc-segment-btn px-3 py-1 ${
                        selectedNetworkGrade === grade ? 'is-active' : ''
                      }`}
                    >
                      {grade === 'All' ? '전체' : `${grade}학년`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="lc-badge lc-badge-teal">
                    표시 학생 {filteredNetworkNodes.length}명
                  </span>
                  <span className="lc-badge">코호트 연결 {filteredNetworkLinks.length}개</span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-[var(--text)]">
                  <span className="inline-flex items-center gap-1 text-[var(--muted)]">
                    <Share2 size={13} className="text-[#147c70]" />
                    범례:
                  </span>
                  {uniqueDepartments.slice(0, 3).map((dept, i) => (
                    <span key={dept} className="inline-flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ background: NODE_COLORS[i % NODE_COLORS.length] }}
                      />
                      {dept}
                    </span>
                  ))}
                </div>
              </div>

              <CohortNetworkGraph
                nodes={filteredNetworkNodes}
                links={filteredNetworkLinks}
                onNodeClick={handleSelectNode}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ConsultationAdvisor;
