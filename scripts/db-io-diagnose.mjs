#!/usr/bin/env node
/**
 * 슈퍼베이스 「Disk IO Budget」 경고 원인 재기 — 읽기 전용 진단(2026-12-13).
 *  - 슈퍼베이스 공식 안내(docs/guides/troubleshooting/exhaust-disk-io): 원인 = 메모리 부족(스왑) · 낮은 캐시 적중 · 느린 쿼리 · 많은 요청.
 *  - exec_sql 은 결과를 돌려주지 않으므로 security-audit-nightly 와 같은 길: 임시 표에 적고 → 읽고 → 지운다.
 *  - 데이터·설정은 바꾸지 않는다(임시 표 _diag_io 만 만들었다 지움). 비밀값 출력 0.
 */
const SUPABASE_URL = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_KEY;
if (!SUPABASE_URL || !KEY) { console.error('SUPABASE_URL · SUPABASE_SERVICE_KEY 없음'); process.exit(1); }
const headers = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };

async function execSql(query) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/exec_sql`, { method: 'POST', headers, body: JSON.stringify({ query }) });
  const t = await res.text();
  let j; try { j = JSON.parse(t); } catch { j = { raw: t }; }
  if (!res.ok || j?.success === false) {
    const title = (t.match(/<title>([^<]*)<\/title>/i) || [])[1] || '';
    throw new Error(`status=${res.status} ${title} ${String(j?.error || j?.message || '').slice(0, 200)} ${title ? '' : t.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').slice(0, 300)}`);
  }
  return j;
}

const parts = {
  db_size: `SELECT 'db_size', pg_size_pretty(pg_database_size(current_database()))`,
  cache_hit: `SELECT 'cache_hit_table_pct', round(100.0*sum(heap_blks_hit)/nullif(sum(heap_blks_hit)+sum(heap_blks_read),0),2)::text FROM pg_statio_user_tables
    UNION ALL SELECT 'cache_hit_index_pct', round(100.0*sum(idx_blks_hit)/nullif(sum(idx_blks_hit)+sum(idx_blks_read),0),2)::text FROM pg_statio_user_indexes`,
  stats_reset: `SELECT 'pgss_stats_reset', coalesce((SELECT stats_reset::text FROM extensions.pg_stat_statements_info),'?')`,
  top_read: `SELECT 'top_read_'||lpad(rn::text,2,'0'), concat_ws(' | ', 'calls='||calls, 'blks_read='||shared_blks_read, 'blks_written='||shared_blks_written, 'temp='||(temp_blks_read+temp_blks_written), 'mean_ms='||round(mean_exec_time::numeric,1), 'total_s='||round((total_exec_time/1000)::numeric,1), left(regexp_replace(query,'\\s+',' ','g'),160))
    FROM (SELECT *, row_number() OVER (ORDER BY shared_blks_read+shared_blks_written+temp_blks_read+temp_blks_written DESC) rn FROM extensions.pg_stat_statements) s WHERE rn<=15`,
  top_calls: `SELECT 'top_calls_'||lpad(rn::text,2,'0'), concat_ws(' | ', 'calls='||calls, 'rows='||rows, 'total_s='||round((total_exec_time/1000)::numeric,1), left(regexp_replace(query,'\\s+',' ','g'),160))
    FROM (SELECT *, row_number() OVER (ORDER BY calls DESC) rn FROM extensions.pg_stat_statements) s WHERE rn<=10`,
  tables: `SELECT 'table_'||lpad(rn::text,2,'0'), concat_ws(' | ', schemaname||'.'||relname, pg_size_pretty(pg_total_relation_size(relid)), 'live='||n_live_tup, 'dead='||n_dead_tup, 'seq_scan='||seq_scan, 'seq_rows='||seq_tup_read, 'idx_scan='||coalesce(idx_scan,0), 'ins='||n_tup_ins, 'upd='||n_tup_upd, 'del='||n_tup_del, 'autovac='||coalesce(last_autovacuum::text,'-'))
    FROM (SELECT *, row_number() OVER (ORDER BY pg_total_relation_size(relid) DESC) rn FROM pg_stat_user_tables) s WHERE rn<=20`,
  seq_heavy: `SELECT 'seqheavy_'||lpad(rn::text,2,'0'), concat_ws(' | ', schemaname||'.'||relname, 'seq_rows='||seq_tup_read, 'seq_scan='||seq_scan, 'idx_scan='||coalesce(idx_scan,0), 'live='||n_live_tup)
    FROM (SELECT *, row_number() OVER (ORDER BY seq_tup_read DESC) rn FROM pg_stat_user_tables) s WHERE rn<=10`,
  big_schemas: `SELECT 'schema_'||n.nspname, pg_size_pretty(sum(pg_total_relation_size(c.oid))::bigint) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE c.relkind IN ('r','m') GROUP BY n.nspname HAVING sum(pg_total_relation_size(c.oid))>1048576`,
  unused_idx: `SELECT 'unused_idx_'||lpad(rn::text,2,'0'), concat_ws(' | ', relname||'.'||indexrelname, pg_size_pretty(pg_relation_size(indexrelid)))
    FROM (SELECT *, row_number() OVER (ORDER BY pg_relation_size(indexrelid) DESC) rn FROM pg_stat_user_indexes WHERE idx_scan=0 AND schemaname='public') s WHERE rn<=15`,
  conns: `SELECT 'conn_'||coalesce(usename,'?')||'_'||coalesce(state,'?'), count(*)::text FROM pg_stat_activity GROUP BY 1`,
  cron: `SELECT 'cron_'||jobid, concat_ws(' | ', schedule, active::text) FROM cron.job`,
  rum_daily: `SELECT 'rum_day_'||d, count(*)::text FROM (SELECT (created_at AT TIME ZONE 'Asia/Seoul')::date d FROM public.web_vitals_rum WHERE metric_name IN ('LCP','CLS','INP','FCP','TTFB') AND created_at > now() - interval '9 days') x GROUP BY d`,
  pe_daily: `SELECT 'pe_day_'||d, count(*)::text FROM (SELECT (created_at AT TIME ZONE 'Asia/Seoul')::date d FROM public.page_events WHERE created_at > now() - interval '9 days') x GROUP BY d`,
  pe_types_after_fix2: `SELECT 'pe_type_after_'||event_type, count(*)::text FROM public.page_events WHERE created_at > '2026-12-20T00:00:00Z' GROUP BY event_type`,
  pe_types_before_fix2: `SELECT 'pe_type_1219_'||event_type, count(*)::text FROM public.page_events WHERE created_at > '2026-12-18T15:00:00Z' AND created_at < '2026-12-19T15:00:00Z' GROUP BY event_type`,
  bgwriter: `SELECT 'checkpoints', concat_ws(' | ', 'timed='||num_timed, 'req='||num_requested, 'buffers='||buffers_written, 'reset='||stats_reset) FROM pg_stat_checkpointer`,
};

