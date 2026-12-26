#!/usr/bin/env node
/**
 * [놀쿨 · 2026-12-27] 「지역 + 업종」 안내 쪽 목록 → src/data/guide-pages.json (빌드 맨 앞에서 만든다 · 손으로 고치지 않는다)
 *  검색(src/lib/venue-search.ts findGuide)이 이 목록을 본다 — 「노원룸」 「의정부호빠」처럼 가게는 없고 안내 쪽만 있는 말을 쳐도 그 쪽이 나오게.
 *  밑자료 = scripts/data/keyword-guides.mjs STORY_ORDER_PATHS(안내 쪽을 만드는 표) + 강남룸 안내 쪽.
 */
import fs from 'node:fs';
import { STORY_ORDER_PATHS } from './data/keyword-guides.mjs';

const CAT = { clubs: 'club', nights: 'night', lounges: 'lounge', rooms: 'room', yojeong: 'yojeong', hoppa: 'hoppa' };
const REGION_KO = { itaewon: '이태원', hongdae: '홍대', nowon: '노원', gangnam: '강남' };
const rows = [];
for (const p of [...STORY_ORDER_PATHS, '/rooms/gangnam']) {
  const m = p.match(/^\/region\/([^/]+)\/([^/]+)$/) || (p.match(/^\/([^/]+)\/([^/]+)$/) || []).map((x, i, a) => (i === 1 ? a[2] : i === 2 ? a[1] : x));
  const region = REGION_KO[m[1]] || m[1]; const cat = CAT[m[2]];
  if (!cat || !/[가-힣]/.test(region)) { console.error(`[gen-guide-pages] 모르는 주소 꼴: ${p}`); process.exit(1); }
  rows.push({ region, cat, path: `${p}/` });
}
const out = JSON.stringify(rows, null, 1) + '\n'; const f = 'src/data/guide-pages.json';
if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== out) fs.writeFileSync(f, out);
console.log(`[gen-guide-pages] 안내 쪽 ${rows.length}`);
