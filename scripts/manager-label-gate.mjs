#!/usr/bin/env node
/**
 * [놀쿨 · 대표님 2026-12-27 05:54 「예약담당있는것은 예약담당있다고 적어놔 예약담당 적은것도 있고 않적은것도 있고 왜 그러는거야」]
 * 「예약담당」 표시 빌드 끝 검사 — 하나라도 어긋나면 빌드가 멈춘다(사이트에 올라가지 않는다).
 *   M1  지은 쪽 전부 — 예약담당이 있는 가게가 칸(목록 줄 · 표 칸)으로 나온 자리마다 표시가 있다
 *   M2  지은 쪽 전부 — 예약담당이 없는 가게 앞에 표시가 붙은 자리 0
 *   M3  명단 한 곳 — 가게 자료 + 놀쿨 명단에서 다시 만든 표 = src/data/manager-venues.mjs · 홈 진열장 = 그 표 전부(같은 가게 둘째 쪽 빼고)
 *   M4  목록 그림 — 예약담당이 있는 가게의 목록 카드가 「광고문의」 석 줄 카드가 아니다
 *   M5  차례 — 「기본」 정렬에서 예약담당이 있는 가게가 전부 앞(정렬 설명 글과 같다)
 *   M6  화면(React) — 가게 이름을 찍는 자리마다 바로 앞에 <ManagerBadge> 가 있다 · 손으로 적은 표시 0
 * 브라우저로 실제 화면을 세는 것은 scripts/verify/manager-label-browser.mjs(크롬이 있는 PC 에서).
 */
import fs from 'node:fs';
import path from 'node:path';
import { managerSpots } from './lib/manager-mark.mjs';
import { buildManagerVenues, readVenueRows, render } from './gen-manager-venues.mjs';
import { HOME_AD_CARDS } from '../src/lib/home-ad-cards.mjs';
import { isAdVenue, isListCardAd, isListed, sortVenues } from '../src/lib/venue-order.mjs';
import { listCardBase, ogVer } from '../src/lib/venue-file-ver.mjs';

const DIST = process.argv[2] || 'dist';
const block = [];

// M1 · M2 — 지은 쪽
let pages = 0, withSpot = 0, spots = 0, labeled = 0;
(function walk(dir, route) {
  for (const n of fs.readdirSync(dir)) {
    const f = path.join(dir, n);
    if (fs.statSync(f).isDirectory()) { if (!['assets', 'og', 'art', 'venues', 'event', 'data'].includes(n)) walk(f, `${route}${n}/`); continue; }
    if (n !== 'index.html') continue;
    pages++;
    const html = fs.readFileSync(f, 'utf8'); const i = html.indexOf('<body'); const body = (i >= 0 ? html.slice(i) : html).replace(/<script\b[\s\S]*?<\/script>/g, '');
    let here = 0;
    for (const s of managerSpots(body)) {
      if (s.managed && s.spot) { spots++; here++; if (s.labeled) labeled++; else block.push(`M1 표시 빠짐 ${route} · ${s.slug} · 「${s.text}」`); }
      if (!s.managed && s.marked) block.push(`M2 예약담당이 없는 가게에 표시 ${route} · ${s.slug}`);
    }
    if (here) withSpot++;
  }
})(DIST, '/');
if (withSpot < 300) block.push(`M1 예약담당 가게가 나온 쪽이 ${withSpot}쪽뿐 — 세는 장치가 쪽을 못 읽는다(보통 500쪽 이상)`);

// M3 — 명단 한 곳
const rowsNow = readVenueRows(); const { rows, notes } = buildManagerVenues(rowsNow);
if (fs.readFileSync('src/data/manager-venues.mjs', 'utf8') !== render(rows)) block.push('M3 src/data/manager-venues.mjs 가 자료와 다름 — node scripts/gen-manager-venues.mjs');
const want = rows.filter((r) => !r.sameAs).map((r) => r.slug).sort().join(), have = HOME_AD_CARDS.map((c) => c.slug).sort().join();
if (want !== have) block.push(`M3 홈 진열장이 명단과 다름(${have} ≠ ${want})`);
// M4 — 목록 그림
const facts = new Map(rowsNow.map((v) => [v.slug, v]));
for (const r of rows) {
  const file = listCardBase(r.slug);
  if (file === `${r.slug}${ogVer(r.slug)}` && !isListCardAd(facts.get(r.slug))) block.push(`M4 ${r.shop} 의 목록 그림이 「광고문의」 카드(${file})`);
  if (!fs.existsSync(path.join(DIST, 'og', `${file}.jpg`))) block.push(`M4 ${r.shop} 의 목록 그림 파일 없음(${file}.jpg)`);
}
// M5 — 차례
const listed = rowsNow.filter((v) => isListed(v));
const pop = JSON.parse(fs.readFileSync('src/data/popularity-scores.json', 'utf8')).venues || {};
const order = sortVenues(listed, 'rec', pop); const lastAd = order.map(isAdVenue).lastIndexOf(true), firstRest = order.findIndex((v) => !isAdVenue(v));
if (firstRest >= 0 && lastAd > firstRest) block.push('M5 「기본」 차례에서 예약담당이 있는 가게가 뒤로 밀림');

