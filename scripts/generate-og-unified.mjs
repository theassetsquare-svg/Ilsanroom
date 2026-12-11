#!/usr/bin/env node
/**
 * [이미지 · 대표님 2026-12-11 01:04 「이미지 안에 들어가는 글자 통일 … 이미지가 지저분하고 안 보이고 통일감이 없다」]
 * 놀쿨 카드 한 틀(-u1) — 가게 목록 카드 · 가게 자기 쪽 카드 · 쪽 카드(PAGE_CARD) · 매거진 카드를 전부 같은 틀로 그린다.
 *
 *  틀(모든 카드가 같다):
 *   - 가게 이름 = 금색 #FFD54A · 한 줄 6자까지 · 한두 줄은 172px(세 줄은 136px) · 이름 칸 한가운데 y=400 · 가운데 맞춤
 *   - 금색 짧은 줄(가운데 · y=652)
 *   - 아랫줄 둘 = 흰색 · 첫 줄 96px(y=800) · 둘째 줄 124px(y=962)
 *       광고주 카드: 닉네임 / 번호   ·   광고주가 없는 카드: 광고문의 / 카톡 besta12
 *   - 너무 긴 줄만 폭(1060px)에 맞게 줄인다(자리는 그대로)
 *  카드마다 다른 것 = 바탕 색조와 은은한 빛 두 개의 자리(파일 이름 해시) — 같은 글자 카드도 그림이 서로 다르다(같은 그림 재사용 0).
 *
 *  파일 이름 = 앞 판 이름 뒤에 아무것도 붙이지 않은 새 이름(venue-file-ver.mjs 의 -u1 판) · /og/* 는 30일 캐시라 옛 파일은 지우지 않는다.
 *  부를 때: node scripts/generate-og-unified.mjs            (전부)
 *           node scripts/generate-og-unified.mjs <파일이름>  (한 장)
 *           node scripts/generate-og-unified.mjs --check     (그리지 않고 닮음 거리만)
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { PAGE_CARD, MAGAZINE_OG, OG_OWN_PAGE_VER, ogVer, ogOwnVer, pageKey } from '../src/lib/venue-file-ver.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const FONT_B64 = fs.readFileSync(path.join(__dirname, 'og-fonts/NotoSansKR-Bold.ttf')).toString('base64');
export const U = { name: 172, name3: 136, perLine: 6, nameMid: 400, divY: 652, aY: 800, aSize: 96, bY: 962, bSize: 124, maxW: 1060 };

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** 글자 폭 어림(한글 1em · 영문·숫자 0.6em · 빈칸 0.3em) */
const emWidth = (s) => [...String(s)].reduce((w, c) => w + (c === ' ' ? 0.3 : /[ㄱ-힣]/.test(c) ? 1 : 0.6), 0);
const fit = (s, size) => Math.min(size, Math.floor(U.maxW / Math.max(1, emWidth(s))));

/** 가게 이름 줄 — 띄어쓰기로 나누고, 한 줄이 6자를 넘으면 업종 꼬리(나이트·클럽…) 앞에서 */
export function nameLines(name) {
  const out = [];
  for (const w of String(name).split(/\s+/).filter(Boolean)) {
    const last = out[out.length - 1];
    if (last && emWidth(`${last} ${w}`) <= U.perLine) { out[out.length - 1] = `${last} ${w}`; continue; }
    if (emWidth(w) <= U.perLine) { out.push(w); continue; }
    const m = w.match(/^(.+?)(나이트|클럽|라운지|호빠|요정|룸)$/);
    if (m) { out.push(m[1], m[2]); continue; }
    if (emWidth(w) <= U.perLine + 1) { out.push(w); continue; } // 7자 낱말은 자르지 않고 한 줄(폭에 맞게 조금 줄어듦)
    const h = Math.ceil(w.length / 2); out.push(w.slice(0, h), w.slice(h));
  }
  return out.slice(0, 3);
}

