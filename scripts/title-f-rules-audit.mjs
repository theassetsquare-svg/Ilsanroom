#!/usr/bin/env node
// [듀엣 2026-12-23] 제목 F 규칙 감사 — hook-detector(analyzeHook)가 401쪽을 전부 통과시켜 검사 구실을 못 했다(대표님 12-23 01:39).
// 재는 것: F2 제목 30자 초과 · F5 제목의 「1곳·2곳」 · F6 같은 꼬리(「—」 뒤)가 두 쪽 이상 · F7 설명이 제목 첫 8자를 되풀이.
// 쓰는 법: node scripts/title-f-rules-audit.mjs                 → dist/**/index.html 을 읽는다(빌드 끝에)
//          node scripts/title-f-rules-audit.mjs --pages x.json  → [{path,title,desc}] 를 읽는다(시험용)
// 실패 조건: data/title-f-strict.json 의 paths 에 든 쪽이 하나라도 걸리면 exit 1. 그 밖의 쪽은 숫자만 찍는다(경고).
//           고친 묶음을 strict 에 보태 가며 넓힌다 — 401쪽이 다 들어가면 전체 실패로 바꾼다.
import fs from 'node:fs';
import path from 'node:path';
const ROOT = process.cwd();
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const strictFile = path.join(ROOT, 'data', 'title-f-strict.json');
const STRICT = new Set(fs.existsSync(strictFile) ? JSON.parse(fs.readFileSync(strictFile, 'utf8')).paths : []);
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
function fromDist() {
  const out = []; const dist = path.join(ROOT, 'dist');
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { walk(p); continue; }
      if (e.name !== 'index.html') continue;
      const h = fs.readFileSync(p, 'utf8');
      if (/<meta[^>]+name=["']robots["'][^>]*noindex/i.test(h)) continue;
      const t = (h.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '';
      const m = h.match(/<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i) || h.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i);
      let rel = '/' + path.relative(dist, d).split(path.sep).join('/'); if (!rel.endsWith('/')) rel += '/'; if (rel === '//') rel = '/';
      out.push({ path: rel, title: unesc(t.replace(/\s+/g, ' ').trim()), desc: unesc((m ? m[1] : '').trim()) });
    }
  };
  walk(dist); return out;
}
const pagesArg = arg('--pages');
const pages = pagesArg ? JSON.parse(fs.readFileSync(pagesArg, 'utf8')).map((r) => ({ path: r.path, title: r.title || '', desc: r.desc || '' })) : fromDist();
const tailOf = (t) => { const i = t.search(/\s[—|-]\s/); return i >= 0 ? t.slice(i + 3).trim() : ''; };
const sq = (s) => s.replace(/\s+/g, '');
const tails = new Map();
for (const p of pages) { const k = sq(tailOf(p.title)); if (k) tails.set(k, (tails.get(k) || 0) + 1); }
const check = (p) => {
  const f = []; const t = p.title; const n = [...t].length;
  if (n > 30) f.push(`F2 30자 넘음(${n})`);
  if (/(^|[^0-9])[12]곳/.test(t)) f.push('F5 1곳·2곳');
  const k = sq(tailOf(t)); if (k && tails.get(k) > 1) f.push(`F6 같은 꼬리 ${tails.get(k)}쪽`);
  // [2차 묶음] 가게 쪽은 제목도 설명도 「가게이름 — 」로 시작한다(저장소 규칙: 설명 = 가게이름 + 후킹) → 그 머리가 같으면 뒤쪽끼리 견준다
  const hd = (s) => { const i = s.indexOf(' — '); return i > 0 ? [s.slice(0, i), s.slice(i + 3)] : [null, s]; };
  const [th, tr] = hd(t); const [dh, dr] = hd(p.desc || '');
  const sameHead = th && dh && th === dh;
  if (p.desc && (sameHead ? sq(dr).slice(0, 8) === sq(tr).slice(0, 8) : sq(p.desc).slice(0, 8) === sq(t).slice(0, 8))) f.push('F7 설명이 제목 되풀이');
  return f;
};
let bad = 0, strictBad = 0; const count = {};
for (const p of pages) {
  const f = check(p); if (!f.length) continue;
  bad++; for (const x of f) { const key = x.slice(0, 2); count[key] = (count[key] || 0) + 1; }
  if (STRICT.has(p.path)) { strictBad++; console.error(`✗ [엄격] ${p.path} — ${p.title} :: ${f.join(' · ')}`); }
}
console.log(`[title-f-rules] 쪽 ${pages.length} · 걸린 쪽 ${bad} · ${Object.entries(count).sort().map(([k, v]) => k + ' ' + v).join(' · ')} · 엄격 쪽 ${STRICT.size} 가운데 실패 ${strictBad}`);
process.exit(strictBad ? 1 : 0);
