// 읽기 전용 확인: 사이트 정상 · 새 코드 올라감 · 색인 삭제 · 기록 계속 쌓임
const URL_ = process.env.SUPABASE_URL, KEY = process.env.SUPABASE_SERVICE_KEY;
const SINCE = process.env.SINCE;
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };
const exec = async (q) => { const r = await fetch(`${URL_}/rest/v1/rpc/exec_sql`, { method: 'POST', headers: H, body: JSON.stringify({ query: q }) }); const t = await r.text(); if (!r.ok || /"success":\s*false/.test(t)) throw new Error(t.slice(0, 300)); };
const UA = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';

// 1) 사이트 쪽 열림
for (const p of ['/', '/clubs', '/community/', '/events', '/for-business']) {
  const r = await fetch('https://nolcool.com' + p, { headers: { 'user-agent': UA }, redirect: 'manual' });
  console.log('page', p, r.status);
}
// 2) 새 코드가 올라갔는지(JS 묶음에 새 봇 목록 글자)
const html = await (await fetch('https://nolcool.com/', { headers: { 'user-agent': UA } })).text();
const js = [...new Set([...html.matchAll(/\/assets\/[\w.-]+\.js/g)].map((m) => m[0]))];
let found = false, seen = 0;
for (const f of js) {
  const t = await (await fetch('https://nolcool.com' + f)).text(); seen++;
  for (const m of t.matchAll(/web-vitals-[\w-]+\.js/g)) {
    const c = await (await fetch('https://nolcool.com/assets/' + m[0])).text(); seen++;
    if (c.includes('google-inspectiontool')) { found = true; console.log('new RUM code live in', m[0]); }
  }
}
console.log('new RUM code found:', found, 'files scanned', seen);
// 3) 서버: 봇 요청은 저장 없이 204
const b = await fetch('https://nolcool.com/api/web-vitals', { method: 'POST', headers: { 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1)', origin: 'https://nolcool.com' }, body: JSON.stringify({ metric_name: 'LCP', value: 1, page: '/__check' }) });
console.log('bot post status', b.status);
// 4) 색인 · 새 기록 수
try {
  await exec(`DROP TABLE IF EXISTS public._diag_verify; CREATE TABLE public._diag_verify(k text, v text); ALTER TABLE public._diag_verify ENABLE ROW LEVEL SECURITY; REVOKE ALL ON public._diag_verify FROM anon, authenticated;
    INSERT INTO public._diag_verify SELECT 'index', indexname FROM pg_indexes WHERE schemaname='public' AND tablename IN ('page_events','web_vitals_rum');
    INSERT INTO public._diag_verify SELECT 'rum_since', count(*)::text FROM public.web_vitals_rum WHERE created_at > '${SINCE}';
    INSERT INTO public._diag_verify SELECT 'rum_check_rows', count(*)::text FROM public.web_vitals_rum WHERE page='/__check';
    INSERT INTO public._diag_verify SELECT 'pe_since', count(*)::text FROM public.page_events WHERE created_at > '${SINCE}';
    INSERT INTO public._diag_verify SELECT 'pe_views_since', count(*)::text FROM public.page_events WHERE created_at > '${SINCE}' AND event_type='view';
    INSERT INTO public._diag_verify SELECT 'minutes_since', round(extract(epoch from now() - '${SINCE}'::timestamptz)/60)::text;
    INSERT INTO public._diag_verify SELECT 'rum_same_window_yesterday', count(*)::text FROM public.web_vitals_rum WHERE created_at > '${SINCE}'::timestamptz - interval '1 day' AND created_at < now() - interval '1 day';
    INSERT INTO public._diag_verify SELECT 'pe_same_window_yesterday', count(*)::text FROM public.page_events WHERE created_at > '${SINCE}'::timestamptz - interval '1 day' AND created_at < now() - interval '1 day';
    INSERT INTO public._diag_verify SELECT 'rum_last_24h_before', count(*)::text FROM public.web_vitals_rum WHERE created_at > '${SINCE}'::timestamptz - interval '1 day' AND created_at < '${SINCE}';
    NOTIFY pgrst, 'reload schema';`);
  let rows = null;
  for (let i = 0; i < 8 && !Array.isArray(rows); i++) {
    await new Promise((r) => setTimeout(r, 2500));
    rows = await (await fetch(`${URL_}/rest/v1/_diag_verify?select=k,v`, { headers: H })).json();
    if (!Array.isArray(rows)) console.log('retry', String(rows?.code || ''));
  }
  for (const row of rows || []) console.log(row.k, row.v);
} finally {
  await exec('DROP TABLE IF EXISTS public._diag_verify;');
}