function look(key, fixedHue) {
  const h = crypto.createHash('md5').update(key).digest();
  const hue = Number.isFinite(fixedHue) ? fixedHue : (h[0] * 360) / 256;
  const p = (i) => 0.08 + (h[i] / 255) * 0.84;
  return {
    hue,
    a: `hsl(${hue.toFixed(0)},45%,12%)`,
    b: `hsl(${((hue + 40) % 360).toFixed(0)},40%,5%)`,
    g1: { cx: p(1), cy: p(2), r: 0.3 + (h[3] / 255) * 0.35, c: `hsl(${((hue + 20) % 360).toFixed(0)},48%,${30 + (h[4] % 12)}%)` },
    g2: { cx: p(5), cy: p(6), r: 0.22 + (h[7] / 255) * 0.3, c: `hsl(${((hue + 200) % 360).toFixed(0)},42%,${24 + (h[8] % 12)}%)` },
    g3: { cx: p(9), cy: p(10), r: 0.18 + (h[11] / 255) * 0.25, c: `hsl(${((hue + 110) % 360).toFixed(0)},40%,${22 + (h[12] % 12)}%)` },
  };
}

export function buildSvg(c) {
  const t = look(c.file, c.hue);
  const lines = nameLines(c.nameKo);
  const base = lines.length >= 3 ? U.name3 : U.name;
  const ns = Math.min(...lines.map((l) => fit(l, base)));
  const gap = ns * 1.14;
  const y0 = U.nameMid - (gap * (lines.length - 1)) / 2 + ns * 0.36;
  const isAd = !!(c.nick && c.phone);
  const aText = isAd ? c.nick : '광고문의';
  const bText = isAd ? c.phone.replace(/-/g, ' ') : '카톡 besta12';
  const tx = (y, s, fill, str, extra = '') => `<text x="600" y="${Math.round(y)}" text-anchor="middle" font-family="KO" font-size="${s}" font-weight="900" fill="${fill}"${extra}>${esc(str)}</text>`;
  const glow = (id, g) => `<radialGradient id="${id}" cx="${g.cx.toFixed(3)}" cy="${g.cy.toFixed(3)}" r="${g.r.toFixed(3)}"><stop offset="0%" stop-color="${g.c}" stop-opacity="0.8"/><stop offset="100%" stop-color="${g.c}" stop-opacity="0"/></radialGradient>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200" viewBox="0 0 1200 1200">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${t.a}"/><stop offset="100%" stop-color="${t.b}"/></linearGradient>
    ${glow('g1', t.g1)}
    ${glow('g2', t.g2)}
    ${glow('g3', t.g3)}
    <style>@font-face { font-family: 'KO'; src: url(data:font/ttf;base64,${FONT_B64}) format('truetype'); }</style>
  </defs>
  <rect width="1200" height="1200" fill="url(#bg)"/>
  <rect width="1200" height="1200" fill="url(#g1)"/>
  <rect width="1200" height="1200" fill="url(#g2)"/>
  <rect width="1200" height="1200" fill="url(#g3)"/>
  <rect x="24" y="24" width="1152" height="1152" rx="40" fill="none" stroke="#FFD54A" stroke-opacity="0.35" stroke-width="4"/>
  ${lines.map((l, i) => tx(y0 + gap * i, ns, '#FFD54A', l, ' letter-spacing="-0.02em"')).join('\n  ')}
  <rect x="530" y="${U.divY - 3}" width="140" height="6" rx="3" fill="#FFD54A"/>
  ${tx(U.aY, fit(aText, U.aSize), '#FFFFFF', aText)}
  ${tx(U.bY, fit(bText, U.bSize), '#FFFFFF', bText, ' letter-spacing="0.01em"')}
</svg>`;
}

