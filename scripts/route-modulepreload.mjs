#!/usr/bin/env node
/**
 * [놀쿨 첫 화면 속도 · 대표님 2026-12-13 01:01 「5초 이상 걸리는 이유 · 클릭하자마자 들어가게」]
 * 프리렌더된 쪽마다 그 쪽 묶음(예: HomePage-xxxx.js)과 그 묶음이 바로 부르는 묶음을
 * <link rel="modulepreload"> 로 머리에 적는다 → 브라우저가 메인 묶음과 동시에 받기 시작한다(줄줄이 받기 → 한꺼번에 받기).
 *   근거: web.dev/articles/modulepreload · web.dev/articles/optimize-lcp(자원 받기 지연 줄이기) · Vite 문서(빌드가 진입 묶음에만 modulepreload 를 단다)
 * 주소·본문·메타는 건드리지 않는다(머리 끝 </head> 앞에 링크 줄만 더함). 이미 있는 modulepreload 는 다시 적지 않는다.
 * 쪽 → 묶음 표는 src/App.tsx 의 ROUTE_PRELOAD 와 같다(main.tsx 가 같은 묶음을 미리 부른다).
 * prerender-seo.mjs 다음에 돈다. 다시 돌려도 결과가 같다(이미 적힌 줄은 건너뜀).
 */
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, sep } from 'node:path';

const DIST = 'dist';
const ASSETS = join(DIST, 'assets');
if (!existsSync(join(DIST, 'index.html'))) { console.log('⏭️  dist 없음 — 빌드 후 실행'); process.exit(0); }

// src/App.tsx ROUTE_PRELOAD 를 읽어 쓴다(드리프트 0)
const appSrc = readFileSync('src/App.tsx', 'utf8');
const table = appSrc.match(/ROUTE_PRELOAD[^=]*=\s*\[([\s\S]*?)\];/);
if (!table) { console.error('🛑 src/App.tsx 에서 ROUTE_PRELOAD 표를 찾지 못함'); process.exit(1); }
const compToFile = {};
for (const m of appSrc.matchAll(/const (\w+) = lazyRetry\(\(\) => import\('\.\/pages\/(?:[\w/]+\/)?(\w+)'\)\)/g)) compToFile[m[1]] = m[2];
const routes = [...table[1].matchAll(/\['([^']+)',\s*(\w+)\]/g)].map(([, pattern, comp]) => {
  const re = new RegExp('^' + pattern.replace(/:[\w]+/g, '[^/]+').replace(/\/$/, '') + '/*$');
  return { pattern, re, file: compToFile[comp] };
});
if (!routes.length || routes.some((r) => !r.file)) { console.error('🛑 ROUTE_PRELOAD 표의 쪽 이름을 묶음 파일로 못 바꿈'); process.exit(1); }

const assetFiles = readdirSync(ASSETS).filter((f) => f.endsWith('.js'));
const chunkFor = (name) => assetFiles.filter((f) => new RegExp(`^${name}-[\\w-]{6,}\\.js$`).test(f));
const importsOf = (f) => {
  const src = readFileSync(join(ASSETS, f), 'utf8');
  // 맨 앞 정적 import 줄만(동적 import 는 나중에 필요할 때 받는다)
  return [...src.matchAll(/(?:^|;|\n)\s*import\s*(?:[\w{}\s,*$]+from\s*)?"\.\/([\w.-]+\.js)"/g)].map((m) => m[1]);
};
const closure = (f) => {
  const seen = new Set();
  const walk = (x) => { if (seen.has(x)) return; seen.add(x); for (const y of importsOf(x)) walk(y); };
  walk(f);
  return [...seen];
};

function* htmlFiles(dir) {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) { if (e !== 'assets') yield* htmlFiles(p); }
    else if (e === 'index.html') yield p;
  }
}

const cache = {};
let pages = 0, links = 0, skipped = 0;
for (const file of htmlFiles(DIST)) {
  const route = '/' + file.slice(DIST.length + 1).split(sep).slice(0, -1).join('/');
  const hit = routes.find((r) => r.re.test(route === '/' ? '/' : route));
  if (!hit) { skipped++; continue; }
  const chunks = chunkFor(hit.file);
  if (chunks.length !== 1) { console.error(`🛑 ${hit.file} 묶음이 ${chunks.length}개 — 이름으로 하나를 못 고름`); process.exit(1); }
  const deps = (cache[hit.file] ||= closure(chunks[0]));
  let html = readFileSync(file, 'utf8');
  const have = new Set([...html.matchAll(/<(?:link rel="modulepreload"[^>]*href|script type="module"[^>]*src)="\/assets\/([^"]+)"/g)].map((m) => m[1]));
  const add = deps.filter((d) => !have.has(d) && !/\.css$/.test(d));
  if (!add.length) continue;
  const tags = add.map((d) => `<link rel="modulepreload" crossorigin href="/assets/${d}">`).join('');
  if (!html.includes('</head>')) continue;
  html = html.replace('</head>', `${tags}</head>`);
  writeFileSync(file, html);
  pages++; links += add.length;
}
console.log(`✅ 쪽 묶음 미리 받기 줄 — ${pages}쪽 · ${links}줄 (표에 없는 쪽 ${skipped}개는 그대로)`);
