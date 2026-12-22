#!/usr/bin/env node
/**
 * 행사 안내 그림 그리기 — [놀쿨92-1 · 대표님 2026-12-23 02:17]
 *
 *   node scripts/generate-event-banner.mjs                 표(src/lib/event-banner.mjs)의 그림을 public/event/ 에 그린다
 *   node scripts/generate-event-banner.mjs --check         그리지 않고 검사만(파일 · 크기 · 서로 다른 그림인지)
 *   node scripts/generate-event-banner.mjs --kit=<폴더>     하위 도메인용 묶음(ff · gg — 정사각 · 3:2 · 가로)을 <폴더> 에
 *   node scripts/generate-event-banner.mjs --sheet=<파일>   눈으로 볼 모아 붙인 한 장(.jpg) — 그린 뒤에 같이
 *
 * 지키는 것
 *   - 글자(행사 문장 · 닉네임 · 번호)는 명단(src/data/advertisers.nolcool.json)의 event 칸이 있는 줄에서만 읽는다.
 *     이 파일에 적지 않고 화면에도 찍지 않는다.
 *   - 그림은 jpg · webp 로만 내보낸다(svg 파일을 public/ 에 두지 않는다 — 쪽 게이트가 그림 글자의 명단 번호를 막는다).
 *   - 글자와 도형만(사람 · 얼굴 0 · 술잔 0 · 값 글자 0). 쪽마다 다른 짜임(같은 그림 0).
 *   - 글꼴 = scripts/og-fonts/NotoSansKR-Bold.ttf. SVG 안의 @font-face 는 librsvg 가 읽지 않아서
 *     글꼴 파일을 먼저 깨운 뒤 이름으로 쓴다(깨워졌는지는 숫자 폭 / 한글 폭 비율로 확인).
 *   - 글자 폭은 실제로 그려서 잰다. 가장자리 넘침 · 글자끼리 겹침 · 밝기 차이(4.5:1) · 최소 글자 크기를 그릴 때마다 검사한다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import sharp from 'sharp';
import { EVENT_BANNER, EVENT_BANNER_W, EVENT_BANNER_H } from '../src/lib/event-banner.mjs';
import { dhash, hamming } from './generate-og-unified.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const require = createRequire(import.meta.url);
const ROSTER = require('../src/data/advertisers.nolcool.json');
const FONT = path.join(__dirname, 'og-fonts/NotoSansKR-Bold.ttf');
const FAMILY = 'Noto Sans KR';
/** 저장소 글꼴로 그렸을 때의 「숫자 열 자 폭 ÷ 한글 열 자 폭」. 다른 글꼴로 떨어지면 이 값이 달라진다. */
const FONT_SIG = 0.6361; // 2026-12-23 잰 값 — 맑은 고딕 0.5772 · 기본 글꼴 0.5520
const OUT_DIR = path.join(ROOT, 'public/event');
const OG_DIR = path.join(ROOT, 'public/og');

const GOLD = '#FFD54A';
const WHITE = '#FFFFFF';
const CREAM = '#FFF4D2';
const INK = '#141414';
const MARGIN = 28; // 글자가 그림 가장자리에서 떨어져야 하는 최소 거리(1200 기준)
const MIN_CONTRAST = 4.5; // 글자와 바로 뒤 색의 밝기 차이
const MIN_SIZE = 38; // 가장 작은 글자(1200 기준 · 휴대폰 358px 에서 약 11px)
const MIN_HASH_GAP = 10; // 그림끼리 dHash 거리가 이 값보다 커야 「다른 그림」
const CALL = 'M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z';

