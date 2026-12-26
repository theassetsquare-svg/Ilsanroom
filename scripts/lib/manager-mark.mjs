/**
 * [놀쿨 · 대표님 2026-12-27 05:54 「예약담당있는것은 예약담당있다고 적어놔」] 프리렌더 글의 「예약담당」 표시 한 자리.
 *  - stampManagers(html): 가게로 가는 링크가 「칸」(목록 줄 · 표 칸 · 이름만 있는 줄)이면 링크 바로 앞에 표시를 넣는다. 프리렌더 writePage 가 모든 쪽에 한 번 부른다
 *    → 목록을 만드는 자리마다 따로 붙이다 빠지는 일이 없다(전에는 여섯 자리만 붙이고 「다음에 볼 곳」 등 나머지는 빠졌다).
 *  - managerSpots(html): 같은 잣대로 칸을 세어 준다(빌드 끝 검사 scripts/manager-label-gate.mjs).
 * 글 속에서 이름을 부르는 링크(문장 가운데)는 칸이 아니다 — 문장을 끊지 않는다.
 */
import { parseHtml, serializeHtml } from '../uniq-variant.mjs';
import { MANAGER_VENUES } from '../../src/data/manager-venues.mjs';
import { venuePath } from '../../src/lib/venue-path.mjs';
import { MANAGER_MARK } from '../../src/lib/venue-order.mjs';

const BY_PATH = new Map(MANAGER_VENUES.map((v) => [venuePath(v.cat, v.slug, v.region), v.slug]));
const VENUE_RE = /^\/(?:clubs|rooms|yojeong)\/[^/]+\/[^/]+\/$|^\/(?:nights|lounges|hoppa)\/[^/]+\/$/;
const LABEL_RE = /예약담당/;
const ROW = new Set(['li', 'tr', 'td', 'th', 'dt', 'h1', 'h2', 'h3', 'h4', 'h5']);
const PARA = new Set(['p', 'dd', 'div', 'blockquote', 'figcaption', 'section', 'nav', 'article', 'main']);
const SHORT = 12; // 링크 말고 남는 글자가 이보다 길면 문장으로 본다

const isEl = (n) => n && n.text === undefined;
const textOf = (n) => (n.text !== undefined ? (n.text.startsWith('<!--') ? '' : n.text) : (n.tag === 'script' || n.tag === 'style' ? '' : n.children.map(textOf).join('')));
const flat = (s) => s.replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ').trim();
const pathOf = (a) => {
  const h = (a.attrs.match(/\bhref="([^"]*)"/) || [])[1];
  if (!h) return null;
  let p = h.replace(/&amp;/g, '&').replace(/^https:\/\/(?:www\.)?nolcool\.com/, '').replace(/[?#].*$/, '');
  if (!p.startsWith('/')) return null;
  try { p = decodeURIComponent(p); } catch { /* 풀 수 없는 글자는 그대로 */ }
  return p.endsWith('/') ? p : `${p}/`;
};

/** 나무를 훑어 가게 링크마다 { a, parent, slug, managed, spot, labeled } 를 돌려준다 */
function walkSpots(root) {
  const out = [];
  const go = (n, chain) => {
    if (!isEl(n)) return;
    if (/\bnc-ad-card\b|\bnc-actions\b|\bssr-adlabel\b/.test(n.attrs || '')) return; // 담당 카드 자신(표시가 카드 안에 이미 있다) · 단추 줄
    if (/aria-label="(카테고리|사이트맵|현재 위치)"/.test(n.attrs || '')) return;
    if (n.tag === 'a') {
      const p = pathOf(n);
      if (!p || !(BY_PATH.has(p) || VENUE_RE.test(p))) return;
      const label = flat(textOf(n));
      if (!label) return; // 그림만 있는 링크
      const block = [...chain].reverse().find((x) => ROW.has(x.tag) || PARA.has(x.tag)) || chain[chain.length - 1];
      const full = flat(textOf(block)); const at = full.indexOf(label);
      const isModule = /\bdata-nc-module=/.test(block.attrs || '');
      const before = at > 0 ? at : 0;
      const spot = isModule || (ROW.has(block.tag) ? before <= SHORT + 6 : full.length - label.length <= SHORT + (LABEL_RE.test(full) ? 5 : 0));
      // 표시가 이 링크의 것인가 — 바로 앞 형제 · 링크 안 · 이 칸에 가게 링크가 하나뿐이면 칸 안 어디든
      const parent = chain[chain.length - 1]; const sib = parent.children; const i = sib.indexOf(n);
      const prev = sib.slice(0, i).reverse().find((x) => isEl(x) || flat(textOf(x)));
      const venuesInBlock = countVenueLinks(block);
      const labeled = LABEL_RE.test(label) || (prev && isEl(prev) && LABEL_RE.test(textOf(prev))) || (venuesInBlock === 1 && LABEL_RE.test(full));
      out.push({ a: n, parent, slug: BY_PATH.get(p) || p, managed: BY_PATH.has(p), spot, labeled: !!labeled, marked: !!(prev && isEl(prev) && /\bnc-ad-mark\b/.test(prev.attrs || '')), text: full.slice(0, 80) });
      return;
    }
    n.children.forEach((c) => go(c, [...chain, n]));
  };
  go(root, []);
  return out;
}
function countVenueLinks(block) {
  const s = new Set();
  const go = (n) => { if (!isEl(n)) return; if (n.tag === 'a') { const p = pathOf(n); if (p && (BY_PATH.has(p) || VENUE_RE.test(p))) s.add(p); return; } n.children.forEach(go); };
  go(block); return s.size;
}

const MARK_NODE = () => parseHtml(MANAGER_MARK).children[0];

export function stampManagers(html) {
  if (!html || !html.includes('<a ')) return html;
  const root = parseHtml(html); let n = 0;
  for (const s of walkSpots(root)) {
    if (!s.managed || !s.spot || s.labeled) continue;
    const i = s.parent.children.indexOf(s.a);
    s.parent.children.splice(i, 0, MARK_NODE(), { text: ' ' }); n++;
  }
  return n ? serializeHtml(root) : html;
}

export function managerSpots(html) {
  return walkSpots(parseHtml(html)).map(({ slug, managed, spot, labeled, marked, text }) => ({ slug, managed, spot, labeled, marked, text }));
}
/** 해시(lastmod)에서 표시를 뺀다 — 표시 하나 붙은 것을 「글이 바뀐 날」로 적지 않는다 */
export const stripManagerMarks = (html) => String(html || '').split(`${MANAGER_MARK} `).join('').split(MANAGER_MARK).join('');