// M6 — 화면 코드(쓰이는 파일만 · src/main.tsx 부터 import 를 따라간다)
const seen = new Set(); const queue = ['src/main.tsx'];
const resolveFile = (from, spec) => {
  if (!/^(@\/|\.)/.test(spec)) return null;
  const base = spec.startsWith('@/') ? path.join('src', spec.slice(2)) : path.join(path.dirname(from), spec);
  for (const c of [base, `${base}.tsx`, `${base}.ts`, path.join(base, 'index.tsx'), path.join(base, 'index.ts')]) if (fs.existsSync(c) && fs.statSync(c).isFile()) return c.split(path.sep).join('/');
  return null;
};
while (queue.length) {
  const f = queue.pop(); if (seen.has(f)) continue; seen.add(f);
  const src = fs.readFileSync(f, 'utf8');
  for (const m of src.matchAll(/(?:from\s*|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g)) { const r = resolveFile(f, m[1]); if (r && /\.tsx?$/.test(r) && !seen.has(r)) queue.push(r); }
}
/** 이름을 찍어도 표시가 필요 없는 자리 — 까닭을 적는다 */
const NAME_OK = [
  ['src/components/venue/VenueDetailTabs.tsx', '그 가게 자기 쪽의 소제목(맨 위 이름 옆에 이미 표시)'],
  ['src/components/venue/RelatedMagazineForVenue.tsx', '그 가게 자기 쪽의 소제목'],
  ['src/components/venue/RelatedVenues30.tsx', '그 가게 자기 쪽의 소제목', '보는 사람들이 함께 본 곳'],
  ['src/components/home/InfiniteRecommendLoop.tsx', '그림이 없을 때 그림 칸에 쓰는 이름 — 같은 칸 아래 이름에 표시', 'break-keep'],
  ['src/pages/HomePage.tsx', '그림이 없을 때 그림 칸에 쓰는 이름 — 같은 칸 아래 이름에 표시', 'break-keep'],
  ['src/pages/RankingPage.tsx', '회원이 손으로 적어 낸 투표 글(가게 주소가 없는 글자)', 'v.venue_name'],
];
const LABEL_OK = new Set(['src/components/venue/ManagerBadge.tsx', 'src/components/venue/VenueHero.tsx', 'src/components/venue/StickyPhoneBar.tsx']);
const NAME_RE = /(?<![=\w$])\{(?:\w+\()?[\w?.]+\.(?:nameKo|shop|venue_name)\)?\}/g;
let nameSpots = 0;
for (const f of [...seen].filter((x) => /^src\/(components|pages|layouts)\/.*\.tsx$/.test(x) && !x.includes('/admin/'))) {
  const src = fs.readFileSync(f, 'utf8');
  if (!LABEL_OK.has(f) && />\s*예약담당\s*<\/span>|data-ad-label/.test(src)) block.push(`M6 손으로 적은 「예약담당」 표시(${f}) — <ManagerBadge> 를 쓴다`);
  for (const m of src.matchAll(NAME_RE)) {
    nameSpots++;
    if (src.slice(Math.max(0, m.index - 420), m.index).includes('<ManagerBadge')) continue;
    const line = src.slice(src.lastIndexOf('\n', m.index) + 1, src.indexOf('\n', m.index)).trim();
    if (NAME_OK.some(([file, , hint]) => file === f && (!hint || line.includes(hint)))) continue;
    block.push(`M6 이름은 있는데 <ManagerBadge> 가 없음 ${f}:${src.slice(0, m.index).split('\n').length} · ${line.slice(0, 90)}`);
  }
}
if (nameSpots < 25) block.push(`M6 이름을 찍는 자리를 ${nameSpots}곳밖에 못 찾음 — 세는 장치가 코드를 못 읽는다`);

console.log(`[manager-label-gate] 예약담당 ${rows.length}쪽 · 지은 쪽 ${pages} · 담당 가게가 나온 쪽 ${withSpot} · 칸 ${spots} · 표시 ${labeled} · 화면 이름 자리 ${nameSpots}${notes.length ? ` · 알림 ${notes.join(' / ')}` : ''}`);
if (block.length) { console.error(`❌ manager-label-gate 막음 ${block.length}건`); [...new Set(block)].slice(0, 40).forEach((b) => console.error(`  - ${b}`)); process.exit(1); }
console.log('✅ manager-label-gate 통과 — 빠진 표시 0 · 잘못 붙은 표시 0');
