#!/usr/bin/env node
/**
 * [놀쿨 · 대표님 2026-12-27 05:54] 약관 · 방침 · 도움말 · 안내 쪽 글 검사 — 어긋나면 빌드 실패
 *  1) 화면(React)과 검색 로봇이 읽는 글(dist)이 같은 글인가 — src/data/policy-pages.mjs 의 모든 문장이 그 쪽 dist 에 있어야 한다
 *  2) 화면에 같은 글이 두 번 나오지 않는가 — SsrArticle 의 OWN_TEXT 명단 = POLICY_PATHS
 *  3) 약관은 제1조부터 차례대로인가 · 이 쪽들에 모임 안내 채움 글이 끼지 않았는가
 *  4) 낱말 바꾸기로 망가진 글(「의미시행합니다」 · 「개인개인자료」)이 어디에도 없는가
 *  5) 예약담당도 번호도 없는 가게 쪽에 「담당자에게 전화」 안내가 없는가
 */
import fs from 'node:fs';
import path from 'node:path';
import { POLICY_HTML, POLICY_PATHS } from '../src/data/policy-pages.mjs';
import { MANAGER_SLUGS } from '../src/data/manager-venues.mjs';

const DIST = 'dist'; const bad = [];
const flat = (h) => h.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

let lines = 0;
for (const [p, html] of Object.entries(POLICY_HTML)) {
  const f = path.join(DIST, p, 'index.html');
  if (!fs.existsSync(f)) { bad.push(`${p} 쪽이 없다`); continue; }
  const doc = fs.readFileSync(f, 'utf8'); const art = (doc.match(/<article id="nc-article"[\s\S]*?<\/article>/) || [''])[0]; const text = flat(art);
  let at = 0;
  for (const m of html().matchAll(/<(h2|h3|li)[^>]*>([\s\S]*?)<\/\1>/g)) { const s = flat(m[2]); lines++; const i = text.indexOf(s, at); if (i < 0) { bad.push(`${p} ${text.includes(s) ? '차례가 다르다' : '빠졌다'}: ${s.slice(0, 40)}`); break; } at = i; }
  if (/모임 인원별 권장 동선|모임 컨셉별 업종/.test(text)) bad.push(`${p} 에 채움 글이 끼었다`);
}
const own = (fs.readFileSync('src/components/seo/SsrArticle.tsx', 'utf8').match(/const OWN_TEXT = new Set\(\[([^\]]*)\]\)/) || ['', ''])[1].match(/'[^']+'/g)?.map((x) => x.slice(1, -1)).sort() || [];
const want = POLICY_PATHS.map((p) => `${p}/`).sort();
if (JSON.stringify(own) !== JSON.stringify(want)) bad.push(`SsrArticle OWN_TEXT 명단이 다르다 — ${want.filter((x) => !own.includes(x)).concat(own.filter((x) => !want.includes(x))).join(', ')}`);

const BROKEN = /(의미|말|발생|공지|해당|처리|공급|준수하여야 |하여야 )시행합니다|개인개인|개인자료|세부내용[를가]|상세사항[를가는]|고르기하|수 존재합니다|취지으로|법적규범|불준수|구동팀|구동시간|당사은|회원는|상점는|운영사은/;
const walk = (d, ok, out = []) => { for (const n of fs.readdirSync(d)) { const p = path.join(d, n); if (fs.statSync(p).isDirectory()) walk(p, ok, out); else if (ok.test(n)) out.push(p); } return out; };
let pages = 0, venues = 0;
for (const f of walk('src', /\.(tsx?|json)$/)) { const m = BROKEN.exec(fs.readFileSync(f, 'utf8')); if (m) bad.push(`${f}: 망가진 글 「${m[0]}」`); }
for (const f of walk(DIST, /^index\.html$/)) {
  const t = fs.readFileSync(f, 'utf8'); pages++; const x = flat(t); const m = BROKEN.exec(x); if (m) bad.push(`${f}: 망가진 글 「${m[0]}」`);
  const r = '/' + path.relative(DIST, path.dirname(f)).split(path.sep).join('/');
  if (/^\/(clubs|rooms|yojeong)\/[^/]+\/[^/]+$|^\/(nights|lounges|hoppa)\/[^/]+$/.test(r)) {
    venues++; const slug = r.split('/').pop();
    if (!MANAGER_SLUGS.has(slug) && /담당자(에게|와| 연락처| 번호| 쪽)/.test(flat((t.match(/<article id="nc-article"[\s\S]*?<\/article>/) || [''])[0]))) bad.push(`${r} 담당이 없는데 「담당자」 안내`);
  }
}
if (bad.length) { console.error(`[policy-text-gate] FAIL ${bad.length}`); bad.slice(0, 40).forEach((b) => console.error('  · ' + b)); process.exit(1); }
console.log(`✅ policy-text-gate 통과 — 안내 쪽 ${POLICY_PATHS.length} · 문장 ${lines} 모두 화면과 같음 · 망가진 글 0(지은 쪽 ${pages}) · 담당 없는 가게의 「담당자」 안내 0(가게 쪽 ${venues})`);
