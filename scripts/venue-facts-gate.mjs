#!/usr/bin/env node
// 가게 사실 어긋남 게이트 — 메일 문제 「주소가 서로 다른 가게 · 영업시간이 서로 다른 가게 · 빈 쪽」이 다시 생기면 빌드를 멈춘다.
//  ① 가게 글이 말하는 자리(「○○구에 있다」·「○○동 ○○ 쪽」)의 구가 주소 칸의 구와 다름
//  ② 글에 적은 요일(목~토 · 목요일부터)이 영업시간 칸의 쉬는 날과 다름 (가게 글 + 그 가게 링크가 하나뿐인 매거진 문단)
//  ③ 화면 쪽 파일에 「준비 중」만 있는 빈 쪽
import { readFileSync, readdirSync, statSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const load = async (entry) => {
  const dir = mkdtempSync(join(tmpdir(), 'facts-'));
  const out = join(dir, 'm.mjs');
  await build({ entryPoints: [entry], bundle: true, format: 'esm', outfile: out, logLevel: 'error', alias: { '@': join(process.cwd(), 'src') } });
  const m = await import(pathToFileURL(out).href);
  rmSync(dir, { recursive: true, force: true });
  return m;
};
const DAYS = ['월', '화', '수', '목', '금', '토', '일'];
const strip = (h) => h.replace(/<[^>]+>/g, '');

/** 글이 「이 가게가 있는 구」로 말한 이름들. 손님이 오는 곳(「구로구에서 오는 손님」)은 세지 않는다. */
export function claimedGu(text) {
  const out = new Set();
  for (const s of text.split(/(?<=[.!?])\s+/)) {
    const lead = s.match(/^(?:서울|부산|대구|인천|광주|대전|울산|수원|성남|안양|안산|고양|용인|부천|청주|천안|전주|창원|포항|충북 청주시|경기 [가-힣]+시|[가-힣]+(?:광역|특별)?시)?\s*([가-힣]{1,4}구)(?:\s+[가-힣0-9]+(?:동|로|길|가|거리)|에\s)/);
    const at = s.match(/([가-힣]{1,4}구)(?:에 (?:있|박|자리|위치)|에 박힌)/);
    for (const m of [lead, at]) if (m && !/(손님|주민|단골|직장인|퇴근|넘어오|찾아오|원정|[동구]에서)/.test(s)) out.add(m[1]);
  }
  return [...out];
}
/** 「목~토」·「목요일부터 토요일」 → 여는 요일 집합. 없으면 null */
export function claimedDays(text) {
  const m = text.match(/([월화수목금토일])(?:요일)?\s*(?:~|부터)\s*([월화수목금토일])(?:요일)?(?:까지)?(?=[\s,]|밤|저녁|새벽)/);
  if (!m) return null;
  const a = DAYS.indexOf(m[1]), b = DAYS.indexOf(m[2]);
  return a <= b ? DAYS.slice(a, b + 1) : [...DAYS.slice(a), ...DAYS.slice(0, b + 1)];
}
export function openDays(hours) {
  if (!/요일:/.test(hours || '')) return null;
  return DAYS.filter((d) => { const m = hours.match(new RegExp(`${d}요일: ([^/]+)`)); return m && !/휴무/.test(m[1]); });
}
export function check(v, texts) {
  const bad = [];
  const gu = (v.address || '').match(/(?<![가-힣])(?!대구\s)[가-힣]{1,4}구(?=\s)/g) || [];
  const days = openDays(v.openHours);
  for (const t of texts) {
    if (gu.length) for (const g of claimedGu(t)) if (!gu.includes(g)) bad.push(`${v.slug}: 글은 「${g}」, 주소 칸은 「${gu.join(' ')}」`);
    const c = days && claimedDays(t);
    if (c && c.some((d) => !days.includes(d))) bad.push(`${v.slug}: 글은 「${c.join('')}」 연다, 영업시간 칸은 「${days.join('')}」만`);
  }
  return bad;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { venues } = await load('src/data/venues.ts');
  const { articles } = await load('src/data/magazine-articles.ts');
  const bySlug = new Map(venues.map((v) => [v.slug, v]));
  const bad = [];
  for (const v of venues) bad.push(...check(v, [v.description, v.shortDescription, v.roomInfo, v.boothInfo, v.liquorInfo].filter(Boolean)));
  for (const a of articles) {
    for (const p of a.content.split(/<\/p>/)) {
      const slugs = [...new Set([...p.matchAll(/href="\/[^"]*?\/([a-z0-9-]+)\/"/g)].map((m) => m[1]).filter((s) => bySlug.has(s)))];
      if (slugs.length === 1) bad.push(...check(bySlug.get(slugs[0]), [strip(p)]).map((b) => `매거진 ${a.id} · ${b}`));
    }
  }
  const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : p.endsWith('Page.tsx') ? [p] : []; });
  for (const f of walk('src/pages')) {
    if (/pages\/(admin|my|auth)\/|WaitlistPage/.test(f)) continue; // 대기자 쪽 = 검색 제외 · 들어가는 링크 0
    const s = readFileSync(f, 'utf8');
    if (/준비 중/.test(s) && s.length < 2500 && !/\.map\(/.test(s)) bad.push(`${f}: 「준비 중」만 있는 빈 쪽`);
  }
  if (bad.length) { console.error(`❌ venue-facts-gate ${bad.length}건\n  - ${bad.join('\n  - ')}`); process.exit(1); }
  console.log(`✅ venue-facts-gate — 가게 ${venues.length}곳 · 매거진 ${articles.length}편 · 주소 구 / 여는 요일 어긋남 0 · 빈 쪽 0`);
}
