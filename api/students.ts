import { createClient } from '@supabase/supabase-js';
import { fetchSupabaseAcademicSnapshot, SupabaseDataError } from '../server/supabase-source.js';

function getServerSupabaseEnv() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();
  if (!url || !key || url.includes('your-project-ref')) {
    return null;
  }
  return { url, key };
}

export default {
  async fetch(request: Request) {
    const headers = {
      'Cache-Control': 'no-store, max-age=0',
      'CDN-Cache-Control': 'no-store',
      'Vercel-CDN-Cache-Control': 'no-store',
    };

    if (request.method !== 'GET') {
      return Response.json(
        { error: 'GET 요청만 지원합니다.' },
        { status: 405, headers: { ...headers, Allow: 'GET' } }
      );
    }

    const env = getServerSupabaseEnv();
    if (!env) {
      return Response.json(
        {
          configured: false,
          error:
            '서버 환경변수(SUPABASE_URL / VITE_SUPABASE_URL, SUPABASE_ANON_KEY / VITE_SUPABASE_ANON_KEY)가 설정되지 않았습니다.',
        },
        { status: 503, headers }
      );
    }

    try {
      const supabase = createClient(env.url, env.key, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const snapshot = await fetchSupabaseAcademicSnapshot(supabase);
      const host = new URL(env.url).host;
      return Response.json(
        {
          ...snapshot,
          source: 'supabase',
          supabaseHost: host,
        },
        { headers }
      );
    } catch (error) {
      const message =
        error instanceof SupabaseDataError
          ? error.message
          : 'Supabase 학사 데이터 조회 중 오류가 발생했습니다.';
      return Response.json({ error: message }, { status: 502, headers });
    }
  },
};