let failed = [];
await execSql(`DROP TABLE IF EXISTS public._diag_io; CREATE TABLE public._diag_io (k text, v text); ALTER TABLE public._diag_io ENABLE ROW LEVEL SECURITY; REVOKE ALL ON public._diag_io FROM anon, authenticated;`);
try {
  for (const [name, sel] of Object.entries(parts)) {
    try { await execSql(`INSERT INTO public._diag_io (k, v) ${sel}`); }
    catch (e) { failed.push(`${name}: ${e.message.slice(0, 120)}`); }
  }
  await execSql(`NOTIFY pgrst, 'reload schema';`);
  let rows = null;
  for (let i = 0; i < 8 && !Array.isArray(rows); i++) {
    await new Promise((r) => setTimeout(r, 2500));
    rows = await (await fetch(`${SUPABASE_URL}/rest/v1/_diag_io?select=k,v&order=k`, { headers })).json();
  }
  console.log(`[DB_IO_DIAG] rows=${Array.isArray(rows) ? rows.length : 0}`);
  const mask = (t) => String(t ?? '').replace(/[\w.%+-]+@[\w.-]+/g, '[메일]').replace(/'[^']{24,}'/g, "'[값]'").replace(/\b[A-Za-z0-9_-]{32,}\b/g, '[값]');
  for (const r of (Array.isArray(rows) ? rows : [])) console.log(`${r.k}\t${mask(r.v)}`);
  if (failed.length) console.log('[DB_IO_DIAG] 못 잰 칸:\n' + failed.join('\n'));
} finally {
  await execSql(`DROP TABLE IF EXISTS public._diag_io;`);
  console.log('[DB_IO_DIAG] 임시 표 지움');
}
