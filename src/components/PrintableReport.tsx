import React from 'react';
import { Student } from '../types';

interface PrintableReportProps {
  student: Student;
}

const PrintableReport: React.FC<PrintableReportProps> = ({ student }) => {
  return (
    <div className="hidden print:block fixed inset-0 z-[9999] bg-white p-8">
      <div className="border-b-2 border-black pb-4 mb-6">
        <h1 className="text-3xl font-bold text-center">학생 학습설계 상담 기초자료</h1>
        <p className="text-center text-gray-600 mt-2">
          동명대학교 AI 학습설계 어시스턴트 · Supabase 학사 DB 연동
        </p>
      </div>

      <div className="flex justify-between mb-8">
        <div className="w-1/2 pr-4">
          <table className="w-full text-left">
            <tbody>
              <tr>
                <th className="py-2 w-24 align-top">성명</th>
                <td>{student.name}</td>
              </tr>
              <tr>
                <th className="py-2 align-top">학번</th>
                <td>{student.studentId}</td>
              </tr>
              <tr>
                <th className="py-2 align-top">소속 / 학년</th>
                <td>
                  {student.college} {student.department} · {student.grade}학년 ({student.enrollmentStatus || '재학'})
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="w-1/2 pl-4 text-right">
          <table className="w-full text-left">
            <tbody>
              <tr>
                <th className="py-2 w-24 align-top">희망 진로</th>
                <td>{student.careerGoal}</td>
              </tr>
              <tr>
                <th className="py-2 align-top">출력일자</th>
                <td>{new Date().toLocaleDateString('ko-KR')}</td>
              </tr>
              <tr>
                <th className="py-2 align-top">이수 / 평점</th>
                <td>
                  {student.creditsEarned} / {student.totalCredits}학점 (수강중 {student.takingCredits ?? 0}학점) · GPA{' '}
                  {student.gradedCredits ? student.gpa.toFixed(2) : '미산출'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="mb-8">
        <h3 className="text-xl font-bold border-b border-gray-400 mb-4 pb-2">1. 모듈 이수 현황</h3>
        <div className="border border-gray-300 p-6 bg-gray-50 rounded">
          <p className="font-bold text-base mb-2">주력 모듈: {student.module} ({student.progress}%)</p>
          <div className="w-full bg-gray-200 h-3 rounded-full mb-3">
            <div className="bg-black h-3 rounded-full" style={{ width: `${student.progress}%` }}></div>
          </div>
          {(student.moduleProgressList || []).length > 0 && (
            <ul className="text-xs text-gray-700 space-y-1">
              {(student.moduleProgressList || []).map((m, idx) => (
                <li key={idx}>
                  • {m.moduleName} ({m.moduleType}) —{' '}
                  {m.status === 'completed' ? '이수완료' : m.status === 'in_progress' ? '진행중' : '추천'}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="mb-8">
        <h3 className="text-xl font-bold border-b border-gray-400 mb-4 pb-2">2. 학사 종합 분석</h3>
        <div className="bg-gray-50 p-5 rounded border border-gray-200 text-sm leading-relaxed">
          {student.analysis}
        </div>
      </div>

      <div className="mb-8">
        <h3 className="text-xl font-bold border-b border-gray-400 mb-4 pb-2">3. 상담 이력 및 금일 지도 기록</h3>
        {(student.counselingRecords || []).length > 0 ? (
          <ul className="space-y-2 mb-4 text-xs">
            {(student.counselingRecords || []).slice(0, 4).map((c) => (
              <li key={c.id} className="border border-gray-200 p-2.5 rounded">
                <strong>
                  [{c.requestedDate} · {c.status}] {c.title}
                </strong>
                <p className="mt-1 text-gray-700">{c.content}</p>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="border border-gray-300 p-4 h-36 rounded bg-white">
          <p className="text-gray-400 text-sm">(금일 상담 내용 및 지도 사항 기록)</p>
        </div>
      </div>

      <div className="text-center mt-10 pt-6">
        <div className="flex justify-around">
          <div>학생 서명: ________________ (인)</div>
          <div>교수 서명: ________________ (인)</div>
        </div>
      </div>
    </div>
  );
};

export default PrintableReport;