const AD = (ROSTER.advertisers || []).find((a) => a.event);
if (!AD) { console.error('❌ 명단에 event 칸이 있는 줄이 없습니다'); process.exit(1); }

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const n = (v) => Math.round(v * 10) / 10;
const hex2 = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0');
const hsl = (h, s, l) => {
  const S = s / 100, L = l / 100, a = S * Math.min(L, 1 - L);
  const f = (k0) => { const k = (k0 + h / 30) % 12; return L - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1))); };
  return `#${hex2(f(0))}${hex2(f(8))}${hex2(f(4))}`;
};
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (fg, bg, a) => { const F = rgb(fg), B = rgb(bg); return `#${[0, 1, 2].map((i) => hex2((F[i] * a + B[i] * (1 - a)) / 255)).join('')}`; };
const lum = (hex) => { const [r, g, b] = rgb(hex).map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const pal = (hue) => ({ hue, bg: hsl(hue, 46, 11), panel: hsl(hue, 40, 18), dim: hsl(hue, 30, 27), ghost: hsl(hue, 38, 17) });

/* ───────── 글꼴 깨우기 · 글자 폭 재기 ───────── */
const M = new Map();
const wakeFont = async () => {
  await sharp({ text: { text: '<span foreground="white">가</span>', font: `${FAMILY} Bold 40`, fontfile: FONT, rgba: true } }).png().toBuffer();
};
const measure = async (list) => {
  const strs = [...new Set(list)].filter((s) => s && !M.has(s));
  if (!strs.length) return;
  const S = 100, RH = 190, BASE = 140, X0 = 60, CW = 2600;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${CW}" height="${RH * strs.length}"><rect width="100%" height="100%" fill="#000"/>${strs.map((s, i) => `<text x="${X0}" y="${i * RH + BASE}" font-family="${FAMILY}" font-weight="700" font-size="${S}" fill="#fff">${esc(s)}</text>`).join('')}</svg>`;
  const { data, info } = await sharp(Buffer.from(svg)).greyscale().raw().toBuffer({ resolveWithObject: true });
  strs.forEach((s, i) => {
    let minX = info.width, maxX = -1, minY = RH, maxY = -1;
    for (let y = 0; y < RH; y++) {
      const off = (i * RH + y) * info.width;
      for (let x = 0; x < info.width; x++) if (data[off + x] > 60) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
    }
    if (maxX < 0) throw new Error(`글자 폭을 못 잼(${s.length}자)`);
    if (maxX >= info.width - 2 || minY <= 0 || maxY >= RH - 1) throw new Error(`재는 판이 좁음(${s.length}자)`);
    M.set(s, { w: (maxX - minX + 1) / S, l: (minX - X0) / S, top: (BASE - minY) / S, bot: (maxY - BASE + 1) / S });
  });
};

/* ───────── 글자 ───────── */
/** 가운데에 가장 가까운 빈칸에서 둘로 나눈다(글자는 바꾸지 않는다) */
const halves = (str) => {
  const sp = [];
  for (let i = 0; i < str.length; i++) if (str[i] === ' ') sp.push(i);
  if (!sp.length) return [str, ''];
  const mid = str.length / 2;
  const cut = sp.reduce((b, i) => (Math.abs(i - mid) < Math.abs(b - mid) ? i : b), sp[0]);
  return [str.slice(0, cut), str.slice(cut + 1)];
};
const textsOf = (shop) => {
  const ev = AD.event;
  const m = /^(.*?)\s*(\d+)\s*(시)\s*(.*)$/.exec(ev.head);
  const pre = m ? m[1] : '', num = m ? m[2] : '', key = m ? m[2] + m[3] : ev.head, post = m ? m[4] : '';
  const [L1a, L1b] = halves(ev.lines[0]), [L2a, L2b] = halves(ev.lines[1]);
  return {
    pre, num, key, post,
    kp: [key, post].filter(Boolean).join(' '),
    rest: m ? [m[3], post].filter(Boolean).join(' ') : '',
    L1: ev.lines[0], L2: ev.lines[1], L1a, L1b, L2a, L2b,
    nick: AD.nickname, phone: AD.phone,
    shop, age: ev.age, foot: `${shop} · ${ev.age}`,
  };
};

/* ───────── 한 장 그리기 ───────── */
const render = (W, H, layoutName, t, c) => {
  const parts = [], boxes = [];
  const R = { W, H };
  R.raw = (s) => { parts.push(s); };
  R.bg = (fill) => { parts.push(`<rect width="${W}" height="${H}" fill="${fill}"/>`); };
  R.disc = (cx, cy, r, fill, group) => { parts.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`); boxes.push({ kind: 'circle', name: '동그라미', cx, cy, r, group }); };
  R.w = (s, size) => M.get(s).w * size;
  R.fit = (strs, maxW, maxSize) => Math.min(maxSize, ...strs.map((s) => Math.floor(maxW / M.get(s).w)));
  R.text = (s, o) => {
    if (!s) return { x0: o.x, x1: o.x, w: 0 };
    const { x, y, size, fill, anchor = 'start', op = 1, on = c.bg, heavy = 0, group = null, loose = false } = o;
    const m = M.get(s);
    if (!m) throw new Error(`안 잰 글자(${s.length}자)`);
    const w = m.w * size;
    const x0 = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
    boxes.push({ kind: 'text', len: s.length, x0, x1: x0 + w, y0: y - m.top * size, y1: y + m.bot * size, size, fill, op, on, group, loose });
    parts.push(`<text x="${n(x0 - m.l * size)}" y="${n(y)}" font-family="${FAMILY}" font-weight="700" font-size="${n(size)}" fill="${fill}"${op < 1 ? ` fill-opacity="${op}"` : ''}${heavy ? ` stroke="${fill}" stroke-width="${n(size * heavy)}" stroke-linejoin="round"` : ''}>${esc(s)}</text>`);
    return { x0, x1: x0 + w, w };
  };
  /** 「저녁 10시 전에」 — 숫자 든 낱말을 가장 크게, 앞뒤 낱말은 작게 한 줄로 */
  R.head = ({ x, y, size, k = 0.6, fill, anchor = 'start', on, heavy = 0 }) => {
    const gap = size * 0.2;
    const segs = [[t.pre, size * k], [t.key, size], [t.post, size * k]].filter(([s]) => s);
    const total = segs.reduce((a, [s, z]) => a + M.get(s).w * z, 0) + gap * (segs.length - 1);
    let cx = anchor === 'middle' ? x - total / 2 : anchor === 'end' ? x - total : x;
    const x0 = cx;
    for (const [s, z] of segs) { R.text(s, { x: cx, y, size: z, fill, on, heavy: z === size ? heavy : 0 }); cx += M.get(s).w * z + gap; }
    return { x0, x1: x0 + total, w: total };
  };
  R.icon = (x, y, size, fill) => { const k = size / 18; parts.push(`<path transform="translate(${n(x - 3 * k)} ${n(y - 3 * k)}) scale(${Math.round(k * 1000) / 1000})" d="${CALL}" fill="${fill}"/>`); };
  R.rowW = (size) => size * 0.9 + size * 0.3 + R.w(t.nick, size) + size * 0.36 + R.w(t.phone, size);
  /** 알약 폭(전화 줄 + 양쪽 여백)이 maxW 안에 들어오는 가장 큰 글자 크기 · 알약 높이 = 크기 × hRatio */
  R.fitRow = (maxW, maxSize, hRatio = 1.55) => { let z = maxSize; while (z > 30 && R.rowW(z) + z * hRatio * 0.88 > maxW) z -= 1; return z; };
  /** 글자 줄의 눈에 보이는 가운데가 centerY 에 오게 하는 기준선 */
  R.rowBase = (centerY, size) => { const a = M.get(t.nick), b = M.get(t.phone); return centerY + ((Math.max(a.top, b.top) - Math.max(a.bot, b.bot)) / 2) * size; };
  /** 전화 아이콘 + 닉네임 + 번호 한 줄 */
  R.row = ({ x, y, size, fill, anchor = 'start', on, group = null }) => {
    const ic = size * 0.9, g1 = size * 0.3, g2 = size * 0.36;
    const w = R.rowW(size);
    const x0 = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
    const a = M.get(t.nick), b = M.get(t.phone);
    const mid = y - ((Math.max(a.top, b.top) - Math.max(a.bot, b.bot)) / 2) * size;
    R.icon(x0, mid - ic / 2, ic, fill);
    R.text(t.nick, { x: x0 + ic + g1, y, size, fill, on, group });
    R.text(t.phone, { x: x0 + ic + g1 + R.w(t.nick, size) + g2, y, size, fill, on, group });
    return { x0, x1: x0 + w, w };
  };
  /** 알약(또는 명찰) 안에 전화 줄 */
  R.pillRow = ({ x, top, h, size, fill = null, ink, stroke = null, strokeW = 0, anchor = 'start', rx = null, on = c.bg }) => {
    const padX = h * 0.44;
    const w = R.rowW(size) + padX * 2;
    const x0 = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
    const g = `pill${boxes.length}`;
    parts.push(`<rect x="${n(x0)}" y="${n(top)}" width="${n(w)}" height="${n(h)}" rx="${n(rx == null ? h / 2 : rx)}" fill="${fill || 'none'}"${stroke ? ` stroke="${stroke}" stroke-width="${strokeW}"` : ''}/>`);
    boxes.push({ kind: 'rect', name: '전화 알약', x0, x1: x0 + w, y0: top, y1: top + h, group: g });
    R.row({ x: x0 + padX, y: R.rowBase(top + h / 2, size), size, fill: ink, on: fill || on, group: g });
    return { x0, x1: x0 + w, w };
  };
  /** 10시를 가리키는 시계 */
  R.clock = (cx, cy, r, o = {}) => {
    const { face = null, rim = GOLD, rimW = r * 0.075, tick = CREAM, tickOp = 0.9, hour = GOLD, minute = WHITE, sector = GOLD, sectorOp = 0.22, keep = true, hands = true, handW = 1 } = o;
    const P = (deg, len) => [n(cx + Math.sin((deg * Math.PI) / 180) * len), n(cy - Math.cos((deg * Math.PI) / 180) * len)];
    let s = '';
    if (face) s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${face}"/>`;
    if (sector) { const a = P(180, r * 0.82), b = P(300, r * 0.82); s += `<path d="M${cx} ${cy} L${a[0]} ${a[1]} A${n(r * 0.82)} ${n(r * 0.82)} 0 0 1 ${b[0]} ${b[1]} Z" fill="${sector}" fill-opacity="${sectorOp}"/>`; }
    if (rim) s += `<circle cx="${cx}" cy="${cy}" r="${n(r - rimW / 2)}" fill="none" stroke="${rim}" stroke-width="${n(rimW)}"/>`;
    if (tick) for (let i = 0; i < 12; i++) { const big = i % 3 === 0; const a = P(i * 30, r * (big ? 0.7 : 0.76)), b = P(i * 30, r * 0.84); s += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${tick}" stroke-opacity="${tickOp}" stroke-width="${n(r * (big ? 0.05 : 0.028))}" stroke-linecap="round"/>`; }
    if (hands) {
      const h = P(300, r * 0.46), m = P(0, r * 0.64);
      s += `<line x1="${cx}" y1="${cy}" x2="${m[0]}" y2="${m[1]}" stroke="${minute}" stroke-width="${n(r * 0.06 * handW)}" stroke-linecap="round"/>`;
      s += `<line x1="${cx}" y1="${cy}" x2="${h[0]}" y2="${h[1]}" stroke="${hour}" stroke-width="${n(r * 0.09 * handW)}" stroke-linecap="round"/>`;
      s += `<circle cx="${cx}" cy="${cy}" r="${n(r * 0.075 * handW)}" fill="${hour}"/>`;
    }
    parts.push(s);
    if (keep) boxes.push({ kind: 'circle', name: '시계', cx, cy, r });
  };

  LAYOUTS[layoutName](R, t, c);

  /* 그릴 때마다 하는 검사 */
  const problems = [];
  const k = W / 1200;
  const texts = boxes.filter((b) => b.kind === 'text');
  for (const b of texts) {
    if (b.x0 < MARGIN * k - 0.5 || b.x1 > W - MARGIN * k + 0.5) problems.push(`가장자리 넘침(가로) · ${b.len}자 글자 · ${Math.round(b.x0)}~${Math.round(b.x1)}`);
    if (b.y0 < 14 || b.y1 > H - 14) problems.push(`가장자리 넘침(세로) · ${b.len}자 글자 · ${Math.round(b.y0)}~${Math.round(b.y1)}`);
    if (b.size < MIN_SIZE * k - 0.01) problems.push(`글자가 작음 · ${b.len}자 글자 · ${n(b.size)}px`);
    const fg = b.op < 1 ? mix(b.fill, b.on, b.op) : b.fill;
    const cr = contrast(fg, b.on);
    if (cr < MIN_CONTRAST) problems.push(`밝기 차이 모자람 · ${b.len}자 글자 · ${cr.toFixed(2)}:1`);
  }
  const hit = (a, b) => {
    if (a.kind === 'circle' && b.kind === 'circle') return Math.hypot(a.cx - b.cx, a.cy - b.cy) < a.r + b.r;
    if (a.kind === 'circle' || b.kind === 'circle') {
      const C = a.kind === 'circle' ? a : b, Q = a.kind === 'circle' ? b : a;
      const px = Math.max(Q.x0, Math.min(C.cx, Q.x1)), py = Math.max(Q.y0, Math.min(C.cy, Q.y1));
      return Math.hypot(C.cx - px, C.cy - py) < C.r;
    }
    return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
  };
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j];
    if (a.group && a.group === b.group && (a.kind !== 'text' || b.kind !== 'text')) continue;
    if (a.loose || b.loose) continue;
    if (hit(a, b)) problems.push(`겹침 · ${a.name || `${a.len}자 글자`} ↔ ${b.name || `${b.len}자 글자`}`);
  }
  const minText = Math.min(...texts.map((b) => b.size / k));
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${parts.join('')}</svg>`, problems, minText };
};

/* ───────── 짜임 ───────── */
const LAYOUTS = {
  /** 왼쪽 두 줄 제목 + 오른쪽 위 시계 + 금색 알약 */
  clockRight(R, t, c) {
    R.bg(c.bg);
    R.text(t.pre, { x: 64, y: 150, size: 84, fill: WHITE });
    R.text(t.kp, { x: 64, y: 322, size: 172, fill: GOLD, heavy: 0.012 });
    R.clock(985, 205, 150, { face: c.panel });
    const s = R.fit([t.L1, t.L2], R.W - 128, 64);
    R.text(t.L1, { x: 64, y: 440, size: s, fill: WHITE });
    R.text(t.L2, { x: 64, y: 440 + s * 1.3, size: s, fill: WHITE });
    R.pillRow({ x: 64, top: 568, h: 124, size: 80, fill: GOLD, ink: INK });
    R.text(t.foot, { x: 64, y: 760, size: 40, fill: CREAM, op: 0.85 });
  },
  /** 위는 어두운 바탕 글자, 아래 절반은 흰 명찰에 닉네임을 아주 크게 */
  halfPlate(R, t, c) {
    R.bg(c.bg);
    R.head({ x: 64, y: 178, size: 150, fill: GOLD, heavy: 0.012 });
    const s = R.fit([t.L1, t.L2], R.W - 128, 60);
    R.text(t.L1, { x: 64, y: 272, size: s, fill: WHITE });
    R.text(t.L2, { x: 64, y: 272 + s * 1.3, size: s, fill: WHITE });
    R.raw(`<rect x="44" y="398" width="1112" height="358" rx="26" fill="${WHITE}" stroke="${GOLD}" stroke-width="10"/>`);
    R.text(t.nick, { x: 96, y: 572, size: 172, fill: INK, on: WHITE, heavy: 0.012 });
    R.text(t.shop, { x: 1104, y: 500, size: 44, fill: INK, op: 0.8, on: WHITE, anchor: 'end' });
    R.text(t.age, { x: 1104, y: 560, size: 44, fill: INK, op: 0.8, on: WHITE, anchor: 'end' });
    const ps = Math.min(104, Math.floor((1008 - 104 * 1.2) / M.get(t.phone).w));
    const mp = M.get(t.phone);
    const ic = ps * 0.9;
    R.icon(96, 712 - ((mp.top - mp.bot) / 2) * ps - ic / 2, ic, INK);
    R.text(t.phone, { x: 96 + ic + ps * 0.3, y: 712, size: ps, fill: INK, on: WHITE });
  },
  /** 위 금색 띠에 검은 제목 + 가운데 맞춤 + 흰 명찰 */
  bandPlate(R, t, c) {
    R.bg(c.bg);
    R.raw(`<rect width="${R.W}" height="236" fill="${GOLD}"/>`);
    R.head({ x: R.W / 2, y: 170, size: 150, fill: INK, anchor: 'middle', on: GOLD, heavy: 0.01 });
    const s = R.fit([t.L1, t.L2], R.W - 128, 62);
    R.text(t.L1, { x: R.W / 2, y: 346, size: s, fill: WHITE, anchor: 'middle' });
    R.text(t.L2, { x: R.W / 2, y: 346 + s * 1.3, size: s, fill: WHITE, anchor: 'middle' });
    R.pillRow({ x: R.W / 2, top: 486, h: 150, size: 88, fill: WHITE, ink: INK, stroke: GOLD, strokeW: 8, anchor: 'middle', rx: 20 });
    R.text(t.foot, { x: R.W / 2, y: 728, size: 40, fill: CREAM, op: 0.85, anchor: 'middle' });
  },
  /** 크림색 표(티켓) + 점선 + 아래 어두운 알약 */
  ticket(R, t, c) {
    R.bg(c.bg);
    R.raw(`<rect x="56" y="52" width="1088" height="696" rx="34" fill="${CREAM}"/>`);
    R.raw(`<circle cx="56" cy="522" r="30" fill="${c.bg}"/><circle cx="1144" cy="522" r="30" fill="${c.bg}"/>`);
    R.raw(`<line x1="112" y1="522" x2="1088" y2="522" stroke="${INK}" stroke-opacity="0.4" stroke-width="5" stroke-dasharray="2 18" stroke-linecap="round"/>`);
    R.head({ x: 120, y: 222, size: 142, fill: INK, on: CREAM, heavy: 0.01 });
    R.clock(1006, 166, 84, { face: WHITE, rim: INK, tick: INK, tickOp: 0.75, hour: INK, minute: INK, sector: hsl(c.hue, 90, 45), sectorOp: 0.55 });
    const s = R.fit([t.L1, t.L2], 1088 - 128, 60);
    R.text(t.L1, { x: 120, y: 342, size: s, fill: INK, on: CREAM });
    R.text(t.L2, { x: 120, y: 342 + s * 1.3, size: s, fill: INK, on: CREAM });
    R.pillRow({ x: 120, top: 562, h: 110, size: 72, fill: INK, ink: GOLD });
    R.text(t.foot, { x: 120, y: 722, size: 38, fill: INK, op: 0.8, on: CREAM });
  },
  /** 위에 시간 띠(저녁 → 10시) + 테두리만 있는 알약 */
  timeline(R, t, c) {
    R.bg(c.bg);
    const y = 104, xa = 64, xb = 1136, xm = 836;
    R.raw(`<line x1="${xa}" y1="${y}" x2="${xb}" y2="${y}" stroke="${c.dim}" stroke-width="16" stroke-linecap="round"/>`);
    R.raw(`<line x1="${xa}" y1="${y}" x2="${xm}" y2="${y}" stroke="${GOLD}" stroke-width="16" stroke-linecap="round"/>`);
    R.clock(xm, y, 60, { face: c.bg, rimW: 8 });
    R.text(t.pre, { x: xa, y: 202, size: 40, fill: CREAM, op: 0.85 });
    R.text(t.key, { x: xm, y: 214, size: 40, fill: GOLD, anchor: 'middle' });
    R.head({ x: 64, y: 372, size: 150, fill: WHITE, heavy: 0.012 });
    const s = R.fit([t.L1, t.L2], R.W - 128, 62);
    R.text(t.L1, { x: 64, y: 470, size: s, fill: CREAM });
    R.text(t.L2, { x: 64, y: 470 + s * 1.3, size: s, fill: GOLD });
    R.pillRow({ x: 64, top: 590, h: 116, size: 76, ink: GOLD, stroke: GOLD, strokeW: 6 });
    R.text(t.foot, { x: 64, y: 764, size: 38, fill: CREAM, op: 0.85 });
  },
  /** 아래 비스듬한 금색 면에 검은 번호 + 테만 있는 시계 */
  corner(R, t, c) {
    R.bg(c.bg);
    R.text(t.pre, { x: 64, y: 142, size: 80, fill: WHITE });
    R.text(t.kp, { x: 64, y: 300, size: 160, fill: GOLD, heavy: 0.012 });
    R.clock(1022, 172, 118, { rim: WHITE, hour: GOLD, minute: WHITE, tick: WHITE, tickOp: 0.7, sector: WHITE, sectorOp: 0.12 });
    const s = R.fit([t.L1, t.L2], R.W - 128, 60);
    R.text(t.L1, { x: 64, y: 398, size: s, fill: WHITE });
    R.text(t.L2, { x: 64, y: 398 + s * 1.3, size: s, fill: WHITE });
    R.raw(`<polygon points="0,592 ${R.W},522 ${R.W},${R.H} 0,${R.H}" fill="${GOLD}"/>`);
    R.row({ x: 64, y: 706, size: 92, fill: INK, on: GOLD });
    R.text(t.foot, { x: 64, y: 768, size: 38, fill: INK, op: 0.82, on: GOLD });
  },
  /** 바탕에 큰 시계 윤곽 + 흰 알약 */
  ghostClock(R, t, c) {
    R.bg(c.bg);
    R.clock(930, 400, 470, { rim: c.ghost, rimW: 30, tick: c.ghost, tickOp: 1, hour: c.ghost, minute: c.ghost, sector: null, keep: false, handW: 0.75 });
    R.head({ x: 64, y: 236, size: 160, fill: WHITE, heavy: 0.012 });
    const s = R.fit([t.L1, t.L2], R.W - 128, 62);
    R.text(t.L1, { x: 64, y: 360, size: s, fill: CREAM });
    R.text(t.L2, { x: 64, y: 360 + s * 1.3, size: s, fill: GOLD });
    R.pillRow({ x: 64, top: 500, h: 124, size: 80, fill: WHITE, ink: INK });
    R.text(t.foot, { x: 64, y: 706, size: 40, fill: CREAM, op: 0.85 });
  },
  /** 가운데 맞춤 — 위 시계 + 금색 알약 */
  centerClock(R, t, c) {
    R.bg(c.bg);
    R.clock(R.W / 2, 136, 96, { face: c.panel });
    R.head({ x: R.W / 2, y: 384, size: 150, fill: GOLD, anchor: 'middle', heavy: 0.012 });
    const s = R.fit([t.L1, t.L2], R.W - 128, 60);
    R.text(t.L1, { x: R.W / 2, y: 478, size: s, fill: WHITE, anchor: 'middle' });
    R.text(t.L2, { x: R.W / 2, y: 478 + s * 1.3, size: s, fill: WHITE, anchor: 'middle' });
    R.pillRow({ x: R.W / 2, top: 596, h: 112, size: 74, fill: GOLD, ink: INK, anchor: 'middle' });
    R.text(t.foot, { x: R.W / 2, y: 766, size: 38, fill: CREAM, op: 0.85, anchor: 'middle' });
  },
  /** 금색 바탕 + 검은 글자 + 오른쪽 아래 모서리에서 내민 시계 */
  goldField(R, t, c) {
    R.bg(GOLD);
    R.clock(1176, 806, 252, { face: c.bg, rim: null, tick: GOLD, tickOp: 0.85, hour: GOLD, minute: WHITE, sector: GOLD, sectorOp: 0.18 });
    const h = R.head({ x: 64, y: 204, size: 160, fill: INK, on: GOLD, heavy: 0.01 });
    R.raw(`<rect x="64" y="238" width="${n(h.w * 0.34)}" height="12" fill="${INK}"/>`);
    const s = R.fit([t.L1, t.L2], R.W - 128, 62);
    R.text(t.L1, { x: 64, y: 352, size: s, fill: INK, on: GOLD });
    R.text(t.L2, { x: 64, y: 352 + s * 1.3, size: s, fill: INK, on: GOLD });
    R.pillRow({ x: 64, top: 486, h: 124, size: 80, fill: c.bg, ink: GOLD });
    R.text(t.foot, { x: 64, y: 694, size: 40, fill: INK, op: 0.82, on: GOLD });
  },
  /** (묶음) 왼쪽 금색 기둥(시계 + 세로로 쌓은 제목) + 오른쪽 넉 줄 */
  sidePanel(R, t, c) {
    R.bg(c.bg);
    R.raw(`<rect width="380" height="${R.H}" fill="${GOLD}"/>`);
    R.clock(190, 168, 108, { face: c.bg, rim: INK, rimW: 9, tick: CREAM, hour: GOLD, minute: WHITE, sector: GOLD, sectorOp: 0.25 });
    const ks = Math.min(150, Math.floor(304 / M.get(t.key).w));
    R.text(t.pre, { x: 190, y: 392, size: 72, fill: INK, on: GOLD, anchor: 'middle' });
    R.text(t.key, { x: 190, y: 392 + ks, size: ks, fill: INK, on: GOLD, anchor: 'middle', heavy: 0.01 });
    R.text(t.post, { x: 190, y: 392 + ks + 96, size: 72, fill: INK, on: GOLD, anchor: 'middle' });
    const x = 430, w = R.W - 64 - x;
    const s = R.fit([t.L1a, t.L1b, t.L2a, t.L2b], w, 74);
    [t.L1a, t.L1b, t.L2a, t.L2b].forEach((line, i) => R.text(line, { x, y: 158 + i * s * 1.28, size: s, fill: i < 2 ? WHITE : GOLD }));
    const ps = R.fitRow(w, 66);
    R.pillRow({ x, top: 528, h: ps * 1.55, size: ps, fill: WHITE, ink: INK });
    R.text(t.foot, { x, y: 742, size: 38, fill: CREAM, op: 0.85 });
  },
  /** (묶음) 오른쪽 큰 금색 동그라미 안에 숫자 + 왼쪽 넉 줄 */
  circleRight(R, t, c) {
    R.bg(c.bg);
    const cx = 928, cy = 318, r = 250;
    R.disc(cx, cy, r, GOLD, 'disc');
    const ks = Math.min(190, Math.floor(410 / M.get(t.key).w));
    R.text(t.pre, { x: cx, y: cy - 92, size: 70, fill: INK, on: GOLD, anchor: 'middle', group: 'disc' });
    R.text(t.key, { x: cx, y: cy + 76, size: ks, fill: INK, on: GOLD, anchor: 'middle', heavy: 0.01, group: 'disc' });
    R.text(t.post, { x: cx, y: cy + 172, size: 70, fill: INK, on: GOLD, anchor: 'middle', group: 'disc' });
    const w = cx - r - 40 - 64;
    const s = R.fit([t.L1a, t.L1b, t.L2a, t.L2b], w, 72);
    [t.L1a, t.L1b, t.L2a, t.L2b].forEach((line, i) => R.text(line, { x: 64, y: 148 + i * s * 1.3, size: s, fill: i < 2 ? WHITE : CREAM }));
    R.pillRow({ x: 64, top: 600, h: 118, size: 76, fill: WHITE, ink: INK });
    R.text(t.foot, { x: 64, y: 770, size: 38, fill: CREAM, op: 0.85 });
  },
  /** (묶음) 크림색 바탕 + 오른쪽 맞춤 + 왼쪽 위 시계 */
  mirrorCream(R, t, c) {
    R.bg(CREAM);
    R.clock(214, 206, 150, { face: WHITE, rim: INK, tick: INK, tickOp: 0.75, hour: INK, minute: INK, sector: hsl(c.hue, 90, 45), sectorOp: 0.5 });
    const xr = R.W - 64;
    R.text(t.pre, { x: xr, y: 150, size: 84, fill: INK, on: CREAM, anchor: 'end' });
    R.text(t.kp, { x: xr, y: 322, size: 172, fill: INK, on: CREAM, anchor: 'end', heavy: 0.012 });
    const s = R.fit([t.L1, t.L2], R.W - 128, 64);
    R.text(t.L1, { x: xr, y: 440, size: s, fill: INK, on: CREAM, anchor: 'end' });
    R.text(t.L2, { x: xr, y: 440 + s * 1.3, size: s, fill: INK, on: CREAM, anchor: 'end' });
    R.pillRow({ x: xr, top: 568, h: 124, size: 80, fill: INK, ink: GOLD, anchor: 'end', on: CREAM });
    R.text(t.foot, { x: xr, y: 760, size: 40, fill: INK, op: 0.8, on: CREAM, anchor: 'end' });
  },
  /** (묶음) 아래 금색 띠에 검은 번호 + 위 가운데 맞춤 */
  bottomBand(R, t, c) {
    R.bg(c.bg);
    R.head({ x: R.W / 2, y: 200, size: 160, fill: WHITE, anchor: 'middle', heavy: 0.012 });
    const s = R.fit([t.L1, t.L2], R.W - 128, 62);
    R.text(t.L1, { x: R.W / 2, y: 318, size: s, fill: CREAM, anchor: 'middle' });
    R.text(t.L2, { x: R.W / 2, y: 318 + s * 1.3, size: s, fill: GOLD, anchor: 'middle' });
    R.raw(`<rect y="508" width="${R.W}" height="${R.H - 508}" fill="${GOLD}"/>`);
    R.row({ x: R.W / 2, y: R.rowBase(628, 100), size: 100, fill: INK, anchor: 'middle', on: GOLD });
    R.text(t.foot, { x: R.W / 2, y: 752, size: 40, fill: INK, op: 0.82, on: GOLD, anchor: 'middle' });
  },
  /** (묶음) 왼쪽에 걸친 큰 시계 + 오른쪽에 제목 · 넉 줄 · 흰 알약 */
  bigClockLeft(R, t, c) {
    R.bg(c.bg);
    R.clock(160, 400, 320, { face: c.panel, rim: GOLD, rimW: 20, tick: CREAM, hour: GOLD, minute: WHITE, sector: GOLD, sectorOp: 0.26 });
    const x = 508, w = R.W - 64 - x;
    R.text(t.pre, { x, y: 128, size: 76, fill: WHITE });
    const ks = Math.min(150, Math.floor(w / M.get(t.kp).w));
    R.text(t.kp, { x, y: 128 + ks, size: ks, fill: GOLD, heavy: 0.012 });
    const s = R.fit([t.L1a, t.L1b, t.L2a, t.L2b], w, 58);
    [t.L1a, t.L1b, t.L2a, t.L2b].forEach((line, i) => R.text(line, { x, y: 362 + i * s * 1.26, size: s, fill: i < 2 ? WHITE : CREAM }));
    const ps = R.fitRow(w, 62);
    R.pillRow({ x, top: 612, h: ps * 1.55, size: ps, fill: WHITE, ink: INK });
    R.text(t.foot, { x, y: 760, size: 38, fill: CREAM, op: 0.85 });
  },
  /** (묶음) 오른쪽에 걸린 흰 명찰(닉네임 크게 + 번호) + 왼쪽에 제목 · 넉 줄 */
  nameTag(R, t, c) {
    R.bg(c.bg);
    const tx = 636, ty = 142, tw = 500, th = 580, cx = tx + tw / 2;
    R.raw(`<rect x="${cx - 46}" y="${ty - 72}" width="92" height="108" rx="16" fill="${GOLD}"/>`);
    R.raw(`<rect x="${tx}" y="${ty}" width="${tw}" height="${th}" rx="34" fill="${WHITE}"/>`);
    R.raw(`<rect x="${cx - 62}" y="${ty + 30}" width="124" height="24" rx="12" fill="${c.bg}"/>`);
    const mn = M.get(t.nick), mp = M.get(t.phone);
    const ns = 150, ic = 112, g = 28;
    const nx = cx - (ic + g + mn.w * ns) / 2, ny = ty + 250;
    R.icon(nx, ny - ((mn.top - mn.bot) / 2) * ns - ic / 2, ic, INK);
    R.text(t.nick, { x: nx + ic + g, y: ny, size: ns, fill: INK, on: WHITE, heavy: 0.012 });
    const ps = Math.min(66, Math.floor((tw - 64) / mp.w));
    R.text(t.phone, { x: cx, y: ty + 368, size: ps, fill: INK, on: WHITE, anchor: 'middle' });
    R.raw(`<rect x="${tx + 44}" y="${ty + 408}" width="${tw - 88}" height="6" rx="3" fill="${GOLD}"/>`);
    R.text(t.shop, { x: cx, y: ty + 474, size: 40, fill: INK, op: 0.82, on: WHITE, anchor: 'middle' });
    R.text(t.age, { x: cx, y: ty + 530, size: 40, fill: INK, op: 0.82, on: WHITE, anchor: 'middle' });
    const x = 64, w = tx - 48 - x;
    R.text(t.pre, { x, y: 196, size: 72, fill: WHITE });
    const k1 = R.text(t.key, { x, y: 362, size: 170, fill: GOLD, heavy: 0.012 });
    const pz = Math.min(80, Math.floor((x + w - k1.x1 - 18) / M.get(t.post).w));
    R.text(t.post, { x: k1.x1 + 18, y: 362, size: pz, fill: GOLD });
    const s = R.fit([t.L1a, t.L1b, t.L2a, t.L2b], w, 58);
    [t.L1a, t.L1b, t.L2a, t.L2b].forEach((line, i) => R.text(line, { x, y: 452 + i * s * 1.26, size: s, fill: i < 2 ? WHITE : CREAM }));
  },
  /** (묶음) 대각선으로 나눈 판 — 왼쪽 위 금색 면에 제목, 오른쪽 아래 어두운 면에 넉 줄 · 알약(오른쪽 맞춤) */
  diagonal(R, t, c) {
    R.bg(c.bg);
    R.raw(`<polygon points="0,0 1100,0 0,720" fill="${GOLD}"/>`);
    R.text(t.pre, { x: 64, y: 122, size: 76, fill: INK, on: GOLD });
    R.text(t.key, { x: 64, y: 304, size: 190, fill: INK, on: GOLD, heavy: 0.01 });
    R.text(t.post, { x: 64, y: 402, size: 84, fill: INK, on: GOLD });
    R.clock(1084, 148, 72, { face: c.panel });
    const xr = R.W - 64;
    const s = R.fit([t.L1a, t.L1b, t.L2a, t.L2b], 420, 54);
    [t.L1a, t.L1b, t.L2a, t.L2b].forEach((line, i) => R.text(line, { x: xr, y: 326 + i * s * 1.28, size: s, fill: i < 2 ? WHITE : CREAM, anchor: 'end' }));
    R.pillRow({ x: xr, top: 600, h: 108, size: 70, fill: WHITE, ink: INK, anchor: 'end' });
    R.text(t.foot, { x: xr, y: 764, size: 38, fill: CREAM, op: 0.85, anchor: 'end' });
  },
  /** (묶음) 형광펜 — 금색 블록 위 검은 「10시 전에」를 아주 크게 + 흰 알약 */
  highlighter(R, t, c) {
    R.bg(c.bg);
    R.text(t.pre, { x: 64, y: 118, size: 80, fill: WHITE });
    const ks = Math.min(230, Math.floor((R.W - 128 - 48) / M.get(t.kp).w));
    const kw = R.w(t.kp, ks);
    R.raw(`<rect x="40" y="140" width="${n(kw + 48)}" height="270" rx="16" fill="${GOLD}"/>`);
    R.text(t.kp, { x: 64, y: 354, size: ks, fill: INK, on: GOLD, heavy: 0.01 });
    const s = R.fit([t.L1, t.L2], R.W - 128, 60);
    R.text(t.L1, { x: 64, y: 484, size: s, fill: WHITE });
    R.text(t.L2, { x: 64, y: 484 + s * 1.3, size: s, fill: WHITE });
    R.pillRow({ x: 64, top: 596, h: 116, size: 76, fill: WHITE, ink: INK });
    R.text(t.foot, { x: 64, y: 766, size: 38, fill: CREAM, op: 0.85 });
  },
  /** (묶음) 흰 말풍선에 두 줄 + 금색 알약 */
  bubble(R, t, c) {
    R.bg(c.bg);
    R.head({ x: 64, y: 196, size: 184, fill: GOLD, heavy: 0.012 });
    const bx = 64, by = 246, bw = R.W - 128, bh = 262;
    R.raw(`<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="46" fill="${WHITE}"/>`);
    R.raw(`<polygon points="${bx + 92},${by + bh - 6} ${bx + 196},${by + bh - 6} ${bx + 108},${by + bh + 62}" fill="${WHITE}"/>`);
    const s = R.fit([t.L1, t.L2], bw - 120, 62);
    R.text(t.L1, { x: bx + 60, y: by + 112, size: s, fill: INK, on: WHITE });
    R.text(t.L2, { x: bx + 60, y: by + 112 + s * 1.32, size: s, fill: INK, on: WHITE });
    R.pillRow({ x: 64, top: 590, h: 124, size: 82, fill: GOLD, ink: INK });
    R.text(t.foot, { x: 64, y: 766, size: 38, fill: CREAM, op: 0.85 });
  },
  /** (묶음) 숫자를 아주 크게 — 3:2 와 정사각 */
  bigNumber(R, t, c) {
    const sq = R.H >= 1100;
    R.bg(c.bg);
    R.text(t.pre, { x: 64, y: sq ? 200 : 128, size: sq ? 100 : 80, fill: CREAM });
    R.text(t.foot, { x: R.W - 64, y: sq ? 190 : 120, size: sq ? 44 : 40, fill: CREAM, op: 0.85, anchor: 'end' });
    const by = sq ? 700 : 478, ns = sq ? 520 : 430;
    const a = R.text(t.num, { x: 52, y: by, size: ns, fill: GOLD });
    const rs = Math.min(sq ? 170 : 150, Math.floor((R.W - 64 - (a.x1 + 26)) / M.get(t.rest).w));
    R.text(t.rest, { x: a.x1 + 26, y: by, size: rs, fill: GOLD, heavy: 0.012 });
    const s = R.fit([t.L1, t.L2], R.W - 128, sq ? 64 : 60);
    const ly = sq ? 852 : 568;
    R.text(t.L1, { x: 64, y: ly, size: s, fill: WHITE });
    R.text(t.L2, { x: 64, y: ly + s * 1.3, size: s, fill: WHITE });
    if (sq) R.pillRow({ x: 64, top: 986, h: 128, size: 84, fill: GOLD, ink: INK });
    else R.pillRow({ x: 64, top: 672, h: 100, size: 66, fill: GOLD, ink: INK });
  },
  /** (묶음) 굵은 금색 테 + 가운데 맞춤 + 흰 명찰 — 3:2 와 정사각 */
  frame(R, t, c) {
    const sq = R.H >= 1100;
    R.bg(c.bg);
    R.raw(`<rect x="26" y="26" width="${R.W - 52}" height="${R.H - 52}" fill="none" stroke="${GOLD}" stroke-width="12"/>`);
    for (const [x, y] of [[52, 52], [R.W - 78, 52], [52, R.H - 78], [R.W - 78, R.H - 78]]) R.raw(`<rect x="${x}" y="${y}" width="26" height="26" fill="${GOLD}"/>`);
    const cx = R.W / 2;
    R.text(t.pre, { x: cx, y: sq ? 250 : 152, size: sq ? 100 : 76, fill: CREAM, anchor: 'middle' });
    R.text(t.kp, { x: cx, y: sq ? 480 : 322, size: sq ? 220 : 172, fill: GOLD, anchor: 'middle', heavy: 0.012 });
    R.raw(`<rect x="${cx - 80}" y="${sq ? 540 : 362}" width="160" height="8" fill="${GOLD}"/>`);
    const s = R.fit([t.L1, t.L2], R.W - 180, sq ? 62 : 58);
    const ly = sq ? 690 : 452;
    R.text(t.L1, { x: cx, y: ly, size: s, fill: WHITE, anchor: 'middle' });
    R.text(t.L2, { x: cx, y: ly + s * 1.3, size: s, fill: WHITE, anchor: 'middle' });
    if (sq) R.pillRow({ x: cx, top: 850, h: 140, size: 88, fill: WHITE, ink: INK, anchor: 'middle', rx: 18 });
    else R.pillRow({ x: cx, top: 572, h: 112, size: 72, fill: WHITE, ink: INK, anchor: 'middle', rx: 16 });
    R.text(t.foot, { x: cx, y: sq ? 1100 : 738, size: sq ? 42 : 38, fill: CREAM, op: 0.85, anchor: 'middle' });
  },
  /** (묶음 · 가로 1200×600) 왼쪽 맞춤 + 오른쪽 위 시계 */
  wideLeft(R, t, c) {
    R.bg(c.bg);
    R.head({ x: 64, y: 158, size: 142, k: 0.56, fill: GOLD, heavy: 0.012 });
    R.clock(1046, 112, 80, { face: c.panel });
    const s = R.fit([t.L1, t.L2], R.W - 128, 54);
    R.text(t.L1, { x: 64, y: 256, size: s, fill: WHITE });
    R.text(t.L2, { x: 64, y: 256 + s * 1.3, size: s, fill: WHITE });
    R.pillRow({ x: 64, top: 366, h: 100, size: 66, fill: GOLD, ink: INK });
    R.text(t.foot, { x: 64, y: 536, size: 38, fill: CREAM, op: 0.85 });
  },
  /** (묶음 · 가로 1200×600) 금색 테 + 가운데 맞춤 */
  wideFrame(R, t, c) {
    R.bg(c.bg);
    R.raw(`<rect x="22" y="22" width="${R.W - 44}" height="${R.H - 44}" fill="none" stroke="${GOLD}" stroke-width="10"/>`);
    const cx = R.W / 2;
    R.head({ x: cx, y: 152, size: 126, fill: GOLD, anchor: 'middle', heavy: 0.012 });
    const s = R.fit([t.L1, t.L2], R.W - 180, 52);
    R.text(t.L1, { x: cx, y: 246, size: s, fill: WHITE, anchor: 'middle' });
    R.text(t.L2, { x: cx, y: 246 + s * 1.3, size: s, fill: WHITE, anchor: 'middle' });
    R.pillRow({ x: cx, top: 352, h: 98, size: 64, fill: WHITE, ink: INK, anchor: 'middle', rx: 14 });
    R.text(t.foot, { x: cx, y: 528, size: 38, fill: CREAM, op: 0.85, anchor: 'middle' });
  },
};

/** 하위 도메인용 묶음 — 사이트마다 다른 짜임(색만 바꾼 판 0) · 이름표 둘(그 쪽의 가게 이름에 맞춰 고름) */
const KIT = [
  { site: 'aa', hue: 205, sizes: [[1200, 800, 'sidePanel']] },
  { site: 'dd', hue: 25, sizes: [[1200, 800, 'circleRight']] },
  { site: 'ee', hue: 20, sizes: [[1200, 800, 'mirrorCream']] },
  { site: 'ff', hue: 150, sizes: [[1200, 1200, 'bigNumber'], [1200, 800, 'bigNumber'], [1200, 600, 'wideLeft']] },
  { site: 'gg', hue: 345, sizes: [[1200, 1200, 'frame'], [1200, 800, 'frame'], [1200, 600, 'wideFrame']] },
  { site: 'hh', hue: 285, sizes: [[1200, 800, 'bottomBand']] },
  { site: 'z', hue: 185, sizes: [[1200, 800, 'bigClockLeft']] },
  { site: 'a', hue: 315, labels: ['yeonsan'], sizes: [[1200, 800, 'nameTag']] },
  { site: 'b', hue: 255, labels: ['yeonsan'], sizes: [[1200, 800, 'diagonal']] },
  { site: 'c', hue: 115, labels: ['yeonsan'], sizes: [[1200, 800, 'highlighter']] },
  { site: 'e', hue: 62, labels: ['yeonsan'], sizes: [[1200, 800, 'bubble']] },
];
const KIT_LABELS = [['mul', AD.shop], ['yeonsan', AD.event.shopLabel]];

/* ───────── 내보내기 ───────── */
const emit = async (svg, base) => {
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  await sharp(png).jpeg({ quality: 88, chromaSubsampling: '4:4:4', mozjpeg: true }).toFile(`${base}.jpg`);
  await sharp(png).webp({ quality: 84, smartSubsample: true, effort: 6 }).toFile(`${base}-w1200.webp`);
  await sharp(png).resize({ width: 600 }).webp({ quality: 82, smartSubsample: true, effort: 6 }).toFile(`${base}-w600.webp`);
  return png;
};
const kb = (f) => Math.round(fs.statSync(f).size / 1024);

const jobsOfTable = () => Object.entries(EVENT_BANNER).map(([route, b]) => ({ route, family: b.file, base: path.join(OUT_DIR, b.file), W: EVENT_BANNER_W, H: EVENT_BANNER_H, layout: b.layout, hue: b.hue, shop: b.shop || AD.event.shopLabel }));
const jobsOfKit = (dir) => KIT.flatMap((k) => KIT_LABELS.filter(([lab]) => !k.labels || k.labels.includes(lab)).flatMap(([lab, shop]) => k.sizes.map(([W, H, layout]) => ({ route: `${k.site} ${lab} ${W}x${H}`, family: k.site, base: path.join(dir, k.site, `baekma-before-10pm-${k.site}-${lab}-${W}x${H}`), W, H, layout, hue: k.hue, shop }))));

const draw = async (jobs) => {
  await wakeFont();
  const all = [];
  for (const j of jobs) { const t = textsOf(j.shop); all.push(...Object.values(t)); }
  all.push('0000000000', '가가가가가가가가가가');
  await measure(all);
  const sig = M.get('0000000000').w / M.get('가가가가가가가가가가').w;
  if (Math.abs(sig - FONT_SIG) > 0.006) { console.error(`❌ 글꼴이 저장소 글꼴이 아닙니다 — 숫자/한글 폭 비율 ${sig.toFixed(4)}(기대 ${FONT_SIG})`); process.exit(1); }
  let fail = 0;
  const pngs = [];
  for (const j of jobs) {
    if (!LAYOUTS[j.layout]) { console.error(`❌ 짜임 없음: ${j.layout}`); fail++; continue; }
    const { svg, problems, minText } = render(j.W, j.H, j.layout, textsOf(j.shop), pal(j.hue));
    if (problems.length) { fail++; console.error(`❌ ${j.route} (${j.layout})\n   - ${problems.join('\n   - ')}`); continue; }
    fs.mkdirSync(path.dirname(j.base), { recursive: true });
    const png = await emit(svg, j.base);
    pngs.push({ j, png });
    console.log(`✓ ${path.basename(j.base)} · ${j.W}×${j.H} · ${j.layout} · 가장 작은 글자 ${n(minText)}px · jpg ${kb(`${j.base}.jpg`)}KB · webp ${kb(`${j.base}-w1200.webp`)}KB / ${kb(`${j.base}-w600.webp`)}KB`);
  }
  return { fail, pngs };
};

/** 서로 다른 그림인지 — 행사 그림끼리, 그리고 같은 광고주의 쪽 카드와 */
const hashCheck = async (files, others = [], fam = null) => {
  const hs = [];
  for (const f of files) hs.push({ f, h: await dhash(f) });
  const os = [];
  for (const f of others) os.push({ f, h: await dhash(f) });
  let min = 64, bad = 0, pairs = 0, near = '';
  const seen = (d, a, b) => { pairs++; if (d < min) { min = d; near = `${path.basename(a, '.jpg')} ↔ ${path.basename(b, '.jpg')}`; } };
  for (let i = 0; i < hs.length; i++) {
    for (let j = i + 1; j < hs.length; j++) { if (fam && fam.get(hs[i].f) !== undefined && fam.get(hs[i].f) === fam.get(hs[j].f)) continue; const d = hamming(hs[i].h, hs[j].h); seen(d, hs[i].f, hs[j].f); if (d <= MIN_HASH_GAP) { bad++; console.error(`❌ 비슷한 그림(거리 ${d}): ${path.basename(hs[i].f)} ↔ ${path.basename(hs[j].f)}`); } }
    for (const o of os) { const d = hamming(hs[i].h, o.h); seen(d, hs[i].f, o.f); if (d <= MIN_HASH_GAP) { bad++; console.error(`❌ 쪽 카드와 비슷한 그림(거리 ${d}): ${path.basename(hs[i].f)} ↔ ${path.basename(o.f)}`); } }
  }
  return { min, bad, pairs, near };
};

const check = async () => {
  let fail = 0, n0 = 0;
  const pages = new Set((AD.pages || []).map((p) => p));
  const files = [];
  for (const [route, b] of Object.entries(EVENT_BANNER)) {
    n0++;
    if (!pages.has(route)) { fail++; console.error(`❌ 명단 pages 에 없는 쪽: ${route}`); }
    if (!LAYOUTS[b.layout]) { fail++; console.error(`❌ 짜임 없음: ${b.layout}`); }
    for (const [suf, w, h] of [['.jpg', EVENT_BANNER_W, EVENT_BANNER_H], ['-w1200.webp', EVENT_BANNER_W, EVENT_BANNER_H], ['-w600.webp', EVENT_BANNER_W / 2, EVENT_BANNER_H / 2]]) {
      n0++;
      const f = path.join(OUT_DIR, b.file + suf);
      if (!fs.existsSync(f)) { fail++; console.error(`❌ 파일 없음: ${path.relative(ROOT, f)}`); continue; }
      const md = await sharp(f).metadata();
      if (md.width !== w || md.height !== h) { fail++; console.error(`❌ 크기 다름: ${path.relative(ROOT, f)} ${md.width}×${md.height}(기대 ${w}×${h})`); }
    }
    const jpg = path.join(OUT_DIR, `${b.file}.jpg`);
    if (fs.existsSync(jpg)) files.push(jpg);
  }
  const layouts = Object.values(EVENT_BANNER).map((b) => b.layout);
  n0++;
  if (new Set(layouts).size !== layouts.length) { fail++; console.error('❌ 같은 짜임을 두 쪽이 씀'); }
  n0++;
  const svgs = fs.existsSync(OUT_DIR) ? fs.readdirSync(OUT_DIR).filter((f) => /\.svg$/i.test(f)) : [];
  if (svgs.length) { fail++; console.error(`❌ public/event 에 svg 파일: ${svgs.join(', ')}`); }
  const cards = fs.existsSync(OG_DIR) ? fs.readdirSync(OG_DIR).filter((f) => /baekma/.test(f) && /\.jpg$/.test(f)).map((f) => path.join(OG_DIR, f)) : [];
  const hc = await hashCheck(files, cards);
  n0 += hc.pairs; fail += hc.bad;
  console.log(`행사 그림 검사 — 쪽 ${Object.keys(EVENT_BANNER).length} · 검사 ${n0}건 · 실패 ${fail}건 · 가장 가까운 그림 거리 ${hc.min}(${MIN_HASH_GAP} 넘어야 함 · ${hc.near}) · 견준 쪽 카드 ${cards.length}장`);
  return fail;
};

const sheet = async (files, out) => {
  const CW = 400, GAP = 8, COLS = 3;
  const cells = [];
  for (const f of files) cells.push(await sharp(f).resize({ width: CW }).png().toBuffer({ resolveWithObject: true }));
  const rows = [];
  for (let i = 0; i < cells.length; i += COLS) rows.push(cells.slice(i, i + COLS));
  const H = rows.reduce((a, r) => a + Math.max(...r.map((x) => x.info.height)) + GAP, GAP);
  const comp = [];
  let y = GAP;
  for (const r of rows) { r.forEach((x, i) => comp.push({ input: x.data, left: GAP + i * (CW + GAP), top: y })); y += Math.max(...r.map((x) => x.info.height)) + GAP; }
  await sharp({ create: { width: GAP + COLS * (CW + GAP), height: H, channels: 3, background: '#808080' } }).composite(comp).jpeg({ quality: 82 }).toFile(out);
};

if (/\/scripts\/generate-event-banner\.mjs$/.test(String(process.argv[1] || '').replace(/\\/g, '/'))) {
  const args = process.argv.slice(2);
  const opt = (k) => { const a = args.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };
  if (args.includes('--check')) {
    const fail = await check();
    process.exit(fail ? 1 : 0);
  }
  const kitDir = opt('kit');
  const jobs = kitDir ? jobsOfKit(path.resolve(kitDir)) : jobsOfTable();
  const { fail, pngs } = await draw(jobs);
  const files = pngs.map((p) => `${p.j.base}.jpg`);
  let bad = 0;
  if (files.length > 1) {
    const others = kitDir ? Object.values(EVENT_BANNER).map((b) => path.join(OUT_DIR, `${b.file}.jpg`)).filter((f) => fs.existsSync(f)) : [];
    const hc = await hashCheck(files, others, new Map(pngs.map((p) => [`${p.j.base}.jpg`, p.j.family])));
    bad = hc.bad;
    console.log(`서로 다른 그림 검사 — ${hc.pairs}쌍 · 가장 가까운 거리 ${hc.min}(${MIN_HASH_GAP} 넘어야 함 · ${hc.near}) · 비슷한 쌍 ${hc.bad}`);
  }
  const sh = opt('sheet');
  if (sh && files.length) { await sheet(files, path.resolve(sh)); console.log(`모아 붙인 한 장: ${path.resolve(sh)}`); }
  console.log(`그림 ${pngs.length}/${jobs.length}장 · 실패 ${fail + bad}건`);
  process.exit(fail + bad ? 1 : 0);
}