/** 그릴 카드 목록 — 가게 목록 카드 · 가게 자기 쪽 카드 · 쪽 카드 · 매거진 카드 */
export function allCards() {
  const src = fs.readFileSync(path.join(ROOT, 'src/data/venues.ts'), 'utf-8');
  const ads = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/advertisers.nolcool.json'), 'utf-8')).advertisers || [];
  const cards = new Map();
  const add = (c) => { if (!cards.has(c.file)) cards.set(c.file, c); };
  for (const block of src.split(/\n  \{/)) {
    const slug = block.match(/slug:\s*'([^']+)'/)?.[1];
    const nameKo = block.match(/nameKo:\s*'([^']+)'/)?.[1];
    const cat = block.match(/category:\s*'([^']+)'/)?.[1];
    if (!slug || !nameKo || !cat) continue;
    const nick = block.match(/staffNickname:\s*'([^']+)'/)?.[1] || '';
    const phone = block.match(/staffPhone:\s*'([^']+)'/)?.[1] || '';
    add({ file: `${slug}${ogVer(slug)}`, nameKo, nick, phone });
    if (OG_OWN_PAGE_VER[slug]) {
      const ad = ads.find((a) => (a.pages || []).some((p) => p.endsWith(`/${slug}/`)));
      add({ file: `${slug}${ogOwnVer(slug)}`, nameKo, nick: ad ? ad.nickname : nick, phone: ad ? ad.phone : phone });
    }
  }
  for (const a of ads) for (const p of a.pages) {
    const id = p.match(/^\/magazine\/([^/]+)\/$/)?.[1];
    if (id && MAGAZINE_OG[id]) add({ file: MAGAZINE_OG[id], nameKo: a.shop, nick: a.nickname, phone: a.phone });
  }
  for (const [route, pc] of Object.entries(PAGE_CARD)) {
    const ad = pc.kind === 'ad' ? ads.find((a) => (a.pages || []).some((p) => pageKey(p) === pageKey(route))) : null;
    if (pc.kind === 'ad' && !ad) continue;
    add({ file: pc.file, nameKo: ad ? ad.shop : pc.shop, nick: ad ? ad.nickname : '', phone: ad ? ad.phone : '', hue: pc.hue });
  }
  return [...cards.values()];
}

/** dHash(9×8 흑백 옆 칸 밝기 비교 64비트) */
export async function dhash(input) {
  const px = await sharp(input).grayscale().resize(9, 8, { fit: 'fill' }).raw().toBuffer();
  let bits = 0n;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits = (bits << 1n) | (px[y * 9 + x] > px[y * 9 + x + 1] ? 1n : 0n);
  return bits;
}
export const hamming = (a, b) => { let x = a ^ b, n = 0; while (x) { n += Number(x & 1n); x >>= 1n; } return n; };

if (/\/scripts\/generate-og-unified\.mjs$/.test(String(process.argv[1] || '').replace(/\\/g, '/'))) {
  const arg = process.argv[2];
  const check = arg === '--check';
  const cards = allCards().filter((c) => !arg || check || c.file === arg);
  if (arg && !check && !cards.length) { console.error(`❌ "${arg}" 없음`); process.exit(1); }
  const outDir = path.join(ROOT, 'public/og');
  const hashes = [];
  for (const c of cards) {
    const buf = await sharp(Buffer.from(buildSvg(c))).jpeg({ quality: 86 }).toBuffer();
    if (!check) fs.writeFileSync(path.join(outDir, `${c.file}.jpg`), buf);
    hashes.push({ file: c.file, h: await dhash(buf) });
  }
  let min = 64; const close = [];
  for (let i = 0; i < hashes.length; i++) for (let j = i + 1; j < hashes.length; j++) {
    const d = hamming(hashes[i].h, hashes[j].h); if (d < min) min = d; if (d <= 10) close.push(`${hashes[i].file} ↔ ${hashes[j].file} ${d}`);
  }
  console.log(`${check ? '검사' : '그림'} ${cards.length}장 · 서로 가장 가까운 dHash 거리 ${min} · 10 이하 ${close.length}쌍`);
  close.slice(0, 20).forEach((l) => console.log('  ' + l));
}
