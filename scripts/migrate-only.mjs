#!/usr/bin/env node
/**
 * supabase/apply-now.txt 에 적힌 SQL 파일만 슈퍼베이스에 넣는다(옛 migrate.mjs 와 같은 exec_sql 길).
 *  - 적히지 않은 파일은 절대 건드리지 않는다(옛 파일 다시 돌기 0).
 *  - 넣은 뒤 PostgREST 스키마를 다시 읽혀 새 함수를 바로 부를 수 있게 한다.
 *  - 비밀값은 출력하지 않는다.
 */
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_KEY;
if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('SUPABASE_URL · SUPABASE_SERVICE_KEY 가 없습니다');
  process.exit(1);
}
const headers = { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' };

async function execSql(query) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/exec_sql`, { method: 'POST', headers, body: JSON.stringify({ query }) });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = { raw: text }; }
  if (!res.ok || json?.success === false) throw new Error(String(json?.error || json?.message || text).slice(0, 500));
  return json;
}

const files = readFileSync('supabase/apply-now.txt', 'utf8')
  .split('\n').map((s) => s.trim()).filter((s) => s && !s.startsWith('#'));

for (const file of files) {
  if (!/^[\w.-]+\.sql$/.test(file)) { console.error(`파일 이름이 이상합니다: ${file}`); process.exit(1); }
  const sql = readFileSync(`supabase/migrations/${file}`, 'utf8');
  const hash = createHash('sha256').update(sql).digest('hex');
  await execSql(sql);
  console.log(`넣었습니다: ${file} (${hash.slice(0, 12)})`);
  try {
    await execSql(`INSERT INTO public._migrations (filename, hash) VALUES ('${file.replace(/'/g, "''")}', '${hash}')`);
  } catch { /* 이미 적혀 있으면 그대로 */ }
}
await execSql(`NOTIFY pgrst, 'reload schema'`);
console.log(`끝: ${files.length}개 · 스키마 다시 읽힘`);
