import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { CounselingRecord } from '../types';

const STORAGE_URL_KEY = 'tu_supabase_url_override';
const STORAGE_ANON_KEY = 'tu_supabase_anon_override';

let cachedClient: SupabaseClient | null = null;
let cachedSignature = '';

export interface SupabaseConfigInfo {
  url: string;
  anonKey: string;
  source: 'env' | 'runtime' | 'meta' | 'none';
}

export function getSupabaseConfig(): SupabaseConfigInfo {
  if (typeof window !== 'undefined') {
    const rtUrl = (window.localStorage.getItem(STORAGE_URL_KEY) || '').trim();
    const rtKey = (window.localStorage.getItem(STORAGE_ANON_KEY) || '').trim();
    if (rtUrl && rtKey) {
      return { url: rtUrl, anonKey: rtKey, source: 'runtime' };
    }
  }

  const envUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

  if (envUrl && envKey && !envUrl.includes('your-project-ref')) {
    return { url: envUrl, anonKey: envKey, source: 'env' };
  }

  if (typeof document !== 'undefined') {
    const metaUrl = (
      document.querySelector('meta[name="tu-supabase-url"]')?.getAttribute('content') || ''
    ).trim();
    const metaKey = (
      document.querySelector('meta[name="tu-supabase-publishable-key"]')?.getAttribute('content') || ''
    ).trim();
    if (metaUrl && metaKey && !metaUrl.includes('your-project-ref')) {
      return { url: metaUrl, anonKey: metaKey, source: 'meta' };
    }
  }

  return { url: '', anonKey: '', source: 'none' };
}

export function isSupabaseConfigured(): boolean {
  const cfg = getSupabaseConfig();
  return Boolean(cfg.url && cfg.anonKey);
}

export function saveRuntimeSupabaseConfig(url: string, anonKey: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_URL_KEY, url.trim().replace(/\/$/, ''));
  window.localStorage.setItem(STORAGE_ANON_KEY, anonKey.trim());
  cachedClient = null;
  cachedSignature = '';
}

export function clearRuntimeSupabaseConfig(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(STORAGE_URL_KEY);
  window.localStorage.removeItem(STORAGE_ANON_KEY);
  cachedClient = null;
  cachedSignature = '';
}

export function getSupabaseClient(): SupabaseClient | null {
  const { url, anonKey } = getSupabaseConfig();
  if (!url || !anonKey) return null;

  const sig = `${url}::${anonKey}`;
  if (cachedClient && cachedSignature === sig) {
    return cachedClient;
  }

  cachedClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  cachedSignature = sig;
  return cachedClient;
}

export async function testSupabaseConnection(
  url: string,
  anonKey: string
): Promise<{ ok: boolean; studentCount?: number; error?: string }> {
  const cleanUrl = url.trim().replace(/\/$/, '');
  const cleanKey = anonKey.trim();
  if (!cleanUrl || !cleanKey) {
    return { ok: false, error: 'Project URL과 API Key를 모두 입력해 주세요.' };
  }
  try {
    const parsed = new URL(cleanUrl);
    if (!['https:', 'http:'].includes(parsed.protocol)) {
      return { ok: false, error: '올바른 http/https Supabase URL 형식이 아닙니다.' };
    }
  } catch {
    return { ok: false, error: '올바른 Supabase URL 형식이 아닙니다.' };
  }

  try {
    const client = createClient(cleanUrl, cleanKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { count, error } = await client
      .from('students')
      .select('student_no', { count: 'exact', head: true });
    if (error) {
      return { ok: false, error: `Supabase 조회 실패: ${error.message}` };
    }
    return { ok: true, studentCount: count ?? 0 };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Supabase 연결 테스트에 실패했습니다.',
    };
  }
}

export async function createProfessorCounselingRecord(
  studentNo: string,
  title: string,
  content: string,
  status: '접수' | '진행중' | '완료' = '완료'
): Promise<CounselingRecord> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase에 연결되어 있지 않습니다. 먼저 Supabase 연결을 설정해 주세요.');
  }
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from('student_counseling_records')
    .insert({
      student_no: studentNo,
      title: title.trim() || '교수 상담 기록',
      content: content.trim(),
      status,
      requested_date: today,
      data_source: 'sis_live',
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(`상담 기록 저장 실패: ${error?.message || '알 수 없는 오류'}`);
  }

  return {
    id: String(data.id),
    studentNo: String(data.student_no),
    title: String(data.title),
    content: String(data.content),
    status: (data.status as CounselingRecord['status']) || '완료',
    requestedDate: String(data.requested_date || today),
    dataSource: String(data.data_source || 'sis_live'),
    createdAt: data.created_at ? String(data.created_at) : undefined,
  };
}

export async function updateProfessorCounselingStatus(
  recordId: string,
  status: '접수' | '진행중' | '완료'
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase에 연결되어 있지 않습니다.');
  }
  const { error } = await supabase
    .from('student_counseling_records')
    .update({ status })
    .eq('id', recordId);

  if (error) {
    throw new Error(`상담 상태 변경 실패: ${error.message}`);
  }
}
