#!/usr/bin/env node
// /lead/weekly-hot 「이번 주 조회가 뛴 가게」 — 인기 엔진이 주 1회 남기는 기록(data/popularity/history) 두 개를 빼서 만든다.
// 숫자는 GA4 28일 조회수의 차이 그대로다.
// 새로 만들 수 없는 주(기록 부족 · 오른 가게 5곳 미만)에는 지난 판을 그대로 두고, 지난 판도 없으면 빌드를 멈춘다(빈 쪽 재발 막기).
import { existsSync, readFileSync, writeFileSync, readdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const DIR = 'data/popularity/history';
const OUT = 'src/data/weekly-hot.json';
const keep = (why) => {
  if (existsSync(OUT)) { console.log(`⚠️ weekly-hot: ${why} → 지난 판 그대로`); process.exit(0); }
  console.error(`❌ weekly-hot: ${why} · 지난 판도 없음`); process.exit(1);
};
const files = readdirSync(DIR).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
const read = (f) => JSON.parse(readFileSync(join(DIR, f), 'utf8'));
const now = files.length ? read(files.at(-1)) : null;
// 직전 기록 = 6일 이상 떨어진 것 가운데 가장 가까운 것(같은 주에 두 번 돈 기록끼리 빼지 않게)
const day = (f) => Date.parse(f.slice(0, 10));
const prevFile = files.filter((f) => files.length && day(files.at(-1)) - day(f) >= 6 * 864e5).at(-1);
if (!now || !prevFile) keep('인기 기록이 두 개보다 적음');
const prev = read(prevFile);

const dir = mkdtempSync(join(tmpdir(), 'weekly-hot-'));
const out = join(dir, 'v.mjs');
await build({ entryPoints: ['src/data/venues.ts'], bundle: true, format: 'esm', outfile: out, logLevel: 'error', alias: { '@': join(process.cwd(), 'src') } });
const { venues } = await import(pathToFileURL(out).href);
rmSync(dir, { recursive: true, force: true });

const href = (v) => ({
  club: `/clubs/${v.region}/${v.slug}/`, night: `/nights/${v.slug}/`, lounge: `/lounges/${v.slug}/`,
  room: `/rooms/${v.region}/${v.slug}/`, yojeong: `/yojeong/${v.region}/${v.slug}/`, hoppa: `/hoppa/${v.slug}/`,
}[v.category]);
const items = venues
  .filter((v) => now.venues[v.slug] && prev.venues[v.slug])
  .map((v) => ({ slug: v.slug, name: v.nameKo, category: v.category, regionKo: v.regionKo, href: href(v),
    openHours: /요일:/.test(v.openHours || '') ? '' : (v.openHours || ''), views: now.venues[v.slug].views, up: now.venues[v.slug].views - prev.venues[v.slug].views }))
  .filter((x) => x.up > 0)
  .sort((a, b) => b.up - a.up || b.views - a.views)
  .slice(0, 10);
if (items.length < 5) keep(`조회가 오른 가게 ${items.length}곳(5곳 필요)`);
writeFileSync(OUT, JSON.stringify({ date: now.generatedAt, prevDate: prevFile.slice(0, 10), items }, null, 2) + '\n');
console.log(`✅ weekly-hot.json ${prevFile.slice(0, 10)} → ${now.generatedAt} · ${items.length}곳 · 1위 ${items[0].name} +${items[0].up}`);
