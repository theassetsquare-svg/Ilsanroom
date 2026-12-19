/**
 * [대표님 2026-12-20 07:54 「이미지밑에 일산룸쪽에 맞춰 그린그림입니다실제가게사진은 아닙니다 등등 이런글은 넣지 말라고 … 전부다 삭제하고 앞으로 넣지마」]
 * 그림 밑 설명 글(그린 그림입니다 · 실제 가게 사진은 아닙니다 등)이 화면 · 그림 자료에 하나라도 있으면 빌드 실패.
 * 보는 곳: dist 의 .html · .js(화면에 나가는 것 전부) + src/lib/page-art*.mjs(그림 자료).
 */
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const BAD = /그린 그림입니다|맞춰 그린 그림|맞게 그린 그림|실제 가게 사진|실제 사진(은|이) 아닙니다|\(AI\)로 그린/;
const files = [];
const walk = (d) => {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(html|js)$/.test(n)) files.push(p);
  }
};
if (existsSync('dist')) walk('dist');
for (const f of ['src/lib/page-art.mjs', 'src/lib/page-art-sets.mjs']) if (existsSync(f)) files.push(f);

const hits = [];
for (const f of files) {
  const t = readFileSync(f, 'utf8');
  const m = BAD.exec(t);
  if (m) hits.push(`${f}: …${t.slice(Math.max(0, m.index - 40), m.index + 60).replace(/\s+/g, ' ')}…`);
}
if (hits.length) {
  console.error(`[no-image-disclaimer-gate] FAIL ${hits.length}곳 — 그림 밑 설명 글 0 (대표님 2026-12-20 07:54)`);
  for (const h of hits.slice(0, 20)) console.error('  ' + h);
  process.exit(1);
}
console.log(`[no-image-disclaimer-gate] PASS — ${files.length}개 파일 · 그림 설명 글 0`);
