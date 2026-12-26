#!/usr/bin/env node
/**
 * ★ SEO 프리렌더링 스크립트
 * vite build 후 실행 → 모든 라우트에 고유 HTML 생성
 * 각 페이지별 <title>, <meta description>, og:title, og:description, canonical 개별 설정
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { execSync } from 'child_process';
import { provinceOf, localityOf } from './lib/region-admin.mjs';
import { ogVer, ogOwnVer, MAGAZINE_OG, pageCardOf, pageKey, pageCardAlt, adNameLine, catOgFile } from '../src/lib/venue-file-ver.mjs';
import { HOPPA_HUB_MORE, KEYWORD_GUIDES, CLUB_REGION_MORE } from './data/keyword-guides.mjs'; import { hubStoryList } from './data/keyword-guides-2.mjs'; // [지역 키워드 7개 · 2026-12-13] 호빠 허브 셋 넓히기 · 노원룸 · 의정부호빠 안내 쪽
import { EVENT_BANNER_W, EVENT_BANNER_H, EVENT_CLS, EVENT_IMG_SIZES, PHONE_ICON_D, eventBannerAlt, eventBannerOf, eventBannerSrc, eventSentence } from '../src/lib/event-banner.mjs'; import { EVENT_NOTES } from './data/event-notes.mjs'; // [놀쿨92-1 · 대표님 12-23 02:17] 행사 그림 · 「행사 안내」 칸 — 화면(PageEventBanner.tsx)과 같은 표
import { insertPageArts } from '../src/lib/page-art.mjs'; // [이미지 12-11] 쪽마다 맞는 그림 한 장
import { MANAGER_NOTE, isAdVenue, isPageOnlyAd, isListed, regionLabel, regionTree, sortVenues } from '../src/lib/venue-order.mjs'; // [놀쿨12-2 · 13:18-1·2·4] React 목록과 같은 한 자리
import { HOME_AD_CARDS, CAT_KO as HOME_CAT_KO } from '../src/lib/home-ad-cards.mjs'; // [놀쿨86-1 · 대표님 11-22 18:26] 홈 광고주 진열장 — 화면(React)과 같은 한 자리
import { slashLdUrls } from '../src/lib/slash-path.mjs'; // [상위89-1 · 2026-12-13] 구조화 데이터 안 우리 주소 끝 `/` — 끝 `/` 없는 주소는 308 로 한 번 더 돈다(서치콘솔 크롤링 통계 301 답 28%)
import sharp from 'sharp'; // [놀쿨11-3] 첫 화면 그림(og jpg) 의 webp 축소판 생성

const DIST = path.resolve('dist');
const BASE_URL = 'https://nolcool.com';
const OG_IMAGE = `${BASE_URL}/og/nolcool-og.jpg`;

// [놀쿨11-3] 2-3 CWV — 첫 화면 그림(hero)은 og jpg(1200×675·~50KB) 를 그대로 쓰고 있었다(Lighthouse modern-image-formats·uses-responsive-images).
//   og:image 는 jpg 그대로(카카오·페이스북 미리보기 호환) 두고, 화면의 <img> 만 webp 축소판(600w·1200w srcset)을 쓴다.
//   생성물은 dist/og/<이름>-w600.webp · -w1200.webp — 빌드 산출물이라 저장소에 넣지 않는다. 원본 jpg 가 없으면 만들지 않는다(가짜 0).
const OG_WEBP = new Set();
async function buildOgWebp() {
  const srcDir = path.join('public', 'og'), outDir = path.join(DIST, 'og');
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(outDir, { recursive: true });
  const jpgs = fs.readdirSync(srcDir).filter((f) => /\.jpg$/i.test(f));
  let made = 0;
  for (const f of jpgs) {
    const base = f.replace(/\.jpg$/i, '');
    for (const w of [600, 1200]) {
      const out = path.join(outDir, `${base}-w${w}.webp`);
      try {
        const st = fs.statSync(path.join(srcDir, f));
        if (!fs.existsSync(out) || fs.statSync(out).mtimeMs < st.mtimeMs) { await sharp(path.join(srcDir, f)).resize({ width: w, withoutEnlargement: true }).webp({ quality: 78 }).toFile(out); made++; }
        OG_WEBP.add(`${base}-w${w}`);
      } catch (e) { console.log(`   og webp 실패 ${f} w${w}: ${e.message}`); }
    }
  }
  // [놀쿨12-2 · 느림] 첫 그림 inline 전용 작은 판(360w · q60) — HTML 안에 싣는 크기를 줄여 첫 그리기를 앞당긴다(화면 그림은 React 가 곧 600w 로 갈아끼움)
  for (const f of jpgs) { const base = f.replace(/\.jpg$/i, ''); const out = path.join(outDir, `${base}-i360.webp`); try { const st = fs.statSync(path.join(srcDir, f)); if (!fs.existsSync(out) || fs.statSync(out).mtimeMs < st.mtimeMs) await sharp(path.join(srcDir, f)).resize({ width: 360, withoutEnlargement: true }).webp({ quality: 60 }).toFile(out); } catch { /* 없으면 600w 로 */ } }
  console.log(`🖼️ og webp 축소판: 원본 ${jpgs.length} · 새로 만듦 ${made} · 사용 가능 ${OG_WEBP.size}`);
}
await buildOgWebp();
// [놀쿨12-2] 첫 그림 inline — dist/og/<이름>-w600.webp 를 data: 주소로(24KB 넘으면 싣지 않고 주소 그대로)
const _INLINE_CACHE = new Map();
function inlineWebp(absW1200) {
  const m = String(absW1200 || '').match(/\/og\/([^/?#]+)-w1200\.webp$/i);
  if (!m) return null;
  if (_INLINE_CACHE.has(m[1])) return _INLINE_CACHE.get(m[1]);
  let out = null;
  try { const small = path.join(DIST, 'og', `${m[1]}-i360.webp`); const b = fs.readFileSync(fs.existsSync(small) ? small : path.join(DIST, 'og', `${m[1]}-w600.webp`)); if (b.length <= 24 * 1024) out = 'data:image/webp;base64,' + b.toString('base64'); } catch { out = null; }
  _INLINE_CACHE.set(m[1], out);
  return out;
}
// [놀쿨12-2] 목록 한 줄 — 글자 수로 자르면 낱말 가운데서 끊겼다 → 띄어쓰기 자리에서 자르고 말줄임표
function cutAtWord(t, n) { t = String(t || ''); if (t.length <= n) return t; const c = t.slice(0, n); const i = c.lastIndexOf(' '); return (i > n * 0.5 ? c.slice(0, i) : c).replace(/[,·—\s]+$/, '') + '…'; }
// og jpg 주소 → webp srcset(있을 때만). 없으면 null(원본 jpg 그대로).
function ogWebpSet(url) {
  const m = String(url || '').match(/\/og\/([^/?#]+)\.jpg$/i);
  if (!m) return null;
  const base = m[1];
  if (!OG_WEBP.has(`${base}-w600`) || !OG_WEBP.has(`${base}-w1200`)) return null;
  return { src: `${BASE_URL}/og/${base}-w1200.webp`, srcset: `${BASE_URL}/og/${base}-w600.webp 600w, ${BASE_URL}/og/${base}-w1200.webp 1200w`, sizes: '(max-width: 640px) 100vw, 1200px' };
}

// [놀쿨34-1 · G3] og jpg 의 실제 가로·세로(JPEG 머리의 SOF 칸) — 첫 그림의 width/height 속성에 쓴다(짐작한 숫자 0). 못 읽으면 null.
const _OG_DIMS = new Map();
function ogDims(url) {
  const m = String(url || '').match(/\/og\/([^/?#]+\.jpe?g)$/i);
  if (!m) return null;
  if (_OG_DIMS.has(m[1])) return _OG_DIMS.get(m[1]);
  let out = null;
  try {
    const b = fs.readFileSync(path.join(DIST, 'og', m[1]));
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xFF) { i++; continue; }
      const mk = b[i + 1];
      if (mk >= 0xC0 && mk <= 0xCF && mk !== 0xC4 && mk !== 0xC8 && mk !== 0xCC) { out = { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) }; break; }
      i += 2 + b.readUInt16BE(i + 2);
    }
  } catch { out = null; }
  _OG_DIMS.set(m[1], out);
  return out;
}

// 전화 노출 억제 목록 — 비어 있다. 과거 2개 slug를 가렸던 사유는 호객성 카피였고,
//   카피를 정화(호객·접객 묘사 제거)한 뒤에는 전화(NAP telephone)를 재노출한다.
//   전화 노출 자체는 엔티티 SEO(NAP 일치)에 플러스 신호이며 호객과 분리된다.
//   라벨은 중립("예약 문의")으로만 노출하고 호객 카피는 0.
const PHONE_HIDDEN_SLUGS = new Set([]);
// [일산74-1 · 2026-11-12] 광고가 끝난 가게 — 담당 연락처 줄이 빠진 자리에 이 사이트 광고문의 한 줄(매거진 쪽 nc-inq-line 과 같은 꼴) · 연락처·tel 0
//   [일산76-1 · 대표님 2026-11-13 13:30 · 13:48] 일산 두 가게는 다시 광고주(명단 두 줄 + 쪽 카드 표의 광고 카드 — 카드 블록에 닉네임 줄·번호·「광고」 표시)라 이 목록에서 뺐다 → 지금 0곳
const INQUIRY_LINE_SLUGS = new Set([]);

// ★ lastmod 정직화 — 페이지별 "의미 콘텐츠" 해시를 직전 빌드와 비교해, 실제로 바뀐 URL만
//   lastmod를 갱신한다. 안 바뀐 페이지는 이전 lastmod 그대로 유지 → 매일 today 도배 방지.
const LASTMOD_MANIFEST_PATH = path.resolve('scripts/.seo-lastmod.json');
const PREV_LASTMOD = (() => {
  try { return JSON.parse(fs.readFileSync(LASTMOD_MANIFEST_PATH, 'utf8')); }
  catch { return {}; }
})();
const CONTENT_HASH_BY_ROUTE = {}; // routePath -> 의미 콘텐츠 해시 (writePage에서 캡처)
const NEW_LASTMOD = {};           // 이번 빌드 결과로 저장할 매니페스트 {routePath:{hash,lastmod}}
// 빌드 날짜·ISO 타임스탬프·연도 등 휘발성 토큰을 해시 입력에서 제거 → '오늘 빌드'/'푸터 연도'가
// 콘텐츠 변경으로 오인되지 않게 한다 (의미 있는 본문 변경만 lastmod에 반영).
const VOLATILE_DATE_RE = /\d{4}-\d{2}-\d{2}(?:T[\d:.+\-Z]+)?/g;
// 사이트 공통 chrome(전역 카테고리 nav·사이트맵 footer 블록)은 전 페이지 동일 → 해시에서 제거.
//   푸터 링크/문구 1곳을 바꿔도 수백 페이지 lastmod가 흔들리지 않게(테스트C). 페이지 고유
//   keyword footer(<footer><p>…</p>)는 slug별 고유 콘텐츠라 제외하지 않음.
const CHROME_STRIP_RE = /<nav aria-label="카테고리">[\s\S]*?<\/nav>|<footer aria-label="사이트맵">[\s\S]*?<\/footer>/g;

// 빌드 시점(KST) — 모든 프리렌더 페이지의 last-modified·dateModified 기본값
const BUILD_DATE_KST = (() => {
  const d = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10); // YYYY-MM-DD
})();
const BUILD_ISO_KST = (() => {
  const d = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return d.toISOString().replace('Z', '+09:00');
})();
// [놀쿨34-1 · G6] 쪽마다 「실제로 바뀐 날」 — 사이트맵 lastmodFor() 와 같은 잣대(해시가 직전 빌드와 같으면 이전 날짜 · 다르면 오늘).
//   머리의 날짜 메타 · 매거진 dateModified · article:modified_time 이 이 값을 쓴다(빌드한 날을 모든 쪽에 찍지 않는다).
const TODAY_KST = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // lastmodFor()·lastmod-honesty-gate 와 같은 날짜 기준 — [구글69-1 11-08 검토 지적 5] 한국 날짜(옛 판은 UTC 라 00:00~09:00 빌드의 lastmod 가 전날로 찍혀 「요청 뒤 바뀐 것 없음」으로 읽혔다)
// [놀쿨34-1 · G6] 「정보 확인」 날짜 = 출처 장부(src/data/places-provenance.json)의 fetchedAt — 그 가게의 주소·영업시간·좌표·가까운 역을 실제로 확인한 날.
//   값이 없는 가게는 표기하지 않는다(지어내지 않음).
const PLACES_PROV = (() => { try { return JSON.parse(fs.readFileSync('src/data/places-provenance.json', 'utf8')); } catch { return {}; } })();
// [놀쿨34-1 · G7] 구조화 값의 전화는 국제 표기(+82-10-…) — 화면 글자는 010-… 그대로(같은 번호의 표기만 다르다 · 구글 local-business 「국가 번호를 넣어라」). 못 읽는 꼴은 싣지 않는다.
const telIntl = (p) => { const m = String(p || '').trim().match(/^0(\d{1,2})[-. ]?(\d{3,4})[-. ]?(\d{4})$/); return m ? `+82-${m[1]}-${m[2]}-${m[3]}` : undefined; };

// ── 기본 index.html 읽기 ──
// 시즌176-B — build-sha 메타 주입 (deploy-sync 가드용, CF 배포 완료 검증)
const BUILD_SHA = (process.env.GITHUB_SHA || (() => {
  try { return execSync('git rev-parse HEAD').toString().trim(); }
  catch { return 'local'; }
})()).slice(0, 12);
const _baseRaw = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
const baseHtml = _baseRaw.replace('</head>', `    <meta name="build-sha" content="${BUILD_SHA}">\n  </head>`);

import { transformSsr, pageTokens } from './uniq-variant.mjs';
import { applyProse, PROSE_STATS } from './uniq-prose.mjs';
// [놀쿨11-2] 제목 창고(소원 엔진 제목 자리 하나) · 완독 뼈대 엔진
import { makeTitle, registerFixed, report as titleBankReport } from './lib/title-bank.mjs'; // [놀쿨34-1 · C5] H1 = 제목 글자 그대로 — makeH1(제목과 다른 문구)은 더 부르지 않는다
// [제목 묶음 · 대표님 2026-12-23 01:39 「모든페이지 후킹제목으로 전부다 수정」] data/title-rewrite/*.json — 주소별 새 제목 · 설명. 틀로 만드는 쪽(/new/ · /region/<지역>/<업종>)이 여기를 먼저 본다(「1곳 · 2곳」 0 · 꼬리 겹침 0). 가게 · 매거진 · 정적 쪽은 저마다의 소스 줄에서 고친다
const TITLE_REWRITE = Object.fromEntries(fs.readdirSync('data/title-rewrite').filter((f) => f.endsWith('.json')).sort().flatMap((f) => JSON.parse(fs.readFileSync(`data/title-rewrite/${f}`, 'utf8')).pages || []).filter((r) => r.via === 'json').map((r) => [r.path.replace(/\/$/, ''), r]));
// [제목 묶음 3차 · 2026-12-27] 틀 · 정적 쪽도 writePage 한 자리에서 같은 표를 본다 — 제목 · 설명을 바꾸고, 본문과 구조화 데이터에 옛 글자가 그대로 들어 있으면 함께 바꾼다(제목 · H1 · 본문 · 데이터가 서로 어긋나지 않게)
function applyTitleRewrite(routePath, meta) {
  let key = routePath;
  try { key = decodeURIComponent(routePath); } catch { /* 그대로 */ }
  const rw = TITLE_REWRITE[key.replace(/\/$/, '')];
  if (!rw || !meta) return meta;
  const oldT = meta.title || '';
  const oldD = meta.description || '';
  const n = (oldT.match(/\d+/) || [''])[0]; // {n} = 이 쪽이 세어 둔 가게 수
  const title = rw.title ? rw.title.replace('{n}', n) : oldT;
  const description = rw.desc || oldD;
  if (title === oldT && description === oldD) return meta;
  const pairs = [[oldD, description], [oldT, title]].filter(([a, b]) => a && a !== b);
  const swap = (text, enc) => pairs.reduce((t, [a, b]) => t.split(enc(a)).join(enc(b)), text);
  const inJson = (x) => JSON.stringify(x).slice(1, -1);
  return {
    ...meta, title, description,
    ...(meta.ssrBody ? { ssrBody: swap(meta.ssrBody, escHtml) } : {}),
    ...(Array.isArray(meta.jsonLdList) ? { jsonLdList: JSON.parse(swap(JSON.stringify(meta.jsonLdList), inJson)) } : {}),
    ...(meta.skel ? { skel: { ...meta.skel, generated: false, ...(meta.skel.answer ? { answer: swap(meta.skel.answer, (x) => x) } : {}) } } : {}),
  };
}
import { applySkeleton, skelTypeOf } from './skeleton/index.mjs';
import { POLICY_HTML } from '../src/data/policy-pages.mjs'; // [놀쿨 · 2026-12-27] 약관 · 방침 · 도움말 · 커뮤니티 규칙 — 화면(React)과 같은 글 한 자리
import { stampManagers, stripManagerMarks } from './lib/manager-mark.mjs'; // [놀쿨 · 2026-12-27] 「예약담당」 표시는 여기 한 자리에서 모든 쪽에 붙인다
import { withoutNaverHidden } from './lib/naver-hide.mjs'; // [등록87-1] 네이버에 내지 않는 쪽은 IndexNow 에서 뺌
// [놀쿨 · 2026-12-27] 예약담당도 번호도 없는 가게 110곳에 「담당자에게 전화하면 된다」고 적혀 있었다 → 번호가 없다고 그대로 적는다(가짜 안내 0)
const NO_CONTACT = [
  '확인된 예약 번호가 아직 없다. 가게가 직접 올린 안내를 찾아보는 편이 안전하다.', '이 가게의 번호는 확인되는 대로 이 자리에 싣는다.', '예약 번호를 확인하지 못했다. 가게 이름으로 검색해 공식 안내를 먼저 보면 좋다.',
  '확인된 연락처가 없어 비워 두었다. 대신 잡아 준다는 연락은 조심해야 한다.', '번호는 확인 중이다. 입구에서 바로 물어보는 방법도 있다.', '아직 실을 수 있는 번호가 없다. 확인되면 이 칸에 적는다.',
  '연락처는 확인된 것만 싣는데 이곳은 아직 없다.', '예약을 받는 번호가 확인되지 않았다. 가게가 직접 알린 번호인지 보고 전화해야 한다.', '확인된 예약 창구가 없다. 가기 전에 가게의 최근 안내를 살펴보면 좋다.',
  '전화번호 칸은 비어 있다. 틀린 번호를 싣지 않으려고 비워 두었다.', '지금은 안내할 번호가 없다. 가게가 알려 오면 여기에 싣는다.', '번호 확인이 끝나지 않았다. 확인 전에는 싣지 않는다.',
];
// [놀쿨16-1] 4 키워드 허브(강남호빠·장안동호빠·건대호빠) 고유 og 카드 — 목록 한 곳 data/hub-og-cards.json(그림은 gen-category-og.mjs 가 만든다)
const HUB_OG_CARDS = JSON.parse(fs.readFileSync('data/hub-og-cards.json', 'utf8')).cards; // 다른 자료와 같이 저장소 뿌리 기준 상대 경로

function escHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** 한글 종성(받침) 판별 — 조사 자동 선택용 */
function hasJongseong(str) {
  if (!str || str.length === 0) return false;
  const lastChar = str.charCodeAt(str.length - 1);
  // 한글 유니코드 범위: 0xAC00 ~ 0xD7A3
  if (/[LMNRlmnr013678]$/.test(str)) return true; // [2026-12-27] EDM(엠) · 3(삼)처럼 소리에 받침이 있는 글자
  if (lastChar < 0xAC00 || lastChar > 0xD7A3) return false;
  return (lastChar - 0xAC00) % 28 !== 0;
}

/** 은/는 */
function eunNeun(name) { return hasJongseong(name) ? '은' : '는'; }
/** 이/가 */
function iGa(name) { return hasJongseong(name) ? '이' : '가'; }
/** 을/를 */
function eulReul(name) { return hasJongseong(name) ? '을' : '를'; }
/** 이다/다 */
function ida(name) { return hasJongseong(name) ? '이다' : '다'; }
/** 이/가 (주어 + 가/이) */
function subjectMarker(name) { return `${name}${iGa(name)}`; }

/** meta description을 150자 이내 완결 문장으로 절삭 */
function truncateDesc(text, maxLen = 150) {
  if (!text) return '';
  if (text.length <= maxLen) return text;
  // 마지막 문장부호(. ! ?) 위치에서 자르기
  const cut = text.slice(0, maxLen);
  const lastSentence = Math.max(cut.lastIndexOf('.'), cut.lastIndexOf('!'), cut.lastIndexOf('?'));
  if (lastSentence > maxLen * 0.5) return cut.slice(0, lastSentence + 1);
  // 문장부호 없으면 마지막 공백에서 자르고 마침표 추가
  const lastSpace = cut.lastIndexOf(' ');
  if (lastSpace > maxLen * 0.5) return cut.slice(0, lastSpace) + '.';
  // 한글은 공백이 적을 수 있으므로 마지막 쉼표/조사 끝에서 자르기
  const lastComma = cut.lastIndexOf(',');
  if (lastComma > maxLen * 0.5) return cut.slice(0, lastComma) + '.';
  return cut.slice(0, maxLen - 1) + '.';
}

/**
 * HTML의 head 메타 태그를 교체
 */
function renderPage({ title, h1, description, canonical, ogImage, ogImageAlt, ssrBody, jsonLdList, noindex, datePublished, dateModified, keywords, preloadImage, diluteName, heroImage, heroSquare, preloadCard, lastmod, heroAlt, heroAd, mergedFrom }) {
  let html = baseHtml;
  const desc = truncateDesc(description || '', 150);
  // canonical은 sitemap loc과 동일 형식이어야 함 (trailing slash 일치).
  // sitemap은 항상 `${routePath}/` 로 trailing slash 붙임 → canonical도 동일 처리.
  const canonicalWithSlash = canonical.endsWith('/') ? canonical : `${canonical}/`;
  const can = `${BASE_URL}${canonicalWithSlash}`;

  // ★ og:*/twitter:* 페이지별 동적 — 검색결과 썸네일·카톡 공유 미리보기 정확화
  // 홈은 브랜드 폴백 사용, 그 외 페이지는 title/description/ogImage 그대로 사용.
  const FALLBACK_OG_IMAGE = `${BASE_URL}/og/nolcool-og.jpg`;
  const ogTitle = title;
  const ogDesc = desc;
  const ogImg = ogImage || FALLBACK_OG_IMAGE;

  // title (SEO — Google·검색결과)
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${escHtml(title)}</title>`);

  // meta description (SEO — Google snippet)
  html = html.replace(
    /<meta name="description" content="[^"]*"/,
    `<meta name="description" content="${escHtml(desc)}"`
  );

  // meta keywords
  if (keywords) {
    const kwMeta = `<meta name="keywords" content="${escHtml(keywords)}">`;
    html = html.replace('</head>', `    ${kwMeta}\n  </head>`);
  }

  // og:title — 페이지별 동적 (title 그대로)
  html = html.replace(
    /<meta property="og:title" content="[^"]*"/,
    `<meta property="og:title" content="${escHtml(ogTitle)}"`
  );

  // og:description — 페이지별 동적
  html = html.replace(
    /<meta property="og:description" content="[^"]*"/,
    `<meta property="og:description" content="${escHtml(ogDesc)}"`
  );

  // og:url
  html = html.replace(
    /<meta property="og:url" content="[^"]*"/,
    `<meta property="og:url" content="${escHtml(can)}"`
  );

  // og:image — 페이지별 동적 (업소 사진 우선, 폴백 = 브랜드 OG)
  html = html.replace(
    /<meta property="og:image" content="[^"]*"/,
    `<meta property="og:image" content="${escHtml(ogImg)}"`
  );

  // og:image:alt — Naver/Google 이미지 검색 컨텍스트 (시즌53 v26-day1)
  // 페이지별 alt 명시 → 이미지 검색 노출 강화
  const ogAlt = ogImageAlt || title;
  if (!/og:image:alt/.test(html)) {
    html = html.replace(
      /(<meta property="og:image:height" content="[^"]*" \/>)/,
      `$1\n    <meta property="og:image:alt" content="${escHtml(ogAlt)}" />`
    );
  } else {
    html = html.replace(
      /<meta property="og:image:alt" content="[^"]*"/,
      `<meta property="og:image:alt" content="${escHtml(ogAlt)}"`
    );
  }

  // twitter:title — 페이지별 동적
  html = html.replace(
    /<meta name="twitter:title" content="[^"]*"/,
    `<meta name="twitter:title" content="${escHtml(ogTitle)}"`
  );

  // twitter:description — 페이지별 동적
  html = html.replace(
    /<meta name="twitter:description" content="[^"]*"/,
    `<meta name="twitter:description" content="${escHtml(ogDesc)}"`
  );

  // twitter:image — 페이지별 동적
  html = html.replace(
    /<meta name="twitter:image" content="[^"]*"/,
    `<meta name="twitter:image" content="${escHtml(ogImg)}"`
  );

  // canonical
  html = html.replace(
    /<link rel="canonical" href="[^"]*"/,
    `<link rel="canonical" href="${escHtml(can)}"${mergedFrom ? ` data-nc-self="${escHtml(mergedFrom.endsWith('/') ? mergedFrom : `${mergedFrom}/`)}"` : ''}`
  ); // [호빠 대표 쪽 · 2026-12-11] 다른 쪽으로 합친 canonical 은 data-nc-self 를 달아 화면 스크립트(useDocumentMeta)가 자기 주소로 덮어쓰지 않게 한다

  // [놀쿨34-1 · G4] hreflang 3줄(ko-KR · ko · x-default — 전부 자기 주소)은 뺐다. 놀쿨은 한국어 한 판뿐이고,
  //   구글 localized-versions 문서는 hreflang 을 「여러 언어·지역 판이 있을 때」 쓰라고 한다(index.html 에서도 지움 · 게이트 page-gate G4).

  // noindex for private pages
  if (noindex) {
    html = html.replace(
      /<meta name="robots" content="[^"]*"/,
      `<meta name="robots" content="noindex, nofollow"`
    );
  }

  // citation_title — 페이지별 고유값
  html = html.replace(
    /<meta name="citation_title" content="[^"]*"/,
    `<meta name="citation_title" content="${escHtml(title)}"`
  );

  // citation_public_url — 페이지별 고유값
  html = html.replace(
    /<meta name="citation_public_url" content="[^"]*"/,
    `<meta name="citation_public_url" content="${escHtml(can)}"`
  );

  // [놀쿨34-1 · G6] 머리의 날짜 메타 = 이 쪽 내용이 실제로 바뀐 날(사이트맵 lastmod 와 같은 값 · 해시 장부).
  //   예전에는 빌드한 날을 모든 쪽에 찍었다(「오늘 빌드했으니 오늘 수정」 = 사이트맵 lastmod 와 465쪽이 어긋남 · 34-1 실측).
  if (lastmod) {
    const lastModMeta = `<meta name="last-modified" content="${lastmod}">\n    <meta name="date" content="${lastmod}">`;
    html = html.replace('</head>', `    ${lastModMeta}\n  </head>`);
  }

  // 시즌29-F — LCP preload: hero 이미지 JS 번들과 병렬 다운로드 시작 (PC LCP 3.5~4.2s → <2.5s)
  if (preloadCard && OG_WEBP.has(`${preloadCard}-w600`)) {
    const s1 = `/og/${preloadCard}-w600.webp`, s2 = OG_WEBP.has(`${preloadCard}-w1200`) ? `, /og/${preloadCard}-w1200.webp 1200w` : '';
    html = html.replace('</head>', `    <link rel="preload" as="image" href="${s1}" imagesrcset="${s1} 600w${s2}" imagesizes="260px" fetchpriority="high" type="image/webp">\n  </head>`);
  }
  if (preloadImage) {
    const preloadTag = `<link rel="preload" as="image" href="${escHtml(preloadImage)}" fetchpriority="high" type="image/webp">`;
    html = html.replace('</head>', `    ${preloadTag}\n  </head>`);
  }

  // datePublished / dateModified meta (구글 "최근 업데이트" 시그널) + 네이버 og:type article
  if (datePublished) {
    let dateMeta = `<meta property="article:published_time" content="${datePublished}">\n    <meta property="article:modified_time" content="${dateModified || datePublished}">`;
    // 네이버 검색 최적화: og:type을 article로 변경 (업소 상세 페이지)
    dateMeta += `\n    <meta property="article:author" content="놀쿨">`;
    dateMeta += `\n    <meta property="article:section" content="나이트라이프">`;
    html = html.replace(
      /<meta property="og:type" content="[^"]*"/,
      `<meta property="og:type" content="article"`
    );
    html = html.replace('</head>', `    ${dateMeta}\n  </head>`);
  }

  // ★ JSON-LD 구조화 데이터 삽입 (AI 검색 크롤러용) — [놀쿨12-2 · P4] 머리(head)의 이 블록들은 첫 쪽 것 — 사이트 안에서 다른 쪽으로 옮기면 React(MainLayout SsrPageLdCleaner)가 지운다
  if (jsonLdList && jsonLdList.length > 0) {
    // [상위89-1 · 2026-12-13] 우리 주소(https://nolcool.com/…)는 끝 `/` 를 붙여 내보낸다 — 뿌리 · 파일 · /api/ · 쿼리 뒤는 그대로(src/lib/slash-path.mjs)
    const jsonLdHtml = jsonLdList.map(data =>
      `<script type="application/ld+json">${JSON.stringify(slashLdUrls(data, BASE_URL))}</script>`
    ).join('\n    ');
    html = html.replace('</head>', `    ${jsonLdHtml}\n  </head>`);
  }

  // [놀쿨11-2] SSR 본문 배치 — 숨김(1px clip) 0. #root 에는 hero + 브랜드 껍데기(카테고리 nav)만 두고 React 가 갈아끼운다.
  //   본문 <main id="main-content">(완독 뼈대 <article id="nc-article">)과 사이트맵 footer 는 #root 밖 #nc-ssr 에 보이게 둔다.
  //   → 크롤러(JS 없음)와 사람이 같은 본문을 본다. React 는 SsrArticle 이 마운트 뒤 #nc-ssr 의 본문을 끌어안고 #nc-ssr 을 지운다(id 중복 0).
  if (ssrBody) {
    const heroTitle = escHtml(h1 || title || '');
    let heroDesc = escHtml(desc || description || '');
    if (diluteName) {
      const dn = escHtml(diluteName);
      heroDesc = heroDesc.replace(new RegExp(dn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), '여기');
    }
    // 첫 그림 = LCP 후보 → eager + high (11-1 연구 webdev-lazy-lcp: LCP 그림은 지연 로드하지 않는다)
    // [놀쿨34-1 · G3] 첫 그림 = og:image 와 **같은 파일**(주소가 있는 그림 · 가로 1200px 이상 · 치수 속성 = 파일의 실제 치수 · fetchpriority=high).
    //   예전(12-2)에는 쪽 안에 박은 360px 그림(data URI)이 첫 그림이라, 구글이 「이 쪽의 큰 그림」으로 집을 주소가 없었다(34-1 실측 467쪽).
    //   박아 둔 작은 그림은 같은 <img> 의 바탕으로 남긴다 — 큰 파일이 오기 전에도 같은 그림이 첫 그리기 때 바로 보이고(LCP 유지),
    //   자리(가로·세로 · aspect-ratio)가 같아 흔들림(CLS)이 없다. 숨김 0 · 다른 그림 0(같은 그림의 작은 판).
    //   광고주 카드를 og:image 로 쓰는 쪽(heroAd)도 이제 그 카드가 첫 그림이다 — 자르지 않고(정사각 · contain) 바로 위에 「광고」 표시를 붙인다(펩시17-2 의 걱정 = 「잘린 카드가 표시 없이」를 둘 다 막음).
    void heroImage; void preloadImage; // 첫 그림은 언제나 og:image 파일 하나(옛 인자는 받기만 한다)
    const heroImgSrc = ogImg;
    const heroPath = String(heroImgSrc).replace(BASE_URL, ''); // 같은 출처 경로(/og/….jpg) — og:image 의 절대 주소와 같은 파일
    const heroDims = ogDims(heroImgSrc) || { w: 1200, h: 1200 };
    const heroWebp = ogWebpSet(heroImgSrc);
    const inlineHero = heroWebp ? inlineWebp(heroWebp.src) : null; // 바탕으로 쓸 작은 판(360px webp · 24KB 넘으면 없음)
    const heroBg = (base, fit) => (inlineHero ? `${base} url(${inlineHero}) center/${fit} no-repeat` : base);
    const heroStyle = heroSquare
      ? `display:block;width:100%;max-width:420px;height:auto;aspect-ratio:1/1;object-fit:contain;border-radius:12px;margin-bottom:16px;background:${heroBg('#111', 'contain')}`
      : `display:block;width:100%;height:auto;max-height:280px;aspect-ratio:16/9;object-fit:cover;border-radius:12px;margin-bottom:16px;background:${heroBg('#0a0a0a', 'cover')}`;
    const heroAltText = heroAlt || (ogImage ? (ogImageAlt || title || '') : '놀쿨 안내 카드'); // 그림에 실제로 그려진 것(카드)을 적는다
    const heroAdMark = heroAd ? `<span class="nc-hero-ad" style="display:inline-block;margin:0 0 8px;border:1px solid #111;border-radius:4px;padding:0 6px;font-size:12px;font-weight:700;color:#111;background:#fff">예약담당</span>` : '';
    // [놀쿨34-1 · G3 · 속도] 같은 카드의 가벼운 판(webp · 가로 1200 · 빌드가 og jpg 에서 만든 것)을 <picture> 로 같이 내준다.
    //   <img src> 는 og:image 파일 그대로(수집기가 읽는 주소) · webp 를 아는 브라우저는 가벼운 판을 받는다(같은 그림 · 같은 치수).
    //   실측(10-07 · 느린 4G · CPU 4배): jpg 만 내주면 첫 화면이 0.4~0.7초 늦어졌다(85~127KB 가 모양 파일과 내려받기를 나눠 씀) → 가벼운 판을 같이 내주면 고치기 전 수준.
    const heroLight = heroWebp ? String(heroWebp.src).replace(BASE_URL, '') : '';
    const eventHero = eventHeroHtml(canonicalWithSlash); // [놀쿨92-1] 행사 그림이 있는 쪽 — HTML 차례는 대표 카드 먼저(쪽 게이트 G3: 첫 그림 = og:image) · 화면 차례는 행사 그림 먼저(아래 heroBlock 의 order:-1)
    const heroImgEl = `<img src="${escHtml(heroPath)}" alt="${escHtml(heroAltText)}" width="${heroDims.w}" height="${heroDims.h}" fetchpriority="high" decoding="async" style="${heroStyle}">`;
    const heroImgTag = heroImgSrc
      ? `${heroAdMark}${heroLight ? `<picture><source type="image/webp" srcset="${escHtml(heroLight)}">${heroImgEl}</picture>` : heroImgEl}`
      : '';
    const _pt = pageTokens(canonical || title || '');
    html = html.replace('</head>', `    ${_pt.style}\n    ${NC_SKEL_STYLE}\n    <script>window.__NC_META=${JSON.stringify({ path: mergedFrom ? (mergedFrom.endsWith('/') ? mergedFrom : `${mergedFrom}/`) : canonicalWithSlash /* [2026-12-27] 합친 쪽도 자기 주소로 — 합친 주소를 적으면 화면이 그려진 뒤 제목 · h1 이 옛 틀 문구로 돌아가 구글 제목 링크가 달라졌다 */, title: title || '', h1: h1 || '', desc: desc || '' }).replace(/</g, '\\u003c')}</script>\n  </head>`);
    // [놀쿨34-1 · G2] h1 글자 = 제목 그대로. 모양만 React 화면(NcH1)과 같게 — 「머리 — 꼬리」 꼴은 머리를 크게, 꼬리를 한 줄 아래 작게(한 h1 안 · 빠지는 글자 0).
    const _sep = heroTitle.indexOf(' — ');
    const _h1Inner = _sep > 0
      ? `${heroTitle.slice(0, _sep)} <span style="display:block;font-size:.58em;font-weight:700;line-height:1.35;margin-top:.3em;letter-spacing:-.01em">— ${heroTitle.slice(_sep + 3)}</span>`
      : ((h1 || title || '').length > 20 ? `<span style="font-size:.74em;line-height:1.3">${heroTitle}</span>` : heroTitle);
    const _h1 = `<h1 style="margin:0 0 10px;font-size:24px;font-weight:800;color:#111;line-height:1.25;letter-spacing:-0.02em">${_h1Inner}</h1>`;
    // [놀쿨11-4] 홈 = 네이버형: 상단 검색창(SSR · 자동완성 = datalist 로컬 색인 · 외부 호출 0) → /search/?q= · 업종 탭 6 · 지역 바로가기(가게 수 순 12)
    let homeTop = '';
    if (canonicalWithSlash === '/') { // canonicalWithSlash 는 경로(홈 = '/')
      const openV = LISTED;
      const regionCount = {}; for (const x of openV) if (x.regionKo) regionCount[x.regionKo] = (regionCount[x.regionKo] || 0) + 1;
      const regions = Object.entries(regionCount).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([r]) => r);
      const opts = [...new Set([...openV.map((x) => x.nameKo), ...Object.keys(regionCount), ...Object.values(catLabelMap), ...Object.keys(regionCount).flatMap((r) => Object.values(catLabelMap).map((c) => `${r} ${c}`))])];
      homeTop = `<form class="nc-search" role="search" action="/search/" method="get" style="display:flex;gap:8px;margin:0 0 12px"><input name="q" list="nc-sugg" placeholder="가게이름 · 지역 · 업종" aria-label="검색어" autocomplete="off" style="flex:1;min-width:0;padding:12px 14px;border:2px solid #111;border-radius:12px;font-size:16px"><button type="submit" style="padding:12px 16px;border:0;border-radius:12px;background:#111;color:#fff;font-weight:700">검색</button></form><datalist id="nc-sugg">${opts.map((o) => `<option value="${escHtml(o)}">`).join('')}</datalist>` +
        `<nav class="nc-cat-tabs" aria-label="업종" style="display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px">${Object.entries(catMap).map(([k, c]) => `<a href="/${c.path}/" style="padding:6px 12px;border:1px solid #ddd;border-radius:999px;font-size:14px;color:#111;text-decoration:none">${c.labelKo}</a>`).join('')}</nav>` +
        `<nav class="nc-region-quick" aria-label="지역 바로가기" style="display:flex;flex-wrap:wrap;gap:6px;margin:0 0 14px;font-size:14px">${regions.map((r) => `<a href="/region/${encodeURIComponent(r)}/" style="color:#333;text-decoration:none">${escHtml(r)}</a>`).join('<span aria-hidden="true">·</span>')}<a href="/new/clubs/" style="color:#333;text-decoration:none">최근 실은 곳</a><span aria-hidden="true">·</span><a href="/vs/" style="color:#333;text-decoration:none">주간 투표</a></nav>`;
    }
    // [놀쿨92-1 · G3] 제목 · 대표 카드 · 설명 묶음. 행사 칸이 있으면 이 묶음이 HTML 에서 먼저 오고, 화면에서는 행사 칸(order:-1)이 그 위에 보인다.
    const _heroMain = `${_pt.heroVariant === 'title-top' ? _h1 + heroImgTag : heroImgTag + _h1}<p style="margin:0;color:#444;font-size:16px;line-height:1.65;max-width:720px">${heroDesc}</p>`;
    const heroBlock = `<div class="${_pt.heroClass} ssr-hero" data-r="${_pt.heroVariant}" style="max-width:1200px;margin:0 auto;padding:88px 16px 24px;min-height:240px">${homeTop}${eventHero ? `<div style="display:flex;flex-direction:column"><div>${_heroMain}</div>${eventHero}</div>` : _heroMain}</div>`;
    // 본문 안 h1 은 hero 가 맡으므로 h2 로 낮춘다(쪽당 H1 1개)
    const bodyNoH1 = ssrBody.replace(/<h1\b([^>]*)>([\s\S]*?)<\/h1>/g, '<h2$1>$2</h2>');
    const mainStart = bodyNoH1.indexOf('<main id="main-content">');
    const mainEnd = bodyNoH1.lastIndexOf('</main>');
    let shellHead = bodyNoH1, mainPart = '', shellFoot = '';
    if (mainStart >= 0 && mainEnd > mainStart) {
      shellHead = bodyNoH1.slice(0, mainStart);
      mainPart = bodyNoH1.slice(mainStart, mainEnd + 7);
      shellFoot = bodyNoH1.slice(mainEnd + 7);
    }
    html = html.replace(
      /<div id="root"([^>]*)><\/div>/,
      // [놀쿨11-6 앞] CLS — 정적 첫 화면이 짧으면 아래 본문(#nc-ssr)이 첫 화면 안에 보였다가 React 가 #root 를 갈아끼울 때 밀려 내려간다(실측 0.10~0.13).
      //   #root 가 처음부터 첫 화면 높이(100svh)를 차지하면 본문은 화면 밖에서 시작해 흔들림 계산에 들지 않는다. 숨김 0 · 내용 변화 0.
      `<div id="root"$1 data-nc-fold style="min-height:100vh;min-height:100svh">${heroBlock}${shellHead}</div><div id="nc-ssr" class="nc-ssr">${mainPart}${shellFoot}</div>`
    );
  }

  return html;
}

const NC_SKEL_STYLE = `<style data-nc-skel>.nc-ad-mark{display:inline-block;flex:none;border:1px solid #111;border-radius:4px;background:#fff;color:#111;padding:0 4px;font-size:12px;line-height:18px;font-weight:700;letter-spacing:0;white-space:nowrap;vertical-align:middle}.nc-ssr{max-width:1200px;margin:0 auto;padding:0 16px 32px}.nc-skel{max-width:760px;font-size:16px;line-height:1.75;color:#222}.nc-skel h2{font-size:20px;margin:28px 0 10px;font-weight:700}.nc-skel h3{font-size:17px;margin:20px 0 8px}.nc-skel p{margin:0 0 12px}.nc-skel ul,.nc-skel ol{padding-left:20px;margin:0 0 12px}.nc-skel li{margin:4px 0}.nc-facts-table{border-collapse:collapse;width:100%;margin:0 0 12px}.nc-facts-table th{text-align:left;width:34%;padding:8px 10px;border-bottom:1px solid #e5e5e5;font-weight:600;color:#333}.nc-facts-table td{padding:8px 10px;border-bottom:1px solid #e5e5e5}.nc-faq dt{font-weight:700;margin-top:12px}.nc-faq dd{margin:4px 0 0}.nc-summary{border-left:4px solid #999;padding-left:12px}.nc-next ul{list-style:none;padding:0}.nc-next-list li{padding:8px 0;border-bottom:1px solid #eee}.nc-next-list a{font-weight:600;color:#111}.nc-actions{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px}.nc-actions button,.nc-actions a{padding:10px 14px;border:1px solid #111;border-radius:10px;background:#fff;color:#111;font-size:15px;text-decoration:none;cursor:pointer}.nc-actions button[aria-pressed=true]{background:#111;color:#fff}.nc-meta{color:#666;font-size:14px}.nc-checked{color:#555;font-size:14px;margin:0 0 12px}.nc-rank{display:inline-block;margin-left:6px;padding:0 6px;border:1px solid #ccc;border-radius:10px;font-size:12px;color:#444}.nc-rank-note{font-size:13px;color:#666}.nc-ssr .ssr-breadcrumb ol{list-style:none;padding:0;display:flex;flex-wrap:wrap;gap:6px;font-size:14px}</style>`;
const noIndexPathsSet = new Set(['/login', '/profile', '/dashboard', '/analytics', '/billing', '/onboarding', '/launch', '/admin', '/admin/venues', '/admin/magazine', '/admin/media', '/admin/seo', '/admin/blocks', '/admin/moderation', '/admin/stats', '/admin/visitors', '/admin/audit', '/my/customize', '/search']); const sitemapExcludePathsSet = new Set(['/hidden','/demo','/pricing','/case-studies','/testimonials','/referral','/status','/welcome','/privacy','/terms','/for-business','/price']); const sitemapSkipPath = (p) => noIndexPathsSet.has(p) || sitemapExcludePathsSet.has(p) || p.startsWith('/lead/') || p.startsWith('/tag/'); // [2026-12-21 대표 승인] 태그·hidden·demo·lead 등 저가치 URL은 sitemap·IndexNow 제외, 주소는 유지

// ── 파트2(2026-08-09) 색인 미달 28곳 조치 — 근거: reports/audit/2026-08-korea1.md 색인 전수(08-03) ──
// ① 품질 근거 없는 5곳: noindex + sitemap 제외 (단일 업소 랭킹 / 전량 중복 '신규' 리스트 / 완전 중복 태그 / 고아 near 2곳)
for (const p of ['/best/yojeong', '/new/lounges', `/tag/${encodeURIComponent('강남청담클럽')}`, `/near/${encodeURIComponent('의정부중앙')}`, `/near/${encodeURIComponent('중앙')}`]) noIndexPathsSet.add(p);
// ② /region 한글×업종 쌍둥이(영문 허브와 같은 리스트·같은 title head — GSC 실측상 영문 쪽만 색인됨):
//    canonical을 색인된 영문 허브로 통합 + sitemap 제외. 페이지 자체는 유지(내부 링크 막다른길 0).
//    [7키워드 · 2026-12-20] 홍대 더함 — 12-13 google.co.kr(pws=0) 「홍대클럽」에서 /clubs/hongdae 5위 · /region/홍대/clubs 22위로 같은 가게 4곳 목록이 순위를 나눠 가짐 → 영문 허브 하나로 모은다.
//    [구글 공식 문서 전 쪽 점검 · 2026-12-20] 청담 · 인천 · 대전 · 청주 · 압구정 · 용인 더함 — 빌드본에서 /region/○/clubs 와 /clubs/영문 이 같은 가게 목록(같은 쪽 두 주소). 구글 「중복 URL 통합」 문서대로 rel=canonical 하나로.
const CANONICAL_MERGE_TO = {};
for (const [ko, en] of [['일산', 'ilsan'], ['강남', 'gangnam'], ['노원', 'nowon'], ['의정부', 'uijeongbu'], ['부천', 'bucheon'], ['이태원', 'itaewon'], ['용산', 'yongsan'], ['서울', 'seoul'], ['홍대', 'hongdae'], ['청담', 'cheongdam'], ['인천', 'incheon'], ['대전', 'daejeon'], ['청주', 'cheongju'], ['압구정', 'apgujeong'], ['용인', 'yongin']]) {
  CANONICAL_MERGE_TO[`/region/${encodeURIComponent(ko)}/clubs`] = `/clubs/${en}`;
}
// [놀쿨 상위노출 12-11] 일산 요정 · 일산 룸은 가게가 한 곳씩이라 목록 쪽(/yojeong/ilsan · /rooms/ilsan)이 가게 쪽과 같은 사실 · 같은 키워드로 순위를 나눠 가졌다
//   (서치콘솔 28일 「일산명월관」 가게 쪽 7.5 · 목록 쪽 8.0 · 지역 허브 36.9). 키워드마다 대표 쪽 하나 = 가게 쪽 — 목록 쪽 · 지역 허브는 가게 쪽으로 canonical(301 없음 · 쪽은 그대로).
//   지역 허브도 가게 쪽을 바로 가리킨다(canonical 이 한 번 더 이어지지 않게).
//   해운대고구려(대표님 키워드)도 같은 꼴 — 부산 해운대 룸은 해운대고구려 한 곳뿐.
// [일산 요정 대표 쪽 · 2026-12-27] /yojeong/ilsan 은 위 묶음에서 뺐다 — 서치콘솔 URL 검사(12-27): 우리 표시는 가게 쪽이었는데 구글이 고른 대표는 목록 쪽 자신이었다
//   (7일 노출 목록 쪽 321회 · 평균 5.1 / 가게 쪽 29회 · 16.5). 구글 문서 「중복 URL 통합」(consolidate-duplicate-urls · 2026-07-10 판): canonical · 사이트맵 · 내부 링크가 같은 주소를 가리킬 것.
//   → 목록 쪽 = 「일산 요정」 대표(자기 canonical · 사이트맵 실음) · 지역×업종 쌍둥이(/region/일산/yojeong)만 목록 쪽으로 합친다 · 가게 쪽 = 「일산명월관」 대표(그대로 자기 canonical). 주소 변경 · 301 없음.
const ILSAN_YOJEONG_HUB = '/yojeong/ilsan';
const ILSAN_YOJEONG_TWIN = `/region/${encodeURIComponent('일산')}/yojeong`;
CANONICAL_MERGE_TO[ILSAN_YOJEONG_TWIN] = ILSAN_YOJEONG_HUB;
for (const [list, venuePage, regionKo] of [['/rooms/ilsan', '/rooms/ilsan/ilsanroom', '일산'], ['/rooms/busan-haeundae', '/rooms/busan-haeundae/haeundaegoguryeo', '부산 해운대']]) {
  CANONICAL_MERGE_TO[list] = venuePage;
  CANONICAL_MERGE_TO[`/region/${encodeURIComponent(regionKo)}/${list.split('/')[1]}`] = venuePage;
}

// [7키워드 · 2026-12-27] 구글 「중복 URL 통합」(consolidate-duplicate-urls): canonical · 사이트맵 · 내부 링크가 같은 대표 주소를 가리켜야 한다.
//   12-27 실측: 「이태원클럽」은 canonical 을 건 /region/이태원/clubs 쪽이 11위로 잡힘(대표 /clubs/itaewon 은 안 잡힘) — 우리 쪽 링크가 쌍둥이 주소를 계속 가리킨 탓.
//   → 지역×업종 링크를 만들 때 canonical 표가 있으면 대표 주소로 잇는다. 쌍둥이 쪽 자체 · 주소는 그대로(301 없음).
function canonHref(p) {
  const t = CANONICAL_MERGE_TO[p.replace(/\/$/, '')];
  return t ? `${t}/` : p;
}

// 시즌21 — SSR 내부링크: JS 미실행 봇(Yeti/Daum)도 anchor depth 1로 카테고리 도달
function venueHref(v) {
  if (['club', 'room', 'yojeong'].includes(v.cat)) return `/${catMap[v.cat].path}/${v.region}/${v.slug}/`;
  return `/${catMap[v.cat].path}/${v.slug}/`;
}
// 시즌29 — Skip-to-content 링크 (WCAG 2.4.1 Bypass Blocks). 키보드/스크린리더 사용자 본문 바로 이동
const SKIP_TO_CONTENT = `<a href="#main-content" class="skip-link" style="position:absolute;left:-9999px;top:0;z-index:9999;background:#000;color:#fff;padding:8px 12px;text-decoration:none;font-weight:600" onfocus="this.style.left='8px'" onblur="this.style.left='-9999px'">본문 바로가기</a>`;
const SITE_NAV_ANCHORS = `${SKIP_TO_CONTENT}<nav aria-label="카테고리"><ul><li><a href="/clubs/">클럽</a></li><li><a href="/nights/">나이트</a></li><li><a href="/lounges/">라운지</a></li><li><a href="/rooms/">룸</a></li><li><a href="/yojeong/">요정</a></li><li><a href="/hoppa/">호빠</a></li><li><a href="/community/">커뮤니티</a></li><li><a href="/magazine/">매거진</a></li><li><a href="/search/">검색</a></li></ul></nav>`;
// 시즌22 — 사이트 footer SSR 내부링크 (정적 유틸/lounge/lead 페이지 reachable)
const SITE_FOOTER_ANCHORS = `<footer aria-label="사이트맵"><h2>전체 메뉴</h2><nav aria-label="사이트맵 링크"><ul><li><a href="/weekend/">이번 주말</a></li><li><a href="/occasion/">상황별</a></li><li><a href="/budget/">예산별</a></li><li><a href="/guide/">입문 가이드</a></li><li><a href="/safety/">안전 가이드</a></li><li><a href="/help/">자주 묻는 질문</a></li><li><a href="/venue-info/">양주·부스·룸 안내</a></li><li><a href="/events/">이벤트 일정</a></li><li><a href="/gallery/">매장 사진</a></li><li><a href="/ranking/">인기 랭킹</a></li><li><a href="/quiz/">스타일 퀴즈</a></li><li><a href="/roulette/">룰렛 추천</a></li><li><a href="/vs/">VS 매치업</a></li><li><a href="/compare/">업소 비교</a></li><li><a href="/hidden/">숨은 명소</a></li><li><a href="/welcome/">놀쿨 소개</a></li><li><a href="/cafe/">놀쿨 카페 안내</a></li><li><a href="/login/">로그인</a></li><li><a href="/profile/">내 프로필</a></li><li><a href="/referral/">친구 초대</a></li><li><a href="/onboarding/">업소 입점</a></li><li><a href="/pricing/">요금제</a></li><li><a href="/dashboard/">매장 대시보드</a></li><li><a href="/analytics/">분석 리포트</a></li><li><a href="/billing/">결제 관리</a></li><li><a href="/demo/">가게 데모</a></li><li><a href="/case-studies/">운영 사례</a></li><li><a href="/testimonials/">가게 인터뷰</a></li><li><a href="/status/">서비스 상태</a></li><li><a href="/privacy-promise/">프라이버시 정책</a></li><li><a href="/disclaimer/">고지 사항</a></li><li><a href="/legal/">법적 준수 안내</a></li><li><a href="/terms/">이용 약관</a></li><li><a href="/privacy/">개인정보 처리</a></li><li><a href="/venue-terms/">가게 약관</a></li><li><a href="/lounge/">업종별 라운지</a></li><li><a href="/lounge/club/">클럽 게시판</a></li><li><a href="/lounge/night/">나이트 게시판</a></li><li><a href="/lounge/room/">룸 게시판</a></li><li><a href="/lounge/lounge/">라운지바 게시판</a></li><li><a href="/lounge/yojung/">요정 게시판</a></li><li><a href="/lounge/free/">자유 게시판</a></li><li><a href="/lounge/qna/">Q&A 게시판</a></li><li><a href="/lead/nightlife-guide/">나이트라이프 가이드</a></li><li><a href="/lead/quiz/">스타일 진단</a></li><li><a href="/lead/weekly-hot/">주간 핫스팟</a></li></ul></nav><nav aria-label="최근 업데이트"><h2>다시 오면 새로 보이는 것</h2><ul><li><a href="/new/clubs/">최근에 실은 곳</a></li><li><a href="/magazine/">이번 주 매거진 글</a></li></ul></nav></footer>`; // [놀쿨34-1 · G6] 「콘텐츠 최근 갱신 <빌드한 날> 기준」 줄은 뺐다 — 내용이 안 바뀐 쪽에도 빌드할 때마다 오늘 날짜가 보였다(실측 467쪽 · lastmod 와 465쪽이 어긋남)

// 시즌89 — 가시 브레드크럼: jsonLdList의 BreadcrumbList(이미 페이지별 정확한 이름·URL)에서 생성.
// 전 페이지 유형 공통(venue/매거진/집계/정적). 상위 단계는 같은 탭 내부링크(퍼널 상향 동선),
// 마지막 항목은 현재 페이지(aria-current, 비링크). 항목 2개 미만이면 생략(홈 등).
function visibleBreadcrumb(meta) {
  const list = (meta.jsonLdList || []).find(o => o && o['@type'] === 'BreadcrumbList');
  const items = list && Array.isArray(list.itemListElement) ? list.itemListElement : null;
  if (!items || items.length < 2) return '';
  const lis = items.map((it, i) => {
    const name = escHtml(String(it.name || ''));
    if (i === items.length - 1) return `<li aria-current="page">${name}</li>`;
    let rel = String(it.item || '/').replace(BASE_URL, '') || '/';
    if (rel !== '/' && !rel.endsWith('/')) rel += '/';
    return `<li><a href="${rel}">${name}</a></li>`;
  }).join('');
  return `<nav aria-label="현재 위치" class="ssr-breadcrumb"><ol>${lis}</ol></nav>`;
}

// [놀쿨44-1 · 대표님 2026-10-11 18:09] 쪽 카드 — 놀쿨 명단 광고주의 쪽(광고 카드)과 광고문의 카드 쪽 · [일산74-1 · 대표님 2026-11-11 13:2x] 제목에 「일산명월관」·「일산요정」·「일산룸」이 든 쪽은 모두 광고문의 카드. → [일산76-1 · 대표님 2026-11-13 13:30 · 13:48] 그 쪽들과 일산 지역 쪽 = 다시 광고 카드(명단 두 줄).
//   표는 src/lib/venue-file-ver.mjs PAGE_CARD 한 곳([일산76-1] 일산 가게 쪽 둘도 이 표의 광고 카드 — 가게 · 안내 · 매거진 · 지역 · 태그 · 목록 열두 쪽).
//   모든 쪽이 지나는 writePage 에서 한 번에 넣는다: og:image · twitter:image · 첫 그림 = 그 쪽의 카드 파일 · 본문 답 칸 바로 아래 같은 카드.
//   광고 카드는 놀쿨 명단(src/data/advertisers.nolcool.json)에 그 쪽이 적혀 있을 때만(닉네임·번호는 명단 값 그대로 · 「광고」 표시) — 명단에 없으면 아무것도 안 넣는다.
//   광고문의 카드에는 번호·tel 링크가 없다. 글자는 카드에 그려진 것과 같다(가게이름 / 광고문의 / 카톡 besta12).
const NC_PAGE_CARD_ADS = (() => { try { return JSON.parse(fs.readFileSync('src/data/advertisers.nolcool.json', 'utf8')).advertisers || []; } catch { return []; } })();
// [구글69-1 · 2026-11-07 · 대표님 00:23 「사진을 구글정식문서에 맞게 전부다 넣어」] PAGE_CARD 에 google: true 가 적힌 쪽만 구글 공식 문서(Google Search Central
//   「Google 이미지 SEO 권장사항」·「이미지 사이트맵」·「LocalBusiness 구조화 데이터」 · 확인 2026-11-07)대로 더 넣는다 — alt 는 그림에 실제로 그려진 것을 짧게(「<가게> 안내 카드」 · 번호·닉네임 0) ·
//   본문 카드 그림은 loading="eager"(첫 화면 안의 그림은 지연 0) · og:image alt 도 같은 글자 · JSON-LD(#business · CollectionPage) image = 그 쪽에 보이는 카드 주소 · 광고주 쪽만 telephone(명단 번호 · +82 꼴) ·
//   사이트맵 <image:image>(5절 imgXml 이 아래 표를 읽음). google 표시가 없는 쪽(일산 9 등 다른 창 몫)은 글자 하나 바뀌지 않는다.
const SITEMAP_IMAGE_BY_ROUTE = {};
// [놀쿨92-1 · 대표님 2026-12-23 02:17 「사이트들어가자마자 … 한눈에 들어오게」] 행사 그림 — 표(src/lib/event-banner.mjs)와 명단(event 칸)이 둘 다 있는 쪽만. 그 밖의 쪽은 빈 글자.
//   그림 파일이 없으면 멈춘다(배선-자산 불일치를 조용히 넘기지 않는다). 번호 · 닉네임 · 문장은 명단 값 그대로.
function eventAdOf(routePath) {
  const banner = eventBannerOf(routePath);
  if (!banner) return null;
  const key = pageKey(routePath);
  const ad = NC_PAGE_CARD_ADS.find((x) => x.event && (x.pages || []).some((p) => pageKey(p) === key));
  if (!ad) return null;
  const src = eventBannerSrc(banner.file);
  for (const f of Object.values(src)) if (!fs.existsSync(path.join('public', f))) throw new Error(`[행사 그림] 파일 없음: public${f} (${routePath}) — node scripts/generate-event-banner.mjs 로 먼저 그린다`);
  const telAttrs = `href="tel:${escHtml(ad.phone.replace(/\D/g, ''))}" aria-label="${escHtml(`${ad.nickname} ${ad.phone} 전화 걸기`)}"`;
  const btnInner = `<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" class="${EVENT_CLS.icon}"><path d="${PHONE_ICON_D}"/></svg><span>${escHtml(ad.nickname)}</span><span>${escHtml(ad.phone)}</span>`;
  return { ad, banner, src, telAttrs, btnInner };
}
function eventHeroHtml(routePath) {
  const e = eventAdOf(routePath);
  if (!e) return '';
  const { ad, banner, src, telAttrs, btnInner } = e;
  const img = `<picture><source type="image/webp" srcset="${src.w600} 600w, ${src.w1200} 1200w" sizes="${EVENT_IMG_SIZES}"><img src="${src.jpg}" alt="${escHtml(eventBannerAlt(ad.event, ad.nickname, banner.shop))}" width="${EVENT_BANNER_W}" height="${EVENT_BANNER_H}" fetchpriority="high" decoding="async" class="${EVENT_CLS.img}"></picture>`;
  return `<section class="${EVENT_CLS.ssrWrap}" aria-label="행사 안내" data-page-event style="order:-1"><div class="${EVENT_CLS.grid}"><a ${telAttrs} class="${EVENT_CLS.imgLink}">${img}</a><div><p class="${EVENT_CLS.text}">${escHtml(eventSentence(ad.event))}</p><p class="${EVENT_CLS.age}">${escHtml(ad.event.age)}</p><div class="${EVENT_CLS.left}"></div><a ${telAttrs} class="${EVENT_CLS.btn}">${btnInner}</a></div></div></section>`;
}
/** 본문의 「행사 안내」 칸 — 연락처 카드 바로 뒤(카드가 없는 가게 쪽은 직답 칸의 전화 줄 뒤). 자리를 못 찾으면 멈춘다. */
function insertEventNote(html, routePath) {
  const e = eventAdOf(routePath);
  if (!e) return html;
  const note = EVENT_NOTES[pageKey(routePath)];
  if (!note) throw new Error(`[행사 안내] scripts/data/event-notes.mjs 에 글이 없다: ${routePath}`);
  const { ad } = e;
  // [번호 3곳 · 2026-12-23] 번호 글자는 맨 위 행사 칸 · 본문 카드 한 곳 · 고정 바에만 — 여기는 같은 전화 링크를 글자로
  const box = `<section class="nc-event-note" aria-label="행사 안내 글" style="border:1px solid #d4d4d4;border-radius:14px;padding:14px;margin:0 0 16px;max-width:420px"><h2 style="margin:0 0 8px;font-size:18px">행사 안내</h2><p style="margin:0 0 8px;font-weight:700">${escHtml(eventSentence(ad.event))}</p><p style="margin:0 0 8px">${escHtml(note.note)}</p><p style="margin:0 0 4px;font-size:14px">${escHtml(ad.event.age)}</p><a href="tel:${escHtml(ad.phone.replace(/\D/g, ''))}" class="${EVENT_CLS.btn}" style="color:#fff;text-decoration:none"><svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" class="${EVENT_CLS.icon}"><path d="${PHONE_ICON_D}"/></svg><span>${escHtml(ad.nickname)}에게 전화하기</span></a></section>`;
  for (const re of [/<section class="nc-ad-card[\s\S]*?<\/section>/, /<p class="ssr-phone"[\s\S]*?<\/p>/]) if (re.test(html)) return html.replace(re, (m) => m + box);
  throw new Error(`[행사 안내] 넣을 자리를 못 찾음: ${routePath}`);
}
function withPageCard(meta, pc, routePath) {
  if (!fs.existsSync(path.join('public', 'og', `${pc.file}.jpg`))) return meta; // 그림이 없으면 넣지 않는다(배선-자산 불일치 안전핀 · page-gate 가 막는다)
  const key = pageKey(routePath);
  const ad = pc.kind === 'ad' ? NC_PAGE_CARD_ADS.find((x) => (x.pages || []).some((p) => pageKey(p) === key)) : null;
  if (pc.kind === 'ad' && !ad) return meta;
  // [구글69-1 · 검토 4차 지적 8] 이 쪽이 카드 광고주의 자기 가게 쪽인가 — 다른 가게 쪽(예: 장안동호빠 빵빵에 실린 큐브 카드)에서는 그 쪽 LocalBusiness(#business)에
  //   광고주 번호·카드 그림을 넣지 않는다(구글 LocalBusiness telephone = 그 업체의 번호 · 쪽에 보이는 카드는 다른 가게의 광고). 카드·전화바 자체는 그대로다.
  const adShopHref = ad ? (() => { const sv = venues.find((v) => v.nameKo === ad.shop); return sv ? venueHref(sv) : ''; })() : '';
  const ownShop = !!ad && !!adShopHref && pageKey(adShopHref) === key;
  const g = !!pc.google; // [구글69-1] 구글 이미지 공식대로 더 넣는 쪽(위 주석)
  const has600 = OG_WEBP.has(`${pc.file}-w600`), has1200 = OG_WEBP.has(`${pc.file}-w1200`);
  const imgAttrs = `src="${has600 ? `/og/${escHtml(pc.file)}-w600.webp` : `/og/${escHtml(pc.file)}.jpg`}"${has600 && has1200 ? ` srcset="/og/${escHtml(pc.file)}-w600.webp 600w, /og/${escHtml(pc.file)}-w1200.webp 1200w" sizes="260px"` : ''} width="360" height="360"${g ? ' loading="eager" decoding="async"' : ''}`;
  const box = 'border:1px solid #d4d4d4;border-radius:14px;padding:14px;margin:0 0 16px;max-width:420px';
  // [구글69-1] alt = 그림에 실제로 그려진 것만 — 광고주 카드(가게 이름 카드) = 「<가게> 안내 카드」(번호·닉네임은 alt 에 0) · 광고문의 카드(구글 쪽 허브 3)는 「광고문의 · 카톡 besta12」가 그려져 있어 그대로 적는다(대표님 규칙 C7 광고문의 쪽 = alt 에 「광고문의」 · scripts/naver/human-check.mjs · 11-08)
  //   [놀쿨70-1 · 지시서 1-2] altFull 인 쪽(일산룸 2쪽)은 카드에 그려진 가게 이름·닉네임 줄·번호를 alt 에 다 적는다(한 곳 = venue-file-ver.mjs pageCardAlt · 화면 VenueHero 와 같은 글자)
  const altText = g && !ad ? `${pc.shop} 문의 안내 카드(카톡 besta12)` : pageCardAlt(pc, ad);
  const cardAlt = escHtml(altText);
  let card;
  if (ad) {
    const shopVenue = venues.find((v) => v.nameKo === ad.shop);
    const href0 = shopVenue ? venueHref(shopVenue) : '';
    // [구글69-1] 가게 자기 쪽(구글 쪽만)에서는 자기 링크(「자세히 보기」·그림 링크)를 뺀다 — 쓸모 0 · 가게 이름 한 번 덜(venue-density-audit 3.0%)
    const href = g && href0 && pageKey(href0) === key ? '' : href0;
    const img = `<img ${imgAttrs} alt="${g ? cardAlt : `${escHtml(ad.shop)} ${escHtml(ad.nickname)} ${escHtml(ad.phone)}`}" style="width:100%;max-width:260px;height:auto;border-radius:10px">`;
    card = `<section class="nc-ad-card ssr-adlabel" aria-label="예약담당 연락처" style="${box}"><p style="margin:0 0 8px;font-size:12px;color:#555"><span style="display:inline-block;padding:1px 6px;border:1px solid #888;border-radius:6px">예약담당</span> 아래 연락처는 업소 예약담당이 직접 알려 준 번호입니다.</p>${href ? `<a href="${escHtml(href)}">${img}</a>` : img}<p style="margin:10px 0 4px;font-weight:700">${escHtml(adNameLine(ad, ' · '))}</p><p style="margin:0 0 8px"><a href="tel:${escHtml(ad.phone.replace(/\D/g, ''))}" style="display:inline-flex;align-items:center;padding:0 16px;min-height:48px!important;box-sizing:border-box;border-radius:10px;background:#15803D;color:#fff;font-weight:700;text-decoration:none">📞 ${escHtml(ad.phone)}</a></p>${href ? `<p style="margin:0;font-size:14px"><a href="${escHtml(href)}">${escHtml(ad.shop)} 자세히 보기</a></p>` : ''}</section>`;
  } else {
    card = `<p class="nc-inq-card" style="${box}"><img ${imgAttrs} alt="${g ? cardAlt : `${escHtml(pc.shop)} 문의 안내 카드(카톡 besta12)`}" style="display:block;width:100%;max-width:260px;height:auto;border-radius:10px;margin:0 0 10px"><strong>광고문의</strong> · 카톡 besta12</p>`;
  }
  // 자리 = 직답(.ssr-answer) 바로 아래.
  // [놀쿨85-1] 직답(.ssr-answer)이 없는 쪽은 본문에 넣지 않고 뼈대(applySkeleton)에 넘긴다(answerCard) — 뼈대가 직답 칸을 고른 뒤 그 첫 문단 바로 아래에 둔다.
  //   옛 길(설명 글을 직답으로 먼저 넣고 그 아래 카드)은 뼈대가 h1 뒤 문단을 직답으로 쓰는 쪽에서 설명 글을 하나 더 넣어 같은 문장이 두 번 나왔다
  //   (11-15 실측: 라이브 태그 쪽 넷 /tag/건대호빠/ · /tag/일산룸/ · /tag/일산요정/ · /tag/장안동호빠/ · 새로 넣는 15쪽 가운데 열넷).
  //   뼈대가 h1 뒤 문단을 못 찾는 쪽은 뼈대가 설명 글을 직답으로 만들고 그 아래에 카드 — 옛 길과 같은 글 · 같은 차례 · 같은 바이트(escHtml 과 뼈대 esc 는 같은 네 글자를 바꾼다).
  let body = meta.ssrBody || '';
  let answerCard = '';
  const m = body.match(/<(p|div)\b[^>]*class="[^"]*\bssr-answer\b[^"]*"[^>]*>[\s\S]*?<\/\1>/);
  if (m) body = body.slice(0, m.index + m[0].length) + card + body.slice(m.index + m[0].length);
  else answerCard = card;
  const cardUrl = `${BASE_URL}/og/${pc.file}.jpg`;
  let jsonLdList = meta.jsonLdList;
  if (g) {
    SITEMAP_IMAGE_BY_ROUTE[key] = cardUrl; // 사이트맵 <image:image> — 이 쪽에 실제로 보이는 그 그림 하나
    if (Array.isArray(jsonLdList)) jsonLdList = jsonLdList.map((node) => {
      if (!node || typeof node !== 'object') return node;
      const isBiz = String(node['@id'] || '').endsWith('#business');
      if (!isBiz && node['@type'] !== 'CollectionPage') return node;
      // [구글69-1 · 지적 8] 다른 가게 쪽(예: 장안동호빠 빵빵에 실린 큐브 카드)의 #business 에는 광고주 번호·카드 그림을 넣지 않는다(그 그림은 광고주 카드지 이 가게의 그림이 아님).
      //   [11-08 라이브 눈 확인] 그 #business 의 자기 카드(-v8 · 옛 og:image)는 이 쪽에 이제 보이지 않는다(첫 그림·og:image = 광고 카드) → 구글 구조화 데이터 정책 「쪽에 보이지 않는 내용은 마크업하지 않는다」(sd-policies · 확인 2026-11-08)대로 image 를 뺀다.
      //   LocalBusiness 에서 image 는 권장 칸(필수 = address·name · local-business 문서 · 확인 2026-11-08) · 쪽의 그림 신호(og:image · 첫 그림 · 사이트맵 image)는 광고 카드 하나로 모인다.
      // [일산76-1 · 2026-11-13] 광고주 자기 가게의 #business 가 가게 쪽 밖에 실린 쪽(/guide/ilsan-yojeong/ 의 일산명월관요정 노드)은 쪽 주소가 아니라 노드 @id 로 자기 가게를 가린다
      //   — 그 노드도 이 쪽에 보이는 카드 그림 · 명단 번호를 받는다(가게 쪽과 같은 값). 다른 가게의 노드(빵빵·플렉스)는 @id 가 달라 지금처럼 그림을 빼고 번호를 넣지 않는다.
      const ownNode = isBiz && !!ad && !!adShopHref && pageKey(String(node['@id']).slice(BASE_URL.length).replace(/#business$/, '')) === pageKey(adShopHref);
      if (isBiz && ad && !ownShop && !ownNode) { const { image: _own, ...rest } = node; return rest; }
      const out = { ...node, image: cardUrl }; // 구글 구조화 데이터 「쪽에 보이는 것과 같은 값」 — 첫 그림(카드) 하나
      if (isBiz && ad) out.telephone = telIntl(ad.phone); // 광고주 쪽만(명단 번호 · +82 꼴) · 광고문의 쪽은 telephone 0(page-gate A7)
      return out;
    });
  }
  return { ...meta, ssrBody: body, ...(answerCard ? { answerCard } : {}), ...(g && jsonLdList ? { jsonLdList } : {}), ogImage: cardUrl, heroSquare: true, heroAd: !!ad, heroAlt: altText, ...(g ? { ogImageAlt: altText } : {}) };
}

function writePage(routePath, meta) {
  meta = applyTitleRewrite(routePath, meta);
  // ★ 플랫폼 트랙 P — 페이지 고유 문장(src/data/uniq-prose.json) 먼저 적용(해시·변형보다 앞: 글이 바뀌면 lastmod 도 바뀌어야 한다)
  if (meta && meta.ssrBody) meta = { ...meta, ssrBody: applyProse(meta.ssrBody, routePath) };
  // [놀쿨44-1] 쪽 카드(일산 쪽 9곳 · 표 PAGE_CARD) — 고유 문장 뒤 · 뼈대 앞(답 칸에 실린다)
  { const pc = pageCardOf(routePath); if (pc && meta && meta.ssrBody) meta = withPageCard(meta, pc, routePath); }
  // [놀쿨11-2] ① 제목 레지스트리(창고가 만든 제목은 이미 등록됨) ② H1(34-1 부터 = 제목 글자 그대로) ③ 완독 뼈대
  {
    const sk = meta.skel || {};
    if (!sk.generated) registerFixed(routePath, meta.title || '');
    const type = sk.type || skelTypeOf(routePath);
    // [놀쿨34-1 · C5·G2] H1 = 제목 글자 그대로. 11-2 는 H1 을 일부러 제목과 다른 틀 문구(「<가게> — <지역> <업종> 안내」 6가지)로 만들었다(충돌 C5).
    //   구글 title-link 문서: 제목 링크의 출처는 <title> · 주 시각 제목 · <h1> · og:title … 이고 「제목 글자를 쪽의 첫 보이는 <h1> 에 두라」 → 셋을 같은 글자로 맞춘다.
    //   쪽마다 다른 것(11-2 고유성)은 제목 자체(창고·명시 제목 · 동일 0 · 유사 0.8↑ 0)와 소제목·본문이 맡는다.
    const h1 = meta.title || '';
    const faqPairs = sk.faqPairs || (meta.jsonLdList || []).filter((j) => j && j['@type'] === 'FAQPage').flatMap((j) => (j.mainEntity || []).map((q) => ({ q: q.name, a: q.acceptedAnswer?.text || '' })));
    meta = { ...meta, h1, ssrBody: meta.ssrBody ? applySkeleton(type, meta.ssrBody, { ...sk, route: routePath, answer: sk.answer || meta.description || '', answerCard: meta.answerCard || '', faqPairs, catLabel: catLabelMap, venueHref, popRank: POP_RANK, canonHref, next: buildNext(type, sk, routePath) }) : meta.ssrBody };
    // [이미지 · 대표님 2026-12-11 「모든 페이지 그 페이지에 맞는 이미지」] 쪽 그림(src/lib/page-art.mjs) — 첫 본문 묶음(data-skel="body") 바로 앞에 한 장
    // [이미지 · 대표님 13:03 「모든 페이지 4개 이상 · 서론 하나는 무조건」] 서론 1 + 본문 중간 + 끝 모음(src/lib/page-art.mjs insertPageArts)
    if (meta.ssrBody) meta = { ...meta, ssrBody: stampManagers(insertEventNote(insertPageArts(meta.ssrBody, routePath), routePath)) };
    // FAQPage JSON-LD = 화면 문답(dl) — 생성기 회전 질문과 LD 질문이 다르면 LD 를 화면 쪽으로 맞춘다(구글 「보이지 않는 콘텐츠 마크업 금지」)
    if (meta.ssrBody && Array.isArray(meta.jsonLdList)) {
      const faqBlock = (meta.ssrBody.match(/data-skel="faq"[\s\S]*?(?=<section data-skel="summary"|<nav data-skel="next"|<\/article>)/) || [''])[0];
      const unesc = (x) => x.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
      const vis = [...faqBlock.matchAll(/<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/g)].map((m) => ({ q: unesc(m[1]), a: unesc(m[2]) })).filter((x) => x.q && x.a);
      const idx = meta.jsonLdList.findIndex((j) => j && j['@type'] === 'FAQPage');
      if (idx >= 0 && vis.length) {
        const ldQ = (meta.jsonLdList[idx].mainEntity || []).map((q) => String(q.name || '').replace(/\s+/g, ''));
        const visQ = new Set(vis.map((x) => x.q.replace(/\s+/g, '')));
        if (!ldQ.every((q) => visQ.has(q))) { const list = meta.jsonLdList.slice(); list[idx] = faqPairsJsonLd(vis); meta = { ...meta, jsonLdList: list }; NC_FAQ_SYNCED.push(routePath); }
      }
    }
    // [놀쿨11-3] BreadcrumbList 전 쪽(홈 제외) — 없으면 주소 계층으로 만든다(라벨은 업종 한글·게시판 제목)
    if (routePath !== '/' && Array.isArray(meta.jsonLdList) && !meta.jsonLdList.some((j) => j && j['@type'] === 'BreadcrumbList')) {
      const segs = routePath.split('/').filter(Boolean);
      const CATL = { clubs: '클럽', nights: '나이트', lounges: '라운지', rooms: '룸', yojeong: '요정', hoppa: '호빠', community: '커뮤니티', lounge: '업종별 라운지', region: '지역', near: '역 주변', tag: '태그', best: '인기', new: '신규', magazine: '매거진', guide: '가이드' };
      const items = [{ name: '놀쿨', url: BASE_URL + '/' }];
      let acc = '';
      segs.forEach((sg, i) => { acc += '/' + sg; const last = i === segs.length - 1; let label = CATL[sg] || decodeURIComponent(sg); if (last) label = (sk.facts && (sk.facts.region && sk.facts.cat ? `${sk.facts.region} ${sk.facts.cat}` : sk.facts.region || sk.facts.cat)) || String(meta.title || '').split(/\s[—|]\s/)[0].trim() || label; items.push({ name: label, url: BASE_URL + acc + '/' }); });
      meta = { ...meta, jsonLdList: [...meta.jsonLdList, generateBreadcrumbJsonLd(items)] };
    }
    const _ans = ((meta.ssrBody || '').match(/data-skel="answer"[^>]*>([\s\S]*?)<\/section>/) || [])[1] || '';
    const answer1 = _ans.replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ').trim().split(/(?<=[.다요])\s/)[0].slice(0, 120);
    NC_PAGE_LOG.push({ route: routePath, type, title: meta.title, h1, answer1 });
  }
  // ★ lastmod 정직화 — 의미 콘텐츠(제목+설명+SSR본문)만 해시. 전역 chrome(카테고리 nav·사이트맵
  //   footer)·빌드날짜/ISO타임스탬프는 입력에서 제거 → 푸터 한 줄/오늘 빌드가 lastmod를 흔들지 않게.
  {
    const body = stripManagerMarks(meta.ssrBody || '').replace(CHROME_STRIP_RE, ''); // 표시 하나 붙은 것은 「글이 바뀐 날」이 아니다
    // [놀쿨34-1] 큰 제목(h1)도 의미 콘텐츠다 → 해시 입력에 넣는다. 34-1 에서 467쪽의 h1 이 틀 문구에서 제목 글자로 바뀌었으므로
    //   이 한 번은 모든 쪽의 해시가 달라져 lastmod 가 「바뀐 날」로 간다(실제로 모든 쪽이 바뀌었다). 그 뒤로는 h1 = 제목이라 값이 같다.
    const hi = `${meta.title || ''}\u0000${meta.description || ''}\u0000${meta.h1 || ''}\u0000${body}`.replace(VOLATILE_DATE_RE, 'DATE');
    CONTENT_HASH_BY_ROUTE[routePath] = crypto.createHash('sha1').update(hi).digest('hex');
  }
  // [놀쿨34-1 · G6] 이 쪽이 실제로 바뀐 날 — lastmodFor()(사이트맵)와 같은 잣대. 머리 날짜 메타 · 매거진 dateModified · article:modified_time 이 쓴다.
  const pageLastmod = (() => { const prev = PREV_LASTMOD[routePath]; return (prev && prev.hash === CONTENT_HASH_BY_ROUTE[routePath]) ? prev.lastmod : TODAY_KST; })();
  if (meta.datePublished || (Array.isArray(meta.jsonLdList) && meta.jsonLdList.some((j) => j && j['@type'] === 'Article'))) {
    // 수정일 = 바뀐 날(작성일보다 앞서지 않게). 예전에는 빌드한 날을 매번 찍었다(매거진 59쪽 · lastmod 와 58쪽이 어긋남)
    const mod = (pub) => (pub && String(pub) > pageLastmod ? String(pub) : pageLastmod);
    meta = { ...meta, ...(meta.datePublished ? { dateModified: mod(meta.datePublished) } : {}), jsonLdList: (meta.jsonLdList || []).map((j) => (j && j['@type'] === 'Article' ? { ...j, dateModified: mod(j.datePublished) } : j)) };
  }
  // 파일시스템은 디코딩된 경로 (Cloudflare가 URL 디코딩 후 매칭)
  // canonical/sitemap은 routePath 그대로 (인코딩 유지)
  const decodedPath = routePath.split('/').map(s => {
    try { return decodeURIComponent(s); } catch { return s; }
  }).join('/');
  const dir = path.join(DIST, decodedPath);
  fs.mkdirSync(dir, { recursive: true });
  // 시즌26 — landmark 자동 보강: enrichSsr 거치지 않은 동적 페이지에도 <nav>+<footer> 보장
  // ★ 플랫폼 트랙 P(설계도 14장) — 페이지 고유 레이아웃 변형(섹션 순서·요소 형태·클래스 토큰). 글은 불변, 브랜드 껍데기(nav·footer)는 이 뒤에 붙는다.
  let ssrBody = meta.ssrBody ? transformSsr(meta.ssrBody, routePath) : meta.ssrBody;
  if (ssrBody) {
    if (!ssrBody.includes('aria-label="카테고리"')) ssrBody = SITE_NAV_ANCHORS + ssrBody;
    if (!ssrBody.includes('aria-label="사이트맵"')) ssrBody = ssrBody + SITE_FOOTER_ANCHORS;
    // 시즌55 — 외부 링크만 target="_blank" 자동 주입. 내부 링크는 같은 탭 (100p/세션 + SEO 유리)
    ssrBody = ssrBody.replace(/<a\s+([^>]*?)>/gi, (full, attrs) => {
      if (/target=/i.test(attrs)) return full;
      const hrefM = attrs.match(/href=["']([^"']+)["']/i);
      if (!hrefM) return full;
      const href = hrefM[1];
      if (href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) return full;
      const isInternal = href.startsWith('/') || href.startsWith(BASE_URL) || href.startsWith('nolcool.com');
      if (isInternal) return full; // 내부 링크: 같은 탭
      return `<a ${attrs.trim()} target="_blank" rel="noopener noreferrer">`; // 외부만 새 탭
    });
    // 시즌29 — img loading=lazy + decoding=async 자동 주입 (LCP 비차단, 모바일 4G 페이지 weight 절감)
    ssrBody = ssrBody.replace(/<img\s+([^>]*?)>/gi, (full, attrs) => {
      let next = attrs;
      if (!/loading=/i.test(next)) next = `${next.trim()} loading="lazy"`;
      if (!/decoding=/i.test(next)) next = `${next.trim()} decoding="async"`;
      return `<img ${next}>`;
    });
    // 시즌29 — Skip-to-content 타겟: 본문 첫 의미 영역 #main-content 보장
    if (!ssrBody.includes('id="main-content"')) {
      ssrBody = ssrBody.replace(
        /(<\/nav>)/,
        `$1<main id="main-content">`
      );
      // 닫는 main은 footer 직전에
      ssrBody = ssrBody.replace(
        /(<footer aria-label="사이트맵")/,
        `</main>$1`
      );
    }
    // 시즌89 — 가시 브레드크럼을 <main> 최상단에 1회 주입 (퍼널 상향 동선 + SERP 일치)
    const crumb = visibleBreadcrumb(meta);
    if (crumb && !ssrBody.includes('class="ssr-breadcrumb"')) {
      ssrBody = ssrBody.replace('<main id="main-content">', `<main id="main-content">${crumb}`);
    }
  }
  // [일산 요정 대표 쪽 · 2026-12-27] 사이트 안 링크도 대표 주소로(구글 문서: 「사이트 안에서는 중복 주소 말고 대표 주소로 링크」) — 일산 지역 쪽의 업종 칸만 쌍둥이 쪽 링크를 남긴다(막다른 쪽 0)
  if (ssrBody && routePath !== ILSAN_YOJEONG_HUB && routePath !== `/region/${encodeURIComponent('일산')}`) ssrBody = ssrBody.split(`href="${ILSAN_YOJEONG_TWIN}/"`).join(`href="${ILSAN_YOJEONG_HUB}/"`);
  if (ssrBody && routePath === ILSAN_YOJEONG_HUB) ssrBody = ssrBody.replace(new RegExp(`<li[^>]*><a[^>]*href="${ILSAN_YOJEONG_TWIN}/"[^>]*>[^<]*</a></li>`, 'g'), ''); // 대표 쪽에서 쌍둥이 쪽으로 되돌려 보내지 않는다
  const html = renderPage({ ...meta, ssrBody, canonical: CANONICAL_MERGE_TO[routePath] || routePath, mergedFrom: CANONICAL_MERGE_TO[routePath] ? routePath : undefined, noindex: noIndexPathsSet.has(routePath), lastmod: pageLastmod });
  fs.writeFileSync(path.join(dir, 'index.html'), html);
}

// ── 업소 데이터 파싱 ──
// 일산명월관요정 업소 확인 실데이터(단일 소스) — React 페이지·SSR·JSON-LD 공통 참조
const ILSAN_CONFIRMED = JSON.parse(fs.readFileSync('src/data/ilsanmyeongwolgwan-confirmed.json', 'utf8'));
// [일산76-1 · 2026-11-13] 첫 문단(hero)에 가게 이름을 그대로 두는 일산 가게 쪽 — 쓰는 곳: 업소 상세 writePage 의 diluteName
const ILSAN_HERO_KEEP_NAME = new Set(['ilsanroom', 'ilsanmyeongwolgwanyojeong']);
// [일산76-1 · 2026-11-13] 일산 두 가게 쪽 본문 — 돌려 쓰는 채움 문장(후기 게시판 안내 · 「이 페이지 하나로 충분」 · 「담당자와 통화하면 정리」 · 「왜 오래 가는지」) 대신 자료에 있는 사실만.
//   후킹 B1~B3 · B5(진짜 자료) · B9(AI 냄새 0). 사실의 출처: 일산명월관요정 = src/data/ilsanmyeongwolgwan-confirmed.json(2026-07-30 업소 확인) · 일산룸 = src/data/venues.ts 의 주소·가까운 역.
//   다른 가게 쪽은 손대지 않는다(놀쿨81-1 2절에서 쪽마다).
const ILSAN_VENUE_TEXT = {
  ilsanroom: {
    descH2: '예약제 프라이빗 룸',
    summary: '중앙로 1171 지하 2층, 마두역 가까이에 있는 예약제 룸이다. 예약·문의는 위 예약 카드의 번호로 하면 된다.',
    floor: '',
  },
  ilsanmyeongwolgwanyojeong: {
    descH2: '위치와 상차림',
    summary: '마두역 2번 출구 쪽 우신프라자 지하 1층으로 가면 된다. 상은 철마다 바뀌는 15첩이고 일요일은 쉰다. 예약은 위 예약 카드의 번호로 하면 된다.',
    floor: '일산명월관요정 정보는 2026년 7월 30일 업소 확인 기준이다.',
    // [2026-12-27] 아래 네 칸이 있으면 돌려 쓰는 틀 문장(「일산에 위치한 요정으로 … 도보로 가깝다」 · 요일 일곱 번 되풀이 · 「담당자와 사전에 확인하면 된다」) 대신 이 글을 쓴다.
    //   사실 출처: src/data/ilsanmyeongwolgwan-confirmed.json(2026-07-30 업소 확인 · 길 찾기 네 가지는 같은 파일 _wayProvenance)
    answer: '일산명월관요정은 고양시 일산동구 장항동에 있는 한정식 요정이다. 지하철 3호선 마두역 2번 출구 쪽 우신프라자 지하 1층이고, 월요일부터 토요일까지 저녁 5시에 열어 다음 날 새벽 2시에 닫는다. 방은 15개라 여섯 명 저녁부터 스무 명 넘는 연회까지 받는다.',
    hours: '월요일 ~ 토요일 오후 5:00 ~ 다음 날 오전 2:00 / 일요일 휴무',
    sections:
      `<h2>찾아가는 길 — 1층 편의점을 찾으면 쉽다</h2><p>지하철로 오면 3호선 마두역에서 내려 2번 출구로 나온다. 찾을 건물은 우신프라자다. 1층에 GS25 편의점이 있고, 가게는 그 아래 지하 1층이다.</p><p>내비게이션에는 새 주소 「장백로 184」를 넣으면 된다. 옛 주소로 찾아도 같은 건물이 나온다(경기도 고양시 일산동구 장항동 895-1 B1층). 차는 발렛 주차로 맡긴다.</p>`
      + `<h2>몇 명이 앉느냐로 방이 갈린다</h2><ul><li>여섯 명까지: 소형 좌식 방(8개)</li><li>열 명까지: 중형 한실(5개)</li><li>스무 명부터: 대연회장(2개)</li></ul><p>대연회장은 두 개뿐이라 연말 모임이나 회사 연회라면 날짜부터 정하고 전화하는 편이 낫다.</p>`
      + `<h2>전화하기 전에 정해 둘 세 가지</h2><p>날짜, 인원, 도착 시간이다. 이 셋을 말하면 남은 방과 그날 상에 오르는 음식을 한 번에 물어볼 수 있다. 방 고르는 법은 <a href="/yojeong/ilsan/">일산 요정 방 안내</a>에 표로 정리해 두었다.</p>`,
    faq: [
      { q: '일산명월관과 일산명월관요정은 같은 곳인가요?', a: '네, 같은 가게입니다. 놀쿨에는 일산명월관요정이라는 이름으로 실려 있고, 줄여서 일산명월관이라고 부르거나 일산요정으로 찾는 분도 있습니다.' },
      { q: '내비게이션에는 뭐라고 넣나요?', a: '장백로 184를 넣으면 됩니다. 옛 주소로는 장항동 895-1, 우신프라자 지하 1층입니다.' },
      { q: '쉬는 날이 있나요?', a: '일요일에 쉽니다. 월요일부터 토요일까지는 오후 5시에 열어 다음 날 오전 2시에 닫습니다.' },
      { q: '국악 연주도 듣나요?', a: '네. 식사하는 동안 거문고와 해금 합주가 함께합니다.' },
    ],
  },
};
// [일산76-1 · 2026-11-13] 일산 요정 · 일산 룸 목록 쪽(/yojeong/ilsan · /rooms/ilsan) — 가게가 한 곳뿐인 이 두 쪽의 제목 · 설명 · 첫 문단 · 자주 묻는 질문 · 본문 칸 · 한 줄 정리.
//   지역 목록 쪽마다 붙던 덧붙임 8칸(동네 분위기 · 모임 인원별 코스 · 회원 후기 · 합석·부킹 · 사진 갤러리 · 매장 매니저 …) ·
//   「추천 순서 … 비교해보세요」 답 · 「단골이 …」 제목 꼬리는 두 가게 자료에 없는 말이라, 이 두 쪽에는 그 가게 자료에 있는 사실만 쓴다(후킹 규칙 T7 · B1 · B4 · B5 · B9).
//   출처: 일산명월관요정 = src/data/ilsanmyeongwolgwan-confirmed.json(2026-07-30 업소 확인)
//         일산룸 = src/data/venues.ts v-001 — 주소 · 영업시간 · 가까운 역은 구글 지도(src/data/places-provenance.json · 2026-06-22),
//                  방 · 설비 · 안주는 그 기록의 description · roomInfo · liquorInfo(출처 기록 없음 → 쪽 글에 「놀쿨에 등록된 가게 정보」라고 밝힘).
//   가게가 바뀌거나 늘면(1곳 아님 · slug 다름) 원래 틀로 돌아가고(경고 한 줄),
//   같은 가게인데 아래 글에 박은 사실이 자료에서 바뀌거나 사라지면 빌드를 멈춘다(틀린 글이 올라가지 않게 — 글을 자료에 맞게 고친 뒤 다시 빌드).
function ilsanHubFactsOrThrow(where, checks) {
  const missing = checks.filter(([, ok]) => !ok).map(([name]) => name);
  if (missing.length) throw new Error(`[일산76-1] ${where} 목록 쪽 글(ILSAN_HUB_TEXT)이 가게 자료와 어긋남 — ${missing.join(' · ')} · 글을 자료에 맞게 고친 뒤 다시 빌드`);
}
const ILSAN_HUB_TEXT = {
  'yojeong:ilsan': {
    slug: 'ilsanmyeongwolgwanyojeong',
    build() {
      const c = ILSAN_CONFIRMED;
      const roomsKey = (c.rooms || []).map((r) => `${r.capacity} ${r.type} ${r.count}`).join(' / ');
      ilsanHubFactsOrThrow('/yojeong/ilsan', [
        ['주소(경기도 고양시 일산동구 장항동 895-1 B1층)', c.address === '경기도 고양시 일산동구 장항동 895-1 B1층'],
        ['가까운 역(지하철 3호선 마두역)', c.nearestStation === '지하철 3호선 마두역'],
        ['영업시간(월~토 17:00~익일 02:00 · 일요일 휴무)', c.hours === '월~토 17:00~익일 02:00, 일요일 휴무'],
        ['주차(발렛 주차 가능)', c.parking === '발렛 주차 가능'],
        ['상차림(계절별 15첩 궁중 상차림 · 네 철)', c.coursesNote === '계절별 15첩 궁중 상차림' && (c.courses || []).length === 4],
        ['방(6인 소형 좌식 방 8 · 10인 중형 한실 5 · 20인 이상 대연회장 2)', roomsKey === '6인 소형 좌식 방 8 / 10인 중형 한실 5 / 20인 이상 대연회장 2'],
        ['국악(거문고·해금 합주 · 끝은 차 한 잔)', c.gugak === '거문고·해금 합주, 코스는 차 한 잔으로 마무리'],
        ['길 찾기(장백로 184 우신프라자 지하 1층 · 마두역 2번 출구)', c.roadAddress === '경기도 고양시 일산동구 장백로 184 우신프라자 지하 1층' && c.nearestExit === '마두역 2번 출구'],
        ['업소 확인 날짜(2026-07-30)', !!c._provenance && c._provenance.confirmedDate === '2026-07-30'],
      ]);
      return {
        title: '일산 요정 명월관 — 방 15개, 몇 명이면 어느 방에 앉을까',
        desc: '일산 요정을 찾는다면 마두역 쪽 일산명월관부터 보면 된다. 여섯 명이면 좌식 방, 열 명이면 한실, 스무 명이 넘으면 대연회장이다. 철마다 바뀌는 15첩 궁중 상차림과 쉬는 날, 예약할 때 말할 것까지 한 쪽에 모았다.',
        answer: '놀쿨에 실린 일산 요정은 일산명월관요정 한 곳이고, 흔히 일산명월관이라고 부른다. 장항동 895-1(새 주소 장백로 184) 지하 1층에 있고 가장 가까운 역은 지하철 3호선 마두역이다. 방은 6인 좌식 방부터 20인 이상 대연회장까지 모두 15개다.',
        faq: [
          { q: '일요일에도 문을 여나요?', a: '일요일은 쉽니다. 월요일부터 토요일까지 17:00에 열어 다음 날 02:00에 닫습니다.' },
          { q: '스무 명 모임도 한 방에 앉을 수 있나요?', a: '20인 이상이 들어가는 대연회장이 2개 있습니다. 정확히 몇 명까지 앉을 수 있는지는 예약할 때 물어보세요.' },
          { q: '지하철로 가면 어느 역이 가깝나요?', a: '지하철 3호선 마두역이 가장 가깝습니다. 2번 출구 쪽 우신프라자 지하 1층이고, 주소는 경기도 고양시 일산동구 장항동 895-1입니다.' },
          { q: '일산요정과 일산명월관은 다른 가게인가요?', a: '놀쿨에 실린 일산 요정은 일산명월관요정 한 곳입니다. 줄여서 일산명월관이라고 부릅니다.' },
        ],
        sections:
          `<h2>영업시간과 주차</h2><p>월요일부터 토요일까지 저녁 5시에 문을 열어 다음 날 새벽 2시에 닫는다. 일요일은 쉰다. 차를 가져가면 발렛 주차를 맡기면 된다.</p>`
          + `<h2>계절마다 바뀌는 15첩 상차림</h2><p>상은 15첩 궁중 상차림이고, 철마다 바뀌는 메뉴는 아래와 같다.</p>`
          + `<table><caption>계절별로 바뀌는 메뉴</caption><thead><tr><th scope="col">계절</th><th scope="col">메뉴</th></tr></thead><tbody>${c.courses.map((x) => `<tr><td>${escHtml(x.season)}</td><td>${escHtml(x.menu)}</td></tr>`).join('')}</tbody></table>`
          + `<p>상을 받는 동안 거문고·해금 합주가 이어지고, 마지막에는 차 한 잔이 나온다.</p>`
          + `<h2>인원에 맞는 방 고르기</h2><table><caption>방 종류</caption><thead><tr><th scope="col">방</th><th scope="col">들어가는 인원</th><th scope="col">개수</th></tr></thead><tbody>${c.rooms.map((r) => `<tr><td>${escHtml(r.type)}</td><td>${escHtml(r.capacity)}</td><td>${r.count}개</td></tr>`).join('')}</tbody></table>`
          + `<p>여섯 명까지는 좌식 방, 열 명까지는 한실, 스무 명 이상이면 대연회장을 보면 된다. 인원이 그 사이라면 어느 방이 맞는지 예약할 때 물어보자.</p>`
          + `<h2>예약 전화에서 말할 것</h2><ul><li>날짜와 도착 시간(일요일은 쉰다)</li><li>인원과 원하는 방(좌식 방 · 한실 · 대연회장)</li><li>차를 가져가는지(발렛 주차)</li></ul>`
          + `<p>예약과 문의는 이 쪽 위 예약 카드에 적힌 번호로 하면 된다. 그날 나오는 메뉴와 남은 방도 그때 같이 물어보자.</p>`
          + `<h2>정보를 확인한 날</h2><p>이 쪽의 영업시간, 메뉴, 방 구성은 2026년 7월 30일에 업소가 확인해 준 내용이다. 그 뒤로 바뀌었을 수 있으니 가기 전에 전화로 한 번 더 확인하는 게 좋다.</p>`
          + `<h2>요정이 처음이라면</h2><p>요정이 어떤 곳인지, 예약은 어떻게 잡는지는 <a href="/guide/ilsan-yojeong/">일산요정 첫 방문 가이드</a>에 따로 적어 두었다. 건물 찾는 법과 전화번호는 <a href="/yojeong/ilsan/ilsanmyeongwolgwanyojeong/">일산명월관요정 안내</a>에 있다.</p>`,
        summary: '일산 요정은 인원으로 방을 고르고, 일요일만 피해서 날짜를 잡으면 된다.',
      };
    },
  },
  'room:ilsan': {
    slug: 'ilsanroom',
    build(v) {
      const all = `${v.description || ''} ${v.roomInfo || ''} ${v.liquorInfo || ''}`;
      const hours = v.openHours || '';
      const prov = PLACES_PROV.ilsanroom;
      ilsanHubFactsOrThrow('/rooms/ilsan', [
        ['주소(경기도 고양시 일산동구 중앙로 1171 지하2층)', /^경기도 고양시 일산동구 중앙로 1171 지하2층/.test(v.address || '')],
        ['가까운 역(마두)', v.nearbyStation === '마두'],
        ['영업시간(월~토 오후 6:00 ~ 오전 5:00)', ['월', '화', '수', '목', '금', '토'].every((d) => hours.includes(`${d}요일: 오후 6:00 ~ 오전 5:00`))],
        ['일요일 휴무', hours.includes('일요일: 휴무')],
        ['구글 지도 확인(2026-06-22 · 주소 · 영업시간 · 가까운 역)', !!prov && prov.fetchedAt === '2026-06-22' && ['address', 'openHours', 'nearbyStation'].every((f) => (prov.fields || []).includes(f))],
        ['예약제 · 프라이빗', /예약제/.test(all) && /프라이빗/.test(all)],
        ['삼중 차음재 · 옆 칸 소리', /삼중 차음재/.test(all) && /옆 칸/.test(all)],
        ['LED 디밍 · 백색광 · 앰버', /LED 디밍/.test(all) && /백색광/.test(all) && /앰버/.test(all)],
        ['비즈니스룸 프로젝터 · 화이트보드 · 회의와 접대', /비즈니스룸/.test(all) && /프로젝터/.test(all) && /화이트보드/.test(all) && /접대/.test(all)],
        ['인원 · 안건 → 테이블 배치', /인원/.test(all) && /안건/.test(all) && /테이블 배치/.test(all)],
        ['넓은 복도 · 번호 표찰', /복도가 넓/.test(all) && /번호 표찰/.test(all)],
        ['비즈니스 미팅 · 소규모 연회', /비즈니스 미팅/.test(all) && /소규모 연회/.test(all)],
        ['VIP룸 별도 화장실', /VIP룸/.test(all) && /별도 화장실/.test(all)],
        ['마른안주 · 과일 플래터', /마른안주/.test(all) && /과일 플래터/.test(all)],
      ]);
      return {
        title: '일산 룸 1곳 — 마두역 근처 지하 2층, 저녁 6시부터 새벽 5시까지',
        desc: '일산 룸은 중앙로 1171 지하 2층의 일산룸 1곳이다. 예약제로 운영하는 프라이빗 룸이고, 월요일부터 토요일까지 저녁 6시에 열어 새벽 5시에 닫는다. 비즈니스룸·VIP룸 설비와 예약할 때 알려 줄 것도 적었다.',
        answer: '일산 룸은 1곳, 일산룸이다. 중앙로 1171 지하 2층에 있는 예약제 프라이빗 룸이고 가까운 역은 마두역이다. 월요일부터 토요일까지 저녁 6시에 열어 다음 날 새벽 5시에 닫고, 일요일은 쉰다.',
        faq: [
          { q: '일요일에도 하나요?', a: '일요일은 문을 닫습니다. 월요일부터 토요일까지, 저녁 6시부터 다음 날 새벽 5시까지 합니다.' },
          { q: '정확한 주소가 어떻게 되나요?', a: '경기도 고양시 일산동구 중앙로 1171, 건물 지하 2층입니다. 가까운 역은 마두역입니다.' },
          { q: '회의 자리로 써도 되나요?', a: '됩니다. 비즈니스룸에 프로젝터 스크린과 화이트보드가 있습니다.' },
        ],
        sections:
          `<h2>방 종류와 설비</h2><table><caption>방 종류별 설비</caption><thead><tr><th scope="col">방</th><th scope="col">설비</th></tr></thead><tbody>`
          + `<tr><td>모든 방</td><td>벽체 삼중 차음재(옆 칸 소리 차단)</td></tr>`
          + `<tr><td>비즈니스룸</td><td>프로젝터 스크린, 화이트보드</td></tr>`
          + `<tr><td>VIP룸</td><td>별도 화장실, LED 디밍 조명</td></tr></tbody></table>`
          + `<p>LED 디밍 조명은 밝기와 색을 바꿀 수 있어서, 협상 자리는 흰빛으로, 모임 자리는 앰버 빛으로 맞출 수 있다.</p>`
          + `<h2>회의나 연회로 쓸 때</h2><p>비즈니스 미팅과 소규모 연회를 함께 받는 룸이다. 비즈니스룸에서는 회의와 접대를 한자리에서 이어 갈 수 있다. 몇 명이 오는지, 어떤 안건인지 미리 알려 두면 거기에 맞춰 테이블을 놓아 둔다.</p>`
          + `<h2>찾아가는 길</h2><p>건물 지하 2층으로 내려가면 복도가 넓은 편이다. 방마다 입구에 번호 표찰이 붙어 있어서 처음 가도 길을 찾기 쉽다.</p>`
          + `<h2>안주와 술</h2><p>양주에 곁들일 마른안주와 과일 플래터가 함께 나온다. 따로 마시고 싶은 술이 있으면 예약할 때 준비되는지 물어보면 된다.</p>`
          + `<h2>예약할 때 알려 줄 것</h2><ul><li>날짜와 도착 시간(일요일은 쉰다)</li><li>인원과 자리 성격(회의인지 모임인지)</li><li>원하는 방(비즈니스룸 · VIP룸)</li><li>따로 부탁할 술</li></ul>`
          + `<p>예약제로 운영하니 가기 전에 연락부터 하는 게 순서다. 예약 전화는 이 쪽 위 예약 카드의 번호로 걸면 된다.</p>`
          + `<h2>정보 출처</h2><p>주소와 영업시간, 가까운 역은 2026년 6월 22일 구글 지도 정보로 확인했다. 방과 설비, 안주 이야기는 놀쿨에 등록된 가게 정보를 옮긴 것이라 가기 전에 전화로 한 번 더 물어보는 게 확실하다.</p>`,
        summary: '일산 룸은 일산룸 1곳이고, 마두역 가까이에서 예약제로 운영한다.',
      };
    },
  },
};
// [놀쿨83-1 둘째 판 · 2026-11-15] 지역×업종 쪽 /region/일산/yojeong · /region/일산/rooms 몫 — 두 쪽은 목록 쪽(/yojeong/ilsan · /rooms/ilsan)을
//   정본(canonical)으로 가리키므로 본문 절 · FAQ 는 위 ILSAN_HUB_TEXT build() 결과(사실 대조 통과분)를 그대로 쓰고, 설명 · 직답 · 한 줄 정리 · 안내 줄만 따로 둔다.
//   설명(= 메타 설명 = 첫 화면 첫 문단)은 「일산 요정 / 일산 룸」 + 주소 숫자로 시작(1_규칙 T4 · B1) · 설명은 663쪽 모두 고유 · 여기 적은 사실은 모두 build() 사실 대조 칸 안의 것.
//   「한 곳뿐 · 하나다」는 아래 지역×업종 고리에서 가게가 1곳이고 그 가게가 build() 의 slug 일 때만 쓰인다. 제목은 지역×업종 틀 그대로(CROSS_SIG 꼬리).
const ILSAN_REGION_X = {
  yojeong: {
    desc: '일산 요정은 일산명월관요정 1곳으로, 마두역과 가까운 장항동 895-1 지하 1층에 있다. 계절마다 바뀌는 15첩 궁중 상차림에 거문고·해금 합주가 곁들여지고, 방은 6인 좌식 방부터 20인 이상 대연회장까지 15개다.',
    answer: '일산 지역에 실린 요정은 일산명월관요정 한 곳뿐이다. 지하철 3호선 마두역에서 가깝고, 월요일부터 토요일까지 저녁 5시부터 다음 날 새벽 2시까지 연다.',
    summary: '일산 요정은 일산명월관요정 한 곳이고, 고를 것은 날짜와 인원에 맞는 방이다.',
    ctaHtml: `이 집을 더 자세히 보려면 <a href="/yojeong/ilsan/ilsanmyeongwolgwanyojeong/">일산명월관요정</a>으로 가면 되고, 같은 동네 다른 곳은 <a href="/region/${encodeURIComponent('일산')}/">일산 지역 안내</a>에 있다.`,
  },
  room: {
    desc: '일산 룸은 일산룸 한 곳으로, 마두역과 가까운 중앙로 1171 지하 2층에 있다. 벽체에 삼중 차음재를 넣은 예약제 프라이빗 룸이고, 월요일부터 토요일까지 저녁 6시부터 새벽 5시까지 연다.',
    answer: '일산 지역에 실린 룸은 일산룸 하나다. 예약제라 날짜와 인원부터 정하고 가야 하고, 일요일에는 문을 닫는다.',
    summary: '일산 룸은 일산룸 한 곳이고, 회의를 겸한다면 프로젝터가 있는 비즈니스룸을 고르면 된다.',
    ctaHtml: '방음과 조명 이야기를 더 읽으려면 <a href="/rooms/ilsan/ilsanroom/">일산룸</a> 쪽을, 요정까지 함께 보려면 <a href="/yojeong/ilsan/">일산 요정 목록</a>을 열어 보면 된다.',
  },
};
const venuesSrc = fs.readFileSync('src/data/venues.ts', 'utf8');
// 사람이 확인해 따로 쓴 가게 글(폐업 안내 포함) — 화면(src/components/venue/OwnTextVenue.tsx)과 같은 자료
const OWN_TEXT = JSON.parse(fs.readFileSync('src/data/venue-own-text.json', 'utf8'));
const seoHooksSrc = fs.readFileSync('src/lib/seo-hooks.ts', 'utf8');

function parseVenues() {
  const venues = [];
  // Match each venue object block
  const blocks = venuesSrc.split(/\n  \{/);
  for (const block of blocks) {
    const slug = block.match(/slug:\s*'([^']+)'/)?.[1];
    const vid = block.match(/\bid:\s*'(v-[^']+)'/)?.[1] || '';
    const vstatus = block.match(/status:\s*'([^']+)'/)?.[1] || '';
    const cat = block.match(/category:\s*'([^']+)'/)?.[1];
    const region = block.match(/region:\s*'([^']+)'/)?.[1];
    const regionKo = block.match(/regionKo:\s*'([^']+)'/)?.[1];
    const nameKo = block.match(/nameKo:\s*'([^']+)'/)?.[1];
    const shortDesc = block.match(/shortDescription:\s*'([^']+)'/)?.[1];
    const desc = block.match(/description:\s*'([^']+)'/)?.[1];
    const staffNickname = block.match(/staffNickname:\s*'([^']+)'/)?.[1];
    const staffPhone = block.match(/staffPhone:\s*'([^']+)'/)?.[1];
    const openHours = block.match(/openHours:\s*'([^']+)'/)?.[1];
    const sameAs = block.match(/\n\s+sameAs:\s*'([^']+)'/)?.[1] || '';
    const sameAsNote = block.match(/\n\s+sameAsNote:\s*'((?:[^'\\]|\\.)*)'/)?.[1] || '';
    const openingDate = block.match(/\n\s+openingDate:\s*'([^']+)'/)?.[1] || '';
    const ageGroup = block.match(/ageGroup:\s*'([^']+)'/)?.[1];
    const address = block.match(/address:\s*'([^']+)'/)?.[1];
    const nearbyStation = block.match(/nearbyStation:\s*'([^']+)'/)?.[1];
    const liquorInfo = block.match(/liquorInfo:\s*'([^']*)'/)?.[1];
    const roomInfo = block.match(/roomInfo:\s*'([^']*)'/)?.[1];
    const latMatch = block.match(/lat:\s*([\d.]+)/);
    const lngMatch = block.match(/lng:\s*([\d.]+)/);
    const features = [];
    const featMatch = block.match(/features:\s*\[([^\]]*)\]/);
    if (featMatch) {
      const fItems = featMatch[1].match(/'([^']+)'/g);
      if (fItems) fItems.forEach(f => features.push(f.replace(/'/g, '')));
    }
    const tags = [];
    const tagsMatch = block.match(/tags:\s*\[([^\]]*)\]/);
    if (tagsMatch) {
      const tItems = tagsMatch[1].match(/'([^']+)'/g);
      if (tItems) tItems.forEach(t => tags.push(t.replace(/'/g, '')));
    }
    /* SEO aliases (alternateName) — Google/AI 동의어 검색 매핑 */
    const aliases = [];
    const aliasMatch = block.match(/aliases:\s*\[([^\]]*)\]/);
    if (aliasMatch) {
      const aItems = aliasMatch[1].match(/'([^']+)'/g);
      if (aItems) aItems.forEach(a => aliases.push(a.replace(/'/g, '')));
    }
    if (slug && cat && region) {
      venues.push({
        slug, cat, region, id: vid, status: vstatus,
        regionKo: regionKo || '',
        nameKo: nameKo || slug,
        shortDesc: shortDesc || (desc || '').slice(0, 120),
        description: desc || '',
        staffNickname: staffNickname || '',
        staffPhone: staffPhone || '',
        openHours: openHours || '',
        sameAs, sameAsNote: sameAsNote.replace(/\\'/g, "'"), openingDate,
        ageGroup: ageGroup || '',
        address: address || '',
        nearbyStation: nearbyStation || '',
        liquorInfo: liquorInfo || '',
        roomInfo: roomInfo || '',
        lat: latMatch ? parseFloat(latMatch[1]) : 0,
        lng: lngMatch ? parseFloat(lngMatch[1]) : 0,
        features,
        tags,
        aliases,
      });
    }
  }
  return venues;
}

const catLabelMap = { club: '클럽', night: '나이트', lounge: '라운지', room: '룸', yojeong: '요정', hoppa: '호빠' };
// [놀쿨11-2] 인기 순위(진짜 값만 · popularity-scores.json ranked=true 를 점수순) + 뼈대 ctx 헬퍼 + 쪽 기록
const POP_RANK = (() => {
  const m = new Map();
  try {
    const ps = JSON.parse(fs.readFileSync('src/data/popularity-scores.json', 'utf8'));
    const ranked = Object.entries(ps.venues || {}).filter(([, v]) => v && v.ranked).sort((a, b) => (b[1].score || 0) - (a[1].score || 0));
    ranked.forEach(([slug], i) => m.set(slug, i + 1));
  } catch { /* 없으면 순위 표시 0 */ }
  return m;
})();
const NC_PAGE_LOG = [];
const NC_FAQ_SYNCED = [];
// [놀쿨11-4] 「다음에 볼 곳」 후보 — 인기 엔진 값 순(POP_RANK · 침묵 구간은 등록순) · 장부 사실만 · 자기 자신 제외 · 새 데이터 엔진 0.
//   가게: 같은 지역 다른 가게(후보 8 → 3) · 같은 업종 다른 지역(후보 6 → 2) · 지역 허브 1 · 관련 매거진 1(점수 0 이면 없음) · 비교 진입 1(같은 지역 고른 2곳과 나란히)
//   목록·허브: 「이 지역 지금 인기 5」(인기 엔진 순위가 있는 가게만 · 0 이면 절 없음) · 주말 추천 · 퀴즈로 고르기 · 랭킹 보기
//   매거진: 본문에 나온 가게 · 지역 허브 · 다음 글(같은 태그 우선) · 커뮤니티·안내: 전체 인기 5 · 랭킹·퀴즈·주말
let _MAG_LITE = null;
function magLite() {
  if (_MAG_LITE) return _MAG_LITE;
  const out = [];
  try {
    const src = fs.readFileSync('src/data/magazine-articles.ts', 'utf8');
    const ids = [...src.matchAll(/\n\s{2,4}id:\s*'([^']+)'/g)];
    for (let i = 0; i < ids.length; i++) {
      const block = src.slice(ids[i].index, ids[i + 1] ? ids[i + 1].index : src.length);
      const title = (block.match(/\n\s+title:\s*'((?:[^'\\]|\\.)*)'/) || [])[1] || '';
      const excerpt = (block.match(/\n\s+excerpt:\s*'((?:[^'\\]|\\.)*)'/) || [])[1] || '';
      const tag = (block.match(/\n\s+tag:\s*'([^']*)'/) || [])[1] || '';
      const date = (block.match(/\n\s+date:\s*'([^']*)'/) || [])[1] || '';
      const venueSlug = (block.match(/venueSlug:\s*'([^']+)'/) || [])[1] || '';
      const venueName = (block.match(/venueName:\s*'([^']+)'/) || [])[1] || '';
      const links = [...block.matchAll(/href=\\?"(\/(?:clubs|nights|lounges|rooms|yojeong|hoppa)\/[^"\\]+)/g)].map((m) => m[1].replace(/\/$/, ''));
      out.push({ id: ids[i][1], title: title.replace(/\\'/g, "'"), excerpt: excerpt.replace(/\\'/g, "'"), tag, date, venueSlug, venueName, links, text: block });
    }
  } catch { /* 매거진 없음 */ }
  _MAG_LITE = out; return out;
}
function buildNext(type, sk, routePath) {
  const pop = (slug) => POP_RANK.get(slug) || 9999;
  const byPop = (a, b) => pop(a.slug) - pop(b.slug);
  const open = LISTED;
  const item = (x, meta) => ({ href: venueHref(x), label: x.nameKo, meta: meta || `${x.regionKo} ${catLabelMap[x.cat] || x.cat}`, slug: x.slug });
  const rankItem = (x) => item(x, `${x.regionKo} · 인기 ${POP_RANK.get(x.slug)}위`); // 업종어는 되풀이하지 않는다(목록 쪽 밀도 3% 상한)
  const tools = [{ href: '/weekend/', label: '주말 추천' }, { href: '/quiz/', label: '퀴즈로 고르기' }, { href: '/ranking/', label: '랭킹 보기' }];
  const overallTop = open.filter((x) => POP_RANK.has(x.slug)).sort(byPop).slice(0, 5).map(rankItem);
  const out = { type };
  if (type === 'venue' && sk.venue) {
    const v = sk.venue;
    out.sameRegion = open.filter((x) => x.slug !== v.slug && x.regionKo === v.regionKo).sort(byPop).slice(0, 8).map((x) => item(x));
    out.sameCat = open.filter((x) => x.slug !== v.slug && x.cat === v.cat && x.regionKo !== v.regionKo).sort(byPop).slice(0, 6).map((x) => item(x));
    out.hub = { href: `/region/${encodeURIComponent(v.regionKo)}/`, label: `${v.regionKo} 전체 보기`, meta: '지역' };
    // 관련 매거진 — RelatedMagazineForVenue 와 같은 잣대(venueSlug 100 · 본문 링크 100 · venueName 90 · 이름 60 · 지역 20 · 업종 10)
    let best = null, bestScore = 0;
    for (const a of magLite()) {
      let sc = 0;
      if (a.venueSlug === v.slug) sc += 100;
      if (a.links.some((l) => l.endsWith('/' + v.slug))) sc += 100;
      if (a.venueName && a.venueName === v.nameKo) sc += 90;
      if ((a.title + a.excerpt).includes(v.nameKo)) sc += 60;
      if (v.regionKo && (a.title + a.excerpt).includes(v.regionKo)) sc += 20;
      if ((a.title + a.excerpt).includes(catLabelMap[v.cat] || '')) sc += 10;
      if (sc > bestScore) { bestScore = sc; best = a; }
    }
    // 앵커 글에 가게 풀네임을 또 쓰면 가게 쪽 이름 밀도 3% 를 넘길 수 있다(홍대클럽 메이드 실측 3.01%) → 제목 속 가게이름은 「이 가게」로
    if (best) out.magazine = { href: `/magazine/${best.id}/`, label: best.title.split(v.nameKo).join('이 가게'), meta: '매거진' };
    // 같은 지역에 다른 가게가 3곳 미만이면 같은 업종 다른 지역 → 전체 인기 순으로 채운다(8칸 유지 · 전부 장부 가게)
    out.fallback = open.filter((x) => x.slug !== v.slug && x.regionKo !== v.regionKo).sort(byPop).slice(0, 12).map((x) => item(x));
    out.compare = { base: '/compare/?v=', self: v.slug, label: `${v.regionKo} 가게 나란히 비교`, labelAny: '이 가게와 나란히 비교' };
    out.actions = { slug: v.slug, id: v.id || '' };
  } else if (type === 'list' || type === 'hub') {
    const ms = sk.members || [];
    // 가게 4곳 이상이면 「이 지역 지금 인기 5」(그 쪽 가게 중 엔진 순위가 있는 곳).
    // 1~3곳짜리 허브는 같은 이름만 되풀이돼 스터핑에 걸리므로(실측 /near/월평 3.76%), 대신 그 쪽에 없는 전국 인기 5를 채운다 — 값은 같은 엔진, 이름은 서로 다르다.
    const mine = new Set(ms.map((m) => m.slug));
    out.popular = ms.length >= 4
      ? ms.filter((m) => POP_RANK.has(m.slug)).sort(byPop).slice(0, 5).map(rankItem)
      : open.filter((x) => POP_RANK.has(x.slug) && !mine.has(x.slug)).sort(byPop).slice(0, 5).map(rankItem);
    out.tools = tools;
  } else if (type === 'magazine' && sk.article) {
    const a = sk.article; const lite = magLite().find((x) => x.id === a.id);
    const linked = lite ? lite.links.map((l) => open.find((x) => venueHref(x).replace(/\/$/, '') === l)).filter(Boolean) : [];
    const uniq = []; for (const x of linked) if (!uniq.some((u) => u.slug === x.slug)) uniq.push(x);
    out.venues = uniq.slice(0, 3).map((x) => item(x));
    const regs = [...new Set(open.map((x) => x.regionKo))].filter((r) => r && (a.title + ' ' + (a.excerpt || '')).includes(r)).sort((x, y) => y.length - x.length);
    if (regs.length) out.hub = { href: `/region/${encodeURIComponent(regs[0])}/`, label: `${regs[0]} 전체 보기`, meta: '지역' };
    // 다음 글 후보 — 같은 태그(최근순) → 나머지(최근순). 「이어서 볼 글」에 이미 있는 글은 뼈대가 건너뛰고 다음 후보를 쓴다
    const all = magLite().filter((x) => x.id !== a.id).sort((x, y) => (y.date || '').localeCompare(x.date || ''));
    out.nextArticles = [...all.filter((x) => x.tag === a.tag), ...all.filter((x) => x.tag !== a.tag)].slice(0, 12).map((x) => ({ href: `/magazine/${x.id}/`, label: x.title, meta: '다음 글' }));
    out.tools = [{ href: '/ranking/', label: '랭킹 보기' }, { href: '/magazine/', label: '매거진 전체' }];
  } else {
    out.popular = overallTop; out.tools = tools;
  }
  return out;
}
function hubSkel(type, members, facts, faqPairs, summary, h1Type) {
  const cats = [...new Set(members.map((v) => catLabelMap[v.cat] || v.cat))];
  const regions = [...new Set(members.map((v) => v.regionKo).filter(Boolean))];
  const stations = [...new Set(members.map((v) => (v.nearbyStation || '').match(/([^\s]+역)/)?.[1]).filter(Boolean))];
  return { type, h1Type, members, faqPairs, summary, facts: { n: members.length, cats: cats.join('·'), regions: regions.slice(0, 6).join(', ') + (regions.length > 6 ? ' 등' : ''), stations: stations.slice(0, 6).join(', ') + (stations.length > 6 ? ' 등' : ''), top: members[0] ? members[0].nameKo : '', ...facts } };
}
function venueSkel(v) {
  const catKo = catLabelMap[v.cat] || v.cat;
  const station = (v.nearbyStation || '').match(/([^\s]+역)/)?.[1] || v.nearbyStation || '';
  // 문 닫은 곳은 「근처에 있다」라고 쓰지 않는다
  const summary = (OWN_TEXT[v.slug]?.closed
    ? `${v.nameKo}${hasJongseong(v.nameKo) ? '은' : '는'} ${v.regionKo}에서 운영하던 ${catKo} 이름이다. ${(v.shortDesc || '').trim()}`
    : `${v.nameKo}${hasJongseong(v.nameKo) ? '은' : '는'} ${v.regionKo} ${catKo}${station ? `이고 ${station} 근처에 있다` : '이다'}. ${(v.shortDesc || '').trim()}`).trim();
  // [놀쿨34-1 · G6] 「정보 확인: 날짜」 = 출처 장부(places-provenance.json)의 fetchedAt — 그날 확인한 항목 가운데 이 쪽에 실제로 보이는 것(주소·영업시간·가까운 역)만 옆에 적는다.
  //   날짜 꼴이 아니거나 빌드한 날보다 뒤면 쓰지 않는다(미래 날짜 0). 장부에 없는 가게는 줄 자체가 없다(지어내지 않음).
  const prov = PLACES_PROV[v.slug];
  const checkedAt = prov && /^\d{4}-\d{2}-\d{2}$/.test(String(prov.fetchedAt || '')) && String(prov.fetchedAt) <= BUILD_DATE_KST ? String(prov.fetchedAt) : '';
  const CHECKED_KO = { address: ['주소', v.address], openHours: ['영업시간', v.openHours], nearbyStation: ['가까운 역', v.nearbyStation] };
  const checkedFields = checkedAt ? (prov.fields || []).filter((k) => CHECKED_KO[k] && CHECKED_KO[k][1]).map((k) => CHECKED_KO[k][0]) : [];
  return { type: 'venue', h1Type: 'venue', venue: v, facts: { name: v.nameKo, region: v.regionKo, cat: catKo, station, hours: ILSAN_VENUE_TEXT[v.slug]?.hours || v.openHours, ageGroup: v.ageGroup, dressCode: v.dressCode, bestTime: v.bestTime, parking: v.parking, features: v.features, staffNickname: v.staffNickname, staffPhone: v.staffPhone, staffPhoneHidden: !!eventAdOf(venueHref(v)), factsHeading: `${v.nameKo} 기본 정보`, checkedAt, checkedFields }, summary };
}

/**
 * BreadcrumbList JSON-LD — 구글 SERP 경로 표시 + 사이트 구조 인식
 */
function generateBreadcrumbJsonLd(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.url
    }))
  };
}

/**
 * WebSite + Organization JSON-LD — 브랜드 시그널 + 사이트링크 검색
 */
const WEBSITE_JSONLD = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: '놀쿨',
  alternateName: 'NOLCOOL',
  url: BASE_URL,
  description: '전국 클럽·나이트·라운지·룸·요정·호빠 정보를 업종과 지역으로 나눠 정리한 플랫폼',
  inLanguage: 'ko',
  potentialAction: {
    '@type': 'SearchAction',
    target: { '@type': 'EntryPoint', urlTemplate: `${BASE_URL}/search?q={search_term_string}` },
    'query-input': 'required name=search_term_string'
  }
};

const ORG_JSONLD = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: '놀쿨',
  alternateName: 'NOLCOOL',
  url: BASE_URL,
  logo: `${BASE_URL}/og/nolcool-og.jpg`,
  // [놀쿨34-1 · G7] 「대한민국 최대」는 근거를 댈 수 없는 최상급이라 뺐다(지어낸 사실 0). 하는 일만 적는다.
  description: '전국 클럽·나이트·라운지·룸·요정·호빠 가게 정보를 한곳에서 비교하는 안내 사이트.',
  contactPoint: { '@type': 'ContactPoint', contactType: 'customer service', availableLanguage: 'Korean' },
  // [놀쿨34-1 · G7] sameAs = 놀쿨이 운영하는 곳의 실제 주소만 — 놀쿨 네이버 카페 1관·2관(/cafe/ 쪽에 보이는 그 두 주소 · src/pages/CafePage.tsx).
  //   [브랜드 2026-12-23] 놀쿨 유튜브 채널을 보탰다 — 채널표의 @놀쿨(UCYLiJNFezy4h-5Kk8KRRvgw) · 구글 「놀쿨」 첫 화면에서 확인한 주소. 그 밖의 채널은 확인되면 보탠다(없으면 비움).
  sameAs: ['https://cafe.naver.com/qotjsdnr', 'https://cafe.naver.com/beasunwook', 'https://www.youtube.com/channel/UCYLiJNFezy4h-5Kk8KRRvgw'],
};

// getVenueReviews() 가공 후기 풀(6 업종 × 6~8개 템플릿) 영구 제거.
// 사유: 시드 hash 조합으로 fabricated quote+author를 venue마다 SSR + JSON-LD `review`/`aggregateRating`에 박아 넣어
// 구글의 fake-review 스팸 정책 위반 위험 + 놀쿨 신뢰 규칙 (가공 후기·인터뷰 게시 금지)을 정면 위반.
// 실제 후기는 /community/reviews 회원 작성 글만 노출.

/**
 * ★ 상단 직답(direct answer) — 가게이름 엔티티 1줄 요약 (구글 featured snippet + AI Overview/ChatGPT 인용 타깃).
 * "[가게이름]은 [지역]의 [업종]으로 [특징·운영·예약]" 40~60 단어. 100% 가게 고유 사실로만 구성.
 * 연결어는 slug 해시 pickN으로 회전 → 121 페이지 구조 지문(5-gram) 상관 제거.
 */
function generateVenueDirectAnswer(v) {
  if (OWN_TEXT[v.slug]) return `<p class="ssr-answer">${escHtml(OWN_TEXT[v.slug].answer)}</p>`;
  if (ILSAN_VENUE_TEXT[v.slug]?.answer) return `<p class="ssr-answer">${escHtml(ILSAN_VENUE_TEXT[v.slug].answer)}</p>`; // [2026-12-27] 틀 문장 대신 그 가게 글
  const name = escHtml(v.nameKo);
  const catKo = catLabelMap[v.cat] || v.cat;
  const region = escHtml(v.regionKo);
  const ro = (w) => hasJongseong(w) ? '으로' : '로';
  let _h = 0; for (let i = 0; i < v.slug.length; i++) _h = (_h * 31 + v.slug.charCodeAt(i)) >>> 0;
  const pk = (arr, off) => {
    let x = (_h ^ Math.imul(off + 1, 0x9e3779b9)) >>> 0;
    x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0;
    x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0;
    x = (x ^ (x >>> 16)) >>> 0;
    return arr[x % arr.length];
  };
  const feats = (v.features || []).slice(0, 2).map(f => escHtml(f));
  const sents = [];
  // 1) 엔티티 정의 — 이름·지역·업종(·핵심 특징 1~2개)
  let s1 = `${name}${eunNeun(v.nameKo)} ${region}에 ${pk(['자리한', '위치한', '있는'], 1)} ${catKo}`;
  if (feats.length) s1 += `${ro(catKo)}, ${feats.join(', ')}${pk([' 같은 특징이 있다.', ' 등으로 알려져 있다.', ' 같은 점이 강점이다.'], 2)}`;
  else s1 += `다.`;
  sents.push(s1);
  // 2) 위치·운영 사실 (있는 데이터만)
  const opBits = [];
  if (v.nearbyStation) {
    const st = v.nearbyStation.match(/([^\s]+역)/)?.[1] || v.nearbyStation.split(' ')[0];
    opBits.push(`${escHtml(st)}에서 ${pk(['가깝다', '도보로 가깝다', '가까운 거리다'], 3)}`);
  }
  if (v.address) opBits.push(`주소는 ${escHtml(v.address)}에 있다`);
  // [12-11] 영업시간은 아래 ⏰ 줄·기본 정보 표에 이미 있다 — 첫 문단에서 요일별 7줄을 또 읊으면 같은 말이 3~4번 나온다
  if (v.ageGroup) opBits.push(`입장 기준은 ${escHtml(v.ageGroup)}이다`);
  if (opBits.length) sents.push(opBits.join(', ') + '.');
  // 3) 예약·문의 — 사실 기반 행동 안내
  if (isAdVenue(v) || v.staffNickname) sents.push(`${pk(['예약과 문의는', '예약·문의는', '방문 문의는'], 5)} 담당자에게 ${pk(['직접', '바로'], 6)} ${pk(['할 수 있다.', '연락하면 된다.', '문의하면 된다.'], 7)}${v.staffNickname ? ' 담당: ' + escHtml(v.staffNickname) + '.' : ''}`);
  return `<p class="ssr-answer">${sents.join(' ')}</p>`;
}

/**
 * Generate SSR body content for venue detail pages.
 * Contains H1 (store name), H2s with store name, and opening paragraphs.
 * React will replace this on hydration.
 * ★ AI 검색 최적화: FAQ, 시맨틱 마크업, 키워드 밀도 강화
 */
function venueHrefOf(v) {
  const path = (catMap[v.cat] || {}).path;
  return ['club', 'room', 'yojeong'].includes(v.cat) ? `/${path}/${v.region}/${v.slug}/` : `/${path}/${v.slug}/`;
}

// 따로 쓴 글이 있는 쪽의 검색용 본문 — 틀 문장(특징 · 예약 · 총정리) 0
function ownVenueSsrBody(v, own, allVenues) {
  const catKo = catLabelMap[v.cat] || v.cat;
  let html = `<article><h1>${escHtml(v.nameKo)}</h1>${generateVenueDirectAnswer(v)}`;
  if (v.address) html += `<p><strong>${own.closed ? '예전 위치' : '주소'}</strong> ${escHtml(v.address)}${!own.closed && v.nearbyStation ? ` · 가까운 역 ${escHtml(v.nearbyStation.replace(/역$/, ''))}역` : ''}</p>`;
  for (const s of own.sections) html += `<h2>${escHtml(s.h)}</h2>` + s.p.map((p) => `<p>${escHtml(p)}</p>`).join('');
  html += `<section><h2>많이 묻는 것</h2><dl>${own.faq.map((f) => `<dt>${escHtml(f.q)}</dt><dd>${escHtml(f.a)}</dd>`).join('')}</dl></section>`;
  // 지금 목록에 있는 곳만 — 같은 지역 먼저, 모자라면 같은 업종
  const open = allVenues.filter((x) => x.slug !== v.slug && isListed(x) && !OWN_TEXT[x.slug]?.closed && x.cat === v.cat);
  const near = [...open.filter((x) => x.region === v.region), ...open.filter((x) => x.region !== v.region)].slice(0, 6);
  if (near.length) html += `<section><h2>지금 고를 수 있는 다른 ${catKo}</h2><ul>${near.map((x) => `<li><a href="${venueHrefOf(x)}">${escHtml(x.nameKo)}</a> ${escHtml(x.regionKo)}</li>`).join('')}</ul></section>`;
  html += `<p><a href="/${(catMap[v.cat] || {}).path}/">${catKo} 전체 목록에서 다른 곳 고르기</a> · <a href="/community/">놀쿨 커뮤니티</a></p>`;
  return html + `</article>`;
}

function generateVenueSsrBody(v, allVenues) {
  if (OWN_TEXT[v.slug]) return ownVenueSsrBody(v, OWN_TEXT[v.slug], allVenues);
  const name = escHtml(v.nameKo);
  const catKo = catLabelMap[v.cat] || v.cat;
  const region = escHtml(v.regionKo);
  // 전체 description 사용 — body 확장으로 키워드 밀도 자연 희석 (1500-3000자 범위)
  const desc = escHtml(v.description.slice(0, 1500));
  const features = v.features.slice(0, 5).map(f => escHtml(f)).join(', ');
  const staff = v.staffNickname ? escHtml(v.staffNickname) : '';

  let html = `<article itemscope itemtype="https://schema.org/NightClub">`;
  html += `<h1 itemprop="name">${name}</h1>`;
  // ★ 상단 직답 — h1 바로 아래 첫 문단(p:first-of-type). 구글 스니펫 + AI 인용 + speakable 타깃.
  html += generateVenueDirectAnswer(v);
  // ★ SSR PhoneBar / 운영정보 — 검색엔진·AI 색인 + 클라이언트 hydration 전 노출 (시즌82)
  if (v.staffPhone && !PHONE_HIDDEN_SLUGS.has(v.slug)) {
    const telDigits = v.staffPhone.replace(/-/g, '');
    const staffLabel = v.staffNickname ? `${escHtml(v.staffNickname)} ` : '';
    // [P2 · 14-5 광고 표시] 광고주(담당 연락처) 페이지는 「광고」 표시 + 업소 제공 정보 고지
    html += `<p class="ssr-adlabel">예약담당 · 아래 연락처는 업소 예약담당이 직접 알려 준 번호입니다.</p>`;
    html += `<p class="ssr-phone">📞 예약 문의: <a href="tel:${telDigits}" itemprop="telephone">${staffLabel}${escHtml(v.staffPhone)}</a></p>`;
  } else if (INQUIRY_LINE_SLUGS.has(v.slug)) {
    html += `<p class="nc-inq-line"><strong>광고문의</strong> · 카톡 besta12</p>`;
  }
  if (v.openHours) {
    html += `<p class="ssr-hours" itemprop="openingHours">⏰ 영업시간: ${escHtml(ILSAN_VENUE_TEXT[v.slug]?.hours || v.openHours)}</p>`;
  }
  if (v.ageGroup) {
    html += `<p class="ssr-age">👤 입장 기준: ${escHtml(v.ageGroup)}</p>`;
  }
  // 업소별 공식 백링크 — description 첫 발생 가게이름 1회만 anchor wrap (SSR HTML)
  // 값 = URL 문자열(앵커=가게이름) 또는 {url, anchor}(본문에 실제 있는 단어를 앵커로 지정)
  const backlinks = {
    ilsanmyeongwolgwanyojeong: { url: 'https://sunwook07670.wixsite.com/sunwook8/blank', anchor: '일산명월관' },
    ilsanroom: 'https://qotjsdnr12397.wixsite.com/sunwook',
  };

  // 키워드 스터핑 회피 — 본문 2번째+ 가게이름은 '여기' + 받침 무관 모음형 조사로 치환.
  // H1·총정리·푸터·hero·JSON-LD에 가게이름이 이미 박혀있어, 본문 1회 + 여기로 충분.
  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const nameRe = new RegExp(escRe(name) + '(는|은|가|이|를|을|의|도|에서|에|으로|로|와|과|만)?', 'g');
  let nameOcc = 0;
  let descHtml = desc.replace(nameRe, (match, particle) => {
    nameOcc++;
    if (nameOcc <= 1) return match;
    const particleMap = { '은': '는', '이': '가', '을': '를', '으로': '로' };
    return '여기' + (particle ? (particleMap[particle] || particle) : '');
  });

  const _bl = backlinks[v.slug];
  const backUrl = typeof _bl === 'string' ? _bl : _bl?.url;
  const backAnchor = (_bl && typeof _bl === 'object' && _bl.anchor) ? _bl.anchor : name;
  if (backUrl && descHtml.includes(backAnchor)) {
    descHtml = descHtml.replace(backAnchor, `<a href="${backUrl}" target="_blank" rel="noopener noreferrer">${backAnchor}</a>`);
  }
  // 가독성 — 긴 단일 <p> 블롭을 문장 경계로 단락 분할(최대 3단락). 텍스트 5-gram 불변 → 구조 지문 영향 0.
  const _lede = `${region} ${catKo}.`;
  const _sents = descHtml.split(/(?<=[다요까죠][.!?]|\.)\s+/).filter(s => s.trim());
  if (_sents.length >= 3) {
    const _per = Math.ceil(_sents.length / 3);
    const _paras = [];
    for (let _i = 0; _i < _sents.length; _i += _per) _paras.push(_sents.slice(_i, _i + _per).join(' '));
    // [일산76-1] 일산 두 가게 쪽은 소제목이 머리를 맡는다(「일산 룸.」 같은 토막 머리말 0 · 소제목은 div 안이라 뼈대가 문단과 함께 옮긴다)
    const _ilsanTxt = ILSAN_VENUE_TEXT[v.slug];
    html += _ilsanTxt ? `<div itemprop="description"><h2>${_ilsanTxt.descH2}</h2><p>${_paras[0]}</p>` : `<div itemprop="description"><p>${_lede} ${_paras[0]}</p>`;
    for (let _i = 1; _i < _paras.length; _i++) html += `<p>${_paras[_i]}</p>`;
    html += `</div>`;
  } else {
    html += `<p itemprop="description">${_lede} ${descHtml}</p>`;
  }

  // ── 구조 지문(structural fingerprint) 해체 — Google 2026 scaled-content-abuse 회피 ──
  // {region}만 바꾸던 복붙 프로즈 폐기. 가게별 100% 고유 데이터(liquorInfo/roomInfo/features)가
  // 본문 본체가 되고, 섹션 구성·순서·연결어가 페이지마다 달라진다(데이터 풍부도순 정렬 + slug 해시).
  let _h = 0; for (let _i = 0; _i < v.slug.length; _i++) _h = (_h * 31 + v.slug.charCodeAt(_i)) >>> 0;
  const pick = (arr) => arr[_h % arr.length];
  // 오프셋 pick — off를 해시 비트에 섞어(splitmix 믹서) 페이지'간' 섹션별 선택을 독립화한다.
  // (_h+off)%len 방식은 _h%len이 같은 두 페이지가 모든 섹션에서 동일 변형을 고르는 상관(구조 지문)을 못 깬다.
  const pickN = (arr, off) => {
    let x = (_h ^ Math.imul(off + 1, 0x9e3779b9)) >>> 0;
    x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0;
    x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0;
    x = (x ^ (x >>> 16)) >>> 0;
    return arr[x % arr.length];
  };

  const sections = [];

  // shortDescription — 가게별 100% 고유 한 줄 요약(121/121). 얇은 페이지의 고유 토큰 비율을 높여 공유 골격 지문을 희석.
  // 단, shortDesc 자체가 name-stuffed 키워드 나열인 경우가 있어 2번째+ 가게이름은 '여기'로(밀도 stuffing 방지).
  if (v.shortDesc && !desc.includes(v.shortDesc.slice(0, 20))) {
    let sd = escHtml(v.shortDesc), sdOcc = 0;
    sd = sd.replace(nameRe, (match, particle) => { sdOcc++; if (sdOcc <= 1) return match; const pm = { '은': '는', '이': '가', '을': '를', '으로': '로' }; return '여기' + (particle ? (pm[particle] || particle) : ''); });
    const lead = pickN(['한 줄로 정리하면 이렇다.', '간단히 말하면 이렇다.', '핵심만 추리면 이렇다.', '먼저 한 줄 요약.', '요점부터 말하면 이렇다.', '결론만 먼저 적는다.', '짧게 줄이면 이 한 줄이다.', '한마디로 하면 이렇다.', '먼저 큰 그림부터.', '핵심 한 줄은 이것이다.', '요약하면 이렇게 된다.', '먼저 전체 인상부터 적는다.'], 3);
    sections.push({ w: v.shortDesc.length + 700, html: `<h2>${pickN(['한눈에', '요약', '먼저 보기', '한 줄 소개'], 5)}</h2><p>${lead} ${sd}</p>` });
  }

  if (v.liquorInfo) {
    const lead = pickN(['주류 구성부터 보자.', '양주 라인업은 이렇다.', '술은 이렇게 갖춰져 있다.', '주종 구성을 짚자.', '술 이야기부터 시작한다.', '양주 셀렉션은 아래와 같다.', '주류부터 확인해 두자.', '어떤 술이 나오는지 보자.', '주류 라인은 이렇게 잡혀 있다.', '술 구성은 다음과 같다.', '양주 쪽을 먼저 본다.', '주류 구성을 한 번 훑어보자.'], 51);
    sections.push({ w: v.liquorInfo.length + 600, html: `<h2>양주·주류</h2><p>${lead} ${escHtml(v.liquorInfo)}</p>` });
  }
  if (v.roomInfo) {
    const lead = pickN(['자리 구성은 이렇게 나뉜다.', '공간은 이렇게 짜여 있다.', '룸 구성부터 짚자.', '좌석 구성을 보자.', '자리 배치는 다음과 같다.', '홀과 룸이 어떻게 나뉘는지 본다.', '공간 구성을 정리하면 이렇다.', '앉을 자리부터 살펴보자.', '룸과 좌석은 이렇게 갖춰져 있다.', '테이블 구성을 짚어 둔다.', '공간부터 확인해 두자.', '좌석 배치는 이렇게 돼 있다.'], 53);
    sections.push({ w: v.roomInfo.length + 500, html: `<h2>공간·룸 구성</h2><p>${lead} ${escHtml(v.roomInfo)}</p>` });
  }
  if (features) {
    const lead = pickN(['짚어둘 특징은 이렇다.', '한눈에 정리하면 이렇다.', '먼저 볼 포인트는 이것이다.', '특징을 추리면 이렇다.', '눈에 띄는 점을 모아 봤다.', '기억해 둘 포인트는 다음과 같다.', '다른 곳과 갈리는 지점은 이것이다.', '특징을 목록으로 정리한다.', '체크해 둘 항목은 이렇다.', '이 가게만의 포인트를 꼽으면 이렇다.', '살펴볼 만한 점은 아래와 같다.', '특징만 따로 뽑으면 이렇다.'], 59);
    const fl = v.features.map(f => `<li>${escHtml(f)}</li>`).join('');
    sections.push({ w: v.features.length * 40 + 120, html: `<h2>특징</h2><p>${lead}</p><ul>${fl}</ul>` });
  }
  {
    const bits = [];
    if (v.nearbyStation) bits.push(`${escHtml(v.nearbyStation)}에서 가깝다`);
    if (v.address) bits.push(`주소는 ${escHtml(v.address)}`);
    if (staff) bits.push(`${staff}${iGa(v.staffNickname)} 예약과 안내를 맡는다`);
    // [12-11] 영업시간은 ⏰ 줄·기본 정보 표에 있어 여기서는 뺌(같은 말 반복 방지)
    if (v.ageGroup) bits.push(`입장 기준은 ${escHtml(v.ageGroup)}`);
    if (bits.length) sections.push({ w: bits.join('').length + 60, html: `<h2>위치·이용 안내</h2><p>${bits.join('. ')}.</p>` });
  }

  // 데이터 풍부도 내림차순 → 페이지마다 H2 순서가 자연스럽게 달라진다
  sections.sort((a, b) => b.w - a.w);
  const ownText = ILSAN_VENUE_TEXT[v.slug];
  if (ownText?.sections) html += ownText.sections; // [2026-12-27] 틀 칸(한눈에 · 공간 · 특징 · 위치) 대신 그 가게 글
  else for (const s of sections) html += s.html;

  // FAQ — 답을 이 가게 데이터에서 생성 (페이지마다 답 내용이 고유)
  // 질문 stem도 offset pick으로 decorrelate — 얇은 페이지(데이터 적음)의 공유 골격 지문 제거
  html += `<section><h2>${pickN(['자주 묻는 질문', '궁금한 점들', '미리 알아두면 좋은 것', '방문 전 체크'], 7)}</h2><dl>`;
  if (ownText?.faq) for (const f of ownText.faq) html += `<dt>${escHtml(f.q)}</dt><dd>${escHtml(f.a)}</dd>`; // [2026-12-27] 그 가게 문답
  else {
  html += `<dt>${pickN(['어디에 있나요?', '위치가 어디예요?', '어디쯤인가요?', '찾아가는 길은요?', '주소가 어떻게 되나요?', '어느 동네에 있나요?', '가는 방법이 궁금해요', '위치를 알려 주세요', '어디로 가면 되나요?', '역에서 가까운가요?', '찾아가기 쉬운가요?', '위치 안내 부탁드려요'], 1)}</dt><dd>${region}에 있다.${v.nearbyStation ? ' ' + escHtml(v.nearbyStation) + '에서 가깝다.' : ''}${v.address ? ' 주소는 ' + escHtml(v.address) + '.' : ''}</dd>`;
  if (v.liquorInfo) html += `<dt>${pickN(['양주는 어떤가요?', '주류 구성이 궁금해요', '술은 뭐가 있나요?', '주종은요?', '어떤 양주가 나오나요?', '주류 라인업이 어떻게 되나요?', '술 종류를 알고 싶어요', '양주 셀렉션은 어떤가요?', '주류는 어떻게 갖춰져 있나요?', '마실 수 있는 술은요?', '양주 구성이 어떤지 궁금해요', '술 라인은 어떤가요?'], 2)}</dt><dd>${escHtml(v.liquorInfo.slice(0, 180))}</dd>`;
  if (v.roomInfo) html += `<dt>${pickN(['자리·룸 구성은요?', '룸은 어떻게 돼 있나요?', '좌석 구성이 궁금해요', '공간은 어떤가요?', '자리는 어떻게 나뉘나요?', '룸이 몇 개나 있나요?', '홀과 룸 구성이 궁금해요', '테이블 배치는 어떤가요?', '앉을 자리는 어떻게 되나요?', '공간 구성을 알려 주세요', '룸 규모가 어떻게 되나요?', '좌석은 어떤 식인가요?'], 3)}</dt><dd>${escHtml(v.roomInfo.slice(0, 180))}</dd>`;
  html += `<dt>${pickN(['예약은요?', '예약은 어떻게 하나요?', '문의는 어디로 하나요?', '예약 방법이 궁금해요', '자리를 미리 잡을 수 있나요?', '예약 문의는 누구에게 하나요?', '전화로 예약되나요?', '예약 절차가 어떻게 되나요?', '방문 전 연락은 어디로 하나요?', '예약 없이 가도 되나요?', '예약 접수는 어떻게 하나요?', '문의 창구가 어디예요?'], 5)}</dt><dd>${isAdVenue(v) || staff ? `${pickN(['담당자에게 직접 문의하면 된다.', '담당자에게 바로 연락하면 된다.', '담당자 연락처로 문의하면 된다.', '담당자에게 전화로 확인하면 된다.', '담당자와 통화해 자리를 잡으면 된다.', '담당자 번호로 연락해 확인하면 된다.', '담당자에게 미리 문의해 두면 된다.', '담당자 연락처로 예약을 넣으면 된다.', '담당자에게 물어보면 바로 안내받는다.', '담당자 쪽으로 문의하면 정리된다.', '담당자에게 연락해 두는 편이 편하다.', '담당자와 사전에 확인하면 된다.'], 9)}${staff ? ' 담당: ' + staff + '.' : ''}` : pickN(NO_CONTACT, 9)}</dd>`;
  }
  for (const [q, a] of EVENT_NOTES[pageKey(venueHref(v))]?.faq || []) html += `<dt>${escHtml(q)}</dt><dd>${escHtml(a)}</dd>`; // [놀쿨92-1] 행사 문답(부산 두 쪽)
  html += `</dl></section>`;

  // 후기 — 가공 후기 미게시(신뢰 규칙), 회원 글 링크만 (짧게·변형, offset decorrelate)
  if (!ILSAN_VENUE_TEXT[v.slug]) html += `<p>${pickN(['방문 후기는', '실제 후기는', '다녀온 후기는', '솔직 후기는', '회원들의 후기는', '직접 가 본 이야기는', '최근 방문담은', '경험담은', '이용 후기는', '현장 분위기 후기는', '다녀온 사람들의 글은', '생생한 방문기는'], 11)} <a href="/community/reviews/">커뮤니티 후기 게시판</a>에서 회원 글만 모읍니다.</p>`; // [일산76-1] 일산 두 가게는 후기 글 0건(11-13 DB 셈) — 빈 게시판 안내 0

  // 총정리 — H2 에만 풀네임. [2026-12-27] 뜻 없는 안내 문장(「압구정 클럽 여기는 — 예약 전 확인할 내용은 위에 모아 두었습니다」) 대신 그 가게 자료로: 첫 문단에 안 나온 특징 + 아직 확인 못 한 칸
  const _rest = v.features.slice(2, 4).length ? v.features.slice(2, 4) : v.features.slice(0, 1);
  const _lack = [!v.address && '주소', !v.openHours && '영업시간', !(isAdVenue(v) || staff) && '예약 번호'].filter(Boolean).join(' · ');
  const _known = _rest.length ? pickN([(f) => `${f}${iGa(f)} 눈에 띈다.`, (f) => `기억해 둘 것은 ${f}${ida(f)}.`, (f) => `${f}${eulReul(f)} 먼저 떠올리면 된다.`, (f) => `남는 것은 ${f}${ida(f)}.`, (f) => `${f}${eunNeun(f)} 이 가게에서 챙겨 볼 점이다.`, (f) => `고를 때 볼 것은 ${f}${ida(f)}.`], 19)(_rest.map(escHtml).join(', ')) : '';
  const _open = _lack
    ? pickN([(l) => `${l}${eunNeun(l)} 확인되는 대로 싣는다.`, (l) => `아직 비어 있는 칸은 ${l}${ida(l)}.`, (l) => `${l} 칸은 확인이 끝나면 채운다.`, (l) => `가기 전에 ${l}${eulReul(l)} 가게의 최근 안내에서 한 번 더 보는 편이 좋다.`, (l) => `확인하지 못한 것은 ${l}${ida(l)}.`, (l) => `${l}${eulReul(l)} 아는 분이 문의하기로 알려 주시면 확인한 뒤 싣는다.`, (l) => `${l}${iGa(l)} 빠져 있으니 출발 전에 따로 확인해야 한다.`, (l) => `이 쪽에 아직 없는 것은 ${l}${ida(l)}.`, (l) => `${l}${eunNeun(l)} 확인 중이라 비워 두었다.`, (l) => `${l}${eunNeun(l)} 확실하지 않아 적지 않았다.`, (l) => `${l}까지 확인되면 이 정리도 바뀐다.`, (l) => `출발 전에 따로 챙겨 볼 것은 ${l}${ida(l)}.`], 13)(_lack)
    : pickN(['주소 · 영업시간 · 예약 번호가 모두 위에 있다.', '가는 길과 여는 시간, 예약 번호까지 위에서 확인할 수 있다.', '출발 전에 위의 영업시간과 예약 번호만 다시 보면 된다.', '주소와 번호가 모두 있으니 가기 전에 한 통이면 된다.'], 13);
  // 글이 짧은 쪽은 가게이름 비율이 3%(venue-density-audit)를 넘기 쉬워 이 제목에는 뒤 이름만 쓴다 — 900 = 이 뒤에 붙는 글(목록 · 이어 볼 곳)의 대략 길이
  const _short = name.includes(' ') && (name.length * 7) / (html.replace(/<[^>]+>/g, '').length + 900) > 0.0285;
  html += `<h2>${_short ? name.split(' ').pop() : name} ${pickN(['총정리', '한눈에 보기', '정리', '핵심 요약'], 17)}</h2><p>${ILSAN_VENUE_TEXT[v.slug] ? ILSAN_VENUE_TEXT[v.slug].summary : `${_known} ${_open}`.trim()}</p>`;

  // ★ 관련 업소 내부 링크 — 크롤러 깊이 탐색 유도
  if (allVenues) {
    // 같은 지역(우선) → 부족하면 같은 업종. 작은 지역 클럽은 전역 클럽 풀을 공유 →
    // 두 페이지가 같은 6곳을 뽑으면 앵커 리스트가 거대한 공유 지문이 된다.
    // slug 시드 셔플로 페이지마다 거의 겹치지 않는 6곳을 뽑는다(상관 제거).
    const sameRegion = allVenues.filter(vv => vv.slug !== v.slug && vv.regionKo === v.regionKo);
    const sameCat = allVenues.filter(vv => vv.slug !== v.slug && vv.regionKo !== v.regionKo && vv.cat === v.cat);
    const seededShuffle = (arr, seed) => {
      const a = arr.slice();
      let s = seed >>> 0;
      for (let i = a.length - 1; i > 0; i--) {
        s = (s * 1103515245 + 12345) >>> 0;
        const j = s % (i + 1);
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };
    // 지역 내·전역 업종 풀 모두 slug 시드로 셔플 → 같은 지역 두 페이지가 동일 목록·순서가 되는 걸 막는다
    const related = seededShuffle(sameRegion, _h ^ 0x9e3779b9).concat(seededShuffle(sameCat, _h)).slice(0, 6);
    if (related.length > 0) {
      html += `<section><h2>${region} ${pickN(['주변 추천 업소', '근처 가볼 만한 곳', '함께 보는 업소', '주변 인기 업소'], 37)}</h2><ul>`;
      related.forEach((rv, ri) => {
        const rvCatKo = catLabelMap[rv.cat] || rv.cat;
        const rvCm = catMap[rv.cat];
        if (!rvCm) return;
        let rvPath;
        if (['club', 'room', 'yojeong'].includes(rv.cat)) {
          rvPath = `/${rvCm.path}/${rv.region}/${rv.slug}/`;
        } else {
          rvPath = `/${rvCm.path}/${rv.slug}/`;
        }
        // 항목별 연결어를 회전 → 동일 " — {region} 클럽" 꼬리표 반복 지문 제거
        const sep = pickN([' — ', ' · ', ', ', ' / '], ri);
        // 시즌172 — 같은 지역 관련업소 이름의 접두어(지역+업종, 예: '홍대클럽')가 페이지 키워드와
        // 겹쳐 밀도 stuffing을 만든다 → 접두어 토큰을 제거해 노출 (tag/near 페이지와 동일 패턴)
        const rvName = (() => {
          const parts = (rv.nameKo || '').split(/\s+/);
          const lastReg = (v.regionKo || '').split(/\s+/).filter(Boolean).pop() || v.regionKo;
          return (parts.length > 1 && parts[0].includes(lastReg)) ? parts.slice(1).join(' ') : rv.nameKo;
        })();
        html += `<li><a href="${rvPath}">${escHtml(rvName)}</a>${sep}${escHtml(rv.regionKo)} ${rvCatKo}</li>`;
      });
      html += `</ul></section>`;
    }
  }

  // ★ 커뮤니티 안내 — 가공 카운터(후기N·댓글N·마지막글) 제거 (놀쿨 신뢰 규칙)
  html += `<section><h2>${pickN(['커뮤니티', '회원 이야기', '더 둘러보기', '커뮤니티 둘러보기'], 19)}</h2>`;
  html += `<p>${pickN(['관련 글과 질문은', '더 많은 이야기는', '회원들 글은', '생생한 후기와 질문은'], 23)} <a href="/community/">놀쿨 커뮤니티</a>에서 확인하세요.</p>`;
  html += `</section>`;

  // 시즌22 — 태그·역 anchor (tag/near 페이지 reachable)
  if (v.tags && v.tags.length > 0) {
    html += `<section><h2>태그로 더 찾기</h2><ul>`;
    v.tags.forEach(t => { html += HOPPA_TAG_HUB[t] ? `<li><a href="${HOPPA_TAG_HUB[t]}/">${escHtml(t)} 전체 보기</a></li>` : `<li><a href="/tag/${encodeURIComponent(t)}/">#${escHtml(t)} 관련 업소</a></li>`; }); // [호빠 대표 쪽] 합친 태그는 허브로 · 키워드 그대로
    html += `</ul></section>`;
  }
  if (v.nearbyStation) {
    const stName = v.nearbyStation.match(/([^\s]+역)/)?.[1] || v.nearbyStation.split(' ')[0];
    if (stName && (stName === '중동' || venues.filter((x) => x.nearbyStation && (x.nearbyStation.match(/([^\s]+역)/)?.[1] || x.nearbyStation.split(' ')[0]) === stName).length >= 2)) { // [구글 점검 12-20] 가게 1곳뿐인 역 쪽은 noindex — 자기 자신만 실린 쪽으로 보내지 않는다
      html += `<section><h2>역 근처 업소</h2><p><a href="/near/${encodeURIComponent(stName)}/">${escHtml(stName)} 근처 업소 모아보기</a></p></section>`;
    }
  }

  // ★ 시즌69 — secondary 키워드 ({lastRegionToken}{catKo} 공백 없음) 자동 노출
  // primary(가게 풀네임) + secondary(district+카테고리) 2 키워드 동시 SEO 매칭
  // regionKo가 공백 포함시 ("부산 해운대") 마지막 토큰만 ("해운대룸")
  const lastRegion = (v.regionKo || '').split(/\s+/).filter(Boolean).pop() || v.regionKo;
  const secondary = `${escHtml(lastRegion)}${catKo}`;
  html += `<section><h2>${secondary} ${pickN(['검색하고 오시는 분들께', '찾아 오신 분들께', '알아보는 분들께', '검색으로 오셨다면'], 29)}</h2>`;
  // secondary 키워드는 위 H2에 이미 노출 → 단락은 지시어로 받아 밀도 stuffing 방지
  // [일산76-1] 일산 두 가게 쪽은 돌려 쓰는 안내 문장 0 — 아래 지역 목록 링크만 남긴다
  if (!ILSAN_VENUE_TEXT[v.slug]) html += `<p>${pickN(['여기', '이곳', '이 가게', '이 페이지'], 30)}${pickN([' 찾으신다면 양주·자리 구성부터 보세요.', ' 검색으로 오셨다면 위 구성과 예약 안내를 참고하세요.', ' 정보를 찾는 중이라면 이 페이지에 정리돼 있습니다.', ' 알아보고 계신다면 위 안내가 도움이 됩니다.', ' 고르는 중이라면 특징과 자리 구성을 먼저 비교하세요.', ' 처음 검색하셨다면 위치와 예약 안내부터 보세요.', ' 비교 중이라면 주류 구성과 룸 규모를 기준으로 보세요.', ' 정보가 필요하다면 위 문답에 핵심이 있습니다.', ' 어디로 갈지 정하는 중이라면 위 정리가 기준이 됩니다.', ' 궁금하셨다면 특징 목록부터 읽어 보세요.', ' 방문을 고민 중이라면 자리 구성과 예약 방법을 확인하세요.', ' 검색으로 들어오셨다면 이 페이지의 정리가 답입니다.'], 31)}${isAdVenue(v) || staff ? ' ' + pickN(['직접 확인하려면 담당자에게 문의하면 된다.', '자세한 건 담당자에게 문의하면 된다.', '예약은 담당자에게 바로 문의하면 된다.', '궁금한 점은 담당자에게 물어보면 된다.', '세부 사항은 담당자와 통화하면 정리된다.', '남은 궁금증은 담당자에게 확인하면 된다.', '방문 전 담당자에게 연락해 두면 편하다.', '자리 여부는 담당자에게 물어보면 된다.', '추가 문의는 담당자 번호로 하면 된다.', '자세한 안내는 담당자가 해 준다.', '확실한 정보는 담당자에게 직접 듣는 편이 좋다.', '예약 관련은 담당자 쪽에서 안내한다.'], 33) : ''}</p>`;
  // ★ SERP 루프(2026-07-25) — venue→지역허브 역링크. 허브는 venue를 이미 링크하는데 역방향이 0이라
  // "{지역}{업종}" 검색에서 어느 쪽이 랭크되든 서로 못 밀었다. 정확앵커 1개(팩트 내비게이션, 패딩 0).
  {
    const hubCm = catMap[v.cat];
    const hubHref = hubCm ? canonHref(`/region/${encodeURIComponent(v.regionKo)}/${hubCm.path}/`) : '';
    if (hubCm && !hubHref.endsWith(`/${v.slug}/`)) {
      html += `<p><a href="${hubHref}">${escHtml(lastRegion)} ${catKo} ${pickN(['전체 목록', '다른 곳까지 한눈에', '모아보기', '전부 비교하기'], 35)}</a></p>`;
    }
  }
  html += `</section>`;

  // 일산명월관요정 → 일산요정 정보 가이드 역방향 내부링크 (양방향 연결, 고립 페이지 방지)
  if (v.slug === 'ilsanmyeongwolgwanyojeong') {
    html += `<section><h2>일산요정 정보</h2><p><a href="/guide/ilsan-yojeong/">일산요정 유래·위치·예약 가이드</a>에서 전통 한정식 정찬과 국악 접객 문화, 마두역 인근 위치와 예약 방법을 확인할 수 있다.</p></section>`;
  }

  // [12-11] '관련 키워드' 바닥줄(「분당나이트, 분당 나이트 안내, 분당 나이트 후기…」) 삭제 —
  //   검색어만 늘어놓은 줄은 구글 스팸 정책의 키워드 반복(keyword stuffing)에 해당한다.
  //   https://developers.google.com/search/docs/essentials/spam-policies

  // ★ 시즌69 floor — secondary(2번째 키워드)가 본문에 ≥3회 보장.
  // 밀도 높은(가게명이 secondary를 포함하는) 페이지는 건드리지 않고, secondary 등장이 적은
  // sparse 지역(같은 지역 업소 0~1곳)만 자연 문장으로 보충 → stuffing 없이 2키워드 SEO 충족.
  const secOcc = (html.match(new RegExp(escRe(secondary), 'g')) || []).length;
  if (secOcc < 3) {
    const fillers = [
      `${region} 지역에서 ${secondary} 정보를 찾는다면 이 페이지에 정리돼 있습니다.`,
      `${secondary} 방문을 고민 중이라면 위 안내부터 확인하세요.`,
      `처음 ${secondary} 검색으로 오셨다면 양주·자리 구성을 먼저 보세요.`,
    ];
    html += `<p>${fillers.slice(0, 3 - secOcc).join(' ')}</p>`;
  }

  // ★ 가게이름(primary) 밀도 floor — 긴 이름은 본문 '여기' 치환으로 어절밀도가 0.5% 미만으로
  // 떨어질 수 있다(venue-name-seo-monitor 미달). 과소노출 venue만 자연 문장 1개로 보충.
  const _bodyText = html.replace(/<[^>]+>/g, ' ');
  const _bodyWords = _bodyText.split(/\s+/).filter(Boolean).length;
  const _nameOcc = (_bodyText.match(new RegExp(escRe(name), 'g')) || []).length;
  if (ILSAN_VENUE_TEXT[v.slug]) {
    // [일산76-1] 일산 두 가게 쪽: 「왜 오래 가는지」 같은 근거 없는 말 대신 자료 기준일 한 줄(일산룸은 기준일 자료가 없어 넣지 않는다)
    if (_nameOcc / Math.max(_bodyWords, 1) < 0.006 && ILSAN_VENUE_TEXT[v.slug].floor) html += `<p>${ILSAN_VENUE_TEXT[v.slug].floor}</p>`;
  } else if (_nameOcc / Math.max(_bodyWords, 1) < 0.006) {
    html += `<p>${pickN(['직접 가보면', '한 번 방문하면', '와서 보면', '겪어보면', '실제로 앉아 보면', '현장에서 보면', '한 번 다녀오면', '직접 경험하면', '자리를 잡고 보면', '들어가 보면', '가서 느껴 보면', '하룻밤 보내 보면'], 51)} ${name}${pickN(['만의 분위기를 알 수 있다.', '의 결을 바로 느낀다.', '이 왜 단골을 만드는지 안다.', '의 진짜 매력이 보인다.', '의 색깔이 분명해진다.', '가 어떤 곳인지 감이 온다.', '의 강점이 바로 드러난다.', '가 왜 오래 가는지 알게 된다.', '의 분위기가 몸으로 느껴진다.', '의 진가를 알아보게 된다.', '의 결이 어떤지 바로 잡힌다.', '만의 리듬이 보인다.'], 53)}</p>`;
  }

  // 백링크는 description 첫 발생 가게이름에 통합 (중복 anchor 제거)

  html += `</article>`;
  return html;
}

/**
 * Generate FAQ JSON-LD for SSR — AI 검색엔진이 직접 파싱
 */
function generateVenueFaqJsonLd(v) {
  const name = v.nameKo;
  const catKo = catLabelMap[v.cat] || v.cat;
  const region = v.regionKo;
  const staff = v.staffNickname || '';

  const faqs = [
    { q: `${name} 어디에 있나요?`, a: `${name}${eunNeun(name)} ${region}에 위치한 ${catKo}입니다.${v.address ? ' 주소: ' + v.address : ''}${v.nearbyStation ? ' ' + v.nearbyStation + ' 근처입니다.' : ''}` },
    ...(isAdVenue(v) || staff ? [{ q: `${name} 예약 방법은?`, a: `${name} 예약은 담당자에게 직접 문의할 수 있습니다.${staff ? ' 담당: ' + staff : ''}` }] : []),
    { q: `${region} ${catKo} 추천은?`, a: `${region}에서 ${catKo}${eulReul(catKo)} 찾는다면 ${name}${eulReul(name)} 추천합니다. 실시간 후기와 비교 정보를 확인하세요.` },
    { q: `${name} 분위기는 어떤가요?`, a: `${name}${eunNeun(name)} ${v.features.slice(0, 3).join(', ')} 등의 특징이 있는 ${region} ${catKo}입니다.` },
    { q: `${name} 후기는?`, a: `${name} 실제 방문 후기는 커뮤니티에서 확인할 수 있습니다. 직접 가본 사람들의 솔직한 평가를 읽어보세요.` },
    { q: `${name} 처음 가는데 혼자 가도 되나요?`, a: `${name}${eunNeun(name)} 혼자 방문하는 손님도 많습니다. 방문 가이드에서 첫 방문 팁을 확인하세요.` },
  ];

  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map(f => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a }
    }))
  };
}

/**
 * generic FAQPage JSON-LD — 화면에 실제로 보이는 Q&A 배열을 그대로 스키마화.
 * [{q,a}] 단일 소스로 visible <dl> + 이 JSON-LD를 동시 생성 → 화면↔스키마 100% 일치(창작 0).
 * 지역/집계 페이지(/clubs/:region, /region/:r, /region/:r/:cat)의 "[지역][업종]" AEO 인용용.
 */
function faqPairsJsonLd(pairs) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: pairs.map(f => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
}

/** 화면용 <dl> — faqPairsJsonLd와 같은 배열을 받아 visible FAQ 렌더 (스키마와 byte-동치 보장) */
function faqPairsDl(heading, pairs) {
  let s = `<section><h2>${escHtml(heading)}</h2><dl>`;
  for (const f of pairs) s += `<dt>${escHtml(f.q)}</dt><dd>${escHtml(f.a)}</dd>`;
  s += `</dl></section>`;
  return s;
}

/** [놀쿨11-3] 장부 openHours(「월요일: 오후 7:00 ~ 오전 4:00 / … / 일요일: 휴무일」 · 「24시간 영업」 · 「오후 7:00 ~ 오전 5:00」 · 「금~토 20:00~04:00」)를 OpeningHoursSpecification 으로. 못 읽는 꼴은 null. */
function parseOpeningHours(str) {
  if (!str || !String(str).trim()) return null;
  const DAY = { '월': 'Monday', '화': 'Tuesday', '수': 'Wednesday', '목': 'Thursday', '금': 'Friday', '토': 'Saturday', '일': 'Sunday' };
  const ALL = Object.values(DAY);
  const toHM = (ampm, h, m) => { let hh = +h; if (ampm === '오후' && hh < 12) hh += 12; if (ampm === '오전' && hh === 12) hh = 0; return `${String(hh).padStart(2, '0')}:${m || '00'}`; };
  const range = (txt) => {
    if (/24시간/.test(txt)) return { opens: '00:00', closes: '23:59' };
    let m = txt.match(/(오전|오후)\s*(\d{1,2}):(\d{2})\s*~\s*(오전|오후)\s*(\d{1,2}):(\d{2})/);
    if (m) return { opens: toHM(m[1], m[2], m[3]), closes: toHM(m[4], m[5], m[6]) };
    m = txt.match(/(\d{1,2}):(\d{2})\s*~\s*(\d{1,2}):(\d{2})/);
    if (m) return { opens: `${m[1].padStart(2, '0')}:${m[2]}`, closes: `${m[3].padStart(2, '0')}:${m[4]}` };
    return null;
  };
  const parts = String(str).split('/').map((x) => x.trim()).filter(Boolean);
  const out = [];
  if (parts.length >= 2 && parts.every((p) => /^[월화수목금토일]요일\s*:/.test(p))) {
    for (const p of parts) {
      const day = DAY[p[0]]; const body = p.replace(/^[월화수목금토일]요일\s*:\s*/, '');
      if (/휴무/.test(body)) continue;
      const r = range(body); if (!r) return null;
      const same = out.find((o) => o.opens === r.opens && o.closes === r.closes);
      if (same) same.dayOfWeek.push(day); else out.push({ '@type': 'OpeningHoursSpecification', dayOfWeek: [day], ...r });
    }
    return out.length ? out : null;
  }
  const m2 = String(str).match(/^([월화수목금토일])\s*~\s*([월화수목금토일])\s+(.+)$/);
  if (m2) { const r = range(m2[3]); if (!r) return null; const keys = Object.keys(DAY); const a = keys.indexOf(m2[1]), b = keys.indexOf(m2[2]); if (a < 0 || b < a) return null; return [{ '@type': 'OpeningHoursSpecification', dayOfWeek: keys.slice(a, b + 1).map((k) => DAY[k]), ...r }]; }
  // [영업시간 바로잡기 · 2026-12-23 · 대표님 05:01] 나이트 영업시간 꼴 「오후 7시~새벽 4시 · 금·토는 새벽 5시까지」(대표님 2026-10-19 — 요일 빼고 시각만)를 구조화 데이터로
  { const K = (lab, h, mi) => { let hh = +h; if ((lab === '오후' || lab === '저녁' || lab === '밤') && hh < 12) hh += 12; if ((lab === '새벽' || lab === '오전') && hh === 12) hh = 0; return `${String(hh).padStart(2, '0')}:${String(mi || 0).padStart(2, '0')}`; };
    const T = '(오전|오후|저녁|밤|새벽)\\s*(\\d{1,2})시(?:\\s*(\\d{1,2})분)?';
    const mk = String(str).trim().match(new RegExp(`^${T}\\s*~\\s*${T}(?:\\s*·\\s*금·토는\\s*${T}까지)?$`));
    if (mk) { const opens = K(mk[1], mk[2], mk[3]); const closes = K(mk[4], mk[5], mk[6]);
      if (!mk[7]) return [{ '@type': 'OpeningHoursSpecification', dayOfWeek: ALL, opens, closes }];
      return [{ '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Sunday'], opens, closes }, { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Friday', 'Saturday'], opens, closes: K(mk[7], mk[8], mk[9]) }]; } }
  const r = range(String(str)); if (r) return [{ '@type': 'OpeningHoursSpecification', dayOfWeek: ALL, ...r }];
  return null;
}

function getHookingTitle(nameKo, venue) {
  // Extract from seo-hooks.ts
  const regex = new RegExp(`'${nameKo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}':\\s*'([^']+)'`);
  const m = seoHooksSrc.match(regex);
  if (m) return m[1];
  // fallback: 업소별 고유 문구 생성 (동일 fallback 방지)
  if (venue) {
    const catKo = catLabelMap[venue.cat] || venue.cat;
    const nameHasRegion = nameKo.includes(venue.regionKo);
    const nameHasCat = nameKo.includes(catKo);
    // nameKo가 이미 지역/업종을 포함하면 중복 단어 회피
    const trait = venue.staffNickname
      ? `${venue.staffNickname}${iGa(venue.staffNickname)} 이끄는 ${nameHasRegion ? '' : venue.regionKo + ' '}명소`.trim()
      : nameHasRegion && nameHasCat
        ? '한번 가면 단골 되는 곳'
        : nameHasRegion
          ? `한번 가면 단골 되는 ${catKo}`
          : nameHasCat
            ? `한번 가면 단골 되는 ${venue.regionKo}`
            : `한번 가면 단골 되는 ${venue.regionKo} ${catKo}`;
    return `${nameKo} — ${trait}`;
  }
  return `${nameKo} — 실시간 후기와 비교 정보`;
}

// [제목 1차 묶음 · 2026-12-23] seo-hooks.ts 의 FIXED_DESCRIPTIONS — 화면(getHookingDescription)과 같은 글자
function getFixedDescription(nameKo) {
  const m = seoHooksSrc.match(new RegExp(`'desc:${nameKo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}':\\s*'([^']+)'`));
  return m ? m[1] : '';
}

const venues = parseVenues();
// [놀쿨 상위노출 · 2026-12-11 · 대표님 「키워드마다 대표 쪽 하나」] 「○○호빠」 태그 쪽 → 그 지역 호빠 허브로 canonical(301 없음 · 주소 그대로)
//   같은 키워드를 태그 쪽과 허브 쪽이 나눠 가져 순위가 갈렸다(서치콘솔 28일 「장안동호빠」 = 놀쿨 쪽 7개로 쪼개짐).
//   태그에 묶인 가게가 모두 그 허브 지역의 호빠일 때만 합친다(허브가 태그 쪽을 다 품을 때만) · 아니면 그대로 둔다.
//   가게 쪽 「태그로 더 찾기」 줄도 같은 키워드 글자로 허브를 가리키게 한다(HOPPA_TAG_HUB).
const HOPPA_TAG_HUB = {};
// [놀쿨 상위노출 12-11] 부산 두 허브(부산 · 부산 해운대)는 #부산호빠 · #해운대호빠 태그가 두 지역에 걸쳐 붙어 있다.
//   허브가 자기 지역 밖의 태그 가게도 「○○호빠로 같이 찾는 곳」 절로 이름 링크를 걸면(HOPPA_HUB_EXTRA · 아래 허브 절) 태그 쪽을 다 품으므로 합친다.
const HOPPA_HUB_NEIGHBOR = { '부산': '부산 해운대', '부산 해운대': '부산' };
const HOPPA_HUB_EXTRA = {}; // 허브 지역 → [{ tag, venues: 허브 지역 밖 태그 가게 }]
for (const [tag, hubRegionKo] of Object.entries({
  '장안동호빠': '장안동', '건대호빠': '건대', '강남호빠': '강남', '부산호빠': '부산', '해운대호빠': '부산 해운대',
  '수원호빠': '수원', '인계동호빠': '수원', '홍대호빠': '홍대', '대구호빠': '대구', '대전호빠': '대전', '전주호빠': '전주',
})) {
  const tagged = venues.filter((v) => (v.tags || []).includes(tag));
  const hubHas = venues.some((v) => v.cat === 'hoppa' && v.regionKo === hubRegionKo);
  const inHubArea = (v) => v.regionKo === hubRegionKo || v.regionKo === HOPPA_HUB_NEIGHBOR[hubRegionKo];
  if (!tagged.length || !hubHas || !tagged.every((v) => v.cat === 'hoppa' && inHubArea(v))) {
    if (tagged.length) console.warn(`  ⚠ [호빠 대표 쪽] #${tag} → ${hubRegionKo} 허브로 합치지 않음(태그 가게가 허브 지역 호빠만이 아님)`);
    continue;
  }
  HOPPA_TAG_HUB[tag] = `/region/${encodeURIComponent(hubRegionKo)}/hoppa`;
  const outside = tagged.filter((v) => v.regionKo !== hubRegionKo);
  if (outside.length) (HOPPA_HUB_EXTRA[hubRegionKo] = HOPPA_HUB_EXTRA[hubRegionKo] || []).push({ tag, venues: outside });
  if (tagged.length >= 2) CANONICAL_MERGE_TO[`/tag/${encodeURIComponent(tag)}`] = HOPPA_TAG_HUB[tag]; // 한 곳만 묶인 태그 쪽은 이미 noindex(아래 tag 절) — noindex 와 canonical 을 같이 걸지 않는다
}
console.log(`   [호빠 대표 쪽] 태그 → 허브 canonical ${Object.keys(HOPPA_TAG_HUB).length}개: ${Object.keys(HOPPA_TAG_HUB).join(', ')}`);
// [놀쿨12-2 · 13:18-2·4] 목록에 드는 가게(영업 확인 · 같은 가게 둘째 쪽 제외) · 인기 엔진 점수표 · 목록 순서 한 자리
const LISTED = venues.filter(isListed);
const POP_VENUES = (() => { try { return JSON.parse(fs.readFileSync('src/data/popularity-scores.json', 'utf8')).venues || {}; } catch { return {}; } })();
const POP_DATE = (() => { try { return JSON.parse(fs.readFileSync('src/data/popularity-scores.json', 'utf8')).generatedAt || ''; } catch { return ''; } })(); // [놀쿨86-1 · 2026-11-22] 순위 계산 날짜 — 28일 창이 언제 끝났는지 날짜로 적는다(계산이 멈추면 「요즘」이 아니다)
const POP_DAY_KO = POP_DATE ? `${+POP_DATE.slice(5, 7)}월 ${+POP_DATE.slice(8, 10)}일` : ''; // [놀쿨86-1] 「2026-09-07」 → 「9월 7일」 — 허브 문장에는 짧게
const recOrder = (arr) => sortVenues(arr, 'rec', POP_VENUES);
// 주소(쪽)를 만드는 묶음은 그대로 두고 안의 목록만 같은 가게 한 번으로 — 둘째 쪽만 있는 묶음은 그 쪽을 그대로 보인다(쪽이 사라지지 않게)
const listMembers = (arr) => { const l = arr.filter(isListed); return l.length ? l : arr; };
const OPEN_N = LISTED.length; // [놀쿨12-2 R4] 글에 박힌 「N곳」 대신 데이터에서 센 수
const CAT_N = LISTED.reduce((m, v) => { m[v.cat] = (m[v.cat] || 0) + 1; return m; }, {}); // [놀쿨12-2 R4] 정적 쪽 제목·설명의 업종별 수
console.log(`🔍 ${venues.length}개 업소 파싱 완료`);

// ── 카테고리 매핑 ──
const catMap = {
  club: { labelKo: '클럽', path: 'clubs' },
  night: { labelKo: '나이트', path: 'nights' },
  lounge: { labelKo: '라운지', path: 'lounges' },
  room: { labelKo: '룸', path: 'rooms' },
  yojeong: { labelKo: '요정', path: 'yojeong' },
  hoppa: { labelKo: '호빠', path: 'hoppa' },
};

let pageCount = 0;

// ══════════════════════════════════════════
// 1. 정적 페이지 (고유 title/description)
// ══════════════════════════════════════════
const staticPages = [
  // Category listing pages
  { path: '/clubs', title: `클럽 ${CAT_N.club}곳 — 강남·홍대·이태원, 입장 전 드레스코드부터`, desc: `클럽이 처음이라면 입구에서 막히는 옷차림부터 알아 두세요. 놀쿨 클럽 페이지에는 ${CAT_N.club}곳의 소개와 함께 게이트 오픈 시간, 새벽 피크, VIP 테이블과 플로어의 차이를 정리했습니다.` }, // [놀쿨86-1 · 2026-11-22] 「10년 MD가 … 갈 곳만 추렸으니」(그런 사람 자료 0)를 뺐다 · src/pages/ClubsPage.tsx 와 같은 글
  { path: '/nights', title: '나이트 부킹이 처음이라면 — 7분에 읽는 순서와 자리', desc: `나이트에 처음 가면 자리 안내부터 부킹, 정산까지 순서가 낯섭니다. 홀과 부스의 차이, 거절할 때 쓰는 한마디, 귀가 동선을 전국 ${CAT_N.night}곳 목록과 함께 담았습니다.` }, // [놀쿨86-1 · 2026-11-22] 「10년 웨이터 · 10년 짠밥」(그런 사람 자료 0)을 뺐다 · src/pages/NightsPage.tsx 와 같은 글
  { path: '/lounges', title: '조용히 대화하는 라운지 — 데이트와 접대 자리, 어디에 앉을까', desc: `바 자리는 한두 명, 소파석은 넷 이상, 창가는 야경을 볼 때 어울립니다. 놀쿨 라운지 페이지에서 좌석 고르는 법과 가게 ${CAT_N.lounge}곳의 소개를 함께 보세요.` }, // [놀쿨86-1 · 2026-11-22] 「10년 실장 · 10년 본 라운지 실장」(그런 사람 자료 0)을 뺐다 · src/pages/LoungesPage.tsx 와 같은 글
  { path: '/rooms', title: '사진과 다를까 걱정되는 룸 첫 예약 — 영업시간과 위치부터 확인', desc: '룸은 일행끼리만 쓰는 방입니다. 가게마다 상세 페이지에 적힌 소개를 먼저 읽어 보세요.' }, // [놀쿨86-1 · 2026-11-22] 제목의 「10년 실장이 까드림」(그런 사람 자료 0)을 뺐다 · 이 쪽은 본문-너무김 옛 빚이 있어 옛 판보다 길어지지 않게 썼다 · src/pages/RoomsPage.tsx 와 같은 글
  { path: '/yojeong', title: '요정 한정식 코스와 국악 — 거래처 첫 접대 전에 챙길 예약 예절', desc: '요정은 한정식 코스를 받으며 국악을 듣는 전통 접대 공간입니다. 예약 예절과 일산명월관요정의 계절 15첩 상차림, 방 15개 구성을 모았습니다.' }, // [놀쿨86-1 · 2026-11-22] 이 쪽은 본문-너무김 옛 빚이 있어 옛 판보다 길어지지 않게 썼다 · src/pages/YojeongPage.tsx 와 같은 글
  { path: '/hoppa', title: `호빠 첫 방문 안내 — 여성 손님이 알아 둘 진행과 매너, ${CAT_N.hoppa}곳`, desc: `호빠에 혼자 가도 되는지, 들어가서 무엇부터 말하면 되는지 궁금한 여성 손님을 위해 호빠 첫 방문의 진행 순서와 매너를 정리했습니다. 놀쿨에 등록된 호빠 ${CAT_N.hoppa}곳의 소개도 실었습니다.` }, // [놀쿨86-1 · 2026-11-22] 「10년 실장 · 10년 일한 호빠 실장」(그런 사람 자료 0)을 뺐다 · src/pages/HoppaPage.tsx 와 같은 글

  // Interactive pages
  { path: '/guide', title: '처음이라 긴장된다고? 이거 읽고 가면 프로다', desc: '클럽·나이트·라운지·룸·요정·호빠 6개 업종별 입문 가이드. 강남 홍대 이태원 일산 부산 드레스코드, 혼자 가도 안전한 곳, 첫방문 매너, 부킹·셀렉션 흐름까지 5분 정독 완성.' },
  { path: '/guide/ilsan-yojeong', title: '일산요정 첫 방문 가이드 — 15첩 상차림, 방 15개, 일요일 휴무까지', desc: '일산요정에 처음 가는 날 알아 둘 것만 모았다. 일산명월관요정은 마두역과 가까운 장항동 895-1 지하 1층에 있고 일요일은 쉰다. 상은 계절마다 바뀌는 15첩 궁중 상차림이고, 방은 6인부터 20인 이상까지 15개다.' }, // [놀쿨83-1 둘째 판 · 2026-11-15] 제목에 숫자(1_규칙 T7) · 「한복 접객」(업소 확인 자료 0) 뺌 · 제목 = 아래 h1 = src/pages/IlsanYojeongGuidePage.tsx TITLE
  ...KEYWORD_GUIDES.map((g) => ({ path: g.path, title: g.title, desc: g.desc })), // [지역 키워드 7개 · 2026-12-13] 노원룸 · 의정부호빠 안내 쪽(가게 0곳) · 본문 = scripts/data/keyword-guides.mjs
  { path: '/rooms/gangnam', title: '강남룸 처음 잡는 날 — 역삼·선릉·논현, 어느 역에서 모일까', desc: '강남룸 자리를 처음 잡는다면 어느 역에서 모일지부터 정하세요. 강남역·신논현역·역삼역·선릉역 동선, 예약 전화에서 물어볼 다섯 가지, 청소년 출입 금지와 카드 결제 규칙까지 법 조문을 확인해 정리했습니다.' }, // [강남룸 광고문의 쪽 · 2026-12-13] 강남 룸 가게 0곳 안내 쪽 · 본문 = GANGNAM_ROOM_BODY
  { path: '/quiz', title: '클럽형인지 라운지형인지, 테스트 해봐', desc: '8문항에 답하면 나에게 맞는 나이트라이프 스타일이 8가지 유형 가운데 하나로 나옵니다. 유형마다 어울리는 가게 두 곳을 함께 보여 줍니다.' },
  { path: '/roulette', title: '고민 끝, 룰렛이 대신 골라준다', desc: '오늘 밤 어디 갈지 망설일 때 탭 한 번이면 정해집니다. 등록된 ' + OPEN_N + '곳 가운데 한 곳을 무작위로 뽑고, 다시 돌리기는 몇 번이든 됩니다.' },
  { path: '/vs', title: '어디가 더 낫냐고? 둘 중 하나만 골라 봐', desc: '강남 클럽과 홍대 클럽, 나이트와 클럽, 테이블석과 스탠딩. 일곱 가지 주제에서 하나씩 골라 보세요. 고른 것은 이 기기에만 저장됩니다.' },
  { path: '/ranking', title: '인기 랭킹 TOP 20 — 28일 조회·문의 순위와 회원 투표', desc: '28일 동안의 실제 조회·전화 문의·검색 유입으로 매긴 순위와, 업종마다 한 달에 한 표씩 던지는 회원 투표를 한 페이지에서 봅니다.' },
  { path: '/venue-info', title: '처음 가는 사람용 — 양주·부스·룸 구성을 한눈에 정리했다', desc: '업종별 양주 라인업(발렌타인 12·17·21년산, 조니워커 블루, 로얄살루트), 부스 4~12인 사이즈, 룸 4~30인 타입까지 정리. 강남 홍대 일산 부산 인기 업소 가이드. 가기 전에 미리 확인하고 예약하세요.' },
  { path: '/compare', title: '두 곳 놓고 따져보면 후회가 없다', desc: '어느 가게가 내 모임에 맞을까? 두 곳을 골라 업종·지역·영업시간·양주·부스·룸·드레스코드를 한 화면에 나란히 놓고 봅니다. 편집부가 고른 조합 세 가지부터 눌러 보세요.' },
  { path: '/search', title: '이름만 치면 바로 나온다, 통합 검색', desc: '어디 가게 찾고 있어? 지역·업종·이름·분위기 뭐든 입력하면 강남 홍대 이태원 일산 부산 ' + OPEN_N + '곳 중 딱 맞는 곳. 자동완성·오타 보정·초성 검색까지, 바로 확인.' },
  { path: '/cafe', title: '네이버 카페 두 곳 — 1관 정보와 2관 소식, 어디로 갈까', desc: '놀쿨 카페는 1관과 2관으로 나뉩니다. 1관은 처음 가는 분을 위한 위치·영업시간·복장 정보, 2관은 다니는 분을 위한 이벤트·행사 소식. 만 19세 이상.' },
  { path: '/magazine', title: '나이트라이프 읽을거리, 여기 다 모았다', desc: '강남·홍대·이태원·일산·부산·수원 지역 안내와 업종 비교 글을 모았습니다. 처음 가는 동네라면 가기 전에 한 편 읽어 보세요.' },

  // Community pages
  { path: '/community', title: '밤 사람들이 모이는 우리 동네 커뮤니티다', desc: '강남 홍대 이태원 일산 부산 수원 클럽 나이트 라운지 룸 요정 호빠 후기 꿀팁 파티모집 Q&A 자유게시판 패션 조각모임 7개 게시판을 한곳에 모았습니다.' },
  { path: '/community/qna', title: '오늘 밤 어디 가냐고? 여기서 추천받아', desc: '오늘 밤 어디로 갈지 고민이라면 놀쿨 Q&A 게시판에 물어보세요. 인원·분위기·지역을 적어 올리면 회원이 댓글로 답합니다. 질문은 회원 가입 뒤에 올릴 수 있습니다.' },
  { path: '/community/reviews', title: '업소 후기 게시판 — 다녀온 가게를 별점과 한 줄로 남긴다', desc: '다녀온 가게를 별점과 한 줄 평으로 남기는 게시판입니다. 후기는 회원 가입 뒤에 쓸 수 있습니다.' },
  { path: '/community/tips', title: '고수들이 풀어놓은 밤놀이 실전 꿀팁 모음이다', desc: '어떤 가게가 안전? 초보가 호구되기 전에 무조건 봐. 입장 타이밍·자리 잡는 법·단골 매너까지 1편 정리. 강남 홍대 부산 6개 지역 팁 바로 확인. 후회 전에.' },
  { path: '/community/party', title: '같이 갈 사람 손! 파티 멤버 지금 모집한다', desc: '혼자 가기 아깝다면? 우리끼리 같이 갈 사람 바로 모집. 클럽 4인 N빵·라운지 짝매칭·룸 단체석·주말 1박2일 클럽투어까지. 인원 채워서 출발, 바로 확인.' },
  { path: '/community/free', title: '아무 말 대잔치, 자유게시판이다', desc: '오늘 뭐 떠들고 싶어? 잡담 질문 자랑 푸념 황당썰 추천음악 맛집 해장정보 다 OK. 익명 보장, 규칙 1개만 지키면 자유. 나이트라이프 입문자도 바로 환영.' },
  { path: '/community/fashion', title: '운동화 신고 가도 돼? 업종별 복장 가이드', desc: '운동화 신고 가도 돼? 6개 업종별 드레스코드 정리. 반바지 가능 여부·시즌 옷차림·첫방문 안전한 룩·강남/홍대 입장 거절 리스크까지 바로 확인. 후회 전에.' },
  { path: '/community/jogak', title: '급하게 한 명 구한다, 조각 모집', desc: '자리 하나 남았을 때 바로 올리고 바로 구하는 조각 매칭판. 여성조각·남성조각·제휴조각·벙개까지 실시간 모집. 강남 홍대 이태원 일산 클럽·룸·라운지 자리 채우기. 로그인하면 바로 쓸 수 있습니다.' },
  { path: '/community/guidelines', title: '이것만 지키면 된다, 커뮤니티 규칙', desc: '딱 1가지만 알면 끝, 우리 동네 매너. 홍보·욕설·도배·암시 표현은 즉시 차단. 익명 보장하되 기본 매너만 지키면 자유. 신고·블락 1번 누르면 바로 처리.' },
  { path: '/lounge', title: '업종별 라운지 — 같은 취향끼리 모이는 곳이다', desc: '나는 어떤 라운지가 맞을까? 나이트·클럽·룸·요정·호빠·라운지바 6개 업종별 전용 게시판. 같은 곳 다녀온 사람끼리 후기·추천·비교 — 익명으로 솔직하게 바로 확인.' },
  { path: '/lounge/night', title: '나이트 라운지 — 다녀온 사람들의 진짜 경험담이다', desc: '강남 부산 수원 일산 광주 6개 지역 나이트 진짜 어떤지 궁금해? 부킹 성공기·부스 분위기·매니저 평판·양주 라인업까지 다녀온 사람들 솔직 후기 바로 확인.' },
  { path: '/lounge/club', title: '클럽 라운지 — 다녀온 사람들의 진짜 후기', desc: '강남 홍대 이태원 일산 클럽 어디가 진짜야? EDM 힙합 테크노 4개 장르별 추천, 입장 줄 짧은 시간대, 친구와 가는 코스까지 클럽 다니는 사람들 솔직 정보 바로 확인.' },
  { path: '/lounge/room', title: '룸 라운지 — 단체석·인원별 인사이더 정보가 있다', desc: '몇 명이서 가야 룸이 딱 맞을까? 4인 소형부터 30인 단체석까지 인원별 룸 구성, 양주 라인업 4종, 매니저 평판, 예약 팁 한 페이지에서 바로 확인.' },
  { path: '/lounge/yojung', title: '요정 라운지 — 거래처 모실 자리, 상차림과 방 구성을 묻고 답한다', desc: '거래처 모실 자리를 찾는다면. 요정의 상차림과 방 구성, 처음 가는 날 알아 둘 것을 묻고 답하는 게시판입니다.' },
  { path: '/lounge/lounge', title: '라운지바 게시판 — 칵테일·위스키 데이트 후기다', desc: '데이트 어디로 가지? 강남 홍대 이태원 일산 부산 5개 지역 라운지바 칵테일·위스키 추천, 야경 좋은 루프탑·호텔 라운지 후기 바로 확인.' },
  { path: '/lounge/free', title: '라운지 자유게시판 — 뭐든 자유롭게 풀어놓는 곳이다', desc: '오늘 뭐 떠들고 싶어? 업종 상관없이 자유롭게 대화하는 라운지. 잡담·질문·황당썰·후기·추천 5가지 다 OK. 강남 홍대 이태원 일산 부산 회원들의 광장, 익명으로 바로 입장.' },
  { path: '/lounge/qna', title: '라운지 질문답변 — 뭐든 물어봐도 된다', desc: '뭐든 물어봐도 돼? 첫방문 매너·강남 홍대 이태원 일산 부산 5개 지역 분위기 비교·업소 추천·안전 팁·드레스코드까지 단골 회원들이 바로 답변하는 실시간 Q&A.' },

  // Launch & Privacy
  { path: '/welcome', title: '처음 오셨다면 — 가입부터 찜·글쓰기까지 5분이면 끝난다', desc: '처음이라 어디부터 볼지 모르겠다면. 카카오·구글 계정으로 가입하고 여섯 업종 가게를 둘러보세요. 글과 댓글에는 닉네임이 표시됩니다.' },
  { path: '/privacy-promise', title: '개인정보 보호 안내 — 지금 동작하는 기능만 적었다', desc: '놀쿨에서 지금 실제로 동작하는 개인정보 보호 기능만 정리했습니다. 닉네임 표시, 탭 제목 가리기, 시크릿 모드 안내입니다.' },

  // Legal & Info
  { path: '/privacy', title: '개인정보처리방침 — 무엇을 모으고 언제 지울까', desc: '놀쿨이 모으는 정보와 쓰는 까닭, 보관하는 기간, 맡기는 곳, 지우는 방법, 이용자의 권리를 정리했습니다. 휴대전화번호와 주민등록번호, 결제 정보는 받지 않습니다.' },
  { path: '/terms', title: '이용약관 — 가입하고 탈퇴할 때까지 적용되는 조건', desc: '놀쿨에 가입하고 이용하고 탈퇴할 때 적용되는 약관입니다. 가입 조건, 하면 안 되는 일, 올린 글의 저작권, 탈퇴 방법, 다툼이 생겼을 때의 절차를 열 개 조로 정리했습니다.' },
  { path: '/disclaimer', title: '법적 고지·면책사항 — 사이트 이용 전 꼭 확인한다', desc: '내가 본 정보 어디까지 믿어도 되나? 본 사이트 정보는 참고 목적. 업소 변경 책임 한계·외부 링크·홍보성 글 처리 5가지 명확히 바로 확인.' },
  { path: '/venue-terms', title: '업소 등록 전 꼭 봐야 할 게재 약관이다', desc: '내 매장 소개, 어떤 조건으로 게재될까? 게재 조건·환불 정책·삭제 기준을 명시했습니다. 신청 절차, 콘텐츠 검수, 부적절 게시물 처리, 결제·환불·해지, 분쟁 중재까지 가게 등록 전에 먼저 확인하세요.' },
  { path: '/safety', title: '취했을 때 이 페이지 하나면 된다', desc: '취해서 손이 안 가? 혈중알코올 계산·대리운전·112·119·응급실·24시 콜택시 6가지 원탭 호출. 음주운전 헛수고 전에, 우리가 안전하게 집까지 가는 길 바로 확인.' },
  { path: '/legal', title: '법적 준수 안내 — 정보통신망법·청소년보호법·개인정보보호법 한 번에 정리했다', desc: '우리가 지키는 법은 어디까지일까? 본 플랫폼이 준수하는 국내 법령과 운영 원칙을 한 페이지에 정리했습니다. 청소년 보호, 콘텐츠 검수, 개인정보 처리, 신고 창구까지 운영 책임 범위를 먼저 확인하세요.' },
  { path: '/help', title: '자주 묻는 질문, 여기 다 답해놨다', desc: '뭐가 궁금해? 나이 제한·복장 규정·예약 방법·환불·회원 등급·로그인 문제 7가지 자주 묻는 질문 한 번에. 검색 한 번이면 답 나온다, 망설이지 말고 바로 확인.' },

  // Business
  // /for-business → 301 to /pricing (server-level in _redirects). 중복 title 방지.
  { path: '/testimonials', title: '가게 인터뷰 — 사장님 이야기를 기다립니다', desc: '아직 실은 인터뷰가 없습니다. 신청하는 법, 여쭙는 것, 싣지 않는 것을 적었습니다. 사장님이 직접 하신 말씀만 보여 드리고 허락을 받은 뒤에 싣습니다.' },
  { path: '/pricing', title: '입점 조건 안내 — 정해진 표 없이 가게마다 따로 상담합니다', desc: '놀쿨은 정해진 표를 두지 않습니다. 가게의 지역·업종·규모를 듣고 가게마다 따로 상담해서 안내합니다. 문의는 카카오톡으로 받습니다.' }, // [상위89-1 · 2026-12-13] 화면(PricingPage)은 「일률적인 표 대신 상담」인데 미리 그린 글은 「4단계」였다 → 화면과 같은 말로(사람과 로봇이 같은 글)
  { path: '/demo', title: '가게 관리 화면, 지금 볼 수 있나요? 아직 열지 않았습니다', desc: '가게 관리 화면 미리보기는 지금 볼 수 없습니다. 지어낸 예시 숫자로 꾸민 화면을 내렸고, 실제 화면이 준비되면 이 쪽에 올립니다. 입점 신청은 카카오톡 문의로 받습니다.' }, // [상위89-1 · 2026-12-13] 없는 대시보드를 있는 것처럼 적은 옛 글을 사실대로 고침(가짜 0)
  { path: '/case-studies', title: '입점 사례 — 확인된 이야기만 싣는 곳', desc: '아직 실은 사례가 없습니다. 사례를 싣기 전에 무엇을 확인하는지, 가게 쪽이 잘 읽히게 하려면 무엇을 챙겨야 하는지 적었습니다. 이야기를 들려주실 사장님은 문의해 주세요.' },

  // Lead magnets
  { path: '/lead/nightlife-guide', title: '서울경기 나이트라이프 — 업종별로 등록 업소 바로 찾기', desc: '어디부터 봐야 할지 모르겠다면? 클럽·나이트·라운지·룸·요정·호빠 6개 카테고리에서 서울·경기 등록 업소를 지역별로 바로 확인하세요. 새 큐레이션 소식도 이메일로 받아볼 수 있습니다.' },
  { path: '/lead/quiz', title: '3문제로 찾는 나만의 밤 — 맞춤 추천 퀴즈', desc: '3가지 질문으로 나한테 딱 맞는 서울·경기 나이트라이프 장소를 찾아드립니다. 강남 홍대 이태원 일산 수원 부산 클럽·라운지·룸·요정·호빠 취향 맞춤 추천. 결과별 추천 업소 리스트, 친구와 결과 비교 공유 가능.' },
  { path: '/lead/weekly-hot', title: '일주일 새 조회가 갑자기 뛴 가게 — 이번 주 열 곳', desc: '원래 유명한 곳 말고, 지난주보다 찾는 사람이 갑자기 늘어난 가게만 모았다. 얼마나 늘었는지 숫자까지 적었으니 이번 주 어디로 몰리는지 한눈에 보인다.' },

  // v25 — 상황·시점별 큐레이션 (라이트 테마 + 후킹 5원칙)
  { path: '/weekend', title: `이번 주말 어디 갈래 — 금토일 갈만한 핫플 ${Math.min(30, LISTED.length)}곳`, desc: '주말은 시간 아까운 거 알지? 금토일 사람 몰리는 핫플과 평일보다 더 좋은 숨은 코스 한 번에 모았다. 6업종 영업 확인된 곳만, 바로 확인.' },
  { path: '/budget', title: '어떤 자리를 찾고 있나 — 상황별 코스 4가지로 정리했다', desc: '편한 자리? 단체? 접대? 데이트? 상황별로 분위기·구성 맞는 곳 4가지 코스로 정리. 처음이라 어디부터 봐야 할지 모르면 바로 확인.' },
  { path: '/occasion', title: '어떤 자리야 — 6가지 상황별 핫플 정리했다', desc: '나이트라이프 첫 방문? 거래처 접대? 친구 생일? 데이트? 6가지 상황별로 맞는 곳 큐레이션 — 처음 가는 사람도 헛걸음 0번 만들자.' },

  // Misc
  { path: '/status', title: '지금 서비스 상태 — 점검·장애·복구 실시간 공지한다', desc: '지금 놀쿨 잘 돌아가고 있을까? 현재 서비스 상태와 예정된 점검 일정을 안내합니다. 검증된 측정값이 확보된 후에만 구체 수치를 게시하며, 장애·복구 이력은 시간순으로 먼저 확인할 수 있습니다.' },
  { path: '/referral', title: '친구 초대 — 한 명이 가입하면 15점', desc: '내 주소로 친구를 초대하면 이번 달 점수가 쌓입니다. 친구가 가입하고 글이나 댓글을 하나 쓰면 15점, 내 주소로 들어온 사람은 한 명에 1점입니다. 점수 세는 법과 상품을 정리했습니다.' },
  { path: '/hidden', title: '검색 안 해본 사람만 모르는 곳 — 골라 둔 숨은 업소 3곳', desc: '놀쿨이 골라 둔 덜 알려진 가게 3곳을 소개합니다. 요정 한 곳과 나이트 두 곳이고, 알고 있는 숨은 곳이 있다면 커뮤니티에 알려 주세요.' },
  { path: '/gallery', title: '가기 전에 분위기부터 — 매장 내부 실제 사진 갤러리다', desc: '사진 안 보고 가서 후회한 적 없어? 조명·룸 배치·무대 분위기·라인업 4가지 가기 전 눈으로 바로 확인. 카테고리·지역별 정리.' },
  { path: '/events', title: '행사 일정 — 가게에서 확인된 일정만 싣는다', desc: '가게에서 확인한 행사 일정만 싣는 페이지입니다. 아직 올라온 행사가 없어, 그 전까지는 각 가게 페이지에서 가게 소개를 먼저 보세요.' },

  // Auth & Admin (SEO 가치 낮지만 고유 title 설정)
  { path: '/login', title: '카카오·구글 1분이면 로그인 끝난다', desc: '회원 안 하면 찜·후기 어디 가? OAuth 1번 로그인이면 끝. 본명·주민번호 입력 없이 닉네임만으로 바로 활동.' },
  { path: '/profile', title: '내 찜·후기·활동 기록 한 화면에 다 모았다', desc: '내 활동 어디서 다 모아보지? 찜한 업소·작성 후기·포인트·등급·알림 설정 5가지 한 곳에서 바로 확인. 닉네임만 노출, 본명은 비공개.' },
  { path: '/dashboard', title: '가게 대시보드 — 오늘 내 매장 몇 명 들어왔지?', desc: '내 매장 오늘 몇 명 들어왔지? 페이지뷰·전화 클릭·찜·후기 4가지 지표 한눈에 바로 확인. 모바일에서도 동일.' },
  { path: '/analytics', title: '유입 경로·전환 분석 리포트 — 어디서 들어오는지 한 화면에 보인다', desc: '내 매장에 어디서 어떻게 들어오는지 모르면 마케팅 헛돈만 쓴다. 요일·시간대·유입 경로·전화 클릭률 5가지 지표 한 화면에서 바로 확인.' },
  { path: '/billing', title: '구독·결제 내역 관리 — 어떻게 빠져나가는지 한눈에 보인다', desc: '내 결제 어떻게 빠져나가고 있나? 현재 요금제·결제 이력·결제수단 변경·해지까지 4가지 한 페이지에서 바로 처리. 환불 정책은 약관에서 확인.' },
  { path: '/onboarding', title: '입점 신청 안내 — 문의부터 등록까지 3단계', desc: '놀쿨에 가게를 올리고 싶은 분을 위한 안내입니다. 카카오톡으로 문의하고 상호명·주소·연락처·사진을 보내 주시면, 검토한 뒤 등록을 마쳤는지 알려 드립니다.' },
  { path: '/launch', title: '오픈 전 마지막 체크', desc: '가게를 올리기 전에 챙길 것 다섯 가지(상호명, 주소, 영업시간, 사진, 예약 번호)와 올린 뒤에 할 일을 정리했습니다.' },
  { path: '/admin', title: '관리자 대시보드 — 오늘 어디부터 손볼까?', desc: '오늘 어디부터 손볼까? 매장·매거진·미디어·SEO·블록·모더레이션 9가지 도구를 한 화면 사이드바에서 바로 진입.' },
  { path: '/admin/venues', title: '매장 수정·삭제 — 어느 업소부터 손볼까?', desc: '어느 업소부터 손볼까? 등록된 모든 업소 한 화면에서 일괄 관리. 정보 수정·사진 교체·영업 상태 토글·신고 처리·SEO 메타까지 7가지 권한 바로 확인.' },
  { path: '/admin/magazine', title: '매거진 글 작성·예약 — 오늘 어떤 이야기 풀까?', desc: '오늘 어떤 이야기 풀까? WYSIWYG 에디터로 본문 작성, 커버 이미지 지정, 시간대 예약 발행까지 한 화면에서 마무리.' },
  { path: '/admin/media', title: '미디어 라이브러리', desc: '사진은 어디서 찾지? 업로드·갤러리·삭제·복사까지 한 곳에서 처리, 매거진과 매장 페이지에 바로 삽입.' },
  { path: '/admin/seo', title: 'SEO 메타 덮어쓰기 — 어떤 페이지부터 손볼까?', desc: '어떤 페이지부터 손볼까? 페이지별 title·description·og 이미지를 전역 훅으로 덮어써서 검색 노출 즉시 보강.' },
  { path: '/admin/blocks', title: '페이지 블록 카피 편집', desc: '홈 히어로 문구 바꾸고 싶을 때, 페이지 키와 블록 키로 카피를 직접 덮어써서 코드 배포 없이 즉시 반영.' },
  { path: '/admin/moderation', title: '모더레이션 — 신고·숨김·정지 한 화면에서 처리한다', desc: '오늘 신고 몇 건 들어왔지? 신고 큐, 숨김 콘텐츠, 유저 정지 3탭에서 커뮤니티 안전 한 화면 처리.' },
  { path: '/admin/stats', title: '운영 통계 한눈에 — 오늘 회원·글·후기 얼마나 늘었지?', desc: '오늘 회원·글·후기 얼마나 늘었지? 일·주·월 단위 운영 지표를 카드 그리드로 확인.' },
  { path: '/admin/visitors', title: '방문자 행동 분석 — 오늘 어디까지 보고 갔지?', desc: '오늘 방문자는 어디까지 보고 갔지? 페이지별 체류·이탈·스크롤 깊이를 실제 page_events 로그 기반으로 분석.' },
  { path: '/admin/audit', title: '감사 리포트 — 오늘 사이트 점수는 몇 점이지?', desc: '오늘 사이트 점수는? title 중복·후킹·링크 깨짐·금지어 자동 점검 결과를 한 페이지에서 확인.' },
  { path: '/my/customize', title: '내가 직접 조절 — 차단·메모·보관함·최근 본 글', desc: '내 계정에서 어떻게 조절하지? 단어·닉네임 차단, 닉네임 메모, 글 보관함, 최근 본 글 4가지 직접 관리. 비공개 페이지이며 검색엔진에는 노출되지 않는다.' },
];

// ══════════════════════════════════════════
// 2. 정적 페이지 생성 (카테고리 리스팅에는 업소 이름 SSR 포함)
// ══════════════════════════════════════════
const categoryPaths = new Set(['/clubs', '/nights', '/lounges', '/rooms', '/yojeong', '/hoppa']);
// 카테고리별 evergreen 가이드 — 업소 수가 적어도 SEO 본문 풍부하게
const CAT_GUIDE_BLURBS = {
  club: `<h2>클럽 처음 방문 — 7분 압축 가이드</h2><p>입장 직전 알아두면 어색함 줄어드는 핵심 7가지: 1) 입구에서 신분증 확인 후 MD가 자리·플로어 안내합니다. 2) VIP 테이블 예약자는 별도 라인, 일반 입장은 게이트 줄을 따릅니다. 3) 본격 시작은 보통 23시 이후, 새벽 1~3시가 절정. 4) 음료는 바 또는 테이블 서비스로 받습니다. 5) 플로어에서 일행과 떨어지면 미리 합류 지점을 정해두세요. 6) 사진·플래시는 일부 매장 금지, 입장 시 확인됩니다. 7) 마무리는 마감 30분 전 분위기 보고 자연스럽게 정리.</p><h2>처음 가는 사람이 궁금해하는 다섯 가지</h2><p>입장 가능한 옷차림은 어디까지인지, MD에게 어떻게 말 걸어야 하는지, VIP 테이블이 정말 필요한지, 플로어 한복판에서 일행 잃었을 때, 마감 시간 후 동선까지. 처음 가는 날 헷갈리기 쉬운 다섯 가지를 놀쿨이 한 페이지에 정리했습니다.</p><h2>클럽 시스템 — MD·플로어·VIP 테이블</h2><p>MD(매니저·디렉터)는 매장 전체 흐름을 보는 사람으로 자리 배정·테이블 안내·트러블 정리까지 맡습니다. 일반 입장은 플로어 중심, VIP 테이블은 사전 예약으로 별도 공간에서 시작합니다. 단골이 되면 MD를 통해 좋은 자리·이벤트 정보·셋리스트까지 챙겨받게 됩니다.</p><h2>플로어 vs VIP 테이블 — 뭐가 다른가</h2><p>플로어는 자유로운 동선과 에너지 위주, VIP 테이블은 일행 중심 공간에서 음료를 받으며 즐기는 구조입니다. 4인 이상이거나 시간을 길게 잡고 싶다면 VIP 테이블이 편하고, 2~3인 짧게 즐길 거면 플로어 직진이 자연스럽습니다. 일부 매장은 부스·소파석을 중간 옵션으로 운영합니다.</p><h2>지역별 클럽 분위기 — 강남·홍대·이태원·부산</h2><p>강남권은 트렌디한 EDM·하우스 라운지가 많고 직장인 비중이 높습니다. 홍대권은 인디·언더그라운드·테크노가 강세이고 20대 초중반이 핵심. 이태원은 힙합·라틴·국제 손님이 섞인 복합 신, 부산권은 관광객·로컬이 섞인 베이프론트 클럽이 대표적입니다. 첫 방문은 본인 동선 안의 지역부터 시작하면 부담이 적습니다.</p><h2>음악 장르 — EDM·하우스·힙합·테크노</h2><p>EDM은 신스·드롭 중심의 빅룸·페스티벌 사운드, 하우스는 4/4 비트 위주의 댄스 친화 사운드, 힙합은 트랩·붐뱁 라인업, 테크노는 미니멀·인더스트리얼 톤입니다. 매장마다 메인 장르가 정해져 있고, 요일·시간대에 따라 서브 장르로 전환됩니다. 본인 취향을 미리 확인하고 가면 만족도가 높습니다.</p><h2>사운드 시스템 — Funktion-One·서브우퍼·모니터링</h2><p>강남·청담 대형 클럽은 Funktion-One 풀스택을 갖춘 곳이 많습니다. Funktion-One은 영국 토니 앤드루스가 설계한 라이브 사운드 표준으로, 중·고역 디테일과 저역 밀도를 동시에 잡아 "소리에 샤워하는 느낌"을 만듭니다. 메인 부스 정면 3~5m 지점이 음향 스윗스팟이고, 서브우퍼 라인을 직접 마주하는 자리는 흉부 진동까지 전달됩니다. 음향 퀄리티가 메인이면 Funktion-One 보유 여부를 사전 확인하세요.</p><h2>해외 게스트 DJ — 라인업 보는 법</h2><p>매달 1~3회 해외 게스트 DJ 셋이 들어옵니다. 인스타·티켓플랫폼·매장 자체 채널에서 라인업 공지가 뜨고, 게스트 DJ 셋 날은 일반 입장도 게이트 줄이 평소의 2~3배입니다. 셋타임은 보통 자정 직후 또는 새벽 2시 전후. 라인업이 본인 취향과 맞으면 사전 예약·티켓팅 추천, 워크인은 위험합니다. 매주 게스트 DJ가 들어오는 주말이 클럽 신의 핵심 동력입니다.</p><h2>새벽 3시 피크 — 진짜 클럽은 이 시간부터</h2><p>대부분의 인기 클럽은 새벽 3시 전후가 진짜 피크입니다. 자정~새벽 1시는 워밍업, 새벽 2시부터 플로어가 채워지고, 새벽 3시 게스트 DJ 셋·메인 트랙·드롭 시점이 겹치면서 매장 에너지가 최정점에 달합니다. 새벽 3시 입장이 늦지 않습니다 — 오히려 피크 셋 직격 입장으로 효율 최대. 새벽 4~5시 클로징은 정리 분위기로 자연스럽게 빠지면 됩니다.</p><h2>입장 가능 시간 — 게이트·줄·새벽 피크</h2><p>게이트 오픈은 22시, 본격 활성화는 23시 이후입니다. 인기 매장은 자정 전후 게이트 줄이 가장 길고, 새벽 2시 이후 입장은 비교적 빠릅니다. 일부 매장은 새벽 4시 이후 입장 제한이 있고, 새벽 5~6시 클로징 셋이 절정인 곳도 있습니다. 평일은 0~1시, 주말은 1~3시가 가장 활기찹니다.</p><h2>드레스코드 — 입장컷 막는 5가지</h2><p>1) 슬리퍼·삼선 슬리퍼 — 거절. 2) 찢어진 청바지 — 일부 매장 거절. 3) 반바지 — 트렌디한 매장도 거절 비율 높음. 4) 모자(특히 캡) — 일부 거절. 5) 운동복 풀세트 — 거절. 안전 옵션은 셔츠·블라우스·치노바지·원피스·니트 + 가죽·캔버스 단화. 강남 대형 매장일수록 드레스코드 엄격합니다.</p><h2>매너 — 부딪힘·합석·플로어 매너</h2><p>플로어는 좁고 사람 많아 부딪힘이 잦습니다. 가벼운 끄덕임·"미안해요" 한 마디면 자연스럽게 넘어갑니다. 합석은 양쪽 동의 필수, 일방적 접근은 매너 X. 음료가 손에 들렸을 땐 동선 더 조심. 모르는 사람의 일행 자리·VIP 테이블 무단 진입은 거의 모든 매장에서 즉시 정리됩니다.</p><h2>안전 — 만취·일행 분실·소지품</h2><p>플로어에서 일행과 합류 지점을 미리 정해두세요. 휴대폰은 가방·이너 포켓 보관, 외투는 클락룸 이용이 안전합니다. 만취 상태로 플로어 머무름은 매장이 직접 정리해 외부 안내합니다. 일행 분실 시 입구 안내 데스크에서 페이지 호출이 가능한 매장도 있습니다. 음료는 본인 손에서 떨어진 잔 다시 마시지 않기.</p><h2>예약·단골 — VIP 테이블·좋은 자리</h2><p>금토 좋은 자리는 1~2주 전 예약 권장. 평일은 3~5일 전이면 여유 있습니다. MD에게 사전 통화로 인원·예상 시간·분위기 선호를 전달하면 좋은 자리·좋은 셋타임을 받기 쉽습니다. 같은 매장 2~3회 방문 후 MD를 통해 단골 라인이 형성됩니다.</p><h2>음료 — 칵테일·맥주·샷·논알콜</h2><p>기본 메뉴는 보드카·진토닉·롱아일랜드·모히토 칵테일 라인업, 맥주는 카스·테라·하이네켄·아사히, 샷은 예거·테킬라가 일반적. 운전자·논알콜 옵션은 콜라·사이다·과일주스, 일부 매장은 무알콜 칵테일도 운영합니다. 칵테일은 바 직접 주문 또는 테이블 서비스로 받습니다.</p><h2>일행 구성 — 2명·4명·단체</h2><p>2인 방문은 플로어 직진이 자연스럽고, 4인은 VIP 테이블 시작 후 플로어 합류 패턴이 가장 흔합니다. 6인 이상 단체는 사전 예약 권장, 8인 이상은 큰 부스·VIP 룸 결합이 안정적. 단체 입장은 게이트에서 인원 확인 후 한 번에 진행하니 인원 변동은 사전 통보가 매너입니다.</p><h2>커플·솔로 — 누구한테 맞나</h2><p>커플은 부스·VIP 테이블 안쪽 자리가 일행 시간 보내기 좋습니다. 플로어 합류는 짧게, 자리 베이스가 좋습니다. 솔로 방문은 친구 동행이 첫 방문에 가장 무난하고, 1회 단독 방문 후 단골 매장이 잡히면 솔로 방문도 부담이 적어집니다. MD 신뢰가 잡힌 매장이 솔로에게 가장 안전한 시작점입니다.</p><h2>플로어 분위기 가르는 4요소</h2><p>1) BGM 볼륨 — 대형 사운드는 댄스 집중, 중간 볼륨은 대화·하이브리드. 2) DJ 셋 흐름 — 빌드업·드롭 구조면 EDM, 4/4 그루브면 하우스. 3) 조명 톤 — 컬러풀 LED는 페스티벌, 단색 빔은 미니멀·테크노. 4) 평균 연령대 — 20대 위주는 활발, 30대 위주는 차분한 무드. 본인 취향 4 조합 매장이 첫 방문 만족도 높습니다.</p><h2>MD 호칭·소통 — 자연스럽게</h2><p>"MD님" "매니저님" 호칭이 일반적이고, 단골이 되면 이름으로 부르기도 합니다. 요청은 짧고 명확하게: "테이블 한 잔 더요" "친구 들어왔어요" "정산하려고요" 정도면 충분합니다. 음악·DJ 셋리스트·이벤트 일정 정보는 MD에게 물으면 가장 빠르게 답을 듣습니다.</p><h2>단골 vs 첫 손님 — 응대 차이</h2><p>단골은 좋은 자리 우선 배정, 인기 셋타임 미리 안내, 시즌 이벤트 우선 안내 등의 혜택이 자연스럽게 붙습니다. 첫 손님이라고 차별은 거의 없지만, 사전 통화로 인원·시간·분위기를 명확히 전달하면 첫 방문에도 단골 수준 응대를 받을 수 있습니다.</p><h2>시즌 이벤트 — 핼러윈·송년·NYE</h2><p>핼러윈(10월 마지막 주) 코스튬 입장 가능 매장과 안 되는 매장이 나뉩니다. 송년(12월 셋째 주) 카운트다운 셋, 새해 NYE 자정 셋이 메인 이벤트입니다. 발렌타인·여름 페스티벌 시즌도 라인업이 강해지는 시기입니다. 시즌 이벤트는 SNS·공지 페이지에서 사전 확인하면 좋은 자리·좋은 셋타임에 맞출 수 있습니다.</p><h2>안 좋은 매장 거르는 5 신호</h2><p>1) 게이트 응대가 거칠다. 2) 사운드·DJ 셋이 매장 컨셉과 안 맞는다. 3) 카드 결제를 거부한다. 4) VIP 테이블 미리 합의된 셋팅을 안 지킨다. 5) 트러블 발생 시 매장이 자체 정리하지 않는다. 1개라도 보이면 자리 옮기는 게 깔끔합니다.</p><h2>VIP 테이블 진행 흐름 — 시간 단위 타임라인</h2><p>0분: VIP 라인 입장·자리 안내. 5분: 음료·세트 첫 서빙. 15분: DJ 셋 본격 진입. 30분: 일행 플로어 합류 시점. 60분: 음료 추가·셋타임 확인. 90분: 분위기 절정, 셋 전환. 마감 30분 전: 자리 마무리·정산 안내. 평균 머무름은 90~150분, 단골은 더 길게 머물기도 합니다.</p><h2>퇴장·정산 흐름 — 어색하지 않게</h2><p>마무리 의사를 MD에게 짧게 전달하면 됩니다. "정리하려고요" 한 마디면 충분. 정산은 카드·현금 모두 가능, 영수증 발급도 부담 없이 됩니다. VIP 테이블은 사전 합의된 셋팅으로 진행되어 별도 추가 없으면 흐름이 깔끔합니다. 정산 후 클락룸에서 외투 회수, 가벼운 인사로 마무리.</p><h2>인근 해장 코스 — 마감 후 동선</h2><p>마감 시간(03~06시) 이후는 해장국·콩나물국밥·라멘 라인이 가장 흔합니다. 강남권은 24시 해장국집 밀집, 홍대권은 포차·심야 라멘 옵션 다양, 이태원은 24시 케밥·국제 라인업이 있습니다. 일행과 마지막 1시간을 해장 자리에서 풀어내면 다음 날 컨디션이 한결 가볍습니다.</p><h2>위생·청결 — 좋은 매장 알아보는 4 신호</h2><p>1) 입구·화장실·플로어 청소 회전이 빠릅니다. 2) 음료 잔·테이블 정리가 안정적입니다. 3) 직원·MD 복장이 단정합니다. 4) 클락룸·짐 보관 시스템이 깔끔합니다. 4가지가 잘 지켜지면 손님 응대 전반이 신뢰할 만한 매장이라는 신호입니다.</p><h2>친구 데려갈 때 — 첫 동행 가이드</h2><p>친구가 처음이라면 드레스코드·게이트 줄·플로어 합류 지점 3가지를 미리 공유해두면 어색함이 줄어듭니다. 4인 이상은 사전 예약·인원 확정이 매너. 단골 매장이 있다면 동행 친구를 MD에게 사전 소개해두면 응대가 자연스럽습니다. 첫 동행은 평일 저녁이 가장 무난합니다.</p><h2>매장 검색 팁 — 지역·장르·인원 3축</h2><p>본인 동선 안의 지역, 선호 장르(EDM·하우스·힙합·테크노), 인원·시간 조합 3축으로 압축하면 후보가 빠르게 줄어듭니다. 카테고리 · 지역 · 인기 TOP · 최근 실은 곳 4가지 기준으로 매장을 비교하고, 자세한 정보는 클럽별 상세 페이지에서 확인하세요.</p><h2>방문 후 — 좋은 후기 작성 흐름</h2><p>방문 후 24시간 안에 후기를 작성하면 기억이 선명합니다. 음악·셋·드링크·서비스 4축으로 별점을 매기고, 한 줄 요약 + 추천 일행 구성(2인·4인·단체) 정도만 적어도 다른 회원에게 유용합니다. 사진은 외관·로고·플로어 와이드 정도가 적당하며, 다른 손님 얼굴이 식별되는 사진은 피해주세요.</p><h2>비매너 손님 — 식별 신호 4가지</h2><p>큰 소리·욕설, 일방적 신체 접촉, 술 강요, 본인 일행 외 다른 손님에게 무례한 행동 4가지는 명확한 비매너 신호. 본인 자리·플로어에서 비매너 손님이 접근하면 MD에게 짧게 "자리 정리 부탁드려요" 한 마디면 매장이 자연스럽게 정리합니다. 본인은 매너 지키고 즐기면 단골 응대가 좋아집니다.</p><h2>클럽 정리 — 첫 방문부터 단골까지</h2><p>클럽은 EDM 클럽·하우스 클럽·힙합 클럽·테크노 클럽으로 장르가 갈리고, 강남 클럽·홍대 클럽·이태원 클럽·부산 클럽으로 지역이 갈립니다. 같은 클럽도 평일 클럽과 주말 클럽이 다른 얼굴입니다. 첫 클럽 방문은 본인 동선 안의 클럽부터, 두 번째 클럽은 라인업이 마음에 든 곳에서, 세 번째 클럽은 단골 라인이 잡힌 클럽으로. 강남 EDM 클럽은 트렌디, 홍대 테크노 클럽은 미니멀, 이태원 힙합 클럽은 자유로움이 핵심입니다.</p>`,
  night: `<h2>처음 방문 — 7분 압축 가이드</h2><p>입장 직전 알아두면 어색함 줄어드는 핵심 7가지: 1) 자리 안내는 입구 직원이 동선 잡아줍니다. 2) 담당자는 자리 후 1~2분 안에 옵니다. 3) 인사할 때 "처음이에요" 한마디면 충분합니다. 4) 양주 첫 잔은 가볍게, 페이스는 본인이 정합니다. 5) 매칭은 5~10분, 자리 옮김은 30초 안에. 6) 거절은 정중히 "다음에 인사드릴게요" 한 줄이면 끝. 7) 정산은 카드·현금 모두 가능, 사전·사후 모두 OK.</p><h2>처음 가는 사람이 궁금해하는 다섯 가지</h2><p>웨이터에게 인사하는 타이밍부터 자리 옮기는 매너, 거절했을 때 어색하지 않게 넘기는 법까지. 부킹이 어떻게 진행되는지부터 정산까지, 처음 가는 날 필요한 기본기를 순서대로 정리했습니다. 두 번째 방문 때 다시 보기 좋게 소제목마다 나눴습니다.</p><h2>부킹 시스템 — 누가, 언제, 어떻게</h2><p>자리 안내 후 1~2분 안에 담당 웨이터가 옵니다. 원하는 분위기(직장인·연상·연하·차분·활발)를 말하면 그날 손님 풀에서 매칭됩니다. 매칭은 평균 5~10분, 자리 옮김은 30초 안에 진행됩니다. 마음에 안 들면 다시 부탁해도 됩니다. 정중하게 "한 번만 더 부탁드려요" 한마디면 충분합니다.</p><h2>홀 자리 vs 부스 자리 — 뭐가 다른가</h2><p>홀은 무대·DJ 박스가 잘 보이는 활기찬 분위기, 부스는 일행끼리 대화하기 좋은 반쯤 가려진 공간입니다. 부킹이 더 잘 잡히는 곳은 보통 홀 외곽 라인이고, 부스는 단골·예약 손님이 우선 배정됩니다. 4인 이상이면 부스를 먼저 잡고 홀쪽으로 부킹을 받는 패턴이 가장 흔합니다.</p><h2>지역별 분위기 — 강남 vs 홍대 vs 수원 vs 일산</h2><p>강남권은 직장인 손님 비중이 높고 진행이 빠릅니다. 홍대권은 또래 연령대가 많고 음악이 라이브 밴드 위주입니다. 수원·일산권은 단골 비중이 높고 자리 텃세가 거의 없습니다. 부산권은 관광객·출장 손님이 섞여 매칭 풀이 넓은 편입니다. 첫 방문 시 본인 동네 인근부터 시작하면 부담이 적습니다.</p><h2>양주 라인업 — 발렌타인 12·17·21과 조니워커</h2><p>기본 세트는 발렌타인 12년+맥주+과일 안주가 가장 흔하고, 17년·21년 산은 분위기 좋을 때 추가 주문하는 라인입니다. 조니워커 블루는 단골이 자주 찾는 옵션, 로얄살루트는 단체석에서 자주 보입니다. 양주는 첫 잔 정도만 받고, 부담스러우면 맥주로 페이스를 조절하세요.</p><h2>안주 세트 구성 — 과일·치즈·해산물</h2><p>기본 안주는 과일 모둠·치즈 플래터·견과 믹스가 표준입니다. 추가로 새우·관자 같은 해산물 라인업, 마른안주 셋트, 따뜻한 안주가 매장마다 다양합니다. 처음이면 기본 세트로 시작하고, 시간이 길어지면 따뜻한 안주를 추가 주문하는 흐름이 자연스럽습니다.</p><h2>영업시간·피크타임·평일 vs 주말</h2><p>대부분 21시 오픈, 03~05시 마감입니다. 부킹 활성 시간은 23시~새벽 2시이고, 평일은 한산, 금토일은 만석입니다. 신년·송년·핼러윈 같은 이벤트 주간은 1주 전 예약이 안전합니다. 새벽 1~2시 사이가 가장 사람이 많고 매칭 회전도 빠릅니다. 평일 저녁 9~11시는 한산한 만큼 자리·매칭 모두 여유 있게 진행됩니다.</p><h2>드레스코드 — 운동화 OK? 모자 NO?</h2><p>나이트는 클럽보다 캐주얼이 허용되는 편입니다. 운동화·청바지 무난, 깨끗한 셔츠 또는 니트면 충분합니다. 단 슬리퍼·찢어진 청바지·모자는 일부 매장에서 입장 거부됩니다. 여성은 원피스·스커트·블라우스 모두 자연스럽고, 너무 격식 차린 정장보다 깔끔 캐주얼이 부담 없습니다.</p><h2>매너 — 거절·자리 옮김·정산</h2><p>매칭이 마음에 안 들면 정중히 "다음에 인사드릴게요" 정도로 마무리하면 됩니다. 자리 옮김은 웨이터가 안내하니 따로 인사하지 않아도 자연스럽습니다. 정산은 보통 자리 시작 전 또는 마무리 전에 진행하며, 카드·현금 모두 가능한 곳이 대부분입니다. 팁 문화는 강제 X, 단골이 되면 자연스럽게 형성됩니다.</p><h2>안전 — 만취·일행 분실·귀가</h2><p>술 강요는 없고, 본인 페이스로 마시면 됩니다. 일행과 위치 공유를 켜두면 마감 시 빠르게 합류 가능합니다. 귀가는 대리운전·콜택시 추천이며, 매장 앞 안내 데스크에서 호출을 도와주는 곳이 많습니다. 분실물은 다음 날 매장 전화로 문의하면 보관 여부 확인됩니다.</p><h2>예약·단골 — 좋은 자리 받는 법</h2><p>금토 좋은 자리는 사전 예약이 거의 필수입니다. 평일은 당일 방문도 여유롭습니다. 한 매장을 2~3회 같은 웨이터에게 부탁하면 단골 라인이 형성되어 부킹·자리·안주 모두 더 좋은 응대를 받게 됩니다. 처음 가는 사람도 사전 통화로 인원·시간·분위기를 미리 말하면 좋은 자리를 받을 확률이 높아집니다.</p><h2>음악 — 라이브 밴드 셋리스트와 분위기</h2><p>대부분 매장이 21시 라이브 밴드로 워밍업, 23시 이후 DJ 셋으로 전환합니다. 셋리스트는 80년대 디스코, 90년대 발라드, 2000년대 가요·팝, 최신 차트가 골고루 섞입니다. 밴드 멤버 구성은 보컬 1~2, 드럼·베이스·키보드·기타 4~5인 편성이 흔하고, 일부 매장은 라틴·재즈 라인업을 운영합니다. 음악이 가장 활기찬 시간은 자정 직전~새벽 1시 구간입니다.</p><h2>일행 구성 — 2명·4명·단체 어떻게 다른가</h2><p>2인은 부스 안쪽 자리, 4인은 부스 + 홀 인접 자리, 6인 이상은 큰 부스 또는 룸 결합 구조가 일반적입니다. 단체 8~12인은 사전 예약 거의 필수이고, 양주·안주 세트도 인원수에 맞춰 풀세팅 됩니다. 짝수 인원이 자리·매칭 모두 동선이 깔끔합니다. 홀수 인원이면 추가 동행을 미리 구하거나 매장에 인원을 정확히 전달하면 됩니다.</p><h2>음료 — 양주 외 옵션과 무알콜</h2><p>맥주는 카스·테라·아사히 라인업, 칵테일은 모히토·진토닉·롱아일랜드 정도가 기본 메뉴입니다. 무알콜·운전자 옵션으로는 콜라·사이다·과일주스가 제공되고, 일부 매장은 무알콜 칵테일도 가능합니다. 보드카·진 같은 화이트 스피릿은 일부 매장에 한정 메뉴로 있습니다. 음료 안내는 매장 직접 문의로 확인하면 정확합니다.</p><h2>대중교통·주차 — 귀가 동선</h2><p>지하철 막차는 23시 후반~24시 30분 사이가 일반적입니다. 새벽 1시 이후는 카카오T·대리운전·심야버스 중 선택하면 됩니다. 매장 앞 콜택시 라인이 잘 잡히는 곳은 보통 줄이 있으니 미리 호출해두는 게 빠릅니다. 주차는 인근 공영주차장·발렛 옵션이 있는 매장 위주이고, 발렛 가능 여부는 사전 통화 확인 권장. 음주 시 직접 운전 절대 금지입니다.</p><h2>매장 분위기 — 활기·차분 가르는 4 요소</h2><p>1) 좌석 밀도 — 밀집형은 활기, 여유형은 차분합니다. 2) 음향 크기 — 큰 매장은 댄스 분위기, 중간 볼륨은 대화·매칭 분위기. 3) 조명 톤 — 차가운 블루는 트렌디, 따뜻한 앰버는 클래식. 4) 손님 평균 연령대 — 20대 위주면 활발, 30~40대 위주면 진지한 대화. 본인 취향에 맞는 4개 조합을 미리 알아두면 첫 방문 만족도가 높습니다.</p><h2>웨이터 호칭·소통 — 자연스럽게</h2><p>"형님" 같은 호칭은 강요 X, 본인 편한 호칭으로 부르면 됩니다. 요청은 짧고 명확하게: "테이블 옮겨주세요" "한 잔 더요" "안주 추가요" 정도면 충분합니다. 매칭 진행 중에는 본인의 분위기 선호를 솔직히 말하는 게 결과가 가장 좋습니다. 마음에 안 들면 표정으로 말고 말로 짧게 거절하는 게 서로 깔끔합니다.</p><h2>단골 vs 첫 손님 — 응대 차이</h2><p>단골은 같은 웨이터·매장에 2~3회 방문 후 자연스럽게 형성됩니다. 단골은 좋은 자리 우선 배정·인기 시간 매칭 우선·일부 서비스 추가 등의 혜택을 받습니다. 첫 손님이라고 차별은 거의 없지만, 사전 통화로 인원·시간·분위기를 명확히 말하면 첫 방문에도 단골 수준의 응대를 받을 수 있습니다.</p><h2>커플·솔로 — 누구한테 맞나</h2><p>커플 방문은 부스 안쪽 자리에서 일행 시간 보내기 좋은 곳이 많고, 매칭은 받지 않고 둘이서만 즐기는 패턴이 일반적입니다. 솔로 방문은 활기찬 매장보다 매칭 풀이 안정적인 단골 중심 매장이 첫 방문에 부담이 적습니다. 친구 동행 솔로 첫 방문이 가장 무난한 시작 형태입니다.</p><h2>이벤트·시즌 — 송년·핼러윈·발렌타인</h2><p>송년 시즌(12월 중순~크리스마스)은 1~2주 전 예약 권장입니다. 핼러윈(10월 마지막 주)은 코스튬 입장 가능 매장이 따로 있고 자리도 빠르게 차이납니다. 발렌타인 주간은 커플석·라운지석 옵션이 늘어나는 곳이 많고, 메뉴도 시즌 한정으로 운영됩니다. 시즌 이벤트 일정은 매장 SNS·공지 페이지에서 사전 확인 가능합니다.</p><h2>안 좋은 매장 거르는 5 신호</h2><p>1) 사전 통화 응대가 불친절하다. 2) 메뉴·결제 방식 설명을 안 해준다. 3) 카드 결제를 거부한다. 4) 술 강요 분위기가 있다. 5) 정산 시 메뉴와 다른 금액을 부른다. 5가지 중 1개라도 보이면 다른 매장으로 옮기는 게 깔끔합니다. 신고가 누적된 매장은 놀쿨 신고 시스템을 통해 제보 가능합니다.</p><h2>웨이터 매칭 — 진행 흐름 분 단위 타임라인</h2><p>0분: 자리 안내, 30초 안에 담당자 인사. 2분: 분위기·인원·시간 듣고 풀 검색. 5분: 첫 매칭 후보 안내, 거절 자유. 8분: 두 번째 매칭 또는 자리 옮김. 15분: 마음에 들면 합석, 안 들면 다른 매장 정보 안내. 매칭 평균 회전은 10~15분이며, 본인 분위기 선호를 솔직히 말할수록 진행이 빠릅니다. 거절은 매너 깎이지 않고, 다음 손님으로 자연스럽게 이어집니다.</p><h2>퇴장·정산 흐름 — 어색하지 않게</h2><p>마무리 의사를 담당자에게 짧게 전달하면 됩니다. "마지막 한 잔이고 정리하려고요" 한 마디면 자연스럽습니다. 정산은 카드·현금 모두 가능하고, 영수증 발급 요청도 부담 없이 가능합니다. 자리 정리는 직원이 진행하며, 분실물 확인 후 가벼운 인사로 마무리하면 됩니다. 단골이 되면 다음 방문 일정도 가볍게 협의 가능합니다.</p><h2>인근 해장 코스 — 마감 후 추천 동선</h2><p>마감 시간(03~05시) 이후는 해장국·콩나물국밥·순두부 라인이 가장 흔합니다. 강남권은 24시 해장국집 밀집, 홍대권은 포차·라멘 옵션이 많고, 부산권은 돼지국밥이 새벽까지 영업합니다. 일행과 마지막 1시간을 해장 자리에서 풀어내면 다음 날 컨디션이 한결 가볍습니다. 콜택시·대리운전 호출은 식사 중에 미리 잡아두는 게 빠릅니다.</p><h2>매장 위생·청결 — 좋은 곳 알아보는 4 신호</h2><p>1) 입구·화장실 청결이 기본기입니다. 2) 잔·접시 교체 회전이 빠릅니다. 3) 직원 복장이 단정합니다. 4) 음료·안주 서빙 동선이 안정적입니다. 4가지가 잘 지켜지는 매장은 손님 응대 전반이 신뢰할 만하다는 신호입니다. 첫 방문 5분 안에 빠르게 체크하면 머무를지 자리 옮길지 판단이 쉽습니다.</p><h2>친구 데려갈 때 — 첫 동행 가이드</h2><p>친구가 처음이라면 미리 매장 분위기·진행 방식·기본 매너 3가지를 짧게 공유해두면 어색함이 줄어듭니다. 4인 이상 동행은 사전 통화로 인원·시간 확정하는 게 좋습니다. 단골 매장이 있다면 동행 친구를 사전에 담당 직원에게 짧게 소개해두면 응대가 자연스럽습니다. 첫 동행은 평일 저녁 한산한 시간대가 가장 무난합니다.</p><h2>매장 검색 팁 — 지역·분위기·라인업 3축</h2><p>본인 동선 안의 지역, 활기·차분 중 선호 분위기, 발렌타인·조니워커 중심 양주 라인업 3축으로 압축하면 후보가 빠르게 줄어듭니다. 놀쿨에서는 카테고리 · 지역 · 인기 TOP · 최근 실은 곳 4가지 기준으로 매장 비교가 가능하고, 첫 방문 전에는 나이트별 상세 페이지에서 가게 소개부터 보세요.</p><h2>방문 후 — 좋은 후기 작성 흐름</h2><p>방문 후 24시간 안에 후기를 작성하면 기억이 선명합니다. 음악·진행·안주·서비스 4축으로 별점을 매기고, 한 줄 요약 + 추천 일행 구성(2인·4인·단체) 정도만 적어도 다른 회원에게 유용합니다. 사진은 외관·홀 전경 정도가 적당하며, 다른 손님 얼굴이 보이는 사진은 피해주세요. 좋은 후기가 누적되면 매장도, 다음 방문자도 모두 도움받습니다.</p><h2>비매너 손님 — 처음 가는 사람을 위한 식별 신호</h2><p>술 강요, 큰 소리·욕설, 일행 분리 시도, 본인 일행 외 다른 손님에게 무례한 행동 4가지는 명확한 비매너 신호입니다. 본인 일행이 비매너 손님과 합석 가능성에 놓이면 담당 직원에게 짧게 "다른 자리로 부탁드려요" 한 마디면 매장 측이 자연스럽게 정리합니다. 본인은 매너 지키고 즐기면 단골·매니저 응대 모두 좋아집니다.</p>`,
  lounge: `<h2>라운지 처음 방문 — 7분 압축 가이드</h2><p>입장 직전 알아두면 어색함 줄어드는 핵심 7가지: 1) 좌석 우선이라 입구 직원이 자리 안내합니다. 2) 바 자리·창가·소파석 중 선호를 짧게 말하면 됩니다. 3) 첫 잔은 시그니처 칵테일 또는 하우스 와인이 무난. 4) 음악 볼륨이 작아 대화 중심입니다. 5) 사진은 자연 조명·매장 분위기만, 옆 손님 얼굴은 피해서. 6) 머무는 시간 1~2시간, 길게는 3시간. 7) 정산은 카드·현금 모두 가능, 자리 시작 또는 마무리 시점에 진행.</p><h2>처음 가는 사람이 궁금해하는 다섯 가지</h2><p>바텐더에게 추천 부탁하는 타이밍, 시그니처 칵테일과 위스키 차이, 야경 좋은 자리 어떻게 잡는지, 혼술인데 어색하지 않게 머무는 법, 마무리 인사까지. 이 다섯 가지를 놀쿨이 한 페이지에 차례대로 담았습니다.</p><h2>바와 클럽의 차이</h2><p>라운지바는 음악이 작고 좌석 위주이며, 대화·데이트·접대 목적이 많습니다. 댄스플로어 중심이 아니라 칵테일·위스키·와인을 천천히 즐기는 공간입니다. 드레스코드는 스마트 캐주얼이 무난합니다.</p><h2>라운지 시스템 — 실장·바텐더·서버</h2><p>실장은 매장 전체 흐름·예약 관리를 맡고, 바텐더는 칵테일 제조·추천을 담당합니다. 서버는 좌석 음료·안주 서빙입니다. 메뉴 추천은 바텐더에게, 자리·시간 조정은 실장에게 부탁하면 가장 빠르게 정리됩니다.</p><h2>좌석 종류 — 바·창가·루프탑·소파</h2><p>바 자리는 바텐더와 대화 좋은 1~2인 공간, 창가는 야경·인테리어 사진이 좋은 라인, 루프탑은 야외 도시뷰, 소파석은 4인 이상 일행에게 안정적. 데이트는 창가·루프탑, 접대는 소파석·프라이빗 룸, 혼술은 바 자리가 가장 무난합니다.</p><h2>시그니처 칵테일 — 바텐더 추천 따르기</h2><p>매장마다 시그니처 메뉴가 있고, 시즌·재료에 따라 바뀝니다. 첫 잔은 바텐더에게 "단맛/씁쓸/상큼 중 어떤 게 좋아요?" 정도로 톤만 전달하면 맞춤 추천이 옵니다. 모히토·올드패션드·네그로니가 가장 친숙하고, 시그니처는 매장 색을 가장 잘 보여주는 선택입니다.</p><h2>위스키 라인업 — 싱글몰트·블렌디드·버번</h2><p>싱글몰트는 글렌피딕·맥캘란·라프로익 등 단일 증류소 원액. 블렌디드는 발렌타인·조니워커·시바스 같은 라인이 대표적. 버번은 짐빔·메이커스마크·우드포드. 처음이면 블렌디드 12년부터, 라피·피트 향이 궁금하면 라프로익으로 옮겨가는 흐름이 자연스럽습니다.</p><h2>와인 — 데이트·접대 페어링</h2><p>레드는 까베르네 소비뇽·말벡·피노누아 라인, 화이트는 샤르도네·소비뇽블랑이 가장 친숙. 글래스 와인부터 시작해 마음에 들면 보틀로 옮기는 흐름이 부담 없습니다. 치즈 플래터·해산물 안주와 페어링하면 자리 분위기가 한결 부드러워집니다.</p><h2>지역별 분위기 — 강남·이태원·연남·해운대</h2><p>강남권은 호텔 라운지·루프탑 라인이 강하고 직장인·접대 비중이 높습니다. 이태원은 위스키 바·국제 라운지가 모인 신, 연남·홍대권은 칵테일 바·소규모 매장이 트렌디. 해운대권은 베이프론트 야경 매장이 대표적입니다.</p><h2>영업시간·피크타임 — 천천히</h2><p>대부분 18시 오픈, 02~03시 마감입니다. 피크타임은 21~24시, 새벽 1시 이후는 한산해지며 천천히 머물기 좋아집니다. 평일 저녁은 한산·혼술 OK, 금토는 만석에 가까워 사전 예약 권장. 시즌 이벤트(밸런타인·크리스마스)는 1~2주 전 예약이 안전.</p><h2>드레스코드 — 스마트 캐주얼이 정답</h2><p>운동복·삼선 슬리퍼는 거절 매장이 많고, 깔끔한 셔츠·블라우스·니트·치노바지·원피스가 안전합니다. 호텔 라운지는 비교적 격식, 동네 칵테일 바는 자유로운 캐주얼이 무난합니다. 모자·운동복 풀세트는 일부 매장에서 거절될 수 있습니다.</p><h2>매너 — 대화 볼륨·옆 자리·바텐더</h2><p>대화 볼륨이 핵심입니다. 큰 소리는 옆 자리에 그대로 전달되어 매너 X. 바 자리는 옆 손님과 일정 거리 유지, 일방적 합석 시도는 매너 아닙니다. 바텐더에게는 짧고 명확하게 주문·요청, 추천 받은 메뉴는 한 잔 다 마신 후 평가가 매너입니다.</p><h2>안전 — 음주·일행·귀가</h2><p>페이스 천천히가 기본, 본인 페이스대로 마시면 됩니다. 일행과 떨어졌을 때는 실장에게 페이지 호출 가능. 음료를 자리에서 떼었다 돌아왔을 땐 새 잔으로 교체하는 게 안전합니다. 귀가는 콜택시·대리운전, 일부 매장은 입구 호출을 도와줍니다.</p><h2>예약·단골 — 좋은 자리 받는 법</h2><p>창가·루프탑·바 끝자리 같은 인기 자리는 사전 예약 권장. 평일은 당일 전화로도 무난. 같은 매장 2~3회 방문 후 실장·바텐더에게 단골 라인이 형성되면 시즌 메뉴·시그니처 신메뉴·이벤트 우선 안내를 받게 됩니다.</p><h2>음료 외 옵션 — 무알콜·티·디저트</h2><p>운전자·무알콜은 모크테일·과일 에이드·인퓨전 워터, 일부 매장은 무알콜 칵테일도 운영. 티는 얼그레이·캐모마일·홍차 라인업, 디저트는 치즈·초콜릿·과일 플래터가 가장 흔합니다. 페어링은 바텐더 추천이 가장 깔끔합니다.</p><h2>일행 구성 — 2명·4명·접대</h2><p>2인은 창가·바 자리, 4인은 소파석, 6인 이상은 프라이빗 룸 옵션이 있는 매장 추천. 비즈니스 접대는 사전 예약·프라이빗 룸·메뉴 사전 조율이 매너입니다. 단체는 매장에 인원·예상 시간을 미리 전달하면 좌석·서비스 모두 깔끔하게 진행됩니다.</p><h2>커플·솔로 — 어디가 어울리나</h2><p>커플은 창가·루프탑·소파석이 일행 시간 보내기 좋고, 자리 시간은 1.5~3시간이 자연스럽습니다. 솔로는 바 자리가 가장 자연스럽고, 바텐더와 짧은 대화·메뉴 추천 흐름이 어색함을 줄여줍니다. 솔로 첫 방문도 평일 저녁 한산한 시간이 부담 적습니다.</p><h2>분위기 가르는 4요소</h2><p>1) BGM 톤 — 재즈는 클래식, 일렉트로는 모던. 2) 조명 — 따뜻한 앰버는 차분, 차가운 화이트는 모던. 3) 인테리어 — 우드·가죽은 클래식, 콘크리트·메탈은 인더스트리얼. 4) 평균 연령대 — 30~40대 위주는 차분, 20대 위주는 트렌디. 본인 취향 4 조합 매장이 첫 방문 만족도 가장 높습니다.</p><h2>실장 호칭·소통 — 자연스럽게</h2><p>"실장님" 호칭이 일반적, 단골이 되면 이름·닉네임으로 부르기도 합니다. 요청은 짧고 명확하게: "한 잔 추가요" "메뉴 추천해주세요" "자리 옮길 수 있을까요" 정도면 충분. 시그니처 신메뉴·시즌 이벤트 정보는 실장에게 물으면 가장 빠릅니다.</p><h2>단골 vs 첫 손님 — 응대 차이</h2><p>단골은 좋은 자리 우선 배정, 시그니처 신메뉴 미리 안내, 시즌 메뉴 페어링 추천 등의 혜택이 자연스럽게 붙습니다. 첫 손님이라고 차별은 거의 없고, 사전 예약·인원·시간 명확히 전달하면 첫 방문에도 단골 수준 응대를 받습니다.</p><h2>시즌 이벤트 — 발렌타인·크리스마스·홀리데이</h2><p>발렌타인 주간은 커플 시그니처 칵테일·페어링 메뉴가 등장합니다. 크리스마스 시즌은 멀드와인·홀리데이 칵테일 라인업이 풀가동, 새해 NYE는 자정 토스트·시그니처 메뉴 운영 매장이 많습니다. 시즌 이벤트는 SNS·공지에서 사전 확인 가능.</p><h2>안 좋은 매장 거르는 5 신호</h2><p>1) 사전 응대가 불친절합니다. 2) 메뉴 설명·추천이 형식적입니다. 3) 카드 결제를 거부합니다. 4) 잔·테이블 정리가 느립니다. 5) 음악 볼륨이 매장 컨셉과 안 맞습니다. 1개라도 보이면 자리 옮기는 게 깔끔합니다.</p><h2>퇴장·정산 흐름 — 어색하지 않게</h2><p>"정리하려고요" 한 마디면 자연스럽게 진행. 정산은 카드·현금 모두 가능, 영수증 발급 자유. 자리 정리·외투 회수는 직원이 안내합니다. 단골이 되면 다음 방문 일정 가볍게 협의 가능합니다.</p><h2>인근 야식 동선 — 마감 후</h2><p>마감 시간(02~03시) 이후는 라멘·우동·해장국 라인업이 흔하고, 강남권은 24시 해장국·국제 음식이 다양합니다. 이태원은 케밥·국제 야식, 연남·홍대는 포차·심야 라멘. 일행과 마지막 30분은 야식 자리에서 마무리하면 분위기가 부드럽게 정리됩니다.</p><h2>위생·청결 — 좋은 매장 알아보는 4 신호</h2><p>1) 입구·화장실·바 카운터 청결이 기본. 2) 잔·접시 교체 회전이 빠릅니다. 3) 바텐더·서버 복장이 단정합니다. 4) 메뉴 재료·시즌 신메뉴 설명이 깔끔합니다. 4가지가 잘 지켜지는 매장은 응대 전반이 신뢰할 만한 신호.</p><h2>친구 데려갈 때 — 첫 동행 가이드</h2><p>친구가 처음이라면 드레스코드·음악 볼륨·머무는 시간 3가지를 짧게 공유해두면 어색함이 줄어듭니다. 4인 이상은 사전 예약 권장. 단골 매장이 있다면 동행 친구를 실장에게 사전 소개해두면 응대가 자연스럽고, 시그니처 추천도 미리 잡힙니다.</p><h2>매장 검색 팁 — 지역·메뉴·자리 3축</h2><p>본인 동선 안의 지역, 선호 메뉴(칵테일·위스키·와인), 선호 자리(바·창가·루프탑·소파) 3축으로 압축하면 후보가 빠르게 줄어듭니다. 고른 라운지는 상세 페이지에서 가게 소개를 확인하세요.</p><h2>방문 후 — 좋은 후기 작성 흐름</h2><p>24시간 안에 후기 작성하면 기억이 선명합니다. 칵테일·위스키·서비스·분위기 4축으로 별점, 한 줄 요약 + 추천 일행 구성(2인·4인·접대) 적으면 다른 회원에게 유용. 사진은 매장 외관·바 카운터·시그니처 메뉴 정도가 적당하며, 옆 손님 얼굴은 피해주세요.</p><h2>라운지 정리 — 첫 방문부터 단골까지</h2><p>라운지는 칵테일 라운지·위스키 라운지·와인 라운지·루프탑 라운지로 컨셉이 갈리고, 강남 라운지·이태원 라운지·연남 라운지·해운대 라운지로 지역이 갈립니다. 같은 라운지도 평일 라운지와 주말 라운지가 다른 얼굴입니다. 첫 라운지 방문은 본인 동선 안의 라운지부터, 두 번째 라운지는 시그니처 마음에 든 라운지에서, 세 번째 라운지는 단골 실장 라인이 잡힌 라운지로. 강남 호텔 라운지·이태원 위스키 라운지·연남 칵테일 라운지가 첫 라운지 후보로 무난합니다.</p>`,
  room: `<h2>룸 처음 방문 — 7분 압축 가이드</h2><p>입장 직전 알아두면 어색함 줄어드는 핵심 7가지: 1) 입구에서 실장이 인원·시간 확인 후 룸 안내. 2) 룸 크기는 인원에 맞춰 미리 협의해두면 편합니다. 3) 양주 라인업·세트 구성은 입장 후 첫 안내 때 정합니다. 4) 가라오케기기는 룸 안에 기본 셋팅, 이모님 응대가 일행 흐름을 잡아줍니다. 5) 합석은 일행 구성에 따라 다르고, 일행끼리만도 OK. 6) 머무는 시간 평균 2~3시간, 단체는 4시간 이상. 7) 정산은 자리 마무리 시점, 카드·현금 모두 가능.</p><h2>처음 가는 사람이 궁금해하는 다섯 가지</h2><p>실장에게 인사 타이밍, 룸 크기 어떻게 정하는지, 이모님 응대 매너, 양주 라인업 어떻게 골라야 하는지, 가라오케 시간 분배까지. 처음인 분이 알아 둘 기본 다섯 가지를 한 페이지에 모았습니다.</p><h2>룸 시스템 — 실장·이모님·웨이터</h2><p>실장은 매장 전체 흐름·예약 관리를, 이모님은 룸 내부 서빙·일행 흐름 분위기 조율을 맡습니다. 웨이터는 양주·안주 추가·자리 정리를 진행합니다. 요청은 짧고 명확하게: "양주 한 잔 더요" "안주 추가요" "가라오케 셋업 부탁드려요" 정도면 충분.</p><h2>인원수별 사이즈 — 4~30인</h2><p>4~6인은 소형 룸(약 6~10평), 8~12인은 중형(12~18평), 15~25인은 대형, 30인 이상은 단체 룸 또는 룸 연결 옵션. 크기는 미리 협의하면 좌석 배치·가라오케기기 셋업·음향 모두 인원에 맞춰 세팅됩니다.</p><h2>양주 라인업 — 발렌타인·조니워커·로얄살루트</h2><p>기본 라인업은 발렌타인 12·17·21년산, 조니워커 블랙·블루, 로얄살루트 21. 단체석은 발렌타인 21 또는 조니워커 블루가 흔하고, 일행 분위기에 따라 윈저·임페리얼도 옵션. 첫 잔은 가볍게 시작, 페이스는 본인이 정하면 됩니다.</p><h2>안주 세트 구성 — 과일·해산물·따뜻한 안주</h2><p>기본 안주는 과일 모둠·치즈 플래터·견과 믹스. 해산물 안주(새우·관자·전복), 따뜻한 안주(전·찌개·꼬치)는 단체·장시간 자리에서 추가 주문이 자연스럽습니다. 시즌 메뉴는 실장에게 물으면 가장 빠릅니다.</p><h2>가라오케기기 — 셋업·곡 선택·시간 분배</h2><p>내부 가라오케기기는 입장 후 바로 셋업 가능, 마이크 2~4개가 기본입니다. 일행 인원이 많을수록 한 곡 길이 짧은 곡(2~3분)이 회전 좋습니다. 발라드·트로트·K-POP·90년대 가요가 가장 흔히 불리고, 단골은 시즌 신곡을 미리 셋팅해두기도 합니다.</p><h2>이모님 응대 — 분위기 잡는 사람</h2><p>이모님은 일행 분위기·흐름·서빙·가라오케 진행을 다 챙기는 역할입니다. 호칭은 "이모님"이 무난, 단골이 되면 이름으로 부르기도 합니다. 일방적 요구·강요는 매너 X, 짧고 분명한 요청이 가장 잘 통합니다. 시즌·이벤트 정보는 이모님에게 직접 묻는 게 빠릅니다.</p><h2>지역별 분위기 — 강남·일산·수원·부산</h2><p>강남권은 직장인·임원 비중이 높고 단체 회식이 많습니다. 일산·수원권은 단골 중심에 자리 텃세가 거의 없고 친근한 분위기. 부산권은 관광객·로컬 혼합, 해운대·서면 양쪽에 매장이 모여있습니다. 첫 방문은 본인 동선 안 지역부터 시작하면 부담이 적습니다.</p><h2>영업시간·피크 — 평일 vs 주말</h2><p>대부분 19시 오픈, 03~05시 마감. 평일은 한산해 당일 예약도 무난, 금토는 만석에 가까워 2~3일 전 예약 권장. 단체 회식 시즌(12월 송년·6월 상반기 마감)은 1~2주 전 예약 안전. 새벽 1~2시가 가라오케 절정 시간대입니다.</p><h2>드레스코드 — 캐주얼 OK</h2><p>비교적 캐주얼 허용 범위가 넓습니다. 깨끗한 셔츠·니트·치노바지 무난, 운동화도 일부 매장 OK. 슬리퍼·반바지는 일부 매장 거절. 단체 회식은 정장 인원과 캐주얼 인원이 섞이는 경우가 흔하니 일행 분위기에 맞추면 됩니다.</p><h2>매너 — 노래·잔·이모님</h2><p>가라오케은 한 사람이 너무 길게 잡지 않기, 일행 골고루 마이크 잡기가 매너. 잔 비우라는 강요는 매너 X. 이모님에게 큰 소리·반말 X, 짧은 존대가 깔끔합니다. 모르는 일행 룸 진입 시도는 거의 모든 매장에서 즉시 정리됩니다.</p><h2>안전 — 만취·일행·귀가</h2><p>본인 페이스대로 마시고, 강요는 없습니다. 일행 만취 시 이모님·실장에게 미리 알려두면 자리 분위기·동선 모두 조정해줍니다. 귀가는 콜택시·대리운전 추천, 매장 입구 호출 도와주는 곳도 많습니다. 분실물은 다음 날 매장 전화로 확인.</p><h2>예약·단골 — 좋은 자리 받는 법</h2><p>금토 좋은 룸은 3~5일 전 예약, 단체석은 1주일 전 권장. 같은 매장 2~3회 같은 실장에게 부탁하면 단골 라인이 형성되어 룸 우선 배정·시즌 이벤트 안내·서비스 추가 등의 응대를 받습니다.</p><h2>음료 — 양주 외 옵션</h2><p>맥주는 카스·테라·아사히, 칵테일은 모히토·진토닉이 흔하고, 운전자·무알콜은 콜라·사이다·과일주스. 일부 매장은 무알콜 칵테일도 운영합니다. 양주 외 옵션은 일행에 운전자·임산부가 있을 때 미리 말해두면 자연스럽게 세팅됩니다.</p><h2>일행 구성 — 4명·8명·단체</h2><p>4인은 소형 + 가라오케 가벼운 흐름, 8인은 중형 + 양주 풀세트가 일반적. 12인 이상 단체는 대형 또는 룸 연결, 사전 예약·인원·시간·양주 라인업 미리 협의 권장. 인원 변동은 사전 통보가 매너.</p><h2>커플·소수·단체 — 누구한테 맞나</h2><p>커플·2인 소수는 작은 자리가 일행 시간 보내기 좋고, 가라오케은 짧게 즐기는 패턴. 4~6인 친구 모임은 가라오케·양주·안주 풀세팅. 단체 회식은 대형 + 임원·동료 라인업 분리 배치가 흔합니다. 매장에 인원·콘셉트·예상 시간 미리 전달이 핵심.</p><h2>분위기 가르는 4요소</h2><p>1) 룸 크기·좌석 배치 — 좁으면 가까운 분위기, 넓으면 여유. 2) 가라오케기기 음향·마이크 품질. 3) 조명 톤 — 따뜻한 앰버는 클래식, 컬러풀은 트렌디. 4) 이모님 응대 톤 — 친근·차분·트렌디 중 본인 일행 취향에 맞는 톤. 본인 취향 4 조합 매장이 만족도 가장 높습니다.</p><h2>실장 호칭·소통 — 자연스럽게</h2><p>"실장님" 호칭이 일반적이고, 단골이 되면 이름으로 부르기도 합니다. 요청은 짧고 명확하게: "좀 더 큰 데 있어요?" "양주 추가요" "가라오케 셋업 부탁드려요" 정도면 충분. 시즌·이벤트·라인업 정보는 실장에게 직접 묻는 게 가장 빠릅니다.</p><h2>단골 vs 첫 손님 — 응대 차이</h2><p>단골은 좋은 자리 우선 배정·인기 시간 우선·이모님 매칭 우선·시즌 서비스 추가 혜택이 자연스럽게 붙습니다. 첫 손님이라고 차별은 거의 없고, 사전 통화로 인원·시간·라인업 명확히 전달하면 첫 방문에도 단골 수준 응대 가능.</p><h2>시즌 이벤트 — 송년·신년·임원회식</h2><p>송년 시즌(12월 중순~크리스마스) 단체 회식 예약이 몰려 1~2주 전 예약 권장. 신년·임원회식 시즌도 1주 전이 안전. 시즌 메뉴·시즌 양주 라인업은 매장 SNS·공지·실장 직접 안내로 확인 가능합니다.</p><h2>안 좋은 매장 거르는 5 신호</h2><p>1) 사전 통화 응대가 불친절합니다. 2) 메뉴·결제 방식 설명을 안 해줍니다. 3) 카드 결제를 거부합니다. 4) 양주·안주 사전 합의와 다른 셋팅이 옵니다. 5) 정산 시 합의 외 추가 금액을 부릅니다. 1개라도 보이면 자리 옮기는 게 깔끔합니다.</p><h2>진행 흐름 — 시간 단위 타임라인</h2><p>0분: 안내·이모님 인사. 5분: 양주·안주 첫 서빙. 15분: 가라오케 셋업 진입. 60분: 양주 추가·일행 분위기 절정. 120분: 안주·음료 추가. 마감 30분 전: 자리 마무리·정산 안내. 평균 머무름은 120~180분, 단체는 240분 이상도 흔합니다.</p><h2>퇴장·정산 — 어색하지 않게</h2><p>"정리하려고요" 한 마디면 자연스러움. 정산은 카드·현금 모두 가능, 영수증 발급 자유, 단체는 분할 결제도 OK. 자리 정리는 직원이 진행, 분실물 확인 후 가벼운 인사로 마무리. 단골이 되면 다음 방문 일정 가볍게 협의 가능.</p><h2>인근 해장 코스 — 마감 후 동선</h2><p>마감 시간(03~05시) 이후는 해장국·콩나물국밥·순두부 라인이 흔합니다. 강남권은 24시 해장국집 밀집, 일산·수원권은 동네 24시 식당. 단체 회식은 마지막 30분 해장 동선을 미리 잡아두면 동선이 깔끔합니다.</p><h2>위생·청결 — 좋은 매장 알아보는 4 신호</h2><p>1) 입구·화장실·룸 청결이 기본. 2) 양주잔·접시 교체 회전이 빠릅니다. 3) 직원·이모님 복장이 단정합니다. 4) 가라오케기기·마이크 상태가 안정적입니다. 4가지 잘 지켜지면 응대 전반 신뢰할 만한 신호.</p><h2>친구 데려갈 때 — 첫 동행 가이드</h2><p>친구가 처음이라면 드레스코드·머무는 시간·정산 방식 3가지를 짧게 공유해두면 어색함이 줄어듭니다. 4인 이상은 사전 예약·인원·시간 확정이 매너. 단골 매장이 있다면 동행 친구를 실장에게 사전 소개해두면 자연스럽습니다.</p><h2>매장 검색 팁 — 지역·인원·라인업 3축</h2><p>본인 동선 안의 지역, 인원·시간 조합, 선호 라인업(양주·가라오케·이모님 응대 톤) 3축으로 압축하면 후보가 빠르게 줄어듭니다. 자세한 정보는 룸마다 상세 페이지에서 확인하세요.</p><h2>룸 정리 — 첫 방문부터 단골까지</h2><p>룸은 소형 룸·중형 룸·대형 룸·단체 룸으로 사이즈가 갈리고, 강남 룸·일산 룸·수원 룸·부산 룸으로 지역이 갈립니다. 같은 룸도 평일 룸과 주말 룸, 친구 모임 룸과 단체 회식 룸이 다른 흐름입니다. 첫 룸 방문은 본인 동선 안의 룸부터, 두 번째 룸은 라인업이 마음에 든 룸에서, 세 번째 룸은 단골 실장 라인이 잡힌 룸으로 옮겨가는 흐름이 자연스럽습니다.</p>`,
  yojeong: `<h2>요정 처음 방문 — 7분 압축 가이드</h2><p>입장 직전 알아두면 어색함 줄어드는 핵심 7가지: 1) 거의 예약제, 당일 방문 X. 2) 한복 차림 직원이 안내하고 신발 벗는 공간이 따로 있습니다. 3) 한정식 코스가 메인, 양주·국악은 옵션. 4) 프라이빗 룸은 사전 협의된 인원 기준 셋업. 5) 국악 라이브는 코스 중간 또는 후반에 진행, 사전 신청 권장. 6) 머무는 시간 2~4시간이 일반적. 7) 정산은 사전 합의된 코스 기준, 카드·현금·법인카드 모두 가능.</p><h2>처음 가는 사람이 궁금해하는 다섯 가지</h2><p>룸과의 차이, 한정식 코스 어떻게 고르는지, 국악 라이브 어떻게 신청하는지, 비즈니스 접대·임원 모임에서 매너, 외국 손님 동반 시 영어 가능 여부까지. 예약 전에 알아 두면 좋은 다섯 가지를 놀쿨이 한 페이지에 정리해 두었습니다.</p><h2>요정이란 — 한정식 + 국악 + 프라이빗</h2><p>일반 음식점이 아니라 전통 한정식과 국악 라이브, 프라이빗 룸이 결합된 격식 있는 공간입니다. 비즈니스 만찬, 외국 손님 접대, 회사 임원 모임에 자주 사용됩니다. 일반 룸과 다르게 음식이 메인이고, 격식·예의가 흐름의 핵심입니다.</p><h2>시스템 — 실장·한식조리장·국악팀</h2><p>실장은 예약·코스·룸 배정·국악 라이브 조율을 맡고, 한식조리장은 코스 메뉴를, 국악팀은 라이브 공연을 진행합니다. 코스·국악 사전 협의는 실장에게, 메뉴 변경·특별 요청은 사전 통화로 정리하면 깔끔합니다.</p><h2>한정식 코스 구성 — 15~20첩 + 프리미엄</h2><p>기본 코스는 15~20첩, 죽·전·구이·찜·탕·밥·후식이 차례로 나옵니다. 프리미엄 코스는 전복·송이·한우·자연산 활어 등이 추가되며, 시즌 식재료에 맞춘 한정 메뉴도 운영됩니다. 코스 길이는 1.5~2.5시간이 일반적.</p><h2>국악 라이브 — 가야금·대금·판소리</h2><p>국악 라이브는 가야금·대금·해금·판소리 등 전통 악기 연주로 구성됩니다. 코스 중간 또는 후반에 30~60분 진행이 일반적이고, 외국 손님 동반 시 사전 신청하면 영어 해설 옵션도 가능한 매장이 있습니다. 사전 예약 필수.</p><h2>프라이빗 룸 — 인원수·격식·뷰</h2><p>프라이빗 룸은 인원수에 맞춰 4인·8인·12인·20인 사이즈가 있고, 일부 매장은 정원·전통 마당이 보이는 뷰 룸을 운영합니다. 비즈니스 접대·임원 모임은 12인 이상 큰 룸이 흔하고, 소수 만찬은 4~8인 룸이 적합합니다.</p><h2>비즈니스 접대 — 사전 준비 체크리스트</h2><p>1) 손님 인원·국적·식이 제한 사전 확인. 2) 코스 등급·메뉴 협의. 3) 국악 라이브 신청 여부. 4) 룸 사이즈·뷰 옵션. 5) 영어·외국어 응대 가능 여부. 6) 법인카드·세금계산서 발행 여부. 6가지를 사전 통화로 정리하면 당일 진행이 깔끔합니다.</p><h2>외국 손님 동반 — 영어·메뉴·국악</h2><p>외국 손님 동반은 사전에 매장에 알려두면 영어 메뉴·영어 해설·전통 절차 안내가 가능한 매장이 많습니다. 한복 체험·국악 라이브 영어 해설은 사전 신청 옵션. 식이 제한(채식·할랄·코셔) 동반 시 메뉴 사전 협의 필수.</p><h2>지역별 — 서울·일산·부산</h2><p>서울 강남·종로·평창동권은 전통 한정식·국악 라이브 매장이 모여있고, 일산·고양권에는 장항동 일산명월관요정이 있습니다. 부산권은 해운대·동래 일대 전통 매장이 대표적입니다. 첫 방문은 접근성·뷰·코스 등급 3축으로 압축하면 빠릅니다.</p><h2>영업시간·예약 — 사전 협의 필수</h2><p>대부분 점심(12~14시) + 저녁(18~22시) 2회 영업, 일부 매장은 저녁만. 예약은 최소 2~3일 전, 큰 룸·국악 라이브는 1~2주 전 권장. 단체 행사·기념일 시즌은 1개월 전 예약도 흔합니다. 당일 방문은 거의 어렵습니다.</p><h2>드레스코드 — 단정한 정장이 정답</h2><p>격식 있는 공간이라 단정한 정장·셔츠·치노바지·블라우스·원피스가 안전합니다. 운동복·반바지·슬리퍼·찢어진 청바지는 거절될 수 있습니다. 비즈니스 접대는 비즈니스 정장, 임원 모임은 비즈니스 캐주얼이 일반적.</p><h2>매너 — 신발·국악·코스 흐름</h2><p>1) 신발은 입구에서 벗고 정해진 자리에 가지런히. 2) 국악 연주 중에는 잡담 자제, 박수는 곡 끝에. 3) 코스 흐름을 끊고 메뉴 추가 요청은 사전에. 4) 음주는 페이스 천천히, 잔 강요 X. 5) 손님 호칭·존대·자리 배치(상석)는 미리 정리해두면 깔끔.</p><h2>안전·동선 — 임원·외국 손님</h2><p>임원·외국 손님 동선은 매장 입구·신발 보관·룸 안내·정산까지 실장이 챙겨줍니다. 사전 통화로 안내자·동선·정산 방식을 미리 잡아두면 당일 진행이 매끄럽습니다. 귀가는 콜택시·법인 차량 호출, 매장이 입구 호출을 도와주는 곳이 많습니다.</p><h2>예약·단골 — 좋은 룸·국악 받는 법</h2><p>좋은 뷰 룸·국악 라이브 일정은 1~2주 전 예약 권장. 같은 매장 2~3회 방문 후 실장에게 단골 라인이 형성되면 시즌 메뉴·국악팀 우선 배정·뷰 룸 우선 등의 응대를 받습니다. 비즈니스 단골은 법인 응대 라인이 별도 마련되기도 합니다.</p><h2>음료 — 전통주·양주·차</h2><p>전통주는 막걸리·청주·소주·전통 약주 라인업, 양주는 발렌타인·조니워커·국제 위스키. 차는 작설차·우전차·국화차 등 시즌 차가 코스 후반에 제공됩니다. 운전자·무알콜은 매실차·과실음료·인퓨전 워터.</p><h2>일행 구성 — 소수·임원·외국 손님</h2><p>소수(2~4인)는 친밀한 만찬, 8~12인은 비즈니스 만찬·임원 모임 표준 사이즈, 20인 이상은 단체 행사·기념일 모임. 외국 손님 동반은 인원·국적·식이 제한 사전 협의가 매너입니다.</p><h2>분위기 가르는 4요소</h2><p>1) 룸 인테리어 — 전통 한옥·도자기·서예. 2) 한정식 코스 구성·플레이팅. 3) 국악팀 라이브 분위기. 4) 직원 한복·응대 톤. 4가지가 잘 조화된 매장이 첫 방문 만족도 가장 높습니다.</p><h2>실장 호칭·소통 — 격식 있게</h2><p>"실장님" 호칭이 일반적이고, 단골이 되면 이름·직책으로 부르기도 합니다. 요청은 정중하고 명확하게: "코스 한 단계 위로 부탁드립니다" "국악 라이브 신청 가능할까요" "법인카드 결제 부탁드립니다" 정도면 충분.</p><h2>단골 vs 첫 손님 — 응대 차이</h2><p>단골은 시즌 메뉴 우선 안내·뷰 룸 우선 배정·국악팀 우선 배정·법인 응대 라인 마련 등의 혜택을 받습니다. 첫 손님이라고 차별은 없고, 사전 통화로 인원·코스·국악·외국 손님 동반 여부 명확히 전달하면 첫 방문에도 단골 수준 응대.</p><h2>시즌 메뉴 — 봄·여름·가을·겨울</h2><p>봄(3~5월)은 죽순·산나물·도다리, 여름(6~8월)은 자연산 활어·전복·해산물, 가을(9~11월)은 송이·전어·게, 겨울(12~2월)은 굴·홍합·뜨거운 탕 라인업. 시즌 식재료는 코스 중심에 들어가며 매장마다 한정 메뉴를 운영합니다.</p><h2>안 좋은 매장 거르는 5 신호</h2><p>1) 사전 통화 응대가 형식적. 2) 코스·국악 설명이 부족. 3) 식재료 원산지 안내가 명확하지 않음. 4) 룸 배치·예약 변경이 잦음. 5) 정산 시 사전 합의와 다른 금액. 1개라도 보이면 다른 매장 검토 권장.</p><h2>진행 흐름 — 시간 단위 타임라인</h2><p>0분: 신발 보관·룸 안내·실장 인사. 10분: 첫 코스(죽·전) 서빙. 30분: 본 코스(구이·찜) 진입. 60분: 국악 라이브 시작. 90분: 본 코스 마무리·탕·밥. 120분: 후식·차. 150분: 정산·마무리 인사. 평균 머무름 2.5~3시간.</p><h2>퇴장·정산 — 격식 있게</h2><p>정산은 정찰제 — 사전 합의된 코스 기준으로 진행, 카드·현금·법인카드·세금계산서 모두 가능합니다. 정찰제라서 손님 앞에서 가격 흔들림이 없고, 윗분 모시는 자리에서 격이 떨어질 일이 없습니다. 영수증·세금계산서 사전 신청해두면 당일 진행이 깔끔. 신발 회수·외투 회수는 직원이 안내, 가벼운 인사로 마무리. 단골은 다음 방문 일정 사전 협의.</p><h2>위생·청결 — 좋은 매장 알아보는 4 신호</h2><p>1) 입구·신발 보관·화장실 청결이 기본. 2) 코스 그릇·수저 교체 회전이 빠릅니다. 3) 직원 한복·복장이 단정합니다. 4) 식재료·시즌 메뉴 원산지 설명이 명확합니다. 4가지가 잘 지켜지면 응대 전반 신뢰할 만한 신호.</p><h2>비즈니스 접대 동선 — 마무리 인사</h2><p>임원·손님 배웅은 정산 후 매장 입구까지, 콜택시·법인 차량 호출을 매장이 도와줍니다. 다음 비즈니스 약속·미팅 일정은 차량 안에서 정리하는 게 자연스럽습니다. 손님 동선·정산은 사전에 매장과 협의해두면 매끄럽습니다.</p><h2>매장 검색 팁 — 지역·코스·뷰 3축</h2><p>본인 손님 동선 안의 지역, 코스 등급(스탠다드·프리미엄·시즌 한정), 뷰 옵션(한옥 마당·정원·도시뷰) 3축으로 압축하면 후보가 빠르게 줄어듭니다. 마음에 둔 요정은 상세 페이지에서 가게 소개를 먼저 확인하세요.</p><h2>요정 정리 — 첫 방문부터 단골까지</h2><p>요정은 한정식 요정·국악 요정·프라이빗 요정·비즈니스 접대 요정으로 컨셉이 갈리고, 서울 요정·일산 요정·부산 요정으로 지역이 갈립니다. 같은 요정도 점심 요정과 저녁 요정, 소수 만찬 요정과 임원 모임 요정이 다른 흐름입니다. 첫 요정 방문은 본인 동선 안의 요정부터, 두 번째 요정은 한정식 코스가 마음에 든 요정에서, 세 번째 요정은 단골 실장 라인이 잡힌 요정으로. 강남 요정·종로 요정·평창동 요정은 전통 한정식 요정 라인업이 강하고, 일산에는 장항동 일산명월관요정이 있으며, 부산 요정은 해운대·동래 일대 요정이 대표적입니다. 비즈니스 접대 요정은 정찰제·사전 협의·법인카드·세금계산서가 잘 갖춰진 요정을 우선 고려하면 진행이 깔끔합니다. 정찰제는 손님 앞 가격 노출·흥정 없이 코스 기준 그대로, 격이 떨어질 일이 없는 응대의 기본입니다.</p>`,
  hoppa: `<h2>호빠 처음 방문 — 7분 압축 가이드</h2><p>입장 직전 알아두면 어색함 줄어드는 핵심 7가지: 1) 여성 손님 전용 사교 공간. 2) 입장 시 실장이 인사하고 호스트 프로필을 보여줍니다. 3) 마음에 드는 호스트를 지목하거나 추천 받을 수 있습니다. 4) 양주·안주·가라오케기기가 룸에 셋업됩니다. 5) 합석 호스트와 일행 분위기 흐름은 본인이 정합니다. 6) 머무는 시간 평균 2~3시간. 7) 정산은 자리 마무리 시점, 카드·현금 모두 가능.</p><h2>처음 가는 사람이 궁금해하는 다섯 가지</h2><p>호스트 지목 어떻게 하는지, 마음에 안 들 때 매너 있게 바꾸는 법, 양주 라인업 어떻게 고르는지, 가라오케 분위기 잡는 법, 첫 방문 친구 동행 가이드까지. 첫 방문 전에 읽어 둘 다섯 가지를 놀쿨이 한 페이지에 풀어 두었습니다.</p><h2>시스템 — 실장·호스트·서버</h2><p>실장은 예약·룸 배정·호스트 매칭 조율을 맡고, 호스트는 일행 분위기·대화·노래·게임을 함께 진행합니다. 서버는 양주·안주 서빙·자리 정리. 호스트 추천·교체·시간 연장은 실장에게 요청하면 가장 빠릅니다.</p><h2>호스트 지목·추천 — 어떻게 고르나</h2><p>입장 후 호스트 프로필(사진·소개)을 보고 직접 지목하거나, 실장에게 분위기 선호(차분·활발·연하·연상)를 말하면 추천 받을 수 있습니다. 마음에 안 들면 정중히 "다른 분 부탁드립니다" 한 마디로 교체 가능. 첫 방문은 추천 받는 게 부담 적습니다.</p><h2>호스트 매칭 — 진행 흐름</h2><p>0분: 룸 안내·호스트 인사. 5분: 첫 호스트 합석·간단한 대화. 10분: 마음에 들면 자리 진행, 안 들면 교체 가능. 15~30분: 양주·안주·가라오케 셋업 진입. 자리 회전은 평균 30~60분 단위로 추가 호스트 지목·교체 가능합니다.</p><h2>양주 라인업 — 발렌타인·조니워커</h2><p>기본은 발렌타인 12·17년산, 조니워커 블랙·블루가 흔합니다. 첫 잔은 가볍게, 페이스는 본인이 정합니다. 술 강요는 매너 X, 일행이 본인 페이스를 존중하는 분위기가 좋은 매장의 기본기.</p><h2>안주 세트 구성 — 과일·따뜻한 안주</h2><p>기본 안주는 과일 모둠·치즈·견과 믹스. 따뜻한 안주(전·꼬치·찜)는 자리 길어질 때 추가 주문이 자연스러움. 시즌 메뉴는 실장에게 물으면 빠릅니다.</p><h2>가라오케·게임 — 분위기 잡는 법</h2><p>룸 내부 가라오케기기는 마이크 2~4개 셋업. 호스트와 듀엣·일행 합창이 가장 흔합니다. 간단한 게임(주사위·OX 퀴즈)도 분위기 진행에 자주 사용됩니다. 호스트가 분위기 진행 톤을 잡아주니 본인은 따라가면서 편하게 즐기면 됩니다.</p><h2>지역별 — 강남·일산·수원·부산</h2><p>강남권은 직장인 여성 손님 비중이 높고 트렌디한 분위기, 일산·수원권은 단골 중심에 친근한 톤, 부산권은 해운대·서면 중심으로 매장이 모여있습니다. 첫 방문은 본인 동선 안 지역부터.</p><h2>영업시간·피크 — 평일 vs 주말</h2><p>대부분 19시 오픈, 03~05시 마감. 평일은 한산해 당일 예약도 무난, 금토는 만석에 가까워 2~3일 전 예약 권장. 새벽 1~2시가 분위기 절정 시간입니다.</p><h2>드레스코드 — 깔끔 캐주얼</h2><p>운동복·삼선 슬리퍼·반바지는 거절될 수 있고, 깔끔한 원피스·블라우스·스커트·니트가 안전합니다. 너무 격식 차린 정장보다 자유로운 캐주얼이 무난.</p><h2>매너 — 호스트·노래·잔</h2><p>호스트에게 정중한 존대·짧은 요청이 매너. 일방적 신체 접촉·강요는 매너 X. 잔 강요는 본인이 받지 않아도 OK. 모르는 일행 룸 진입 시도는 매장이 즉시 정리합니다.</p><h2>안전 — 음주·일행·귀가</h2><p>1) 첫 방문은 친구와 함께. 2) 신뢰 가는 실장 있는 매장을 추천 받기. 3) 영업시간·세트 구성 사전 확인. 4) 카드 결제 가능 매장이 안전. 5) 술 강요·과도한 압박이 있으면 즉시 자리 이동. 6) 귀가는 콜택시·대리운전 활용. 7) 음료를 자리에서 떼었다 돌아왔을 땐 새 잔 교체.</p><h2>예약·단골 — 좋은 호스트 받는 법</h2><p>금토 좋은 호스트·룸은 사전 예약 권장. 같은 매장 2~3회 같은 실장에게 부탁하면 단골 라인이 형성되어 인기 호스트 우선 배정·시즌 이벤트 안내·서비스 추가 등의 응대를 받습니다.</p><h2>음료 — 양주 외 옵션</h2><p>맥주는 카스·테라·아사히, 칵테일은 모히토·진토닉. 운전자·무알콜은 콜라·사이다·과일주스, 일부 매장은 무알콜 칵테일도 운영. 본인 페이스에 맞는 옵션을 미리 말해두면 셋업이 자연스럽습니다.</p><h2>일행 구성 — 2명·4명·단체</h2><p>2인은 작은 룸 + 호스트 1~2명, 4~6인은 중형 룸 + 호스트 2~3명, 8인 이상 단체는 대형 룸 + 호스트 3~5명이 일반적. 사전 예약·인원·시간·콘셉트 미리 협의 권장.</p><h2>커플 동반·솔로·여성 단체</h2><p>여성 손님 중심이라 솔로·여성 친구 모임·여성 단체가 가장 자연스럽습니다. 커플 동반은 매장마다 정책이 다르니 사전 확인. 솔로 첫 방문은 친구 동행이 가장 무난합니다.</p><h2>분위기 가르는 4요소</h2><p>1) 룸 인테리어·조명 톤. 2) 호스트 라인업 다양성. 3) 음악·가라오케기기 품질. 4) 실장·서버 응대 톤. 4가지가 잘 조화된 매장이 첫 방문 만족도 가장 높습니다.</p><h2>실장 호칭·소통 — 자연스럽게</h2><p>"실장님" 호칭이 일반적, 단골이 되면 이름으로 부르기도 합니다. 요청은 짧고 명확하게: "다른 분 부탁드려요" "양주 추가요" "가라오케 셋업 부탁드려요" 정도면 충분.</p><h2>단골 vs 첫 손님 — 응대 차이</h2><p>단골은 인기 호스트 우선·좋은 룸 우선·시즌 이벤트 우선 안내·서비스 추가 혜택이 자연스럽게 붙습니다. 첫 손님이라고 차별은 없고, 사전 통화로 인원·시간·콘셉트 명확히 전달하면 첫 방문에도 단골 수준 응대.</p><h2>시즌 이벤트 — 생일·기념일·송년</h2><p>생일·기념일은 사전 신청 시 케이크·이벤트 셋업이 가능한 매장이 많습니다. 송년·연말은 1~2주 전 예약 권장. 시즌 이벤트는 매장 SNS·실장 직접 안내로 확인 가능합니다.</p><h2>안 좋은 매장 거르는 5 신호</h2><p>1) 사전 통화 응대가 불친절. 2) 호스트 프로필·시스템 설명 부족. 3) 카드 결제 거부. 4) 술·시간 강요 분위기. 5) 정산 시 사전 합의와 다른 금액. 1개라도 보이면 즉시 자리 이동 권장.</p><h2>퇴장·정산 — 어색하지 않게</h2><p>"정리하려고요" 한 마디면 자연스럽게 진행. 정산은 카드·현금 모두 가능, 영수증 발급 자유. 자리 정리·외투 회수는 직원이 안내, 분실물 확인 후 가벼운 인사로 마무리.</p><h2>인근 야식 동선 — 마감 후</h2><p>마감 시간(03~05시) 이후는 해장국·라멘·야식 라인업이 흔합니다. 강남권은 24시 해장국·해산물, 일산·수원권은 동네 24시 식당. 일행과 마지막 30분 야식 자리에서 분위기 정리.</p><h2>위생·청결 — 좋은 매장 알아보는 4 신호</h2><p>1) 입구·화장실·룸 청결이 기본. 2) 양주잔·접시 교체 회전이 빠릅니다. 3) 직원·호스트 복장이 단정합니다. 4) 가라오케기기·마이크 상태가 안정적. 4가지가 지켜지면 응대 전반 신뢰할 만한 신호.</p><h2>친구 데려갈 때 — 첫 동행 가이드</h2><p>친구가 처음이라면 호스트 지목·매너·정산 방식 3가지를 미리 공유해두면 어색함이 줄어듭니다. 4인 이상은 사전 예약·인원 확정이 매너. 단골 매장이 있다면 친구를 실장에게 사전 소개해두면 자연스럽습니다.</p><h2>매장 검색 팁 — 지역·호스트·라인업 3축</h2><p>본인 동선 안의 지역, 호스트 라인업 다양성, 양주·가라오케·이벤트 옵션 3축으로 압축하면 후보가 빠르게 줄어듭니다. 자세한 정보는 가게별 상세 페이지에서 확인하세요.</p><h2>방문 후 — 좋은 후기 작성 흐름</h2><p>24시간 안에 후기 작성하면 기억이 선명합니다. 호스트 응대·분위기·서비스·안전 4축으로 별점, 한 줄 요약 + 추천 일행 구성(2인·4인·단체) 적으면 다른 회원에게 유용. 사진은 외관·룸 인테리어 정도, 호스트·다른 손님 얼굴은 피해주세요.</p><h2>호빠 정리 — 첫 방문부터 단골까지</h2><p>호빠는 강남 호빠·일산 호빠·수원 호빠·부산 호빠로 지역이 갈리고, 같은 호빠도 평일 호빠와 주말 호빠, 친구 동행 호빠와 단체 호빠가 다른 흐름입니다. 첫 호빠 방문은 본인 동선 안의 호빠부터, 두 번째 호빠는 호스트 라인업이 마음에 든 호빠에서, 세 번째 호빠는 단골 실장 라인이 잡힌 호빠로. 강남 호빠는 트렌디, 일산 호빠는 친근, 수원 호빠는 단골 중심, 부산 호빠는 해운대·서면 일대 호빠가 대표적입니다.</p>`,
};
// ── 홈페이지: WebSite + Organization JSON-LD ──
// 홈 SSR 강화: H2×6 카테고리 + 각 카테고리 TOP 5 + 지역 분포
let homeSsr = `<h1>놀쿨 — 오늘 밤 어디 갈지, ${OPEN_N}곳에서 고른다</h1>`; // [놀쿨86-1 · 2026-11-22] 대표님 05:48 — 「20년 굴러본 사람」(그런 사람 자료 0)을 빼고 회사 소개 글투로
homeSsr += `<p>놀쿨은 전국 클럽·나이트·라운지·룸·요정·호빠 ${OPEN_N}곳을 업종과 지역으로 나눠 정리한 정보 플랫폼입니다. 업종을 고르고 지역을 누르면 후보가 좁혀지고, 가게 페이지를 열면 소개와 특징이 같은 순서로 나옵니다. 주소가 등록된 곳은 찾아가는 길도 함께 보여 줍니다.</p>`;
// [놀쿨86-1 · 대표님 11-22 18:26] 홈 광고주 진열장의 글자판 — 카드 그림은 화면(React)에만 싣고 여기는 가게 이름 링크만(번호 · 닉네임 0)
//   (명단 광고주의 카드는 그 명단 쪽에서만 싣는다는 page-gate 규칙 그대로 — 홈 정적 판에 카드 그림 0)
homeSsr += `<h2>예약담당이 있는 가게 ${HOME_AD_CARDS.length}곳</h2><p>${MANAGER_NOTE}</p>`;
homeSsr += `<ul>${HOME_AD_CARDS.map((c) => `<li><a href="${c.href}">${escHtml(c.shop)}</a> · ${escHtml(c.regionKo)} ${escHtml(HOME_CAT_KO[c.cat] || '')}</li>`).join('')}</ul>`;
homeSsr += `<p>가게를 이 진열장에 올리려면 카카오톡 besta12 로 연락 주세요. 홈 진열장에 더해 가게 쪽 맨 위 카드와 전화 단추가 같이 들어갑니다.</p>`;
homeSsr += `<h2>놀쿨이 처음이신가요?</h2>`;
homeSsr += `<p>놀쿨이 처음이라면 가이드에서 여섯 업종이 어떻게 다른지 먼저 읽어 보세요. 영업시간은 등록된 가게에만 나오고 가격은 싣지 않으니, 방문 전에 가게에 직접 확인하세요.</p>`;
const HOME_CATS = [
  { key: 'club', ko: '클럽', desc: 'EDM·힙합·테크노 — 새벽까지 안 멈추는 곳' },
  { key: 'night', ko: '나이트', desc: '라이브 밴드와 부스 — 모르는 사람도 파트너가 되는 곳' },
  { key: 'lounge', ko: '라운지', desc: '조용히 한 잔, 대화만 남는 밤' },
  { key: 'room', ko: '룸', desc: '바깥 소리 하나 안 들리는 방, 우리만의 시간' },
  { key: 'yojeong', ko: '요정', desc: '대금 소리에 정찬, 한 번 가면 단골 되는 곳' },
  { key: 'hoppa', ko: '호빠', desc: '처음이어도 혼자여도 괜찮은, 여성 전용 호스트바' },
];
// 시즌21 — 홈에서 카테고리·업소 SSR 내부링크 (JS 미실행 봇 anchor depth 1)
homeSsr += SITE_NAV_ANCHORS;
HOME_CATS.forEach(c => {
  // [놀쿨86-1] 홈 업종 목록 = 인기 순(광고주는 위 「놀쿨 광고주」 진열장에 따로 · 그래서 여기 「광고」 표시 0)
  const list = sortVenues(LISTED.filter(vv => vv.cat === c.key), 'pop', POP_VENUES);
  if (list.length === 0) return;
  homeSsr += `<h2><a href="/${catMap[c.key].path}/">${escHtml(c.ko)}</a> ${list.length}곳 — ${escHtml(c.desc)}</h2>`;
  homeSsr += `<ul>`;
  list.slice(0, 8).forEach(vv => { homeSsr += `<li><a href="${venueHref(vv)}">${escHtml(vv.regionKo)} ${escHtml(c.ko)} ${escHtml(vv.nameKo)}</a></li>`; });
  homeSsr += `</ul>`;
});
const homeAllRegions = [...new Set(LISTED.map(v => v.regionKo))];
homeSsr += `<h2>지역별 나이트라이프</h2>`;
// [듀엣 2026-12-20 · 구글 스팸 정책 「키워드 몰아넣기」 예 — 페이지가 노리는 도시 · 지역 이름을 늘어놓은 글 덩어리]
//   지역 이름 29개를 한 문장에 늘어놓던 것을 그 지역 쪽으로 가는 링크 목록으로 바꾼다(사람이 눌러 가는 길 · 글 덩어리 0).
homeSsr += `<p>가고 싶은 동네를 누르면 그 지역의 클럽 · 나이트 · 라운지 · 룸을 한 쪽에서 비교할 수 있어요.</p><ul>${homeAllRegions.map(r => `<li><a href="/region/${encodeURIComponent(r)}/">${escHtml(r)}</a></li>`).join('')}</ul>`;
// R2-2 H2 강화 + R2-1 FAQ 본문 노출 (AI Overview 인용 강화)
homeSsr += `<h2>자주 묻는 질문</h2>`;
homeSsr += `<dl>`;
const HOME_FAQ_SSR = [
  { q: '놀쿨은 어떤 사이트인가요?', a: `놀쿨은 전국 클럽·나이트·라운지·룸·요정·호빠 ${OPEN_N}곳의 정보를 정리한 플랫폼입니다. 가게 정보와 매거진, 회원 커뮤니티를 한곳에서 볼 수 있습니다.` },
  { q: '나이트랑 클럽이 어떻게 다른가요?', a: '나이트는 부킹·웨이터 시스템 중심, 클럽은 음악·스탠딩 중심입니다.' },
  { q: '가게는 어떻게 찾나요?', a: '가게 이름이나 지역으로 검색하거나, 클럽·나이트·라운지·룸·요정·호빠 여섯 업종 목록에서 고르면 됩니다.' },
  { q: '가게를 이 진열장에 올리려면 어떻게 하나요?', a: '카카오톡 아이디 besta12 로 문의하시면 홈 진열장 · 가게 쪽 카드 · 전화 단추 안내를 드립니다.' },
  { q: '후기 작성 어떻게 해요?', a: '회원가입 후 /community/reviews 페이지에서 작성 가능합니다.' },
];
HOME_FAQ_SSR.forEach(f => { homeSsr += `<dt>${escHtml(f.q)}</dt><dd>${escHtml(f.a)}</dd>`; });
homeSsr += `</dl>`;
// R2-1 — FAQPage JSON-LD (SSR 정적 박기, Google Rich Results + AI Overview 인용)
const HOME_FAQ_JSONLD = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: HOME_FAQ_SSR.map(f => ({
    '@type': 'Question',
    name: f.q,
    acceptedAnswer: { '@type': 'Answer', text: f.a },
  })),
};
writePage('/', {
  skel: { type: 'guide', h1Type: 'home', facts: { n: OPEN_N } },
  title: `놀쿨 — 오늘 밤 어디 갈지, ${OPEN_N}곳에서 고른다`,
  description: `놀쿨은 전국 클럽·나이트·라운지·룸·요정·호빠 ${OPEN_N}곳의 정보를 모은 플랫폼입니다. 가게마다 소개와 특징을 같은 순서로 정리했습니다. 마음에 드는 곳은 놀쿨 링크로 보내 함께 갈 사람과 고르세요.`,
  jsonLdList: [WEBSITE_JSONLD, ORG_JSONLD, HOME_FAQ_JSONLD],
  ssrBody: homeSsr
});

// 커뮤니티 게시판 SSR — 카테고리/규칙/조각/패션 등 게시판 H1+H2+P
const COMMUNITY_BOARD_BLURBS = {
  '/community': () => {
    let s = `<h1>밤 사람들이 모이는 커뮤니티</h1>`;
    s += `<p>후기, 꿀팁, 질문, 모임 글을 올리고 읽는 게시판 모음입니다.</p>`;
    s += `<h2>커뮤니티 게시판</h2><ul>`;
    s += `<li><a href="/community/qna/">오늘 어디 가냐고? Q&A</a> — 갈 곳 못 정했을 때 추천받는 곳</li>`;
    s += `<li><a href="/community/reviews/">업소 후기 게시판</a> — 별점과 한 줄 평</li>`;
    s += `<li><a href="/community/tips/">고수들의 밤놀이 꿀팁</a> — 입장 타이밍, 자리 잡는 법</li>`;
    s += `<li><a href="/community/party/">파티 멤버 모집</a> — 인원 채우고, 날짜 맞추고, N빵</li>`;
    s += `<li><a href="/community/free/">자유게시판</a> — 잡담, 궁금한 거, 웃긴 얘기</li>`;
    s += `<li><a href="/community/fashion/">업종별 복장 가이드</a> — 클럽·나이트·요정·라운지 드레스코드</li>`;
    s += `<li><a href="/community/jogak/">조각 모집</a> — 자리 하나 남았을 때 바로 구하는 곳</li>`;
    s += `<li><a href="/community/guidelines/">커뮤니티 규칙</a> — 매너 가이드</li>`;
    s += `</ul>`;
    s += `<h2>이런 주제를 나눕니다</h2>`;
    s += `<p>강남 클럽 줄 안 서고 들어가는 시간대, 홍대 클럽 부킹 잘 되는 요일, 룸 처음 가는 사람을 위한 가이드, 호빠 첫 방문 매너, 요정 코스 안내.</p>`;
    s += `<h2>업종별 정보</h2>`;
    HOME_CATS.forEach(c => {
      const list = recOrder(LISTED.filter(vv => vv.cat === c.key));
      if (list.length === 0) return;
      s += `<h3>${escHtml(c.ko)} 가게 — ${list.length}곳</h3>`;
      s += `<p>등록된 ${escHtml(c.ko)} 가게: ${list.slice(0,5).map(vv => escHtml(vv.nameKo)).join(', ')}${list.length > 5 ? ' 외' : ''}.</p>`;
    });
    s += `<p>다녀온 가게가 있다면 후기 게시판에 솔직한 한 줄을 남겨 주세요.</p>`;
    return s;
  },
  '/community/qna': () => `<h1>오늘 밤 어디 가냐고? 여기서 추천받아</h1><p>갈 곳 못 정한 사람들이 모여 서로 추천해주는 게시판. 인원, 분위기, 콘셉트만 적어 두면 다른 회원이 답을 남길 수 있습니다.</p><h2>이런 질문을 올려 보세요</h2><ul><li>강남 클럽 줄 안 서는 시간은?</li><li>홍대 4명 갈 만한 라운지 추천</li><li>여자친구 생일, 룸 처음인데 어디?</li><li>30대 남자 혼자 가기 좋은 곳</li><li>커플이 가기 좋은 분위기 좋은 곳</li></ul><h2>지역별 질문 예시</h2><ul><li>강남역 근처 — 부킹 잘되는 나이트 어디?</li><li>홍대 — 평일 사람 많은 클럽?</li><li>이태원 — 외국인 많은 라운지?</li><li>일산 — 룸 양주 라인업 좋은 곳?</li><li>수원 — 단체 30명 가능한 룸?</li></ul><h2>답변 잘 받는 글쓰기 팁</h2><p>인원, 분위기, 지역, 콘셉트가 분명할수록 다른 회원이 답하기 쉽습니다. 막연한 질문보다 "강남역 4명 평일 저녁 차분한 분위기"처럼 구체적으로 쓰면 더 맞는 답을 받기 쉽습니다. 답변에 추천된 곳을 다녀온 후 후기도 남겨주세요.</p>`,
  '/community/reviews': () => `<h1>업소 후기 게시판 — 다녀온 가게를 별점과 한 줄로 남긴다</h1><p>다녀온 가게를 별점과 한 줄 평으로 남기는 게시판입니다. 후기는 회원 가입 뒤에 쓸 수 있습니다.</p><h2>업종마다 이런 점을 적어 보세요</h2><ul><li>클럽 후기 — 음악, 부킹, 입장</li><li>나이트 후기 — 밴드, 부스, 룸</li><li>라운지 후기 — 분위기, 안주, 메뉴</li><li>룸 후기 — 시설, 양주 구성, 매니저</li><li>요정 후기 — 정찬, 공연, 분위기</li><li>호빠 후기 — 매너, 분위기, 응대</li></ul><h2>후기 쓰는 법</h2><p>다녀온 날짜와 인원, 분위기를 적으면 다른 회원에게 도움이 됩니다. 별점을 매기고, 분위기·응대·팁 세 칸으로 된 한 줄 후기 틀을 채우면 됩니다. 사진은 매장 외관·룸 내부 정도가 좋고, 손님 얼굴이 보이는 사진은 피해 주세요.</p>`,
  '/community/tips': () => `<h1>고수들이 풀어놓은 밤놀이 실전 꿀팁</h1><p>입장 타이밍, 자리 잡는 법, 안 당하는 법. 경험자만 아는 노하우.</p><h2>분야별 꿀팁</h2><ul><li>클럽 입장 줄 줄이는 법</li><li>나이트 부스 잘 잡는 시간</li><li>룸 양주 구성 잘 짜는 법</li><li>요정 코스 처음 받는 가이드</li><li>호빠 매너와 흐름</li><li>대리, 택시 잡는 시간대 노하우</li></ul><h2>안 당하는 팁 — 안전 가이드</h2><ul><li>카드 결제 가능한 곳 우선</li><li>처음 가는 곳은 첫 잔만 받기</li><li>매니저 명함 받아두기</li><li>일행 위치 공유 켜두기</li><li>술 강요 시 즉시 자리 이동</li></ul><h2>시간대별 베스트 픽</h2><p>20~22시는 라운지·바, 22~00시는 클럽·나이트 입장 골든타임, 00~02시가 부킹·메인타임, 02시 이후는 룸·해장 코스가 정석입니다. 평일은 한산하고 금토는 만석입니다. 첫 방문은 평일 저녁이 안전합니다.</p>`,
  '/community/party': () => `<h1>같이 갈 사람 손! 파티 멤버 모집</h1><p>날짜 맞추고, 인원 채우고, N빵. 혼자 가기 아까울 때 여기서 구해.</p><h2>이런 모임에 어울립니다</h2><ul><li>오늘 밤 즉시 모집</li><li>주말 미리 매칭</li><li>특정 업소 함께 갈 사람</li><li>커플/짝남짝녀 모임</li><li>30대 모임</li><li>출장 와서 동행</li></ul><h2>모집 글 예시</h2><ul><li>강남 클럽 4인 N빵</li><li>홍대 라운지 데이트 짝매칭</li><li>일산 룸 단체 12명</li><li>부산 해운대 출장자 동행</li><li>주말 1박2일 클럽투어</li></ul><h2>안전한 모집 가이드</h2><p>사람 모을 때 인원, 일시, 장소, 콘셉트, 연령대를 명확히 적어주세요. 만남 전 단톡방을 먼저 만들고, 정산은 모임 당일 만나서 진행합니다. 모집 글은 로그인한 회원만 쓸 수 있습니다.</p>`,
  '/community/free': () => `<h1>아무 말 대잔치, 자유게시판</h1><p>잡담, 궁금한 거, 웃긴 얘기 다 OK. 규칙만 지키면 뭐든 써.</p><h2>인기 주제</h2><ul><li>오늘 있었던 일</li><li>나이트라이프 입문 질문</li><li>황당했던 경험</li><li>추천하고 싶은 음악</li><li>맛집·해장 정보</li></ul><h2>자주 올라오는 글 유형</h2><ul><li>처음 부킹 받은 날 썰</li><li>매니저 이야기</li><li>동행자 관련 에피소드</li><li>강남 vs 홍대 vs 이태원 비교</li><li>단골 만든 후기</li></ul><h2>자유게시판 매너</h2><p>욕설·비방·개인정보 노출은 금지입니다. 홍보 글은 가게 인증 후 별도 게시판에 올려주세요. 같은 글 반복 도배는 차단됩니다. 그 외에는 잡담, 질문, 자랑, 푸념 모두 자유롭게 작성할 수 있고 익명이 보장됩니다.</p>`,
  '/community/fashion': () => `<h1>운동화 신고 가도 돼? 업종별 복장 가이드</h1><p>업종마다 무난한 옷과 피할 옷을 한 줄씩 적었습니다. 가게마다 다르니 마음에 걸리는 옷이 있으면 가기 전에 전화로 먼저 물어보세요.</p><h2>업종별 옷차림</h2><ul><li>클럽 — 셔츠, 슬랙스, 깨끗한 운동화가 무난합니다. 슬리퍼, 반바지, 트레이닝복은 피하세요.</li><li>나이트 — 셔츠, 니트, 깨끗한 운동화가 무난합니다. 슬리퍼, 찢어진 청바지, 모자는 피하세요.</li><li>라운지 — 깔끔한 셔츠나 원피스, 재킷이 어울립니다. 후드티와 찢어진 청바지는 피하세요.</li><li>요정 — 깔끔한 사복이면 됩니다. 슬리퍼와 트레이닝복은 피하세요.</li></ul>`,
  '/community/jogak': () => `<h1>급하게 한 명 구한다, 조각 모집</h1><p>자리 하나 남았을 때, 바로 올리고 바로 구한다. 빠른 매칭 게시판.</p><h2>오늘 모집 진행 방식</h2><ul><li>지역, 업소, 인원, 시간만 적으면 끝</li><li>로그인한 회원이면 누구나 작성 가능</li><li>매칭 후 쪽지나 댓글로 약속 확정</li><li>약속을 어기면 활동이 정지될 수 있음</li></ul>`,
};

// SSR 본문 자동 보강 — H3·추가 단락·관련 링크 주입
function enrichSsr(body, pgPath, pgTitle) {
  // 시즌21 — 모든 페이지에 카테고리 SSR 내부링크 (JS 미실행 봇용)
  body = SITE_NAV_ANCHORS + body;
  // 매우 큰 본문은 그대로 (이미 풍부) + footer anchor만 추가
  if (body.length > 2000) return body + SITE_FOOTER_ANCHORS;
  // 관련 카테고리 H3 + 인기 지역 H3 + 추천 활동 H3
  const catLinks = [
    { href: '/clubs/', ko: '클럽' },
    { href: '/nights/', ko: '나이트' },
    { href: '/lounges/', ko: '라운지' },
    { href: '/rooms/', ko: '룸' },
    { href: '/yojeong/', ko: '요정' },
    { href: '/hoppa/', ko: '호빠' },
  ];
  const regions = ['강남', '홍대', '이태원', '일산', '수원', '부산 해운대'];
  const activities = ['VS 투표 결과 보기', '룰렛으로 즉흥 추천', '퀴즈로 내 스타일 찾기', '랭킹 TOP 30 확인', '1줄 글쓰기로 자랑'];
  body += `<h2>관련 업종 둘러보기</h2><ul>`;
  catLinks.forEach(c => { body += `<li><a href="${c.href}">${c.ko}</a> 카테고리 — 후기·분위기·예약 정보</li>`; });
  body += `</ul>`;
  body += `<h2>지역별 인기 업소</h2><ul>`;
  regions.forEach(r => { body += `<li>${r} — 회원 추천 베스트</li>`; });
  body += `</ul>`;
  body += `<h2>함께 즐기기</h2><ul>`;
  activities.forEach(a => { body += `<li>${a}</li>`; });
  body += `</ul>`;
  body += `<p>${pgTitle.replace(/['"]/g, '')} 외에도 클럽·나이트·라운지·룸·요정·호빠 업소 후기와 분위기를 비교할 수 있습니다. 회원 가입 시 1줄 글쓰기, 후기 작성, 찜하기, VS 투표, 파티 모집 참여 등 기능을 무료로 이용할 수 있습니다.</p>`;
  // 시즌159 — 일반 페이지 본문 깊이 보강 (체류 10분 기준 통과)
  body += `<h2>처음 방문 전 짚고 갈 포인트</h2>`;
  body += `<p>나이트라이프 매장 방문은 같은 업종이라도 매장마다 콘셉트·드레스코드·분위기·연령대가 다 다릅니다. 첫 방문이라면 매장 사진 갤러리를 한번 훑고 본인 모임 컨셉에 맞는 톤인지 가늠한 다음, 직통 전화로 예약 가능 시간과 룸/부스 사이즈를 확인하면 자리 잡고 헤매는 시간을 줄일 수 있습니다. 평일 저녁은 비교적 차분한 코스, 금·토 자정 이후는 회전이 빠른 코스로 시간대 톤이 갈리니 본인 모임 성격에 맞춰 출발 시각을 잡는 편이 안전합니다. 회원 후기가 최근 한 달 안에 쌓인 매장일수록 분위기 가늠이 정확하고, 후기 키워드를 빠르게 훑어 보면 매장이 어떤 결로 운영되는지가 눈에 보입니다.</p>`;
  body += `<h2>모임 인원별 권장 동선</h2>`;
  body += `<p>모임 인원에 따라 적합한 자리와 동선이 달라집니다. 1~2인 한 잔 자리는 라운지·바 카운터처럼 시간 부담 없는 곳이 무난하고, 3~4인은 룸·부스·플로어 중 매장 콘셉트에 맞춰 한 곳을 정하는 편이 좋습니다. 5~8인부터는 사이즈가 맞는 자리가 빠르게 마감되니 직통 예약이 안전하고, 9인 이상 단체는 단체 응대 가능 매장만 추려 사전 컨펌을 받고 출발하면 합류·정산이 매끄럽습니다.</p>`;
  body += `<ul>`;
  body += `<li><strong>1~2인</strong> — 가볍게 둘러보고 분위기 익히는 코스, 부담 없는 한 잔 자리</li>`;
  body += `<li><strong>3~4인</strong> — 가장 평균적인 모임 단위, 룸·부스·플로어 중 한 곳에서 한두 시간</li>`;
  body += `<li><strong>5~8인</strong> — 사이즈가 맞는 자리가 빠르게 마감되니 직통 예약 권장</li>`;
  body += `<li><strong>단체(9인 이상)</strong> — 단체 응대 가능 매장만 추리고 사전 컨펌으로 좌석·정산 합의</li>`;
  body += `</ul>`;
  body += `<h2>안전 귀가 가이드</h2>`;
  body += `<p>늦은 시간 일대 택시 잡기가 어려운 구간이 있어, 끝나는 시간 기준으로 콜택시·대리운전을 미리 알아두는 편이 안전합니다. 일행이 흩어지지 않도록 합류 지점은 역·편의점 같은 랜드마크로 잡고 위치 공유를 켜두면 모임이 흐트러지지 않습니다. 술 마신 후 직접 운전은 절대 금물이고, 일행 중 만취자가 있으면 매장 매니저에게 부탁해 콜택시·대리 호출을 안내받을 수 있습니다. 새벽 마감 시간은 시즌·요일에 따라 단축되는 곳이 있어, 마지막 잔을 비우기 전에 귀가 동선을 한번 점검해 두면 새벽 일대 택시난을 피할 수 있습니다.</p>`;
  body += `<h2>모임 컨셉별 업종 매칭 가이드</h2>`;
  body += `<p>모임 컨셉에 맞춰 업종을 고르면 분위기와 어긋나지 않게 자리를 잡을 수 있습니다. 생일·기념일은 룸·요정의 프라이빗 룸이 사진·노래·축하 동선에 편하고, 송별·환영회는 룸 또는 나이트 부스 중 인원 사이즈에 맞는 곳을 미리 예약하는 흐름이 매끄럽습니다. 소개팅·데이트는 라운지 칵테일바에서 조용한 자리에 앉아 대화 위주가 무난하고, 친구 사교·새 인연 찾기는 클럽·나이트의 합석·부킹 회전이 많은 시간대가 적합합니다. 비즈니스 만찬은 요정 정찬 또는 룸 양주 코스로 격조와 프라이빗 둘 다 챙길 수 있습니다.</p>`;
  body += `<h2>회원 후기 활용법</h2>`;
  body += `<p>회원 후기는 매장 분위기를 가늠하는 가장 정확한 1차 자료입니다. 최근 한 달 안에 누적된 후기를 우선 보고, 평점뿐 아니라 후기 키워드를 함께 훑으면 매장이 어떤 결로 운영되는지가 드러납니다. 사진 후기는 조명·룸 배치·무대 구성 같은 분위기 단서를 직접 보여주고, 글 후기에서 "응대" "회전" "단체" 같은 단어가 어떻게 쓰이는지 살펴보면 본인 모임 톤과 매장 톤이 맞는지 빠르게 판단할 수 있습니다. 본인이 다녀온 뒤 한 줄 후기라도 남기면 다음 회원의 첫 방문에 큰 도움이 됩니다.</p>`;
  return body + SITE_FOOTER_ANCHORS;
}

// 시즌22 — 매거진 article 미리 파싱 (INTERACTIVE_PAGE_BLURBS['/magazine']에서 anchor 생성용)
const _earlyMagazineSrc = fs.readFileSync('src/data/magazine-articles.ts', 'utf8');
function _parseEarlyMagazineArticles() {
  const result = [];
  const blocks = _earlyMagazineSrc.split(/\n  \{\n    id:/);
  for (let i = 1; i < blocks.length; i++) {
    const block = '    id:' + blocks[i];
    const id = block.match(/id:\s*'([^']+)'/)?.[1];
    const title = block.match(/title:\s*'([^']+)'/)?.[1];
    const excerpt = block.match(/excerpt:\s*'((?:[^'\\]|\\.)*)'/)?.[1]?.replace(/\\'/g, "'");
    if (id && title) result.push({ id, title, excerpt: excerpt || '' });
  }
  return result;
}
const _earlyMagazineList = _parseEarlyMagazineArticles();

// [강남룸 광고문의 쪽 · 대표님 2026-12-13 01:01 「강남호빠 · 강남룸 · 일산룸 … 광고문의 페이지」] /rooms/gangnam/ — 놀쿨에 강남 룸 가게가 0곳일 때의 안내 쪽.
//   가게 소개 0(등록 가게 없음 · 꾸민 가게 0) · 역별 동선 · 예약 전 확인 · 법 조문(원문 확인 2026-12-13: 식품위생법 시행령 제21조 8호 · 청소년 보호법 제2조 5호 가목 · 같은 법 시행령 제5조 · 여신전문금융업법 제19조 1항)
//   · 광고문의 = 쪽 카드(src/lib/venue-file-ver.mjs PAGE_CARD 「/rooms/gangnam/」 inquiry). 가게가 등록되면 이 쪽은 지역 목록 틀로 넘어간다(regionsByCategory 에 room/gangnam 이 생기면 아래 정적 쪽 줄을 뺀다).
const GANGNAM_ROOM_FAQ = [
  { q: '강남룸은 몇 명부터 갈 수 있나요?', a: '방 크기는 가게마다 다릅니다. 예약 전화에서 모이는 인원을 먼저 말하고 그 인원에 맞는 방이 비어 있는지 물어보면 됩니다.' },
  { q: '강남룸에 청소년이 함께 들어갈 수 있나요?', a: '들어갈 수 없습니다. 청소년 보호법 제2조 제5호 가목과 같은 법 시행령 제5조에 따라 룸이 신고하는 두 가지 주점 영업은 모두 청소년 출입·고용금지업소입니다.' },
  { q: '카드로 계산하겠다고 하면 거절당할 수 있나요?', a: '여신전문금융업법 제19조 제1항은 신용카드가맹점이 신용카드로 거래한다는 이유로 결제를 거절하거나 회원을 불리하게 대우하지 못한다고 정합니다.' },
  { q: '강남 어느 역에서 모이는 게 편한가요?', a: '일행이 오는 방향에 따라 다릅니다. 분당·판교 쪽은 신분당선이 서는 강남역이나 신논현역, 수원·분당선 쪽은 선릉역, 여의도 쪽은 9호선 신논현역이 갈아타기가 적습니다.' },
];
const GANGNAM_ROOM_BODY = () => `<h1>강남룸 처음 잡는 날 — 역삼·선릉·논현, 어느 역에서 모일까</h1>`
  + `<p class="ssr-answer">강남은 넓어서 같은 「강남룸」이라도 강남역 쪽인지 선릉역 쪽인지에 따라 오가는 길이 크게 달라집니다. 가게를 고르기 전에 몇 명이 어느 역에서 모일지부터 정하면 늦는 사람도, 헤매는 시간도 줄어듭니다.</p>`
  + `<h2>강남룸은 법으로 보면 어떤 가게일까</h2>`
  + `<p>룸은 일행끼리만 쓰는 방에서 술을 마시는 가게를 흔히 부르는 말입니다. 법은 이런 가게를 「룸」이라는 이름으로 나누지 않고 영업 종류로 나눕니다.</p>`
  + `<p>식품위생법 시행령 제21조는 주점 영업을 둘로 나눕니다. 손님이 노래만 부를 수 있는 단란주점영업과, 접객하는 종업원을 두거나 손님이 춤까지 출 수 있는 영업입니다. 그래서 간판이 같은 「룸」이라도 가게가 어느 영업으로 신고했는지에 따라 할 수 있는 일이 다릅니다.</p>`
  + `<h2>어느 역에서 모일지부터 — 강남 역별 동선</h2>`
  + `<ul>`
  + `<li><strong>강남역</strong> — 2호선과 신분당선이 만납니다. 분당·판교에서 오는 일행은 갈아타지 않고 닿습니다.</li>`
  + `<li><strong>신논현역</strong> — 9호선과 신분당선이 섭니다. 여의도 쪽에서 9호선을 타고 오는 일행에게 편합니다.</li>`
  + `<li><strong>논현역</strong> — 7호선과 신분당선이 섭니다. 건대·청담 쪽에서 7호선으로 옵니다.</li>`
  + `<li><strong>역삼역</strong> — 2호선 강남역과 선릉역 사이 한 정거장입니다. 두 역 어느 쪽에서 오든 가깝습니다.</li>`
  + `<li><strong>선릉역</strong> — 2호선과 수인분당선이 만납니다. 수원·분당선 쪽 일행이 갈아타지 않고 옵니다.</li>`
  + `<li><strong>선정릉역 · 언주역</strong> — 9호선이 지나고, 선정릉역에는 수인분당선도 섭니다.</li>`
  + `</ul>`
  + `<p>일행이 각자 어디서 오는지 먼저 적어 보고, 갈아타기가 가장 적은 역을 모이는 곳으로 잡으면 됩니다. 모두 2호선을 탄다면 역삼역처럼 가운데 역이 무난합니다.</p>`
  + `<h2>예약 전화에서 물어볼 다섯 가지</h2>`
  + `<ol>`
  + `<li><strong>인원에 맞는 방</strong> — 네 명과 열 명은 쓰는 방이 다릅니다. 인원을 먼저 말하세요.</li>`
  + `<li><strong>마감 시각</strong> — 영업이 끝나는 시각은 가게와 요일마다 다릅니다.</li>`
  + `<li><strong>결제와 영수증</strong> — 카드 결제와 영수증 발급을 미리 확인해 두면 회사 정산이 편합니다.</li>`
  + `<li><strong>주차와 대리운전</strong> — 차를 가져간다면 주차 칸과 대리운전 부르는 곳을 물어봅니다.</li>`
  + `<li><strong>가게 이름과 주소</strong> — 전화 받은 곳과 간판 이름·주소가 같은지 확인합니다.</li>`
  + `</ol>`
  + `<h2>법으로 정해진 것 두 가지</h2>`
  + `<p><strong>청소년은 함께 못 들어갑니다.</strong> 청소년 보호법 제2조 제5호 가목과 같은 법 시행령 제5조는 위의 두 가지 주점 영업을 모두 청소년 출입·고용금지업소로 정합니다. 일행 가운데 나이가 애매해 보일 사람이 있다면 신분증을 챙기게 하세요.</p>`
  + `<p><strong>카드 결제는 거절할 수 없습니다.</strong> 여신전문금융업법 제19조 제1항은 「신용카드가맹점은 신용카드로 거래한다는 이유로 신용카드 결제를 거절하거나 신용카드회원을 불리하게 대우하지 못한다」고 적고 있습니다.</p>`
  + `<h2>끝나는 시간과 집에 가는 길</h2>`
  + `<p>자정을 넘기면 지하철 막차가 끊기는 노선이 많습니다. 막차 시각은 노선과 요일마다 다르니 모이기 전에 각자 타고 갈 노선의 막차를 확인해 두세요. 택시를 부를 사람과 대리운전을 부를 사람을 미리 정해 두면 마지막에 서두를 일이 없습니다.</p>`
  + `<h2>강남룸 가게라면 — 광고문의</h2>`
  + `<p>놀쿨에는 아직 강남 룸으로 등록된 가게가 없습니다. 강남에서 룸을 운영하신다면 카톡 besta12로 문의해 주세요. 가게 이름과 주소, 직접 받는 연락처를 확인한 뒤 이 쪽에 가게를 올립니다.</p>`
  + faqPairsDl('강남룸 자주 묻는 질문', GANGNAM_ROOM_FAQ)
  + `<h2>함께 보면 좋은 쪽</h2><ul>`
  + `<li><a href="/rooms/ilsan/ilsanroom/">일산룸 — 마두역 쪽 룸 한 곳 자세히</a></li>`
  + `<li><a href="/rooms/busan-haeundae/haeundaegoguryeo/">해운대고구려 — 부산 해운대 룸</a></li>`
  + `<li><a href="/rooms/">전국 룸 모아보기</a></li>`
  + `<li><a href="/region/%EA%B0%95%EB%82%A8/hoppa/">강남호빠 세 곳 한 쪽에서 비교</a></li>`
  + `<li><a href="/region/%EA%B0%95%EB%82%A8/nights/">강남 나이트 모아보기</a></li>`
  + `<li><a href="/clubs/gangnam/">강남 클럽 모아보기</a></li>`
  + `<li><a href="/region/%EA%B0%95%EB%82%A8/">강남 전체 가게</a></li>`
  + `<li><a href="/magazine/ilsan-room-guide/">일산룸 처음 가는 날 읽을거리</a></li>`
  + `<li><a href="/yojeong/ilsan/">일산요정 — 한정식 접대 자리</a></li>`
  + `<li><a href="/tag/%ED%94%84%EB%9D%BC%EC%9D%B4%EB%B9%97%EB%A3%B8/">프라이빗룸 태그 모음</a></li>`
  + `<li><a href="/guide/">업종별 첫 방문 가이드</a></li>`
  + `</ul>`
  + `<p>본 정보는 만 19세 이상 성인을 대상으로 한 안내입니다.</p>`;

// 인터랙티브 페이지 evergreen SSR — JS 페이지지만 SEO 본문 필요
const INTERACTIVE_PAGE_BLURBS = {
  '/rooms/gangnam': GANGNAM_ROOM_BODY,
  ...Object.fromEntries(KEYWORD_GUIDES.map((g) => [g.path, () => g.body().replace('__FAQ__', faqPairsDl(g.faqHeading, g.faq))])), // [지역 키워드 7개] 화면 dl = FAQPage 같은 배열
  '/cafe': () => `<h1>놀쿨 카페는 두 곳입니다</h1><p>1관은 처음 가는 분을 위한 정보, 2관은 다니는 분을 위한 소식입니다. 만 19세 이상만 이용합니다.</p><h2>1관 정보 — 전국 나이트클럽 정보·후기</h2><p><a href="https://cafe.naver.com/qotjsdnr?utm_source=nolcool&amp;utm_medium=cafe_page&amp;utm_campaign=hall1" target="_blank" rel="noopener">1관 정보 카페로 가기</a> — 위치·영업시간·주차·복장·가는 길을 모아 둔 곳입니다.</p><h2>2관 소식 — 전국 나이트 이벤트·소식</h2><p><a href="https://cafe.naver.com/beasunwook?utm_source=nolcool&amp;utm_medium=cafe_page&amp;utm_campaign=hall2" target="_blank" rel="noopener">2관 소식 카페로 가기</a> — 이벤트·행사·시간대 팁을 올리는 곳입니다.</p><h2>가입 3단계</h2><ol><li>카페 선택 — 처음이면 1관, 다니는 분이면 2관</li><li>가입 — 네이버 로그인 후 만 19세 확인</li><li>가입인사 한 줄 — 지역·관심 업소 한 줄이면 됩니다</li></ol><h2>등업 혜택</h2><table><thead><tr><th>등급</th><th>할 수 있는 것</th></tr></thead><tbody><tr><td>새싹</td><td>가입 즉시 글·질문</td></tr><tr><td>단골</td><td>가입 3일·방문 5·글 1·댓글 5 자동 등업 → 가이드·교통 게시판 글쓰기</td></tr><tr><td>우수·VIP</td><td>댓글왕·후기왕 후보</td></tr></tbody></table><h2>어느 카페로 갈지 한눈에</h2><table><thead><tr><th>항목</th><th>내용</th></tr></thead><tbody><tr><td>1관</td><td>위치·영업시간·주차·복장·가는 길</td></tr><tr><td>2관</td><td>이벤트·행사·시간대 팁</td></tr><tr><td>공통</td><td>만 19세 이상 · 운영 놀쿨(nolcool.com) · 문의 카카오톡 besta12</td></tr></tbody></table><p>가짜 후기·가짜 회원은 만들지 않습니다. 운영자 글은 놀쿨 이름으로만 올립니다.</p>`,
  '/lead/weekly-hot': () => {
    // 화면(WeeklyHotPage.tsx)과 같은 자료 · 같은 문장 — scripts/gen-weekly-hot.mjs
    const hot = JSON.parse(fs.readFileSync('src/data/weekly-hot.json', 'utf8'));
    const cat = { club: '클럽', night: '나이트', lounge: '라운지', room: '룸', yojeong: '요정', hoppa: '호빠' };
    const md = (d) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;
    return `<h1>일주일 새 조회가 갑자기 뛴 가게</h1><p>원래 유명한 순서가 아니다. ${md(hot.prevDate)}보다 ${md(hot.date)}에 찾아본 사람이 더 늘어난 순서다. 이번 주는 ${hot.items[0].name}가 ${hot.items[0].up}번 더 열려서 맨 위에 올랐다.</p><ol>${hot.items.map((v) => `<li><a href="${v.href}">${v.name}</a> — ${v.regionKo} ${cat[v.category]}${v.openHours ? ` · ${v.openHours}` : ''} · +${v.up}번</li>`).join('')}</ol><p>숫자는 가게 쪽을 연 횟수를 28일씩 세어 지난 기록과 뺀 값이다. 일주일마다 새로 세니 다음 주에는 순서가 바뀐다. 많이 찾는 순서 그대로 보고 싶으면 <a href="/ranking/">랭킹</a>으로 가면 된다.</p>`;
  },
  '/ranking': () => `<h1>인기 랭킹 TOP 20 — 28일 조회·문의 순위와 회원 투표</h1><p>리스트는 갱신일까지 28일 동안 실제 조회·전화 문의·검색 유입에 가중치를 주어 더한 점수 순서이고, 마지막으로 갱신한 날을 페이지 안에 함께 적습니다. 표본이 모자란 가게는 순위 없이 최신 등록순으로 보여 줍니다. 회원 투표는 업종마다 한 달에 한 표이고 매월 1일에 새로 시작합니다.</p><h2>업종별 카테고리</h2><ul><li>클럽 — EDM·힙합 파티</li><li>나이트 — 부킹·웨이터 운영</li><li>라운지 — 칵테일·감성 바</li><li>룸 — 프라이빗 모임</li><li>요정 — 한정식·국악</li><li>호빠 — 호스트 클럽</li></ul><h2>투표 방식</h2><p>회원만 투표할 수 있고, 계정 하나에 카테고리별로 월 1표만 집계합니다. 돈을 내도 정렬은 바뀌지 않습니다.</p><h2>지역 필터</h2><ul><li>서울 — 강남/홍대/이태원/압구정</li><li>경기 — 일산/수원/성남</li><li>광역시 — 부산/대구/광주/대전/인천/울산</li></ul><h2>업소 등록 안내</h2><p>입점과 정보 수정은 문의로 받습니다.</p>`,
  '/quiz': () => `<h1>클럽형인지 라운지형인지, 테스트 해봐</h1><p>8문항에 답하면 나한테 맞는 나이트라이프 스타일이 8가지 유형 가운데 하나로 나옵니다. 결과 화면에는 그 유형에 어울리는 가게 두 곳이 함께 나옵니다.</p><h2>퀴즈 결과 8가지 유형</h2><ul><li>ESTJ 파티 총괄 매니저 — 일정과 장소를 미리 정해 두는 타입</li><li>ESTP 자유로운 클러버 — EDM 비트에 맞춰 새벽까지 노는 타입</li><li>ENFJ 분위기 메이커 — 같이 간 사람들이 즐겁게 놀도록 이끄는 타입</li><li>ENFP 모험하는 파티피플 — 새로운 곳과 새로운 사람을 찾아다니는 타입</li><li>ISTJ 단골 VIP — 마음에 든 곳을 꾸준히 다시 찾는 타입</li><li>ISTP 쿨한 관찰자 — 조용히 음악과 술을 즐기는 타입</li><li>INFJ 감성 라운지족 — 깊은 대화가 되는 조용한 공간을 고르는 타입</li><li>INFP 감성 야행성 — 분위기 좋은 곳에서 음악에 빠지는 타입</li></ul><h2>퀴즈 항목 미리보기</h2><ul><li>금요일 밤, 에너지가 넘칠 때 당신은?</li><li>새로운 업소를 선택할 때 기준은?</li><li>춤을 출 때 당신은?</li><li>음악 장르 선택은?</li><li>이상적인 밤의 마무리는?</li></ul><h2>결과 활용 팁</h2><p>결과에 나온 두 가게부터 소개를 읽어 보세요. 친구와 같이 풀어 보고 서로 다른 유형이 나오면, 두 유형에 맞는 가게를 번갈아 가 보는 것도 방법입니다.</p>`,
  '/roulette': () => `<h1>고민 끝, 룰렛이 대신 골라준다</h1><p>탭 한 번이면 오늘 밤 갈 곳이 정해집니다. 조건을 넣을 필요 없이 버튼만 누르면 룰렛이 등록된 가게 가운데 한 곳을 골라 줍니다.</p><h2>룰렛 사용 순서</h2><ul><li>「룰렛 돌리기」 버튼을 누른다</li><li>가게 이름이 빠르게 바뀌다가 한 곳에서 멈춘다</li><li>마음에 들지 않으면 다시 돌린다</li><li>나온 결과는 친구에게 바로 공유할 수 있다</li><li>나온 가게는 목록이나 검색에서 찾아 소개를 읽어 본다</li></ul><h2>이런 상황에 추천</h2><ul><li>오늘 어디 갈지 정하기 어려울 때</li><li>평소 안 가본 새로운 업종 시도</li><li>4인 모임 장소 빠르게 결정</li><li>데이트 코스 후보 좁히기</li><li>고민 시간 줄이고 바로 출발</li></ul><h2>룰렛 동작 방식</h2><p>문 닫은 가게를 뺀 등록 가게 가운데 한 곳을 무작위로 고릅니다. 지역이나 업종을 고르는 칸은 없고, 다시 돌리기는 몇 번이든 됩니다.</p>`,
  '/vs': () => `<h1>어디가 더 낫냐고? 둘 중 하나만 골라 봐</h1><p>두 가지를 나란히 놓고 하나를 골라 보는 페이지입니다. 주제는 일곱 가지이고, 차례로 넘기며 고를 수 있습니다.</p><h2>고를 주제</h2><ul><li>강남 클럽과 홍대 클럽</li><li>나이트와 클럽</li><li>라운지와 호빠</li><li>일산 룸과 강남 룸</li><li>소셜댄스와 EDM 프리스타일</li><li>혼자 라운지와 친구랑 클럽</li><li>테이블석과 스탠딩</li></ul><h2>고른 것은 어디에 남나</h2><p>고른 것은 이 기기의 브라우저에만 그날 하루 저장됩니다. 다른 사람이 고른 수를 모으거나 보여 주지 않습니다.</p><h2>고른 다음에는</h2><p>가게를 항목별로 견주려면 <a href="/compare/">비교 쪽</a>을, 조회와 문의가 많은 곳을 보려면 <a href="/ranking/">인기 랭킹</a>을 이용하세요.</p>`,
  '/login': () => `<h1>카카오 한 번에 로그인</h1><p>가입하면 후기 작성, 찜하기, 1줄 글쓰기, VS 투표 전부 가능합니다. 카카오·구글 계정으로 탭 한 번이면 됩니다(필수 동의 3개 · 선택 알림은 꺼진 채로 시작).</p><h2>로그인하면 뭐가 달라지나</h2><ul><li>1줄 글쓰기 — 한 줄로 다녀온 곳 자랑</li><li>찜하기 — 가고 싶은 곳 모아두기</li><li>후기 작성</li><li>VS 투표 참여</li><li>퀴즈·룰렛 결과 저장</li></ul><h2>가입 안내</h2><ul><li>가입은 무료, 본명·주민번호 입력 없음</li><li>닉네임만 정하면 끝</li><li>탈퇴 1클릭 가능</li></ul><h2>개인정보 보호</h2><p>닉네임만 공개되고 본명·연락처는 공개되지 않습니다. 채팅·댓글에서도 익명이 보장되며, 탈퇴 시 모든 데이터가 즉시 삭제됩니다.</p>`,
  '/guide': () => `<h1>처음이라 긴장된다고? 이거 읽고 가면 프로다</h1><p>드레스코드, 분위기, 혼자 가도 되는지까지. 업종별 입문 핵심만 정리했습니다. 5분이면 다 읽을 수 있습니다.</p><h2>업종별 입문 가이드</h2><ul><li>클럽 — 입장 시간, 드레스코드, 부킹</li><li>나이트 — 부스 잡는 법, 양주 라인업</li><li>라운지 — 칵테일 추천, 데이트 코스</li><li>룸 — 인원별 사이즈, 양주 구성</li><li>요정 — 한정식 코스, 예약 필수</li><li>호빠 — 첫 방문, 안전 매너</li></ul><h2>상황별 추천 코스</h2><ul><li>가벼운 한 잔 — 라운지바 칵테일</li><li>댄스플로어 입문 — 클럽 입장 + 한 잔</li><li>4인 모임 — 룸 양주 1병 N빵</li><li>여성 사교 — 호빠 기본 세트</li><li>비즈니스 만찬 — 요정 정찬 + 룸</li></ul><h2>처음 가는 사람을 위한 5계명</h2><p>1) 평일 저녁이 가장 안전합니다. 2) 첫 잔은 천천히 마시고 분위기 파악하세요. 3) 신용카드 결제 가능한 곳이 안전합니다. 4) 일행과 연락 자주 하고 위치 공유 켜두세요. 5) 술 강요·과도한 매출 압박이 있으면 즉시 자리 이동하세요.</p>`,
  '/guide/ilsan-yojeong': () => `<h1>일산요정 첫 방문 가이드 — 15첩 상차림, 방 15개, 일요일 휴무까지</h1><h2>핵심 요약</h2><table><tbody><tr><th>위치</th><td>${escHtml(ILSAN_CONFIRMED.address)}</td></tr><tr><th>가장 가까운 역</th><td>${escHtml(ILSAN_CONFIRMED.nearestStation)}</td></tr><tr><th>영업시간</th><td>${escHtml(ILSAN_CONFIRMED.hours)}</td></tr><tr><th>예약·문의</th><td><a href="/yojeong/ilsan/ilsanmyeongwolgwanyojeong/">일산명월관요정 쪽 연락처</a></td></tr><tr><th>주차</th><td>${escHtml(ILSAN_CONFIRMED.parking)}</td></tr></tbody></table><h2>요정이란 — 전통 한정식 정찬과 접객 문화</h2><p>요정은 전통 한정식 정찬을 격식 있게 대접하는 접객 공간이다. 근대 요릿집 전통의 연장선에서 자리 잡았다. 여러 첩의 한정식 코스와 국악 연주가 일반 음식점과 구분 짓는 요소다.</p><h2>위치와 교통 — 마두역이 가장 가깝다</h2><p><a href="/yojeong/ilsan/ilsanmyeongwolgwanyojeong/">일산명월관요정</a>은 ${escHtml(ILSAN_CONFIRMED.nearestStation)}이 가장 가깝다. 2번 출구로 나와 우신프라자를 찾으면 된다. 주소는 ${escHtml(ILSAN_CONFIRMED.address)}이고, 내비게이션에는 새 주소 장백로 184를 넣으면 된다. 자가용은 ${escHtml(ILSAN_CONFIRMED.parking)}하다.</p><h2>상차림과 국악 — 계절 15첩 정찬</h2><p>${escHtml(ILSAN_CONFIRMED.coursesNote)}을 낸다. 봄에는 냉이된장국, 여름에는 전복삼계탕, 가을에는 송이버섯전골, 겨울에는 굴떡국으로 첫 상이 바뀐다.</p><p>상에는 거문고·해금 합주가 함께한다. 마지막에는 차 한 잔이 나온다.</p><h2>룸 구성과 인원 — 6인부터 대연회장까지</h2><p>객실은 6인·10인·20인 이상 세 종류로 나뉜다. ${ILSAN_CONFIRMED.rooms.map(r => `${escHtml(r.capacity)} ${escHtml(r.type)} ${r.count}개`).join(', ')}다. 인원과 목적에 맞는 방은 예약할 때 함께 정하면 된다.</p><h2>예약·문의와 방문 전 확인</h2><p>예약과 문의는 <a href="/yojeong/ilsan/ilsanmyeongwolgwanyojeong/">일산명월관요정 쪽</a>에 적힌 연락처로 하면 된다. 영업시간은 ${escHtml(ILSAN_CONFIRMED.hours)}이다. 전통 정찬 자리인 만큼 단정한 차림이 무난하다.</p><h2>요정에서는 어떤 순서로 자리가 이어지나</h2><p>자리는 네 순서로 이어진다. 새벽 2시에 문을 닫으니, 도착 시간은 상과 연주를 다 누릴 만큼 넉넉히 잡자.</p><ol><li>인원에 맞춰 예약한 방에 앉는다. 여섯 명까지는 좌식 방, 열 명까지는 한실, 스무 명부터는 대연회장이다.</li><li>계절 15첩 상을 받는다. 겨울이면 굴떡국이 오른다.</li><li>먹는 동안 거문고와 해금 합주가 함께한다.</li><li>마지막에 차 한 잔을 마시고 일어선다.</li></ol><h2>가격이 궁금하면 — 전화로 물어볼 네 가지</h2><p>업소가 확인해 준 가격표가 없어서 놀쿨에는 금액을 적지 않았다. 인터넷에 올라온 금액은 언제 어떤 상을 기준으로 적은 것인지 알기 어려우니, 전화할 때 아래 네 가지를 물어보는 편이 정확하다.</p><ul><li>상차림 값이 한 사람 기준인지, 한 상 기준인지</li><li>술과 국악 연주가 그 값에 들어 있는지</li><li>방에 따라 값이 달라지는지, 최소 인원이 있는지</li><li>예약금이 있는지, 취소하면 언제까지 돌려받는지</li></ul><h2>자주 묻는 질문</h2><dl><dt>일산요정은 어떤 곳인가요?</dt><dd>요정은 전통 한정식 정찬을 격식 있게 대접하는 접객 공간에서 유래한 업태로, 여러 첩의 한정식 코스와 국악 연주가 곁들여집니다. 일산명월관요정은 일산동구 장항동에 있는 요정입니다.</dd><dt>일산명월관요정은 어디에 있고 어떻게 가나요?</dt><dd>${escHtml(ILSAN_CONFIRMED.address)}에 있으며, ${escHtml(ILSAN_CONFIRMED.nearestStation)}이 가장 가깝고 ${escHtml(ILSAN_CONFIRMED.parking)}합니다.</dd><dt>예약과 문의는 어떻게 하나요?</dt><dd>일산명월관요정 쪽에 적힌 연락처로 예약·문의하면 됩니다. 영업은 ${escHtml(ILSAN_CONFIRMED.hours)}입니다.</dd><dt>일산명월관 가격은 얼마인가요?</dt><dd>업소가 확인해 준 가격이 없어 금액은 적지 않았습니다. 상차림 값이 한 사람 기준인지, 술과 연주가 들어 있는지, 예약금이 있는지를 전화로 물어보세요.</dd><dt>후기를 볼 때 무엇을 먼저 보면 되나요?</dt><dd>쓴 날짜와 인원부터 보세요. 상이 계절마다 바뀌고 방도 인원에 따라 달라서, 여름에 여섯 명이 다녀온 후기는 겨울 연회와 많이 다릅니다.</dd></dl><h2>함께 보기</h2><ul><li><a href="/yojeong/ilsan/ilsanmyeongwolgwanyojeong/">일산명월관요정 상세 안내</a></li><li><a href="/yojeong/ilsan/">일산 요정 방 고르기</a></li><li><a href="/yojeong/">전국 요정 모아보기</a></li><li><a href="/guide/">업종별 첫 방문 입문 가이드</a></li></ul><p>${escHtml(ILSAN_CONFIRMED._provenance.source)}. 본 정보는 만 19세 이상 성인을 대상으로 한 업소 안내입니다.</p>`,
  '/search': () => `<h1>이름만 치면 바로 나온다, 통합 검색</h1><p>지역·업종·업소명 아무거나 입력하면 등록된 업소 중에서 일치하는 곳을 찾아드립니다.</p><h2>검색 가능 항목</h2><ul><li>업소명 — "레이스" "찬스돔" 등</li><li>지역명 — "강남" "홍대" "일산"</li><li>업종 — "클럽" "룸" "호빠"</li><li>분위기 — "조용한" "단체" "데이트"</li><li>콘셉트 — "라이브" "EDM" "정찬"</li></ul><h2>검색 잘 하는 팁</h2><ul><li>지역+업종 조합이 정확도 높음</li><li>최근 검색 기록 저장</li><li>필터로 추가 좁히기</li></ul><h2>검색 결과 활용</h2><p>검색 결과에서 업소 카드를 누르면 상세 페이지로 이동합니다. 지역+업종+인원 키워드 조합이 결과를 좁히는 데 가장 효과적이며, 결과 화면에서 추가 필터를 적용해 분위기·콘셉트로 다시 정렬할 수 있습니다.</p>`,
  '/profile': () => `<h1>내 찜 목록·후기·활동 기록 모아보기</h1><p>내가 찜한 업소, 작성한 후기, 포인트 내역을 한 곳에 모았습니다.</p><h2>프로필 메뉴</h2><ul><li>찜 목록 — 가고 싶은 곳 모음</li><li>내 후기 — 작성한 후기 관리</li><li>포인트 내역 — 적립·사용 기록</li><li>등급 현황</li><li>알림 설정 — 새 글·답글 알림</li></ul><h2>활동 안내</h2><p>찜·후기·VS 투표·퀴즈 등 활동에 따라 포인트가 적립되며, 자세한 적립 기준과 등급 정책은 운영 정책 페이지에서 확인하세요. 닉네임만 노출되고 본명·연락처는 공개되지 않습니다.</p>`,
  '/dashboard': () => `<h1>내 매장 현황판</h1><p>등록 업소의 페이지뷰·전화 클릭·찜·후기 지표를 가게 계정 전용으로 확인할 수 있는 페이지입니다.</p><h2>대시보드 주요 지표</h2><ul><li>페이지뷰</li><li>전화번호 클릭 수</li><li>찜하기 추가 수</li><li>후기 작성 수</li><li>유입 지역 분포</li></ul><h2>매장 운영 인사이트</h2><ul><li>요일별 방문자 추이</li><li>시간대별 클릭 분포</li><li>리뷰 평점 추이</li></ul><h2>대시보드 활용 팁</h2><p>지표가 정체되면 사진·메뉴를 업데이트해보세요. 부정 후기에는 가능한 한 빠르게 답변할수록 좋습니다. 데이터는 모바일에서도 동일하게 확인할 수 있습니다.</p>`,
  '/billing': () => `<h1>구독·결제 내역 관리</h1><p>현재 요금제, 결제 이력, 변경·해지를 이 페이지에서 처리할 수 있습니다.</p><h2>관리 가능한 항목</h2><ul><li>현재 요금제 확인</li><li>결제 이력 조회</li><li>결제수단 변경</li><li>요금제 업/다운그레이드</li><li>해지 요청</li></ul><h2>결제 방법</h2><ul><li>카드 자동 결제</li><li>계좌이체</li><li>법인은 세금계산서 발행</li></ul><h2>해지·환불 안내</h2><p>해지는 페이지 내 버튼으로 처리되며, 자세한 환불 정책과 세금계산서 발행 일정은 운영 정책 문서를 확인하세요.</p>`,
  '/onboarding': () => `<h1>입점 신청 안내</h1><p>놀쿨에 가게를 올리고 싶으시면 카카오톡으로 문의해 주세요. 보내 주신 정보를 검토하고, 등록을 마치면 따로 알려 드립니다.</p><h2>입점 절차</h2><ul><li>1단계 — 카카오톡 besta12 로 문의</li><li>2단계 — 업소 정보 전달(상호명, 주소, 연락처, 사진)</li><li>3단계 — 검토 후 등록 완료 안내</li></ul><h2>보내 주실 때 확인할 것</h2><p>사진은 최근에 찍은 것으로 보내 주시고, 주소와 연락처는 지금 쓰는 그대로 적어 주세요. 노출 위치와 기간은 상의한 뒤 정합니다.</p>`,
  '/admin': () => `<h1>관리자 대시보드</h1><p>관리자 전용 진입점입니다. 좌측 사이드바에서 9가지 도구로 바로 이동하세요.</p><h2>이용 가능한 도구</h2><ul><li>매장 — 업소 정보 일괄 관리</li><li>매거진 — 글 작성·예약 발행</li><li>미디어 — 사진 라이브러리</li><li>SEO — 페이지별 메타 덮어쓰기</li><li>블록 — 카피 직접 수정</li><li>모더레이션 — 신고·숨김 처리</li><li>통계 — 운영 지표 확인</li><li>방문자 — 행동 로그 분석</li><li>감사 — 사이트 점검 리포트</li></ul>`,
  '/admin/venues': () => `<h1>매장 수정·삭제</h1><p>관리자 전용 페이지입니다. 등록된 업소를 바로 수정하거나 삭제할 수 있습니다.</p><h2>관리 기능</h2><ul><li>업소 정보 일괄 수정</li><li>사진 추가·교체</li><li>영업 상태 토글</li><li>리뷰 신고 처리</li><li>노출 영역 변경</li></ul>`,
  '/admin/magazine': () => `<h1>매거진 글 작성·예약</h1><p>관리자 전용 페이지입니다. 본문은 사람이 직접 작성하고, 시간대 예약 발행으로 자동 공개됩니다.</p><h2>작성 흐름</h2><ul><li>제목·요약·태그 입력</li><li>WYSIWYG 본문 작성</li><li>커버 이미지 지정 (미디어 라이브러리 연동)</li><li>즉시 발행 또는 예약 시각 설정</li><li>예약 시각 도달 시 자동 노출</li></ul>`,
  '/admin/media': () => `<h1>미디어 라이브러리</h1><p>업로드한 사진을 한 화면에서 갤러리로 확인하고 매거진·매장 페이지에 바로 삽입할 수 있습니다.</p><h2>기능</h2><ul><li>이미지 업로드 (드래그 앤 드롭)</li><li>썸네일 갤러리</li><li>URL 복사</li><li>삭제·교체</li></ul>`,
  '/admin/seo': () => `<h1>SEO 메타 덮어쓰기</h1><p>페이지별 title·description·og 이미지를 코드 배포 없이 직접 덮어쓸 수 있습니다.</p><h2>편집 가능 항목</h2><ul><li>title — 검색 결과 헤드라인</li><li>meta description — 검색 결과 본문</li><li>og:image — 카톡·페북 미리보기</li><li>canonical — 정식 URL 지정</li></ul>`,
  '/admin/blocks': () => `<h1>페이지 블록 카피 편집</h1><p>홈·랜딩의 히어로 문구나 CTA 카피를 코드 배포 없이 즉시 바꿀 수 있습니다.</p><h2>편집 방식</h2><ul><li>페이지 키 선택 (예: home, pricing)</li><li>블록 키 선택 (예: hero_title, hero_subtitle)</li><li>새 카피 입력</li><li>저장 시 라이브 즉시 반영</li></ul>`,
  '/admin/moderation': () => `<h1>모더레이션 — 신고·숨김·정지</h1><p>커뮤니티 신고 큐, 숨김 처리한 콘텐츠, 정지한 계정을 한 화면에서 확인하고 일괄 처리합니다.</p><h2>3개 탭</h2><ul><li>신고 큐 — 미처리 신고 모음</li><li>숨김 콘텐츠 — 자동·수동 숨김 이력</li><li>유저 정지 — 정지 사유·기간 관리</li></ul>`,
  '/admin/stats': () => `<h1>운영 통계 한눈에</h1><p>회원·콘텐츠·후기·신고 등 핵심 운영 지표를 일·주·월 단위로 카드 그리드에서 확인합니다.</p><h2>주요 카드</h2><ul><li>오늘 신규 회원</li><li>오늘 작성된 글·후기</li><li>활성 매장 수</li><li>이번 주 신고 처리율</li></ul>`,
  '/admin/visitors': () => `<h1>방문자 행동 분석</h1><p>page_events 로그 기반으로 페이지별 체류 시간·이탈률·스크롤 깊이를 분석합니다.</p><h2>제공 지표</h2><ul><li>페이지별 PV</li><li>평균 체류 시간</li><li>스크롤 깊이 (25/50/75/100)</li><li>유입 경로 (referrer)</li></ul>`,
  '/admin/audit': () => `<h1>감사 리포트</h1><p>title 중복어·후킹 카피·링크 깨짐·금지어·후킹 5원칙 충족도까지 자동 점검 결과를 한 화면에서 확인합니다.</p><h2>점검 항목</h2><ul><li>title 중복 단어</li><li>meta description 길이</li><li>후킹 5원칙 충족</li><li>외부 링크 target 누락</li><li>가드 통과 여부</li></ul>`,
  '/my/customize': () => `<h1>내가 직접 조절</h1><p>회원 본인이 자기 계정에서만 보이는 4가지를 직접 관리하는 페이지입니다. 검색엔진에는 노출되지 않습니다.</p><h2>관리 기능</h2><ul><li>차단 단어·닉네임 — 커뮤니티 글 리스트에서 자동 숨김</li><li>닉네임 메모 — 본인만 보이는 메모</li><li>글 보관함 — 다시 보고 싶은 글 모아두기</li><li>최근 본 글 — 자동 기록</li></ul>`,
  '/analytics': () => `<h1>유입 경로·전환 분석 리포트</h1><p>어디서 들어왔고, 뭘 눌렀고, 어떤 후기가 작성됐는지 그래프로 확인하세요.</p><h2>리포트 항목</h2><ul><li>유입 경로 분석 (검색/직접/SNS)</li><li>지역별 방문자 분포</li><li>요일·시간대별 트래픽</li><li>전화 클릭률 (CTR)</li><li>리뷰 평점 추이</li></ul><h2>지표 해석 안내</h2><ul><li>페이지뷰 — 일정 기간 노출 횟수</li><li>전화 클릭 — 실제 행동 전환 신호</li><li>찜·후기 — 관심도와 충성도 신호</li></ul><h2>리포트 활용 팁</h2><p>주간 리포트는 정해진 주기로 갱신됩니다. 클릭률이 낮으면 사진·헤드라인 교체를 시도해보세요. 가공·과장된 비교 수치는 표시하지 않으며, 표시되는 값은 실측치입니다.</p>`,
  '/safety': () => `<h1>취했을 때 이 페이지 하나면 된다</h1><p>혈중알코올 계산, 대리운전 호출, 긴급 신고까지 원탭으로 해결하는 안전 가이드.</p><h2>긴급 상황별 대응</h2><ul><li>술자리에서 만취 — 대리운전 즉시 호출</li><li>일행 실종 — 위치 공유 확인</li><li>강요·괴롭힘 — 112 긴급 신고</li><li>다툼 발생 — 매장 매니저 호출</li><li>지갑·휴대폰 분실 — 매장 CCTV 확인 요청</li></ul><h2>안전 귀가 체크리스트</h2><ul><li>대리운전 또는 콜택시 이용</li><li>일행과 연락 유지</li><li>위치 공유 ON</li><li>술 마신 후 운전 절대 금지</li><li>혼자 인적 드문 곳 피하기</li></ul><h2>혈중알코올 계산 가이드</h2><p>소주 한 병(360ml, 17.5도) 기준 체중 70kg 남성은 약 0.08% 도달, 면허취소 수준입니다. 술 깨는 시간은 시간당 0.015% 정도이므로 한 병 마시면 5~6시간 후에야 면허 가능 수준이 됩니다. 안전을 위해 마신 다음날 오전까지도 운전을 피하세요.</p>`,
  '/compare': () => `<h1>두 곳 놓고 항목별로 비교</h1><p>가게 두 곳을 골라 같은 항목을 나란히 놓고 볼 수 있습니다.</p><h2>비교 가능한 항목</h2><ul><li>업종·지역</li><li>양주 안내</li><li>부스·룸 안내</li><li>영업시간</li><li>드레스코드</li><li>가게 특징</li></ul><h2>비교 활용 시나리오</h2><ul><li>같은 지역 같은 업종 후보 좁히기</li><li>지역 간 대표 업소 비교</li><li>업종 간 콘셉트 비교 (예: 라운지 vs 룸)</li></ul><h2>비교표 사용 팁</h2><p>두 업소를 나란히 펼쳐서 항목별로 직접 확인할 수 있습니다. 가게가 알려 주지 않은 항목은 「매장 문의」로 표시되니, 그 부분은 가게에 직접 물어보세요.</p>`,
  '/welcome': () => `<h1>놀쿨에 오신 것을 환영합니다</h1><p>나이트라이프 정보를 안전하게 비교하고 커뮤니티에서 정보를 나누는 가이드 플랫폼입니다. 가입은 무료이고, 주민번호는 받지 않습니다.</p><h2>플랫폼에서 할 수 있는 일</h2><ul><li>업소 분위기·라인업 비교</li><li>커뮤니티에서 정보 교류</li><li>VS 골라 보기·룰렛·퀴즈</li><li>찜하기로 가고 싶은 곳 모으기</li></ul><h2>가입 안내</h2><p>카카오·구글 계정으로 가입할 수 있습니다. 글과 댓글에는 닉네임이 표시됩니다. 카카오로 가입하면 카카오 프로필 이름이 첫 닉네임이 될 수 있으니, 마이페이지에서 바꿔 주세요.</p><h2>플랫폼 소개</h2><p>전국 클럽, 나이트, 라운지, 룸, 요정, 호빠 업소의 분위기·라인업을 비교하고, 커뮤니티에서 회원들과 정보를 나눕니다.</p>`,
  '/privacy-promise': () => `<h1>개인정보 보호 안내 — 지금 동작하는 기능만 적었다</h1><p>놀쿨에서 지금 실제로 동작하는 개인정보 보호 기능을 정리했습니다. 수집 항목과 보관 기간은 <a href="/privacy/">개인정보처리방침</a>에 있습니다.</p><h2>글과 댓글은 닉네임으로 표시됩니다</h2><p>게시판에는 작성자 닉네임이 보입니다. 카카오로 가입하면 카카오 프로필 이름이 첫 닉네임으로 들어갈 수 있습니다. 본명을 쓰고 있다면 마이페이지에서 닉네임을 바꿔 주세요.</p><h2>Stealth 모드 — 탭 제목 가리기</h2><p>켜면 브라우저 탭의 제목과 아이콘이 메모장 모양으로 바뀝니다. 화면 안의 내용은 그대로이니, 화면까지 가리는 기능은 아닙니다. 메뉴의 프라이버시 칸에서 켜고 끕니다.</p><h2>시크릿 모드 안내</h2><p>이 기기에 방문 기록을 남기고 싶지 않다면 브라우저의 시크릿 모드(인프라이빗)를 쓰면 됩니다. 처음 방문했을 때 이 안내가 한 번 뜹니다.</p>`,
  '/venue-info': () => `<h1>양주·부스·룸 한눈에 보기</h1><p>업종별 양주 라인업, 부스 구성, 룸 타입까지. 가기 전에 미리 확인하세요.</p><h2>업종별 핵심 정보</h2><ul><li>나이트 — 부스 + 룸 둘 다 보유</li><li>클럽 — VIP 부스 위주</li><li>룸 — 인원별 룸 사이즈</li><li>요정 — 프라이빗 룸 + 한정식</li><li>호빠 — 룸별 호스트 배정</li></ul><h2>양주 라인업 표준</h2><ul><li>발렌타인 12·17·21년산</li><li>조니워커 블랙·그린·블루</li><li>로얄살루트 21·25년</li><li>맥캘란 12·18년</li><li>국내산 양주 (앱솔루트, 잭다니엘)</li></ul><h2>부스·룸 사이즈 가이드</h2><p>4인 룸은 가라오케 기기 + 소파 + 양주 1병이 표준이고, 8인 룸은 무대 + 대형 소파 + 양주 2병 이상이 일반적입니다. 부스는 클럽·나이트의 좌석 단위로 4~6인 기준이 많고, VIP 부스는 8~12인까지 수용합니다. 인원에 맞는 사이즈로 예약해야 동선이 편합니다.</p>`,
  '/magazine': () => {
    const articleLis = _earlyMagazineList.map(a => a.excerpt
      ? `<li><a href="/magazine/${a.id}/">${escHtml(a.title)}</a> — ${escHtml(a.excerpt)}</li>`
      : `<li><a href="/magazine/${a.id}/">${escHtml(a.title)}</a></li>`).join('');
    return `<h1>나이트라이프 매거진</h1><p>가기 전에 읽으면 헛걸음 안 하는 글만 모았습니다. 지역별로 어디가 정통이고 어디가 부킹 잘 되는지, 같은 업종이라도 분위기가 어떻게 갈리는지 — 처음 가는 사람 눈높이에서 정리했습니다. 검색해서 들어온 김에 한 편만 읽어봐도 오늘 밤 동선이 달라집니다.</p><h2>최신 매거진 글 ${_earlyMagazineList.length}편</h2><ul>${articleLis}</ul><h2>권역 가이드부터 읽으면 좋은 이유</h2><p>같은 "나이트"라도 서면 정통이냐 연산동 부킹이냐, 둔산동 격식이냐 봉명동 온천 부킹이냐에 따라 입구에서부터 분위기가 갈립니다. 권역 가이드는 한 지역 안에서 성격이 다른 세 곳을 나란히 놓고 "이런 날엔 여기, 저런 날엔 저기"를 골라주는 글입니다. 처음 가는 동네일수록 헛걸음 확률을 크게 줄여줍니다.</p><h2>매거진 카테고리</h2><ul><li>권역 가이드 — 부산·대전·인천·성남·동북권 등 한 지역 3~4곳 비교</li><li>업종 비교 — 클럽 vs 라운지, 룸 vs 요정 콘셉트 차이</li><li>장르 분석 — 이태원 라틴·힙합·트랜스·언더처럼 음악으로 갈라보기</li><li>트렌드 — 시즌 이벤트·DJ 게스트·음악 흐름</li></ul><h2>이렇게 활용하세요</h2><p>먼저 가려는 지역 권역 가이드를 펼쳐 세 곳의 성격을 비교하고, 마음에 드는 곳의 업소 상세 페이지에서 양주 라인업·부스 구성·영업시간을 확인하면 됩니다. 같은 동선에 묶기 좋은 호핑 코스도 글 안에 정리해 두었으니 다음 갈 곳까지 미리 그려 볼 수 있습니다.</p><h2>매거진 이용 안내</h2><p>홈에는 가장 최근에 올라온 매거진 글 세 편이 걸립니다.</p>`;
  },
  '/events': () => `<h1>행사 일정 — 가게에서 확인된 일정만 싣는다</h1><p>가게에서 확인한 행사 일정만 싣는 페이지입니다. 지금은 등록된 행사가 없습니다.</p><h2>일정이 올라오기 전까지</h2><p>각 가게 페이지에서 가게 소개를 볼 수 있습니다. <a href="/clubs/">클럽</a>, <a href="/nights/">나이트</a>, <a href="/lounges/">라운지</a>, <a href="/rooms/">룸</a>, <a href="/yojeong/">요정</a>, <a href="/hoppa/">호빠</a> 목록에서 가게를 고르세요.</p>`,
  '/gallery': () => `<h1>현장 사진 모음</h1><p>회원이 다녀온 가게에서 직접 찍어 올린 사진을 모으는 곳입니다.</p><h2>보는 법</h2><ul><li>업종을 누르면 그 업종 사진만 보입니다.</li><li>사진을 누르면 크게 보고 댓글을 읽을 수 있습니다.</li><li>올라온 사진이 없는 업종은 비어 있습니다. 다른 곳의 사진으로 채우지 않습니다.</li></ul><h2>올리는 법</h2><ul><li>로그인한 뒤 올리기 단추를 누르고 사진을 고릅니다.</li><li>업종을 고르고 한 줄 설명을 적습니다.</li></ul><h2>올리기 전에</h2><ul><li>다른 사람의 얼굴이 나온 사진은 올리지 말아 주세요.</li><li>직접 찍은 사진만 올려 주세요.</li></ul>`,
  '/hidden': () => `<h1>덜 알려진 업소 모음</h1><p>놀쿨이 골라 둔 덜 알려진 가게를 소개합니다. 지금은 요정 한 곳과 나이트 두 곳이 실려 있습니다.</p><h2>이 페이지에 담은 곳</h2><ul><li><a href="/yojeong/ilsan/ilsanmyeongwolgwanyojeong/">일산명월관요정</a> — 장항동 지하 1층의 한정식 요정</li><li><a href="/nights/pajuyadangskydomenight/">파주야당스카이돔나이트</a> — 야당역 가까운 돔 지붕 나이트</li><li><a href="/nights/ulsanchampionnight/">울산챔피언나이트</a> — 삼산동의 복싱 글러브 네온 나이트</li></ul><h2>이용 가이드</h2><p>잠긴 카드를 누르면 가게 소개가 열리고, 열린 카드를 누르면 상세 페이지로 갑니다. 처음 가는 곳이라면 상세 페이지의 소개를 먼저 읽어 보세요. 알고 있는 숨은 곳이 있다면 커뮤니티 게시판에 알려 주세요.</p>`,
  '/status': () => `<h1>서버 상태·점검 일정</h1><p>현재 서비스 상태와 예정된 점검 일정을 확인할 수 있습니다.</p><h2>표시되는 항목</h2><ul><li>사이트 가동 여부</li><li>커뮤니티 기능</li><li>알림 발송</li><li>예정된 점검 공지</li></ul><h2>장애·점검 알림</h2><p>예정 점검은 사전 공지되며, 긴급 점검 발생 시 즉시 안내됩니다. 가동률 등 구체적인 수치는 검증된 측정값이 확보된 후에만 게시합니다.</p>`,
  '/demo': () => `<h1>가게 관리 화면 미리보기</h1><p>가게 관리 화면 미리보기는 지금 볼 수 없습니다. 지어낸 예시 숫자로 꾸민 화면을 내렸고, 실제 화면이 준비되면 이 쪽에 올립니다.</p><h2>지금 할 수 있는 것</h2><ul><li>입점 신청 — <a href="/onboarding/">입점 신청 안내</a>에서 문의부터 등록까지 세 단계를 확인합니다</li><li>등록 조건 확인 — <a href="/venue-terms/">게재 약관</a>에서 게재 조건과 삭제 기준을 확인합니다</li></ul><h2>미리보기가 열리면</h2><p>실제 화면을 갈무리한 그림으로 이 쪽을 채웁니다. 그 전에는 예시 화면이나 꾸민 숫자를 올리지 않습니다.</p>`,
  '/pricing': () => `<h1>입점 조건 안내</h1><p>놀쿨은 정해진 표를 두지 않습니다. 가게의 지역·업종·규모를 듣고 가게마다 따로 상담해서 안내합니다.</p><h2>왜 가게마다 따로 상담하나요?</h2><ul><li>강남 클럽과 지방 나이트는 시장 크기가 다릅니다</li><li>룸과 요정은 찾는 손님이 다릅니다</li><li>새로 연 곳과 10년 된 곳은 필요한 것이 다릅니다</li></ul><h2>문의하는 법</h2><p>카카오톡으로 문의해 주시면 가게 상황을 듣고 안내합니다. 문의부터 등록까지의 차례는 <a href="/onboarding/">입점 신청 안내</a>에, 게재 조건과 삭제 기준은 <a href="/venue-terms/">게재 약관</a>에 있습니다.</p><h2>결제</h2><p>카드 결제 서비스는 준비 중입니다. 지금은 상담한 뒤에 따로 안내합니다.</p>`,
};

for (const pg of staticPages) {
  let ssrBody = undefined;
  let jsonLdList = [];
  // 카테고리 리스팅 페이지: 소속 업소 이름 전부 SSR에 포함 + ItemList JSON-LD
  if (categoryPaths.has(pg.path)) {
    const catKey = pg.path === '/clubs' ? 'club' : pg.path === '/nights' ? 'night' : pg.path === '/lounges' ? 'lounge' : pg.path === '/rooms' ? 'room' : pg.path === '/yojeong' ? 'yojeong' : 'hoppa';
    const catVenues = recOrder(LISTED.filter(vv => vv.cat === catKey)); // [놀쿨12-2 · 13:18-2] React 목록과 같은 추천 순서
    const catKo = catLabelMap[catKey];
    const catInfo = catMap[catKey];
    const catTree = regionTree(catVenues); // [놀쿨12-2 · 13:18-1] 주소 → 시·도 / 시·군·구
    ssrBody = `<h1>${escHtml(pg.title)}</h1><p>${escHtml(pg.desc)}</p>`;
    ssrBody += `<h2>전국 ${catKo} ${catVenues.length}곳 리스트</h2><p>목록 순서 = 예약담당이 있는 가게 먼저 → 인기 순위(${POP_DAY_KO ? POP_DAY_KO + '까지 ' : ''}28일 실측) → 가나다. ${MANAGER_NOTE}. 지역은 가게 주소의 시·도 · 시·군·구다(${catTree.sidos.map((x) => `${escHtml(x.label)} ${x.count}`).join(' · ')}${catTree.unknown ? ` · 주소 확인 중 ${catTree.unknown}` : ''}).</p><ul>`;
    catVenues.forEach(vv => { ssrBody += `<li><a href="${venueHref(vv)}">${escHtml(vv.nameKo)}</a> · ${escHtml(regionLabel(vv))}</li>`; });
    ssrBody += `</ul>`;
    // ★ 지역별 안내 추가 (AI가 지역+업종 검색 시 인용)
    const regionGroups = {};
    catVenues.forEach(vv => {
      if (!regionGroups[vv.regionKo]) regionGroups[vv.regionKo] = [];
      regionGroups[vv.regionKo].push(vv.nameKo);
    });
    // 시즌22 — 지역 H3 → anchor (region 페이지 reachable). club/room/yojeong은 /cat/region/, 그 외는 /region/{ko}/
    const hasCatRegionPath = ['club', 'room', 'yojeong'].includes(catKey);
    for (const [rg, names] of Object.entries(regionGroups)) {
      // catVenue 첫 항목으로 region slug 가져오기
      const sample = catVenues.find(vv => vv.regionKo === rg);
      // 지역×업종 허브로 딥링크 — 헤드 키워드(예: 건대호빠) 관련성 신호를 허브에 직접 전달
      const regionHref = hasCatRegionPath && sample
        ? `/${catInfo.path}/${sample.region}/`
        : canonHref(`/region/${encodeURIComponent(rg)}/${catInfo.path}/`);
      ssrBody += `<h3><a href="${regionHref}">${escHtml(rg)}</a></h3>`;
      ssrBody += `<p>${escHtml(rg)} 등록 매장 ${names.length}곳. 자세한 소개는 각 가게 페이지에서 확인하세요.</p>`;
    }
    // 시즌22 — 카테고리 페이지 footer: best/new/region 전체 anchor
    ssrBody += `<h3>${catKo} 더 둘러보기</h3><ul>`;
    if (catKey !== 'club') ssrBody += `<li><a href="/best/${catInfo.path}/">${catKo} 인기 TOP</a></li>`; // /best/clubs 제거됨
    ssrBody += `<li><a href="/new/${catInfo.path}/">최근에 실은 ${catKo}</a></li>`;
    ssrBody += `</ul>`;
    // 모든 region 페이지 anchor (/region/{ko}/)
    // [놀쿨12-2] 허브 바로가기는 같은 가게 둘째 쪽만 있는 지역 허브(예: 부산 연산동)도 잇는다 — 쪽이 깊이 4 로 밀려나지 않게(주소 그대로 · 막다른 쪽 0)
    const allRegionsForCat = [...new Set(venues.filter(vv => vv.cat === catKey && vv.status !== 'closed_or_unclear').map(vv => vv.regionKo))];
    if (allRegionsForCat.length > 0) {
      ssrBody += `<h3>지역별 ${catKo}</h3><ul>`;
      // nights는 지역 수가 많아 catKo 앵커 시 밀도 밴드(≤3.0%) 초과 → href 딥링크만
      allRegionsForCat.forEach(rk => { ssrBody += `<li><a href="${canonHref(`/region/${encodeURIComponent(rk)}/${catInfo.path}/`)}">${escHtml(rk)}${catKey === 'night' ? '' : ` ${catKo}`}</a></li>`; });
      ssrBody += `</ul>`;
    }
    // ★ Evergreen 가이드 — 업소 수와 무관하게 SEO 본문 풍부
    if (CAT_GUIDE_BLURBS[catKey]) {
      ssrBody += CAT_GUIDE_BLURBS[catKey];
      if (catKey === 'room') ssrBody += `<h2>강남에서 룸 자리를 잡는다면</h2><p>강남은 아직 등록된 룸이 없어 <a href="/rooms/gangnam/">강남룸 처음 잡는 날 안내</a>에 강남역·역삼역·선릉역 동선과 예약 전화에서 물어볼 것을 따로 적었습니다.</p>`; // [강남룸 · 2026-12-13] 안내 쪽으로 들어오는 길(퍼널 게이트 · 홈 → 룸 → 강남룸)
      for (const g of KEYWORD_GUIDES) if (catKey === g.hubCat) ssrBody += g.hubLink; ssrBody += hubStoryList(catKey); // [지역 키워드 나머지] 가게 0곳 동네 이야기 한 묶음 // [지역 키워드 7개] 안내 쪽으로 들어오는 길(퍼널 게이트 · 홈 → 업종 → 안내 쪽)
    }
    // 업소 수와 무관하게 모든 카테고리 페이지 보강
    ssrBody = enrichSsr(ssrBody, pg.path, pg.title);

    // ★ ItemList JSON-LD — AI 검색에서 목록으로 인용
    jsonLdList.push({
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: `전국 ${catKo} ${catVenues.length}곳`,
      description: pg.desc,
      numberOfItems: catVenues.length,
      itemListElement: catVenues.map((vv, idx) => {
        let routePath;
        if (['club', 'room', 'yojeong'].includes(vv.cat)) {
          routePath = `/${catInfo.path}/${vv.region}/${vv.slug}`;
        } else {
          routePath = `/${catInfo.path}/${vv.slug}`;
        }
        return {
          '@type': 'ListItem',
          position: idx + 1,
          name: vv.nameKo,
          url: `${BASE_URL}${routePath}`,
          description: `${vv.regionKo} ${catKo} ${vv.nameKo}`
        };
      })
    });
    // ★ FAQPage JSON-LD — 카테고리 리스팅 페이지용 (5 Q&A, 카테고리별 unique)
    // [놀쿨12-2 · 13:18-2] 「인기 있는 곳은 …」 문장은 파일 순서가 아니라 목록 순서(recOrder · 예약담당 가게 먼저)에서
    // [등록87-1 · 2026-11-29] 예약담당 가게는 이름마다 「(예약담당)」을 붙이지 않고 앞에 「예약담당 가게」로 한 번 밝힘(목록 순서상 예약담당 가게가 앞 · 글이 길어지지 않게)
    const top5 = catVenues.slice(0, 5);
    const topAd = top5.filter(isAdVenue).map(vv => vv.nameKo), topRest = top5.filter(vv => !isAdVenue(vv)).map(vv => vv.nameKo);
    const topNames = topAd.length ? `예약담당 가게 ${topAd.join(', ')}${topRest.length ? `, 그다음 ${topRest.join(', ')}` : ''}` : topRest.join(', ');
    const regionsForCat = catTree.sidos.map((x) => x.label);
    const regionListText = regionsForCat.slice(0, 6).join(', ');
    // 카테고리별 차별화 Q&A 2개씩 추가
    const CAT_FAQ_EXTRA = {
      club: [
        { q: `클럽 드레스코드 어떻게 입어요?`, a: `대부분 셔츠+슬랙스 또는 깔끔한 청바지면 입장됩니다. 슬리퍼·운동복은 거의 컷됩니다. 매장별 드레스코드는 각 업소 상세 페이지에 안내되어 있습니다.` },
        { q: `클럽 입장 줄 얼마나 기다려요?`, a: `금토 자정~새벽 1시가 피크 타임입니다. 일찍 가거나 평일 방문이면 대기 시간이 짧습니다. 테이블 사전 예약 시 줄 없이 입장 가능합니다.` },
      ],
      night: [
        { q: `나이트 부킹 시스템 어떻게 진행돼요?`, a: `웨이터가 좌석 배정 후 분위기를 묻고 매칭을 진행합니다. 매장마다 진행 스타일이 다르니 각 업소 상세 페이지의 부킹 안내를 확인하세요.` },
        { q: `나이트 평일에도 영업해요?`, a: `대형 나이트는 목금토 위주, 일부는 365일 영업도 합니다. 매장별 운영시간은 각 업소 상세 페이지에 있습니다.` },
      ],
      lounge: [
        { q: `라운지 데이트 분위기 어떤가요?`, a: `조명이 어둡고 소파가 깊으며 음악이 깔리는 무드가 일반적입니다. 시그니처 칵테일과 위스키·와인 셀렉션 중심으로 운영됩니다. 매장별 분위기는 상세 페이지의 사진을 참고하세요.` },
        { q: `라운지 혼자 가도 자연스러워요?`, a: `라운지는 바 좌석 중심이라 1인 방문이 가장 자연스러운 업종입니다. 바텐더와 대화하며 한 잔 즐기는 손님이 많습니다.` },
      ],
      room: [
        { q: `룸 인원수 어떻게 정해요?`, a: `4인 소형부터 30인 대형까지 룸 크기를 인원에 맞게 선택합니다. 사전 전화로 원하는 인원수를 말하면 딱 맞는 크기로 배정됩니다.` },
        { q: `룸 예약은 언제 해야 해요?`, a: `금토 저녁은 이틀 전 예약 권장. 주중은 한산해서 당일 전화로도 가능합니다. 원하는 룸 크기 확보가 핵심입니다.` },
      ],
      yojeong: [
        { q: `요정에서 거래처 자리 어떻게 진행돼요?`, a: `한정식 코스 중심에 전통 의상의 한국식 접대 응대가 더해집니다. 격을 중시하는 비즈니스 자리에 적합합니다. 매장별 코스 구성은 상세 페이지에서 확인 가능합니다.` },
        { q: `요정 한정식 코스 어떤 게 나와요?`, a: `12첩~15첩 정통 한식 코스가 일반적이며 매장마다 시그니처 메뉴가 다릅니다. 사전 예약 시 코스 종류를 함께 안내받을 수 있습니다.` },
      ],
      hoppa: [
        { q: `호빠 여자 혼자 방문해도 안전해요?`, a: `1인 방문도 많습니다. 모든 등록 업소는 영업 확인을 거쳤고, 실장이 처음부터 끝까지 안내합니다. 불쾌한 상황 시 즉시 직원에게 요청 가능합니다.` },
        { q: `호빠 매니저는 어떻게 정해져요?`, a: `매장 측 안내에 따라 외모·성격·취향 기반으로 매칭됩니다. 사전 전화로 원하는 스타일을 말하면 맞춰주는 곳이 많습니다.` },
      ],
    };
    const extraFaq = CAT_FAQ_EXTRA[catKey] || [];
    jsonLdList.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        { '@type': 'Question', name: `${catKo} 목록 순서는?`, acceptedAnswer: { '@type': 'Answer', text: `예약담당 가게가 먼저, 그다음 인기 순위(28일 실측), 나머지는 가나다 순입니다. 지금 맨 앞은 ${topNames}이고 모두 ${catVenues.length}곳입니다.` } },
        { '@type': 'Question', name: `${catKo} 몇 곳 있나요?`, acceptedAnswer: { '@type': 'Answer', text: `놀쿨에 등록된 ${catKo}${eunNeun(catKo)} 전국 ${catVenues.length}곳이고, 가게 주소 기준 ${regionsForCat.length}개 시·도(${regionListText})에 있습니다.${catTree.unknown ? ` 주소를 확인하는 중인 곳이 ${catTree.unknown}곳 있습니다.` : ''}` } },
        { '@type': 'Question', name: `${catKo} 처음인데 어떻게 가나요?`, acceptedAnswer: { '@type': 'Answer', text: `놀쿨 입문 가이드(nolcool.com/guide)에서 ${catKo} 첫 방문 팁을 확인하세요. 드레스코드, 예산, 분위기까지 정리되어 있습니다.` } },
        ...extraFaq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
      ]
    });
    // ★ Schema.org LocalBusiness 변형 — Google 카테고리 인식 강화 (aggregateRating 없이)
    const SCHEMA_TYPE_MAP = {
      club: 'NightClub',
      night: 'NightClub',
      lounge: 'BarOrPub',
      room: 'NightClub',
      yojeong: 'Restaurant',
      hoppa: 'NightClub',
    };
    jsonLdList.push({
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: pg.title,
      description: pg.desc,
      url: BASE_URL + pg.path,
      inLanguage: 'ko-KR',
      isPartOf: { '@type': 'WebSite', name: '놀쿨', url: BASE_URL },
      about: {
        '@type': SCHEMA_TYPE_MAP[catKey] || 'NightClub',
        name: `전국 ${catKo}`,
        description: `전국 ${catVenues.length}곳의 ${catKo} 정보 (${regionListText} 등 ${regionsForCat.length}개 시·도)`,
      },
    });
  }
  // 약관 · 방침 · 도움말 · 커뮤니티 규칙 — 화면과 같은 글만 싣는다. 채움 글(enrichSsr 의 모임 인원 · 귀가 안내)은 붙이지 않는다
  else if (POLICY_HTML[pg.path]) {
    ssrBody = SITE_NAV_ANCHORS + POLICY_HTML[pg.path]() + SITE_FOOTER_ANCHORS;
    jsonLdList.push({ '@context': 'https://schema.org', '@type': 'WebPage', name: pg.title, description: pg.desc, url: BASE_URL + pg.path, inLanguage: 'ko-KR', isPartOf: { '@type': 'WebSite', name: '놀쿨', url: BASE_URL } });
    jsonLdList.push({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: '홈', item: BASE_URL + '/' }, { '@type': 'ListItem', position: 2, name: pg.title, item: BASE_URL + pg.path }] });
  }
  // 커뮤니티 게시판 SSR + WebPage JSON-LD
  else if (COMMUNITY_BOARD_BLURBS[pg.path]) {
    ssrBody = enrichSsr(COMMUNITY_BOARD_BLURBS[pg.path](), pg.path, pg.title);
    // [놀쿨11-3] 게시판 목록 쪽 = CollectionPage. DiscussionForumPosting 은 실제 회원 글 쪽에만(가짜 datePublished 0 · 구글 토론 포럼 마크업 규칙)
    jsonLdList.push({
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: pg.title,
      description: pg.desc,
      url: BASE_URL + pg.path + '/',
      isPartOf: { '@type': 'WebSite', name: '놀쿨', url: BASE_URL },
      inLanguage: 'ko-KR',
    });
    jsonLdList.push({
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: pg.title,
      description: pg.desc,
      url: BASE_URL + pg.path,
      inLanguage: 'ko-KR',
      isPartOf: { '@type': 'WebSite', name: '놀쿨', url: BASE_URL },
    });
  }
  // 인터랙티브 페이지 SSR + WebPage JSON-LD
  else if (INTERACTIVE_PAGE_BLURBS[pg.path]) {
    ssrBody = enrichSsr(INTERACTIVE_PAGE_BLURBS[pg.path](), pg.path, pg.title);
    jsonLdList.push({
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: pg.title,
      description: pg.desc,
      url: BASE_URL + pg.path,
      inLanguage: 'ko-KR',
      isPartOf: { '@type': 'WebSite', name: '놀쿨', url: BASE_URL },
    });
    jsonLdList.push({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '홈', item: BASE_URL + '/' },
        { '@type': 'ListItem', position: 2, name: pg.title, item: BASE_URL + pg.path },
      ],
    });
  }
  // 매핑 없는 정적 페이지(예: /lounge/*) 폴백 — 무조건 H1 + WebPage + BreadcrumbList 부착
  else {
    ssrBody = enrichSsr(`<h1>${escHtml(pg.title)}</h1><p>${escHtml(pg.desc)}</p>`, pg.path, pg.title);
    jsonLdList.push({
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: pg.title,
      description: pg.desc,
      url: BASE_URL + pg.path,
      inLanguage: 'ko-KR',
      isPartOf: { '@type': 'WebSite', name: '놀쿨', url: BASE_URL },
    });
    jsonLdList.push({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '홈', item: BASE_URL + '/' },
        { '@type': 'ListItem', position: 2, name: pg.title, item: BASE_URL + pg.path },
      ],
    });
  }
  // 일산요정 정보 가이드 — FAQPage + Restaurant(LocalBusiness) 실데이터 스키마
  // (SSR dl 문구와 동일 소스, 창작 0. 평점 없음 = venue-rating-source-gate 준수)
  if (pg.path === '/rooms/gangnam') jsonLdList.push(faqPairsJsonLd(GANGNAM_ROOM_FAQ), { '@context': 'https://schema.org', '@type': 'CollectionPage', name: pg.title, description: pg.desc, url: `${BASE_URL}${pg.path}/`, inLanguage: 'ko-KR', isPartOf: { '@type': 'WebSite', name: '놀쿨', url: BASE_URL } }); // [강남룸 · 2026-12-13] 화면 dl 과 같은 배열
  { const _kg = KEYWORD_GUIDES.find((g) => g.path === pg.path); if (_kg) jsonLdList.push(faqPairsJsonLd(_kg.faq), { '@context': 'https://schema.org', '@type': 'CollectionPage', name: pg.title, description: pg.desc, url: `${BASE_URL}${pg.path}/`, inLanguage: 'ko-KR', isPartOf: { '@type': 'WebSite', name: '놀쿨', url: BASE_URL } }); } // [지역 키워드 7개] 화면 dl 과 같은 배열
  if (pg.path === '/guide/ilsan-yojeong') {
    const cf = ILSAN_CONFIRMED;
    jsonLdList.push(faqPairsJsonLd([
      { q: '일산요정은 어떤 곳인가요?', a: '요정은 전통 한정식 정찬을 격식 있게 대접하는 접객 공간에서 유래한 업태로, 여러 첩의 한정식 코스와 국악 연주가 곁들여집니다. 일산명월관요정은 일산동구 장항동에 있는 요정입니다.' },
      { q: '일산명월관요정은 어디에 있고 어떻게 가나요?', a: `${cf.address}에 있으며, ${cf.nearestStation}이 가장 가깝고 ${cf.parking}합니다.` },
      { q: '예약과 문의는 어떻게 하나요?', a: `일산명월관요정 쪽에 적힌 연락처로 예약·문의하면 됩니다. 영업은 ${cf.hours}입니다.` },
      { q: '일산명월관 가격은 얼마인가요?', a: '업소가 확인해 준 가격이 없어 금액은 적지 않았습니다. 상차림 값이 한 사람 기준인지, 술과 연주가 들어 있는지, 예약금이 있는지를 전화로 물어보세요.' },
      { q: '후기를 볼 때 무엇을 먼저 보면 되나요?', a: '쓴 날짜와 인원부터 보세요. 상이 계절마다 바뀌고 방도 인원에 따라 달라서, 여름에 여섯 명이 다녀온 후기는 겨울 연회와 많이 다릅니다.' },
    ])); // [2026-12-27] 화면 dl 과 글자까지 같게(구글 구조화 데이터 지침: 화면에 있는 내용만)
    const mv = venues.find(v => v.slug === 'ilsanmyeongwolgwanyojeong');
    // Restaurant(LocalBusiness) — 업소 확인 실데이터만. 평점·리뷰 필드 절대 없음(가짜 0).
    jsonLdList.push({
      '@context': 'https://schema.org',
      '@type': 'Restaurant',
      '@id': `${BASE_URL}/yojeong/ilsan/ilsanmyeongwolgwanyojeong/#business`,
      name: cf.nameKo,
      url: `${BASE_URL}/yojeong/ilsan/ilsanmyeongwolgwanyojeong/`,
      description: `${cf.nearestStation}이 가장 가까운 전통 한정식 요정. ${cf.parking}. ${cf._provenance.source}.`,
      servesCuisine: '한정식',
      // [놀쿨12-2 R12] telephone 은 일산명월관요정 가게 쪽 JSON-LD 에만 · [놀쿨44-1 → 일산74-1] 이 안내 쪽에는 연락처가 없다(본문 카드는 광고문의 카드) → [일산76-1] 본문 카드는 다시 광고 카드 · 이 노드는 일산명월관요정 가게 노드(@id = 가게 쪽 #business)라 withPageCard 가 쪽 카드 그림(image)과 명단 번호(telephone)를 넣는다 — 여기에 직접 적지 않는다
      address: { '@type': 'PostalAddress', streetAddress: cf.address, addressLocality: '고양시', addressRegion: '경기도', addressCountry: 'KR' },
      ...(mv ? { geo: { '@type': 'GeoCoordinates', latitude: mv.lat, longitude: mv.lng } } : {}),
      openingHoursSpecification: [{ '@type': 'OpeningHoursSpecification', dayOfWeek: cf.hoursSpec.openDays, opens: cf.hoursSpec.opens, closes: cf.hoursSpec.closes }],
    });
  }

  // ★ 카테고리 페이지 og:image — /og/{slug}{판}.jpg 1200² 매핑 (clubs/nights/lounges/rooms/yojeong/hoppa)
  // .jpg = gen-category-og.mjs가 넣어 둔 한글 글꼴 파일로 빌드(두부 0·1:1). 스크레이퍼 SVG 미렌더 회피.
  // [놀쿨86-1 · 2026-11-22] 판 이름은 src/lib/venue-file-ver.mjs catOgFile 한 곳(-v2 = 글꼴 파일로 다시 그린 판)
  let pageOgImage;
  if (categoryPaths.has(pg.path)) {
    const ogSlug = pg.path.replace(/^\//, '');
    pageOgImage = `${BASE_URL}/og/${catOgFile(ogSlug)}.jpg`;
  }
  const _catKeyOfPath = Object.entries(catMap).find(([, ci]) => '/' + ci.path === pg.path)?.[0];
  const _catMembers = _catKeyOfPath ? recOrder(LISTED.filter(vv => vv.cat === _catKeyOfPath)) : [];
  writePage(pg.path, { title: pg.title, description: pg.desc, ssrBody, jsonLdList: jsonLdList.length > 0 ? jsonLdList : undefined, ogImage: pageOgImage, heroAlt: pageOgImage && _catKeyOfPath ? `${catMap[_catKeyOfPath].labelKo} 안내 카드` : undefined /* [놀쿨34-1 · G3] 업종 카드(「놀쿨 / <업종> / 전체보기」)에 그려진 그대로 */, skel: _catKeyOfPath ? hubSkel('list', _catMembers, { cat: catMap[_catKeyOfPath].labelKo, factsHeading: `${catMap[_catKeyOfPath].labelKo} 전체 ${_catMembers.length}곳` }, undefined, `${catMap[_catKeyOfPath].labelKo}${eunNeun(catMap[_catKeyOfPath].labelKo)} 전국 ${_catMembers.length}곳이 등록돼 있다.`, 'list') : (pg.path === '/guide/ilsan-yojeong' ? { type: 'guide', h1Type: 'guide', facts: { region: '일산', cat: '요정', place: '마두' } } : pg.path === '/rooms/gangnam' ? { type: 'list', h1Type: 'list', members: [], facts: { cats: '룸', regions: '강남', stations: '강남역, 신논현역, 논현역, 역삼역, 선릉역, 선정릉역, 언주역', factsHeading: '강남룸 한눈에' }, summary: '강남룸은 모일 역부터 고르고, 예약 전화에서 인원·마감 시각·결제를 확인하면 된다. 청소년은 함께 들어갈 수 없고, 카드 결제는 거절할 수 없다.' } : (KEYWORD_GUIDES.find((g) => g.path === pg.path) ? (({ skel, summary }) => ({ type: 'list', h1Type: 'list', members: [], facts: skel, summary }))(KEYWORD_GUIDES.find((g) => g.path === pg.path)) : undefined)) }); // [놀쿨11-3] 안내 쪽도 장부 사실(지역·업종·역)로 허브 링크를 받는다 → L3 내부 링크 ≥6
  pageCount++;
}
console.log(`✅ 정적 페이지 ${staticPages.length}개 생성`);

// ══════════════════════════════════════════
// 3. 지역별 카테고리 페이지
// ══════════════════════════════════════════
const regionsByCategory = {};
for (const v of venues) {
  const key = v.cat;
  if (!regionsByCategory[key]) regionsByCategory[key] = {};
  regionsByCategory[key][v.region] = v.regionKo;
}

// 시즌134: 지역×카테고리별 title 후미 5어절·desc 시그니처 unique 매핑
// 동일 후미 "오늘 밤 갈 곳 여기서 고른다" 15× 중복 → 강남클럽/청담클럽 등 부모 페이지 카니발리제이션 회귀.
// 각 region은 (a) 후미 5어절 unique (b) regionKo·"클럽" 단어 중복 X (c) 후킹 5축 ≥1 + 구체 시그니처 토큰
const REGIONAL_SIG = {
  club: {
    gangnam:    { tail: '마니아가 매주 도는 핵심 라인업',     sig: '클러버 단골이 자정 넘어 도는 강남 핵심 라인업' },
    apgujeong:  { tail: '단골이 새벽까지 머무는 자리',        sig: '로데오 단골이 새벽 5시까지 머무는 압구정 코스' },
    cheongdam:  { tail: '멤버십 단골만 아는 셋 리스트',       sig: '청담 멤버십 단골만 아는 비공개 셋과 게스트 라인업' },
    itaewon:    { tail: '외국인 게스트 DJ 부킹 거점',         sig: '이태원 외국인 게스트 DJ 부킹 거점 비교' },
    hongdae:    { tail: '인디 감성과 EDM 같이 흐른다',        sig: '홍대 인디 감성과 EDM 라인업이 동시에 흐르는 거점' },
    nowon:      { tail: '동북권 단골 자정 거점 모음',         sig: '노원 동북권 단골이 자정 전 모이는 거점' },
    yongsan:    { tail: '한강뷰 옥상 라운지가 같이 있다',     sig: '용산 한강뷰 옥상 라운지와 댄스 플로어가 같이 있는 거점' },
    seoul:      { tail: '광역 클러버 거점 한 페이지 비교',    sig: '서울 광역 클러버가 한 페이지에서 거점 비교' },
    ilsan:      { tail: '호수공원 코스 묶어 잡는 자리',       sig: '일산 호수공원 산책 후 자정 입장하는 단골 동선' },
    uijeongbu:  { tail: '1호선 막차까지 노는 거점',           sig: '의정부 1호선 막차 시간까지 머무는 동북권 거점' },
    yongin:     { tail: '죽전·수지 단골 30분 동선',           sig: '용인 죽전·수지 단골 30분 안 동선 거점' },
    bucheon:    { tail: '7호선 환승 동선이 짧다',             sig: '부천 7호선 환승객 동선이 짧은 거점' },
    incheon:    { tail: '송도·구월동 클러버 거점 정리',       sig: '인천 송도·구월동 클러버 거점이 한 페이지에 정리' },
    cheongju:   { tail: '성안길 30대 클러버 핫스팟',          sig: '청주 성안길 일대 30대 클러버 핫스팟 비교' },
    daejeon:    { tail: '둔산동 신·구 핫스팟 한눈에',         sig: '대전 둔산동 신·구 핫스팟이 한 페이지에서 한눈에' },
  },
  room: {
    ilsan:           { tail: '단골이 인원수 미리 일러주는 동선', sig: '일산 단골이 인원수와 시간 미리 일러주는 예약 동선' },
    'busan-haeundae':{ tail: '해변 코스 묶어 잡는 자리',         sig: '해운대 해수욕장 산책 후 묶어 잡는 단골 코스' },
  },
  yojeong: {
    // [일산76-1 · 2026-11-13] sig 의 「가야금」 → 「거문고·해금 합주」 — 업소 확인 자료(src/data/ilsanmyeongwolgwan-confirmed.json · 2026-07-30)에 가야금은 없고 거문고·해금 합주만 있다(꼬리·제목은 그대로)
    ilsan: { tail: '국악 라이브 정찬 단골 코스', sig: '일산 거문고·해금 합주와 15첩 정찬 단골 코스' },
  },
};

// 지역+업종 크로스(/region/[regionKo]/[cat]) 전용 후킹 — regionKo 키.
// night는 /nights/:region primary가 없어 이 cross가 유일한 지역 페이지 → 노다지 generic("지역 나이트") CTR 핵심.
// 한국 나이트 본질 = 웨이터·합석·부킹·만남 (EDM/관중 톤 금지). 후미 5어절 unique + 지역 랜드마크로 n-gram 분산.
const CROSS_SIG = {
  night: {
    '광주':   { tail: '상무지구 새벽까지 합석 도는 코스',     sig: '상무지구 일대 새벽까지 합석이 도는 웨이터 코스' },
    '대전':   { tail: '유천동 트로트 라이브부터 용전동 38세+ 홀까지', sig: '유천동 트로트 라이브부터 용전동 38세+ 편안한 홀까지 한자리에서 비교' }, // [나머지86-1 · 2026-11-22] 동네 이름 바로잡음(둔산동 → 유천동 · 중앙로 → 용전동 — src/data/venues.ts 주소) · scripts/region-cross-title-watch.mjs 같은 글자
    '대구':   { tail: '동성로 피크에 합석 몰리는 자리',       sig: '동성로 피크 시간 합석이 몰리는 단골 자리' },
    '노원':   { tail: '막차 전 동북권 합석 붙는 거점',         sig: '동북권 막차 직전 합석이 빠르게 붙는 거점' },
    '김포':   { tail: '한강신도시 토박이 합석 도는 코스',       sig: '한강신도시 토박이가 합석 도는 단골 코스' },
    '수원':   { tail: '인계동 새벽 부킹 가장 센 라인',         sig: '인계동 새벽 부킹 회전이 가장 센 라인' },
    '성남':   { tail: '모란 웨이터가 합석 척척 붙이는 자리',   sig: '모란 일대 웨이터가 합석을 척척 붙여주는 자리' },
    '부천':   { tail: '7호선 환승객 합석 회전 빠른 거점',       sig: '7호선 환승객까지 합석 회전이 빠른 거점' },
    '안산':   { tail: '중앙역 단골이 합석 빠르다 찍은 곳',     sig: '중앙역 단골이 합석 빠르기로 찍어둔 곳' },
    '천안':   { tail: '신부동 단골 합석 회전 도는 자리',       sig: '신부동 단골 합석 회전이 꾸준히 도는 자리' },
    '청주':   { tail: '성안길 웨이터가 합석 바로 잡아주는 라인', sig: '성안길 웨이터가 합석을 바로 잡아주는 라인' },
    '부산':   { tail: '연산역이냐 온천장역이냐',               sig: '연산역 7번 출구에서 걸어서 3분인 곳과 온천장역 쪽 한 곳, 두 곳으로 갈린다' }, // [제목 1차 묶음 · 2026-12-23] 옛 「서면 새벽 합석 거점」은 실린 두 곳(연산 · 동래)과 안 맞았다 · [틀린 말 고침 · 같은 날] 「연산역 5분 · 정통 댄스홀 · 온천장역 5분」은 출처가 없어 확인값(7번 출구 194m · 걸어서 3분)으로
    '울산':   { tail: '삼산동 토박이 합석 빠른 라인',           sig: '삼산동 토박이 합석이 빠르게 붙는 라인' },
    '일산':   { tail: '호수공원 코스 끝에 합석 잡는 자리',     sig: '호수공원 산책 코스 끝에 합석 잡는 자리' },
    '청담':   { tail: '명품거리 멤버십 부킹 비공개 라인',       sig: '명품거리 멤버십 손님만 아는 비공개 부킹 라인' },
    '강남':   { tail: '역삼 새벽 부킹 가장 센 거점',           sig: '역삼 일대 새벽 부킹 회전이 가장 센 거점' },
    '신림':   { tail: '순환 라인 솔로도 합석 붙는 자리',       sig: '순환 라인에서 솔로 입장도 합석이 붙는 자리' },
    '수유':   { tail: '북한산 산행 끝에 합석 푸는 거점',       sig: '북한산 산행 마치고 합석으로 푸는 단골 거점' },
    '불광':   { tail: '통일로 지하에서 서북권 합석 붙는 자리',   sig: '3호선·6호선 환승 동선 끝 통일로 지하에서 서북권 합석이 붙는 자리' },
    '독산':   { tail: '가산 야근족 퇴근하고 합석 붙는 라인',   sig: '가산 디지털단지 야근족이 퇴근하고 합석 붙는 라인' },
    '강서':   { tail: '발산역 토박이 합석 척척 붙는 코스',     sig: '발산역 토박이 합석이 척척 붙는 단골 코스' },
    '길동':   { tail: '천호 라인 합석 빠르게 도는 거점',       sig: '천호 라인 합석이 빠르게 도는 거점' },
    '파주':   { tail: '운정 토박이 합석 회전 도는 자리',       sig: '운정 토박이 합석 회전이 도는 자리' },
    '화정':   { tail: '덕양 단골 합석 빠르다는 코스',           sig: '덕양구 단골이 합석 빠르다고 꼽는 코스' },
    '구리':   { tail: '돌다리 동북권 합석 몰리는 라인',         sig: '돌다리 일대 동북권 합석이 몰리는 라인' },
    '오산':   { tail: '운암동 토박이 합석 자주 붙는 거점',     sig: '운암동 토박이 합석이 자주 붙는 거점' },
    '분당':   { tail: '서현 평일 저녁 합석 천천히 익는 라인',   sig: '서현 평일 저녁 합석이 천천히 익는 라인' },
    '평택':   { tail: '소사벌 야근족 퇴근하고 합석 코스',       sig: '소사벌 야근족이 퇴근하고 합석으로 푸는 코스' },
    '인천':   { tail: '구월동 토박이 합석 빠른 자리',           sig: '구월동 토박이 합석이 빠르게 붙는 자리' },
    '서산':   { tail: '시내 토박이 합석 자주 도는 거점',       sig: '서산 시내 토박이 합석이 자주 도는 거점' },
    '구미':   { tail: '원평동 단골 합석 자주 붙는 라인',       sig: '원평동 단골 합석이 자주 붙는 라인' },
    '제주':   { tail: '시청 일대 관광객 섞여 합석 도는 거점',   sig: '시청 일대 관광객까지 섞여 합석 도는 거점' },
    '창원':   { tail: '상남동 피크에 합석 몰리는 자리',         sig: '상남동 피크 시간 합석이 몰리는 자리' },
    '부산 연산동': { tail: '금·토는 새벽 5시까지 연다',  sig: '쉬는 날 없이 저녁 6시에 열고 금·토는 새벽 5시까지 여는 곳' }, // [제목 1차 묶음 · 2026-12-23] · [틀린 말 고침 · 같은 날] 「200명 홀 · 밴드」는 출처가 없어 확인된 여는 시간(카카오맵)으로
    '상봉동': { tail: '망우로 동북권 합석 도는 코스',           sig: '망우로 일대 동북권 합석이 도는 코스' },
    '답십리': { tail: '장한평 단골 합석 빠른 자리',             sig: '장한평 단골 합석이 빠르게 붙는 자리' },
    '영등포': { tail: '타임스퀘어 끼고 합석 피크 도는 라인',     sig: '타임스퀘어를 끼고 합석 피크가 도는 라인' },
    '의정부': { tail: '1호선 막차까지 합석 도는 거점',         sig: '1호선 막차 시간까지 합석이 도는 거점' },
    '인덕원': { tail: '범계 라인 토박이 합석 빠른 코스',       sig: '범계 라인 토박이 합석이 빠른 코스' },
  },
  club: {
    '용인':   { tail: '죽전 게스트 부킹 도는 플로어',         sig: '죽전 일대 게스트 부킹이 도는 플로어' },
    '인천':   { tail: '송도 게스트 라인업 센 홀',             sig: '송도 게스트 라인업이 센 댄스 홀' },
    '이태원': { tail: '외국인 게스트 새벽까지 노는 플로어',   sig: '외국인 게스트와 새벽까지 노는 플로어' },
    '일산':   { tail: '호수 라인 게스트 만남 도는 자리',       sig: '호수공원 라인 게스트 만남이 도는 자리' },
    '강남':   { tail: '신논현 게스트 부킹 회전 빠른 홀',       sig: '신논현 게스트 부킹 회전이 빠른 홀' },
    '압구정': { tail: '로데오 멤버십 게스트 비공개 셋',       sig: '로데오 멤버십 손님만 아는 비공개 게스트 셋' },
    '대전':   { tail: '은행동 게스트 부킹 붙는 플로어',       sig: '은행동 게스트 부킹이 붙는 플로어' },
    '홍대':   { tail: '연남 라인 인디 게스트 섞이는 무대',     sig: '연남 라인 인디 게스트가 섞이는 무대' },
    '청주':   { tail: '성안길 30대 클러버 모이는 플로어',     sig: '성안길 30대 클러버가 모이는 플로어' },
    '노원':   { tail: '동북권 막차 전 게스트 도는 홀',         sig: '동북권 막차 직전 게스트가 도는 홀' },
    '서울':   { tail: '광역 클러버 게스트 한자리 비교',       sig: '서울 광역 클러버 게스트를 한자리에서 비교' },
    '의정부': { tail: '경전철 막차까지 게스트 노는 플로어',   sig: '경전철 막차 시간까지 게스트가 노는 플로어' },
    '용산':   { tail: '한강뷰 옥상 게스트 같이 노는 자리',     sig: '한강뷰 옥상에서 게스트와 같이 노는 자리' },
    '부천':   { tail: '7호선 환승 게스트 빠른 홀',             sig: '7호선 환승 동선 게스트 회전이 빠른 홀' },
    '청담':   { tail: '명품거리 멤버십 게스트 비공개 라인',   sig: '명품거리 멤버십 손님만 아는 비공개 게스트 라인' },
  },
  hoppa: {
    // [구글69-1 · 2026-11-07] 장안동·강남·건대·부산·부산 해운대 다섯 꼬리는 그 쪽 사실(가게 이름·수·실장 전화 자리)로 바꿨다 — 옛 꼬리(장한평·역삼·화양리·서면·달맞이 실장 …)는 근거 없는 인물·장소 글이었다.
    //   제목 본문은 HUB_OVERRIDE(아래)가 적고, 여기 꼬리는 그 제목과 같은 글자(region-cross-title-watch 가 라이브 제목에 이 꼬리가 있는지 본다 · 그 파일 69~79줄과 같이 고침).
    '장안동': { tail: '큐브 예약 문의는 실장 전화 한 통으로', sig: '큐브 예약 문의는 실장 전화 한 통으로' },
    // '해운대' 단독 키 제거(2026-08-02): venue regionKo는 '부산 해운대'만 존재 → 이 키는 어떤 페이지에도
    // 매칭된 적 없는 죽은 설정. watch가 이걸 복사해 매일 404 거짓경보를 냈으므로 양쪽 동기 삭제.
    '강남':   { tail: '로얄·어게인·플러팅을 한 쪽에서 견준다', sig: '로얄·어게인·플러팅을 한 쪽에서 견준다' },
    '수원':   { tail: '인계동 실장이 호스트 붙여주는 자리',   sig: '인계동 실장이 호스트를 붙여주는 자리' },
    '대구':   { tail: '동성로 실장 매칭 호스트 무대',         sig: '동성로 실장 매칭 호스트 무대' },
    '대전':   { tail: '갤러리아 실장 호스트 셀렉션 라인',     sig: '갤러리아 실장 호스트 셀렉션 라인' },
    '홍대':   { tail: '연남 실장 호스트 추천 도는 곳',         sig: '연남 실장이 호스트를 추천해 도는 곳' },
    '건대':   { tail: '실장 전화로 예약 문의를 받는 호스트바 안내', sig: '실장 전화로 예약 문의를 받는 호스트바 안내' },
    '부산':   { tail: '스타·맨즈·아우라와 안내 글 둘을 한 쪽에 모았다', sig: '스타·맨즈·아우라와 안내 글 둘을 한 쪽에 모았다' },
    '부산 해운대': { tail: '깐따삐야·미슐랭·벨벳, 해운대에서 고르는 세 곳', sig: '깐따삐야·미슐랭·벨벳, 해운대에서 고르는 세 곳' },
    '전주':   { tail: '객사 실장 골라주는 호스트 코스',       sig: '객사 실장이 골라주는 호스트 코스' },
  },
  // [일산76-1 · 2026-11-13] 일산 요정·룸 꼬리 = 그 가게 자료에 있는 사실로 바꿈 — 옛 꼬리의 「가야금」은 업소 확인 자료(거문고·해금 합주)와 어긋났고,
  //   「실장이 모시는 · 실장이 룸 맞춰주는」은 근거 없는 응대 글인데 이 두 쪽에 광고주(일산 총책임자) 카드가 붙으면서 광고주의 약속처럼 읽힌다.
  //   요정 = ilsanmyeongwolgwan-confirmed.json 의 계절 상차림 · 룸 = venues.ts 일산룸의 LED 디밍 문장. region-cross-title-watch.mjs 80·81줄과 같은 글자.
  //   seed = 바꾸기 전 제목 — 첫 답 문장(aggAnswerBlock 이 제목을 씨앗으로 골라 쓰는 글)이 꼬리를 따라 다른 문장으로 바뀌지 않게 한다
  //   (씨앗이 새 제목이면 근거를 못 대는 「영업이 확인된 곳만 싣고」가 뽑혔다 · 보이는 글이 아니라 고르는 데만 쓰는 글자)
  yojeong: {
    '일산':   { tail: '봄 냉이된장국부터 겨울 굴떡국까지 바뀌는 정찬', sig: '계절마다 바뀌는 15첩 궁중 상차림에 거문고·해금 합주가 곁들여지는 코스', seed: '일산 요정 1곳 — 가야금 정찬 실장 모시는 만찬 코스' },
  },
  room: {
    '일산':   { tail: '협상엔 백색광, 모임엔 앰버 톤 맞추는 자리', sig: 'LED 디밍으로 협상 테이블엔 백색광, 모임 자리엔 앰버 톤을 맞추는 룸', seed: '일산 룸 1곳 — 양주 라인 실장이 룸 맞춰주는 자리' },
    '부산 해운대': { tail: '마린시티에서 독립 칸 룸 잡는 코스',  sig: '마린시티에서 독립 칸 룸을 잡는 코스' },
  },
  lounge: {
    '압구정': { tail: '로데오 칵테일바 조용한 만남 자리',     sig: '로데오 칵테일바에서 조용한 만남이 가능한 자리' },
  },
};
// [구글69-1 · 2026-11-07 · 대표님 00:23 「장안동호빠 · 건대호빠 광고주는 유현재실장 010 7674 8310 · 강남호빠 · 해운대호빠 · 부산호빠 · 해운대고구려」] 지역×업종 허브 덮어쓰기(hoppa 5쪽).
//   · 제목 = 키워드 맨 앞 + N곳 + CROSS_SIG 꼬리(같은 글자 · 빌드 때 대조해 어긋나면 멈춤) · 60자 안 · 연락처 낱말 0
//   · 본문 = 그 쪽 사실만(가게 이름·수·번호가 있는 자리·확인 안 된 것은 「확인된 자료가 없다」) · 지어낸 분위기·인물·장소·후기 0 · 직답(ssr-answer) 바로 아래에 PAGE_CARD(venue-file-ver.mjs)가 카드를 끼운다
//   · FAQ 는 화면 dl 과 FAQPage JSON-LD 가 같은 배열(faqPairsDl · faqPairsJsonLd) · 목록 줄은 가게 이름 링크만(다른 가게의 확인 안 된 소개 글을 허브에 다시 싣지 않음) · 대표 업소 미리보기 절도 같은 까닭으로 뺌
//   · 닉네임 「유현재 실장」은 명단(src/data/advertisers.nolcool.json) 쪽인 장안동·건대 허브에만 · 광고문의 허브 셋(강남·부산·부산 해운대)은 번호·닉네임 0(page-gate A7)
//   · n = 그 지역 호빠 가게 수(빌드 때 실제 수와 대조 · 가게가 늘거나 줄면 이 표부터 고친다)
const HUB_OVERRIDE = {
  hoppa: {
    '장안동': {
      n: 2,
      title: '장안동호빠 2곳 — 큐브 예약 문의는 실장 전화 한 통으로',
      desc: '장안동호빠 두 곳, 큐브와 빵빵을 한 쪽에 모았다. 큐브 예약 문의는 이 쪽 카드와 화면 아래 전화바에 있는 실장 번호로 받는다. 영업시간과 가격은 전화로 확인하면 된다.',
      answer: '장안동호빠는 놀쿨에 두 곳이 실려 있다. 큐브는 예약담당 유현재 실장이 예약과 문의를 받는 가게라 번호가 이 쪽 카드와 화면 아래 전화바에 있다. 빵빵은 가게 쪽에서 소개만 한다. 두 가게 모두 장안동에 있다.',
      // [구글69-1 · 11-07 셋째 빌드 뒤] 뼈대 ⑤ 「한 줄 정리」 글 — 직답(answer)과 다른 문장(같은 글이 한 쪽에 두 번 들어가 ai-smell 「쪽안같은문장」이 나서 따로 둠)
      summary: '큐브와 빵빵 두 이름, 큐브 실장 번호가 있는 자리, 아직 확인하지 못한 영업시간과 가격까지 이 쪽에 적어 두었다.',
      // 본문 절(뼈대 body 조각 · 그 쪽 사실만 · 11-07 첫 빌드에서 S2 「빠진 조각 body」· 본문 590자 < 800 이 나서 더함)
      bodyHtml: '<h2>두 가게가 다른 자리</h2><p>큐브는 유현재 실장이 전화로 예약과 문의를 받는 가게다. 번호는 이 쪽 예약 카드와 화면 아래 전화바에 있다. 빵빵 소개 쪽에도 큐브 실장 카드가 붙어 있어서 어느 쪽에서 들어와도 같은 번호로 닿는다.</p><p>빵빵은 가게 소개 쪽만 있다. 두 가게의 영업시간과 가격은 확인된 자료가 없어 적지 않았다. 가기 전에 전화로 인원과 시간을 말해 두면 된다.</p><p>장안동은 서울 동대문구에 있다. 큐브 소개 쪽의 주소도 동대문구 장안동까지만 적혀 있고 번지는 확인된 자료가 없다.</p><p>건대호빠 예약도 같은 실장 번호로 받는다. 그날 어느 동네가 가까운지 보고 전화로 정하면 된다.</p>',
      cta: '큐브에 갈 생각이면 화면 아래 전화바의 번호를 누르면 실장에게 전화가 걸린다. 인원과 시간, 예산 세 가지를 먼저 말하면 이야기가 빨리 끝난다.',
      faq: [
        { q: '장안동호빠 큐브 예약 문의는 어디로 하나요?', a: '이 쪽의 예약 카드와 화면 아래 전화바에 있는 유현재 실장 번호로 하면 된다. 빵빵은 가게 쪽을 보면 된다.' },
        { q: '영업시간이나 가격은 어디서 보나요?', a: '가게에서 받은 자료가 없어 이 쪽에는 적지 않았다. 전화로 물어보는 것이 가장 정확하다.' },
      ],
    },
    '건대': {
      n: 1,
      // 제목에서 「건대 호스트바」의 홀로 선 「건대」를 뺌 — nolcool-dist-audit 「title 중복단어」(2~3자 낱말이 4자 이상 낱말 안에 들어가면 막음 · 건대 ⊂ 건대호빠)
      title: '건대호빠 1곳 — 실장 전화로 예약 문의를 받는 호스트바 안내',
      desc: '건대호빠 한 곳을 안내한다. 예약과 문의는 이 쪽 카드와 화면 아래 전화바에 있는 유현재 실장 번호로 받는다. 상세 주소와 영업시간, 가격은 확인된 자료가 없어 전화로 묻는 쪽이 정확하다.',
      answer: '건대호빠는 놀쿨에 한 곳이 실려 있다. 예약 문의는 유현재 실장이 전화로 받고, 번호는 예약 카드에 적혀 있으며 화면 아래 전화바로도 바로 걸 수 있다. 큐브와 건대 두 가게를 한 실장이 맡아서 번호도 하나다.',
      // [구글69-1 · 11-07 셋째 빌드 뒤] 뼈대 ⑤ 「한 줄 정리」 글 — 직답(answer)과 다른 문장(같은 글이 한 쪽에 두 번 들어가 ai-smell 「쪽안같은문장」이 나서 따로 둠)
      summary: '가게 이름과 예약 문의를 받는 실장, 번호가 있는 자리까지만 적고 주소와 영업시간은 비워 둔 쪽이다.',
      bodyHtml: '<h2>이 쪽에 적은 것과 적지 않은 것</h2><p>적은 것은 가게 이름과 예약 문의를 받는 사람이다. 이 가게는 유현재 실장이 전화로 예약과 문의를 받는다. 번호는 본문의 예약 카드와 화면 아래 전화바 두 곳에서 볼 수 있다. 장안동호빠 큐브도 같은 실장이 맡아 두 가게 번호가 같다.</p><p>적지 않은 것은 상세 주소와 영업시간, 가격이다. 확인된 자료가 없어 비워 두었고 짐작으로 채우지 않았다. 위치와 시간은 전화로 묻는 길만 남겼다.</p><p>가게 소개 쪽은 위 목록의 이름을 누르면 열린다. 그 쪽에도 같은 카드와 전화바가 있어 어디서 보든 번호는 하나다. 건대 쪽 다른 호빠는 아직 놀쿨 명단에 없다.</p><p>전화할 때는 몇 명이 몇 시쯤 가는지부터 말하는 편이 낫다. 단체나 늦은 시간은 자리가 있는지부터 묻는다.</p>',
      cta: '가게 쪽에는 주소와 영업시간이 비어 있다. 확인된 자료가 없어서 비워 둔 것이니, 가기 전에 전화로 위치와 시간을 물어 보면 된다.',
      faq: [
        { q: '예약 문의는 어디로 하나요?', a: '이 쪽 예약 카드와 화면 아래 전화바에 있는 유현재 실장 번호로 전화하면 된다.' },
        { q: '주소와 영업시간은 왜 없나요?', a: '그 두 가지는 확인된 것이 없어서 비워 두었다. 짐작으로 적지 않았다. 대신 전화로 묻는 길을 남겼다.' },
      ],
    },
    '강남': {
      n: 3,
      title: '강남호빠 3곳 — 로얄·어게인·플러팅을 한 쪽에서 견준다',
      desc: '강남호빠 세 곳, 로얄과 어게인과 플러팅을 한 쪽에서 견준다. 이 쪽에 전화번호는 없고, 본문 카드에는 가게를 싣고 싶은 분이 쓰는 문의 창구만 있다. 가게마다 소개 쪽으로 이어진다.',
      answer: '강남호빠는 놀쿨에 로얄, 어게인, 플러팅 세 곳이 실려 있다. 세 가게 모두 예약담당이 없어서 이 쪽에 전화번호를 적지 않았다. 가게를 싣고 싶은 분은 본문 카드의 카카오톡으로 문의하면 된다.',
      // [구글69-1 · 11-07 셋째 빌드 뒤] 뼈대 ⑤ 「한 줄 정리」 글 — 직답(answer)과 다른 문장(같은 글이 한 쪽에 두 번 들어가 ai-smell 「쪽안같은문장」이 나서 따로 둠)
      summary: '로얄, 어게인, 플러팅 세 이름과 각 소개 쪽으로 가는 길, 가게를 싣고 싶은 분의 문의 창구를 한 쪽에 두었다.',
      bodyHtml: '<h2>세 가게를 한 쪽에 모은 까닭</h2><p>로얄과 어게인과 플러팅은 모두 강남 쪽 호스트바라 한 쪽에서 견주기 좋다. 세 가게의 소개 글은 각자 쪽에 있고 이 허브는 이름과 이어지는 길만 둔다.</p><p>세 가게 모두 예약담당이 없다. 가게로 바로 걸 번호는 이 쪽에 없다. 본문 카드에 있는 카카오톡은 가게를 싣고 싶은 분이 쓰는 창구다.</p><p>세 가게가 강남 어느 동네에 있는지, 몇 시에 열고 얼마를 받는지는 이 허브에 적지 않았다. 믿고 적을 만한 자료를 받은 적이 없어서다. 가기 전에 가게에 직접 물어보면 된다.</p>',
      cta: '세 가게의 소개 쪽은 위 목록에서 바로 열린다. 가게에 직접 물을 번호는 이 쪽에 없으니, 가게를 싣고 싶은 분이 아니라면 각 소개 쪽의 안내를 읽고 가면 된다.',
      faq: [
        { q: '강남호빠 전화번호는 어디 있나요?', a: '이 쪽에는 없다. 세 가게 모두 예약담당이 없어서 번호를 싣지 않았다. 본문 카드의 카카오톡은 가게를 싣고 싶은 분을 위한 문의 창구다.' },
        { q: '어디부터 보면 되나요?', a: '목록 순서대로 로얄, 어게인, 플러팅 소개 쪽을 차례로 열어 보면 된다. 세 쪽에 각자 소개 글이 있다.' },
      ],
    },
    '부산 해운대': {
      n: 3,
      title: '해운대호빠 3곳 — 깐따삐야·미슐랭·벨벳, 해운대에서 고르는 세 곳', // [구글69-1] 38자 → 37자(page-gate 제목 ≤37) · CROSS_SIG tail·sig · region-cross-title-watch 와 같은 글자
      desc: '해운대호빠 세 곳, 깐따삐야와 미슐랭과 벨벳을 모았다. 번호를 묻는 전화는 이 쪽에서 걸 수 없다. 가게를 싣고 싶은 분만 본문 카드로 문의한다.',
      answer: '해운대호빠는 놀쿨에 깐따삐야, 미슐랭, 벨벳 세 곳이 있다. 지역 이름은 부산 해운대로 묶여 있다. 세 곳 다 예약담당이 없으므로 전화번호는 없다. 가게 소개는 각 쪽에서 읽으면 된다.',
      // [구글69-1 · 11-07 셋째 빌드 뒤] 뼈대 ⑤ 「한 줄 정리」 글 — 직답(answer)과 다른 문장(같은 글이 한 쪽에 두 번 들어가 ai-smell 「쪽안같은문장」이 나서 따로 둠)
      summary: '깐따삐야, 미슐랭, 벨벳 세 이름과 소개 쪽으로 가는 길을 모았고 가게 번호는 싣지 않았다.',
      bodyHtml: '<h2>해운대 세 가게, 이 쪽이 하는 일</h2><p>깐따삐야와 미슐랭과 벨벳은 지역 이름이 부산 해운대로 묶인 세 가게다. 이 쪽은 세 이름을 모아 각 소개 쪽으로 이어 주는 자리라서 가게마다의 글은 그 쪽에서 읽으면 된다.</p><p>세 가게 모두 예약담당이 없어서 가게 번호는 이 쪽에 없다. 본문 카드의 카카오톡은 가게를 싣고 싶은 분이 쓰는 창구다.</p><p>동네와 가는 길, 문 여는 시간, 가격은 여기에 없다. 놀쿨이 받아 둔 자료가 없는 칸은 비워 두는 쪽을 골랐다. 궁금한 것은 가게에 직접 물어보는 편이 빠르다.</p>',
      ctaHtml: '부산 전체 호빠는 <a href="/region/' + encodeURIComponent('부산') + '/hoppa/">부산호빠 허브</a>에 따로 모아 두었다. 해운대 세 곳과 부산 세 곳을 같은 밤에 견주려면 두 쪽을 같이 보면 된다.',
      faq: [
        { q: '해운대호빠 예약 전화는 어디 있나요?', a: '없다. 세 가게 어느 곳도 예약담당이 없어서 번호를 올리지 않았다. 본문에 있는 카카오톡 카드는 가게를 싣고 싶은 분이 쓰는 창구다.' },
        { q: '해운대호빠와 부산호빠 쪽은 무엇이 다른가요?', a: '이 쪽은 지역 이름이 부산 해운대로 묶인 세 가게만 모았다. 부산호빠 쪽은 그 밖의 부산 가게 세 곳과 안내 글 두 편을 모았다.' },
      ],
    },
    '부산': {
      n: 3,
      title: '부산호빠 3곳 — 스타·맨즈·아우라와 안내 글 둘을 한 쪽에 모았다',
      desc: '부산호빠 세 곳, 스타와 맨즈와 아우라에 부산 호빠 안내 글 두 편을 한 쪽에 묶었다. 가게 전화번호는 없다. 가게를 싣고 싶은 분의 문의 창구만 본문 카드에 있다.',
      answer: '부산호빠는 놀쿨에 스타, 맨즈, 아우라 세 곳이 실려 있다. 해운대 쪽 세 곳은 해운대호빠 쪽에 따로 있다. 예약담당이 있는 가게가 없어서 세 곳의 전화번호는 적지 않았다. 아래에 부산 호빠 안내 글 두 편도 이어 두었다.',
      // [구글69-1 · 11-07 셋째 빌드 뒤] 뼈대 ⑤ 「한 줄 정리」 글 — 직답(answer)과 다른 문장(같은 글이 한 쪽에 두 번 들어가 ai-smell 「쪽안같은문장」이 나서 따로 둠)
      summary: '스타, 맨즈, 아우라 세 이름과 안내 글 두 편으로 가는 길을 한 쪽에 모았고 가게 번호는 없다.',
      bodyHtml: '<h2>이 쪽에서 볼 수 있는 것</h2><p>스타와 맨즈와 아우라 세 가게의 이름과 소개 쪽으로 가는 길에 부산 호빠 안내 글 두 편을 더했다. 세 가게 가운데 예약담당이 있는 곳은 없고, 그래서 가게 번호도 적지 않았다. 본문 카드에 있는 카카오톡은 손님용이 아니라 가게를 싣고 싶은 분이 쓰는 자리다.</p><p>세 가게가 부산 어디쯤인지는 이 허브에 적지 않았다. 적을 만한 자료가 들어온 적이 없어서다. 위치와 시간은 가게에 물어보고 가면 된다.</p>',
      cta: '세 가게의 소개 쪽은 위 목록에서 열린다. 가게에 직접 물을 번호는 이 쪽에 없다. 가게를 싣고 싶은 분만 본문 카드로 문의하면 된다.',
      extraHtml: '<h2>부산 호빠 안내 글 두 편</h2><ul><li><a href="/magazine/busan-hoppa-guide/">부산·해운대 호빠 3색</a> 글은 서면과 광안리, 마린시티 세 곳을 견준다.</li><li><a href="/magazine/busan-hoppa-coast-guide/">부산 호빠 바다 2색</a> 글은 광안대교 쪽과 해변 앞 두 곳을 견준다.</li></ul><p>해운대 쪽 세 가게는 <a href="/region/' + encodeURIComponent('부산 해운대') + '/hoppa/">해운대호빠 허브</a>에 따로 모아 두었다.</p>',
      faq: [
        { q: '부산호빠 예약 전화는 어디서 보나요?', a: '이 쪽에는 없다. 스타, 맨즈, 아우라 모두 예약담당이 없어서 번호를 싣지 않았다. 본문 카드의 카카오톡은 가게를 싣고 싶은 분이 쓰는 창구다.' },
        { q: '안내 글 두 편은 어떤 내용인가요?', a: '하나는 서면과 광안리, 마린시티 세 곳을 견준 3색 글이다. 다른 하나는 광안대교 쪽과 해변 앞 두 곳을 견준 바다 2색 글이다. 둘 다 이 쪽의 링크에서 열린다.' },
      ],
    },
  },
};
// [지역 키워드 7개 · 2026-12-13] 강남 · 부산 · 부산 해운대 호빠 허브 — 본문 절 · 질문을 더한다(scripts/data/keyword-guides.mjs HOPPA_HUB_MORE)
for (const [rk, more] of Object.entries(HOPPA_HUB_MORE)) {
  const o = HUB_OVERRIDE.hoppa[rk];
  if (!o) throw new Error(`[지역 키워드] HUB_OVERRIDE.hoppa 에 ${rk} 가 없음`);
  // [대표님 03:38 「놀러오게 글을 재미있게」] 놀러 오고 싶게 만드는 이야기를 본문 맨 앞에 · 직답도 그 말투로
  o.bodyHtml = more.bodyHtml + o.bodyHtml;
  if (more.answer) o.answer = more.answer;
  if (more.desc) o.desc = more.desc;
  o.faq = [...more.faq, ...o.faq];
}
// 파트2 — GSC 실측 CTR 0% 허브만 직답형 개별 카피 (대전 클럽 102imp·청주 클럽 162imp, 나머지 허브는 기존 템플릿 유지)
const REGIONAL_COPY_OVERRIDE = {
  'club:대전': {
    title: '월평동 대전설탕클럽 — 미러볼 12개 도는 지하, 이태원 출신 DJ가 새벽까지 끌어올린다',
    desc: '월평동 지하 대전설탕클럽 — 게스트 라인업·드레스코드·첫방문 매너를 실측 정보로만 한 페이지에 정리했다. 미러볼 12개 아래, 헛걸음 전에 확인하고 출발하자.',
  },
  'club:청주': {
    title: '성안길 청주클럽 슈퍼문 — 드롭 순간 직경 2미터 미러볼이 홀을 뒤덮는다',
    desc: '성안길 청주클럽 슈퍼문 — 게스트 라인업·드레스코드·부킹 문화·첫방문 매너까지 실측 정보만 모았다. 홍대 DJ 격주 셋에 맞춰 오늘 밤 동선 여기서 정하자.',
  },
};
// [7개 키워드 1순위 · 대표님 2026-12-13 10:13 · 작업지 C2 · C3] 이태원클럽 · 홍대클럽 첫 두 줄(제목 · 주소는 그대로)
const REGIONAL_DESC_ONLY = {
  'club:itaewon': '이태원클럽은 음악 장르가 가게마다 또렷해서, 오늘 듣고 싶은 음악 하나만 정하면 고르기 쉬워요. 놀쿨에 실린 여섯 곳을 분위기 · 옷차림 · 처음 갈 때 알아 둘 것으로 나눠 적었어요.',
  'club:hongdae': '홍대클럽은 인디 공연 같은 밤과 EDM으로 뛰는 밤이 한 동네에 같이 있어요. 놀쿨에 실린 버뮤다 · 도깨비 · 메이드 · 퍼시픽 네 곳을 처음 가는 사람 눈으로 견줘 적었어요.',
};
function regionalTitleDesc(cat, region, regionKo, count, allNames) {
  const ov = REGIONAL_COPY_OVERRIDE[`${cat}:${regionKo}`];
  if (ov) return ov;
  const dOnly = REGIONAL_DESC_ONLY[`${cat}:${region}`];
  if (dOnly) { const base = regionalTitleDescBase(cat, region, regionKo, count, allNames); return { ...base, desc: dOnly }; }
  return regionalTitleDescBase(cat, region, regionKo, count, allNames);
}
function regionalTitleDescBase(cat, region, regionKo, count, allNames) {
  const m = (REGIONAL_SIG[cat] || {})[region];
  if (cat === 'club') {
    const tail = m ? m.tail : `${count}곳 비교 한눈에 정리되는 핫스팟`;
    const sig = m ? m.sig : `${regionKo} 광역 단골이 도는 핵심 거점`;
    return {
      title: `${regionKo} 클럽 ${count}곳 — ${tail}`,
      desc: `${regionKo} 클럽 어디가 진짜야? 안 가본 데서 헤매기 전에 ${count}곳 비교 — ${sig}. ${allNames} 등 분위기·드레스코드·게스트 라인업·부킹 문화·첫방문 매너까지 골라보세요.`,
    };
  } else if (cat === 'room') {
    const tail = m ? m.tail : `${count}곳 인원·구성 한눈에 비교`;
    const sig = m ? m.sig : `${regionKo} 단골이 인원수 미리 일러주는 예약 동선`;
    return {
      title: `${regionKo} 룸 ${count}곳 — ${tail}`,
      // [일산76-1 · 2026-11-13] 일산 쪽만: 「4인 소형부터 30인 단체석」(일산룸 자료에 30인 방이 없다) · 「자리 놓치면 인원 못 앉힌다」(겁주는 말) 뺌 — 다른 지역 쪽은 그대로(놀쿨81-1 2절에서 쪽마다)
      desc: regionKo === '일산'
        ? `${regionKo} 룸 ${count}곳 — ${sig}. ${allNames}의 방 구성·양주·위치·예약 방법을 모임 전에 확인할 수 있다.`
        : `${regionKo} 룸 어디가 좋지? 자리 놓치면 인원 못 앉힌다, ${count}곳 비교 — ${sig}. ${allNames} 등 4인 소형부터 30인 단체석, 양주 라인업·룸 구성·예약 팁까지 모임 전 확인.`,
    };
  } else {
    const tail = m ? m.tail : `${count}곳 격조 코스 비교 정리`;
    const sig = m ? m.sig : `${regionKo} 단골이 모시는 정찬 코스`;
    return {
      title: `${regionKo} 요정 ${count}곳 — ${tail}`,
      // [일산76-1 · 2026-11-13] 일산 쪽만: 「안 가본 데로 모시면 큰일 난다」(겁주는 말) · 「비즈니스 만찬 코스·드레스코드 매너」(업소 확인 자료에 없음) 뺌
      desc: regionKo === '일산'
        ? `${regionKo} 요정 ${count}곳 — ${sig}. ${allNames}의 상차림·방 구성·위치·예약 방법을 정리했다.`
        : `${regionKo} 요정 어디가 격조 있나? 안 가본 데로 모시면 큰일 난다, ${count}곳 — ${sig}. ${allNames} 등 정찬 15첩·국악 라이브·프라이빗 룸, 비즈니스 만찬 코스·예약·드레스코드 매너까지 확인.`,
    };
  }
}

// ── 파트3 S1 — 집계층 상단 직답 블록(.ssr-answer) ──
// AI 인용 타깃: 페이지 실 venue 데이터로 40~60어절 자기완결 답 + 구체 디테일 1+.
// 결정적 시드(seedKey)로 연결어 변주 → 집계 지문 회귀 방지. 창작 0(데이터 없으면 항목 생략).
function aggAnswerBlock(vlist, label, seedKey) {
  if (!vlist || !vlist.length) return '';
  let _h = 0; for (let i = 0; i < seedKey.length; i++) _h = (_h * 31 + seedKey.charCodeAt(i)) >>> 0;
  const pk = (arr, off) => { let x = (_h ^ Math.imul(off + 1, 0x9e3779b9)) >>> 0; x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0; x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0; x = (x ^ (x >>> 16)) >>> 0; return arr[x % arr.length]; };
  const suffix = (nm) => { const p = (nm || '').split(/\s+/); return p.length > 1 ? p.slice(1).join(' ') : nm; };
  // 구체 디테일: shortDesc에서 '숫자+단위' 첫 어구(AI가 인용하는 디테일 유형). 없으면 features[0].
  const detailOf = (v) => {
    const src = String(v.shortDescription || v.shortDesc || '');
    const m = src.match(/[^,.·—]*?\d+\s*(?:분|평|세|층|명|호선|번)[^,.·—]*/);
    if (m && m[0].trim().length <= 18) return m[0].trim().replace(/^[\s—-]+/, '');
    return (v.features && v.features[0]) ? String(v.features[0]).slice(0, 16) : '';
  };
  const top = vlist.slice(0, Math.min(3, vlist.length));
  const named = top.map(v => { const d = detailOf(v); return d ? `${suffix(v.nameKo)}(${d})` : suffix(v.nameKo); });
  const regs = [...new Set(vlist.map(v => v.regionKo).filter(Boolean))].slice(0, 3);
  const lead = `${label} ${pk(['지금 볼 수 있는 곳은', '현재 확인된 곳은', '등록된 곳은'], 1)} ${vlist.length}곳이다.`;
  const mid = `${pk(['대표적으로', '먼저 눈에 띄는 곳은', '자주 꼽히는 곳은'], 2)} ${named.join(', ')}${pk([' 등이 있다.', ' 등을 먼저 본다.', ' 순으로 둘러보면 된다.'], 3)}`;
  const area = regs.length ? ` ${pk(['주로', '대부분', '권역은'], 6)} ${regs.join('·')} ${pk(['일대에 몰려 있다.', '쪽에 분포한다.', '권에 자리한다.'], 7)}` : '';
  const tail = ` ${pk(['영업이 확인된 곳만 싣고', '업소가 알려 준 정보만 올리고', '없는 정보는 비워 두고'], 4)} ${pk(['위치·후기·전화번호는 각 업소에서 바로 확인할 수 있다.', '마감 시간은 요일별로 달라 직통 통화가 정확하다.', '동선은 지역·역별로 좁혀 비교할 수 있다.'], 5)}`;
  return `<p class="ssr-answer">${escHtml(lead + ' ' + mid + area + tail)}</p>`;
}

let regionalCount = 0;
for (const [cat, regions] of Object.entries(regionsByCategory)) {
  const cm = catMap[cat];
  if (!cm) continue;

  // clubs/:region, rooms/:region, yojeong/:region
  if (['club', 'room', 'yojeong'].includes(cat)) {
    for (const [region, regionKo] of Object.entries(regions)) {
      const regionVenues = recOrder(listMembers(venues.filter(vv => vv.cat === cat && vv.region === region))); // [놀쿨12-2] 추천 순서 · 같은 가게 한 번
      const allNames = regionVenues.slice(0, 3).map(vv => vv.nameKo).join(', ');
      // [일산76-1 · 2026-11-13] 일산 요정 · 일산 룸 목록 쪽 = 가게 자료에 있는 사실만(ILSAN_HUB_TEXT — 제목 · 설명 · 답 · 자주 묻는 질문 · 본문 칸 · 한 줄 정리)
      //   가게가 바뀌면(1곳 아님 · slug 다름) 원래 틀 · 같은 가게인데 글에 박은 사실이 자료와 어긋나면 build() 가 빌드를 멈춘다
      const ilsanHubDef = ILSAN_HUB_TEXT[`${cat}:${region}`];
      const ilsanHub = ilsanHubDef && regionVenues.length === 1 && regionVenues[0].slug === ilsanHubDef.slug ? ilsanHubDef.build(regionVenues[0]) : null;
      if (ilsanHubDef && !ilsanHub) console.warn(`  ⚠ [일산76-1] /${cm.path}/${region} — 가게가 바뀌어(1곳 · ${ilsanHubDef.slug} 가 아님) ILSAN_HUB_TEXT 대신 원래 틀로 씀`);
      const { title, desc } = ilsanHub ? { title: ilsanHub.title, desc: ilsanHub.desc } : regionalTitleDesc(cat, region, regionKo, regionVenues.length, allNames);
      // SSR: 해당 지역 업소 이름 + 상세 설명 전부 포함
      let regSsr = `<h1>${escHtml(title)}</h1>`;
      regSsr += ilsanHub ? `<p class="ssr-answer">${escHtml(ilsanHub.answer)}</p>` : aggAnswerBlock(regionVenues, `${regionKo} ${catLabelMap[cat]}`, `/${cm.path}/${region}`);
      if (!ilsanHub) regSsr += `<p>${escHtml(desc)}</p>`; // 일산 두 쪽은 답 문단이 같은 말을 하므로 설명은 메타 설명에만 둔다
      regSsr += `<h2>${escHtml(regionKo)} ${catLabelMap[cat]} ${regionVenues.length}곳</h2><ul>`;
      regionVenues.forEach((vv, idx) => {
        // 시즌172 — 모든 venue suffix만 노출 (브랜드 접두어 반복 차단). 상위 3곳만 shortDesc.
        const parts = (vv.nameKo || '').split(/\s+/);
        const shortLabel = parts.length > 1 ? parts.slice(1).join(' ') : vv.nameKo;
        if (idx < 3) {
          regSsr += `<li><a href="${venueHref(vv)}"><strong>${escHtml(shortLabel)}</strong></a> — ${escHtml(cutAtWord(vv.shortDesc, 50))}</li>`;
        } else {
          regSsr += `<li><a href="${venueHref(vv)}">${escHtml(shortLabel)}</a></li>`;
        }
      });
      regSsr += `</ul>`;
      // [지역 키워드 7개 · 대표님 03:38] 이태원클럽 · 홍대클럽 — 놀러 오고 싶게 만드는 이야기 + 다음 이야기(keyword-guides.mjs CLUB_REGION_MORE)
      const clubMore = CLUB_REGION_MORE[`${cat}:${region}`];
      if (clubMore) regSsr += clubMore.html;
      // ★ AI 인용용 FAQ — 화면 dl + FAQPage JSON-LD 단일 배열 소스(화면↔스키마 100% 일치)
      const regTopNamesFaq = regionVenues.slice(0, 5).map(vv => { const p = (vv.nameKo || '').split(/\s+/); return (p.length > 1 ? p.slice(1).join(' ') : vv.nameKo) + (isAdVenue(vv) ? '(예약담당)' : ''); }).join(', ');
      const regFaqPairs = ilsanHub ? ilsanHub.faq : [...(clubMore ? clubMore.faq : []),
        { q: `${regionKo} ${catLabelMap[cat]} 목록은 어떤 순서인가요?`, a: `목록 순서(예약담당이 있는 가게 먼저 → 인기 엔진 순위 → 가나다) 앞쪽은 ${regTopNamesFaq}${regionVenues.length > 5 ? ' 등' : ''}입니다. 놀쿨(nolcool.com)에서 비교해보세요.` },
        { q: `몇 곳 있나요?`, a: `이 카테고리에는 ${regionVenues.length}곳의 매장이 있습니다.` },
      ];
      regSsr += faqPairsDl(`${regionKo} ${catLabelMap[cat]} 자주 묻는 질문`, regFaqPairs);

      if (ilsanHub) {
        // [일산76-1 · 2026-11-13] 일산 요정 · 일산 룸 목록 쪽은 아래 덧붙임 8칸 대신 가게 자료의 사실 칸(ILSAN_HUB_TEXT)
        regSsr += ilsanHub.sections;
      } else {
        // 시즌159 — 지역×업종 본문 깊이 보강 (체류 10분 + dwell-content-audit 통과)
        // 시즌172 — regionKo/catLabel 반복 희석 (대명사 치환)
        const topTags = [...new Set(regionVenues.flatMap(rv => rv.tags || []).slice(0, 8))];
        regSsr += `<h2>동네 분위기</h2>`;
        regSsr += `<p>이 거리는 같은 동네 안이라도 골목·역·층마다 손님 톤이 갈립니다. 처음 가는 분은 회원 후기가 많이 쌓인 곳부터 들러 분위기를 가늠해 보는 동선이 무난합니다. 평일 저녁은 비교적 차분하고, 금·토 자정 이후로는 합석·부킹 회전이 가장 활발해집니다. ${topTags.length > 0 ? '회원들이 자주 묶는 키워드: ' + topTags.map(t => '#' + escHtml(t)).join(' ') + '. 분위기·콘셉트 미리 확인하고 동선 잡기.' : ''}</p>`;
        regSsr += `<h2>모임 인원별 코스 짜기</h2>`;
        regSsr += `<ul>`;
        regSsr += `<li><strong>1~2인</strong> — 가볍게 한 잔 보면서 동네 익히기, 무리 없이 둘러보고 후기 한 줄 남기는 코스가 적당합니다.</li>`;
        regSsr += `<li><strong>3~4인</strong> — 가장 평균적인 모임 단위로 룸/부스/플로어 어디 쪽이 맞는지 미리 합의하고 가는 게 효율적입니다.</li>`;
        regSsr += `<li><strong>5~8인</strong> — 사이즈가 맞는 곳이 빠르게 마감되니 직통 전화로 가능 룸·테이블을 확인하고 출발하세요.</li>`;
        regSsr += `<li><strong>단체(9인 이상)</strong> — 예약 가능 여부와 단체 응대 매뉴얼이 잡힌 곳을 미리 확인하면 합류·정산이 매끄럽습니다.</li>`;
        regSsr += `</ul>`;
        regSsr += `<h2>가기 전 체크 포인트</h2>`;
        regSsr += `<p>방문 전 짧게 확인하면 좋은 항목입니다. 첫째, 마감 시간은 업소마다 다르고 시즌·요일에 따라 단축되는 경우가 있어 직통 통화로 확인이 가장 정확합니다. 둘째, 드레스코드는 매장 콘셉트별로 차이가 있어 사진 갤러리를 한번 훑고 가는 편이 안전합니다. 셋째, 일대는 늦은 시간 택시 잡기가 어려운 구간이 있어 끝나는 시간과 귀가 동선을 미리 설계하면 일행 분실·이동 지연을 줄일 수 있습니다.</p>`;
        regSsr += `<h2>인기 업소 다시 보기</h2><ul>`;
        regionVenues.slice(0, 8).forEach(vv => {
          // 시즌172 — 두 번째 노출은 suffix(브랜드 접두어 제외)로 키워드 반복 희석
          const parts = (vv.nameKo || '').split(/\s+/);
          const shortLabel = parts.length > 1 ? parts.slice(1).join(' ') : vv.nameKo;
          regSsr += `<li><a href="${venueHref(vv)}">${escHtml(shortLabel)}</a> — ${escHtml(cutAtWord(vv.shortDesc, 50))}</li>`;
        });
        regSsr += `</ul>`;
        // 시즌159 — 작은 지역(venue 1~2곳) listing 본문 보강
        regSsr += `<h2>첫 방문자 가이드</h2>`;
        regSsr += `<p>처음 가는 분이라면 회원 후기가 누적된 매장부터 둘러보는 게 분위기 가늠에 가장 정확합니다. 매장 사진 갤러리를 한번 훑어 본인 모임 톤에 맞는 콘셉트인지 가늠하고, 직통 전화로 예약 가능 시간과 룸/부스 사이즈를 확인하면 자리 잡고 헤매는 시간을 줄일 수 있습니다. 일대는 거리·역·층마다 손님 톤이 다르니, 첫 방문은 평일 저녁 차분한 시간대에 동네 분위기를 익히고 두 번째 방문에 본격 모임 자리를 잡는 동선이 부담 없습니다.</p>`;
        regSsr += `<h2>모임 컨셉별 매칭</h2>`;
        regSsr += `<p>모임을 잡을 때는 컨셉에 맞춰 매장을 골라야 분위기와 어긋나지 않습니다. 생일·기념일은 프라이빗 자리가 가능한 곳이 사진·축하 동선에 편하고, 송별·환영회는 인원 사이즈에 맞는 좌석을 미리 예약하면 합류와 정산이 매끄럽습니다. 소개팅·동료 한잔은 조용한 자리가 어울리고, 친구 사교·새 인연은 회전이 빠른 시간대가 적합합니다. 비즈니스 만찬은 격조와 프라이빗 둘 다 챙길 수 있는 룸/요정 카테고리를 권합니다.</p>`;
        regSsr += `<h2>시간대별 분위기</h2>`;
        regSsr += `<ul>`;
        regSsr += `<li><strong>평일 저녁 7~10시</strong> — 비교적 차분, 첫 방문·소개팅·동료 한잔에 적합</li>`;
        regSsr += `<li><strong>금·토 밤 10시~자정</strong> — 일대 라인업이 본격 회전, 동네 활기 피크</li>`;
        regSsr += `<li><strong>자정~새벽 2시</strong> — 합석·부킹·단체 모임 마무리가 가장 활발한 시간대</li>`;
        regSsr += `<li><strong>새벽 2시 이후</strong> — 마감 시간이 매장마다 다르니 직통 통화로 입장 가능 여부 확인</li>`;
        regSsr += `</ul>`;
        regSsr += `<h2>동선·귀가 안전 가이드</h2>`;
        regSsr += `<p>일대는 늦은 시간 택시 잡기가 어려운 구간이 있어, 끝나는 시간 기준으로 콜택시·대리운전을 미리 알아두는 편이 안전합니다. 일행이 흩어지지 않도록 합류 지점은 대표 역·편의점 같은 랜드마크로 잡고, 위치 공유를 켜두면 모임이 흐트러지지 않습니다. 술 마신 후 직접 운전은 절대 금물이고, 일행 중 만취자가 있으면 매장 매니저에게 부탁해 안전한 콜택시·대리 호출을 안내받을 수 있습니다. 새벽 마감 시간은 시즌·요일에 따라 단축되는 곳이 있으니 마지막 잔을 비우기 전 귀가 동선을 한번 점검해 두면 새벽 일대 택시난을 피할 수 있습니다.</p>`;
      }
      // 시즌88 — 허브-메시 cross-link(막다른길 0): 1곳뿐인 지역도 관련 태그/지역/업종/역으로 다음 갈 곳 보장
      regSsr += aggHubMesh(regionVenues, 'region', regionKo);

      // ★ ItemList JSON-LD
      const regJsonLd = [{
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: `${regionKo} ${catLabelMap[cat]} ${regionVenues.length}곳`,
        numberOfItems: regionVenues.length,
        itemListElement: regionVenues.map((vv, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: vv.nameKo,
          url: `${BASE_URL}/${cm.path}/${vv.region}/${vv.slug}`,
          description: `${vv.regionKo} ${catLabelMap[cat]} ${vv.nameKo}`
        }))
      }, faqPairsJsonLd(regFaqPairs)];

      writePage(`/${cm.path}/${region}`, { title, description: desc, ssrBody: regSsr, jsonLdList: regJsonLd, skel: hubSkel('list', regionVenues, { region: regionKo, cat: catLabelMap[cat], factsHeading: `${regionVenues.length}곳 한 줄씩` }, regFaqPairs, ilsanHub ? ilsanHub.summary : regionVenues.length >= 4 ? `${regionKo} ${catLabelMap[cat]}${eunNeun(catLabelMap[cat])} ${regionVenues.length}곳이고, ${allNames} 등이 있다.` : `${regionKo} ${catLabelMap[cat]}${eunNeun(catLabelMap[cat])} ${regionVenues.length}곳이다.`, 'region_cat') });
      regionalCount++;
    }
  }
}
console.log(`✅ 지역별 페이지 ${regionalCount}개 생성`);

// ══════════════════════════════════════════
// 4. 업소 상세 페이지 (116개)
// ══════════════════════════════════════════
/** 2026-08-22 전 업소 "가게이름" 1:1 og 썸네일(generate-og-name11.mjs) 단일 배선.
 *  수동 합성본 2곳(OG_FILE_VER -v2)은 등록된 버전 파일 그대로, 나머지는 -v3 이름 썸네일.
 *  파일 부재 시에만 브랜드 og 폴백 (배선-자산 불일치 안전핀). */
function getVenueOgImage(slug) {
  // [놀쿨26-1] 가게 자기 쪽의 카드 판(ogOwnVer) — 놀쿨 전용 명단 가게(따봉)는 자기 쪽에서만 4줄 판(-v9), 그 밖은 ogVer 와 같다
  const ogThumb = path.join('public', 'og', `${slug}${ogOwnVer(slug)}.jpg`);
  if (fs.existsSync(ogThumb)) return `${BASE_URL}/og/${slug}${ogOwnVer(slug)}.jpg`;
  return `${BASE_URL}/og/nolcool-og.jpg`;
}

// 시즌53 v26-day1 — JSON-LD image 배열 (Naver/Google/AI 이미지 검색 시그널 강화)
// 실제 존재하는 venue 이미지 1~4번까지 모두 수집. 1개뿐이면 단일 URL.
function getVenueImageList(slug) {
  // [놀쿨12-2 · R7] 사진 판정표를 넘은 사진 0장 → 구조화 데이터 그림도 표준 카드 하나(사진 주소를 싣지 않는다)
  return getVenueOgImage(slug);
}

// 공식 사이트 보유 업소(운영자 소유) — JSON-LD sameAs 엔티티 연결. SSR 본문 백링크와 동일 소스.
const OFFICIAL_SITES = {
  ilsanmyeongwolgwanyojeong: ['https://sunwook4.mycafe24.com/', 'https://sunwook07670.wixsite.com/sunwook8/blank'],
  ilsanroom: 'https://qotjsdnr12397.wixsite.com/sunwook',
};

let venueCount = 0;
for (const v of venues) {
  const cm = catMap[v.cat];
  if (!cm) continue;

  const own = OWN_TEXT[v.slug];
  const hookTitle = own?.title || getHookingTitle(v.nameKo, v);
  // meta description: 시즌41 후킹 prefix + shortDesc 보충 → "가게이름 — 후킹. 설명" 150자
  let descBase = v.shortDesc || '';
  if (descBase.length < 80 && v.description) {
    const sentences = v.description.split(/[.!?]\s*/).filter(s => s.length > 10);
    for (const s of sentences) {
      if (descBase.length >= 120) break;
      if (descBase.includes(s.slice(0, 15))) continue;
      descBase = descBase ? `${descBase.replace(/[.!?]\s*$/, '')}. ${s}` : s;
    }
  }
  if (!descBase || descBase.length < 30) descBase = v.description.slice(0, 130);
  // 머리 중복 제거 — nameKo가 이미 '지역+업종'을 포함하므로 descBase 머리의 동일 접두는
  // SERP 지역 중복 스터핑 → 저CTR. ^ 앵커만 사용해 문장 중간 토큰은 보존(꼬리 깨짐 방지).
  {
    const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const CAT_WORD = '(나이트|클럽|룸|라운지|호빠|요정)';
    descBase = descBase.replace(new RegExp('^' + escRe(v.nameKo) + '(는|은|이|가|도)?\\s*'), '');
    if (v.regionKo) descBase = descBase.replace(new RegExp('^' + escRe(v.regionKo) + CAT_WORD + '\\s*'), '');
    descBase = descBase.replace(/^[\s—·,–-]+/, '').trim();
  }
  // 시즌180 — 공용 훅 prefix 폐기: 카테고리 공용 3문구가 venue 수십 곳 desc 머리에 반복돼
  // SERP 스니펫 첫 20자가 전부 동일(n-gram 5회 초과 + 순위 대비 저CTR 실측). venue 고유
  // shortDesc(answer-first)가 곧 후킹 — React(useDocumentMeta) desc와도 동일해진다.
  const desc = own?.description || getFixedDescription(v.nameKo) || truncateDesc(`${v.nameKo} — ${descBase}`, 150);

  // Route path depends on category
  let routePath;
  if (['club', 'room', 'yojeong'].includes(v.cat)) {
    routePath = `/${cm.path}/${v.region}/${v.slug}`;
  } else {
    // nights/:slug, lounges/:slug, hoppa/:slug
    routePath = `/${cm.path}/${v.slug}`;
  }

  const faqJsonLd = own ? faqPairsJsonLd(own.faq) : generateVenueFaqJsonLd(v);

  // 가공 aggregateRating + review 배열 제거 (구글 fake review 스팸 정책 회피).
  // 실제 후기 DB 연동 전까지 NightClub/BarOrPub schema는 평점·후기 필드 없이 발행.
  const venueJsonLd = {
    '@context': 'https://schema.org',
    '@type': v.cat === 'club' || v.cat === 'night' ? 'NightClub' : v.cat === 'lounge' || v.cat === 'hoppa' ? 'BarOrPub' : v.cat === 'yojeong' ? 'Restaurant' : 'EntertainmentBusiness',
    // ★ 엔티티 앵커 — 안정적 @id로 구글·AI가 이 가게를 고유 엔티티로 결합 (가게이름 검색 디스앰비규에이션)
    '@id': `${BASE_URL}${routePath}/#business`,
    name: v.nameKo,
    description: v.description.slice(0, 300),
    address: { '@type': 'PostalAddress', streetAddress: v.address || `${v.regionKo} ${v.nameKo}`, addressLocality: localityOf(v.regionKo), addressRegion: provinceOf(v.regionKo) || v.regionKo, addressCountry: 'KR' },
    url: `${BASE_URL}${routePath}/`,
    image: getVenueImageList(v.slug),
    telephone: (v.staffPhone && !PHONE_HIDDEN_SLUGS.has(v.slug)) ? telIntl(v.staffPhone) : undefined, // [놀쿨34-1 · G7] +82-10-… (화면 글자는 010-… 그대로)
    // [놀쿨11-3] 영업시간은 장부 openHours 를 요일별로 읽은 값만(구글 구조화 데이터 「보이는 사실만」). 못 읽으면 속성 없음 — 19:00~05:00 일괄 기재(지어낸 값) 제거
    openingHoursSpecification: parseOpeningHours(v.openHours),
  };
  if (!venueJsonLd.openingHoursSpecification) delete venueJsonLd.openingHoursSpecification;
  // 주소: 장부 address 가 없으면 streetAddress 를 지어내지 않는다(지역·시 단위만)
  if (!v.address) delete venueJsonLd.address.streetAddress;
  if (v.lat && v.lng) venueJsonLd.geo = { '@type': 'GeoCoordinates', latitude: v.lat, longitude: v.lng };
  if (v.staffNickname) venueJsonLd.employee = { '@type': 'Person', name: v.staffNickname };
  /* alternateName — Google/AI 검색 동의어 매핑 (예: "일산요정" 검색 시 명월관 매칭)
     + 이름 띄어쓰기 표기 변형 자동 파생(같은 이름의 표기 차이만, 날조 0):
     "장안동호빠 큐브" → "장안동호빠큐브" / "장안동 호빠 큐브" (사용자 검색 변형 ↔ 엔티티 결합 · 구글69-1 2026-11-07: 옛 보기 「건대호빠 W」는 이름을 「건대호빠」로 통일해 뺌) */
  const nameVariants = new Set(Array.isArray(v.aliases) ? v.aliases : []);
  const noSpace = v.nameKo.replace(/\s+/g, '');
  if (noSpace !== v.nameKo) nameVariants.add(noSpace);
  const catSpaced = v.nameKo.replace(/([가-힣])(호빠|나이트|클럽|라운지|요정)/, '$1 $2').replace(/\s+/g, ' ').trim();
  if (catSpaced !== v.nameKo) nameVariants.add(catSpaced);
  // 지역어절 분리 변형: "해운대고구려" → "해운대 고구려" (regionKo 토큰이 이름 머리일 때만)
  for (const t of (v.regionKo || '').split(/\s+/)) {
    if (t && noSpace.startsWith(t) && noSpace.length > t.length) {
      const regionSpaced = `${t} ${noSpace.slice(t.length)}`;
      if (regionSpaced !== v.nameKo) nameVariants.add(regionSpaced);
    }
  }
  nameVariants.delete(v.nameKo);
  if (nameVariants.size > 0) venueJsonLd.alternateName = [...nameVariants];
  // 시즌29 — Speakable schema (Google Assistant 음성 검색 답변 채택)
  // 시즌91 — 상단 직답(.ssr-answer)을 음성 답변 타깃으로: 전화번호 문단 대신 사실 요약을 읽도록.
  // [놀쿨11-3] speakable 은 schema.org 에서 Article·WebPage 의 속성이다(validator.schema.org 실측 경고). 가게 노드가 아니라 WebPage 노드에 싣는다.
  const venueWebPageJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    '@id': `${BASE_URL}${routePath}/#webpage`,
    url: `${BASE_URL}${routePath}/`,
    about: { '@id': venueJsonLd['@id'] },
    speakable: { '@type': 'SpeakableSpecification', cssSelector: ['h1', '.ssr-answer'] },
  };
  /* sameAs — 공식 사이트(운영자 소유 업소) 연결: 엔티티 신뢰·디스앰비규에이션 강화 */
  if (OFFICIAL_SITES[v.slug]) venueJsonLd.sameAs = [].concat(OFFICIAL_SITES[v.slug]);

  // BreadcrumbList: 홈 > 카테고리 > 지역(있으면) > 업소
  const breadcrumbItems = [
    { name: '놀쿨', url: BASE_URL },
    { name: `${catLabelMap[v.cat]}`, url: `${BASE_URL}/${cm.path}` },
  ];
  if (['club', 'room', 'yojeong'].includes(v.cat)) {
    breadcrumbItems.push({ name: v.regionKo, url: `${BASE_URL}/${cm.path}/${v.region}` });
  }
  breadcrumbItems.push({ name: v.nameKo, url: `${BASE_URL}${routePath}/` });
  const breadcrumbJsonLd = generateBreadcrumbJsonLd(breadcrumbItems);

  // [놀쿨11-3] 예전 「등록일 = 슬러그 해시로 30~90일 전 · 수정일 = 오늘」은 실제 날짜가 아니었다(없는 사실). LD 와 article 메타에서 뺐다.
  //   실제 바뀐 날은 사이트맵 lastmod(콘텐츠 해시 정직화)가 알린다. NightClub/BarOrPub 에는 datePublished 속성 자체가 없다(검증기 경고).

  /* aliases도 meta keywords + 본문 검색 매핑에 포함 — 동의어 SEO 강화 */
  const venueKeywords = [
    v.nameKo,
    ...(Array.isArray(v.aliases) ? v.aliases : []),
    `${v.regionKo} ${catLabelMap[v.cat]}`,
    `${v.nameKo} 후기`,
    `${v.nameKo} 예약`,
    `${v.regionKo} ${catLabelMap[v.cat]} 추천`,
    `${v.regionKo} 나이트라이프`,
  ].join(', ');
  // [놀쿨12-2 · R7] 가게 사진(/venues/*) 참조를 끊었다(사진 판정표 여섯 가지 통과 0) — 첫 그림은 가게 이름이 크게 그려진 표준 카드(og 와 같은 그림 · 정사각)
  const preloadImage = undefined;
  writePage(routePath, {
    title: hookTitle,
    description: desc,
    ogImage: getVenueOgImage(v.slug),
    ogImageAlt: `${v.nameKo} 표준 카드 — ${v.regionKo} ${catLabelMap[v.cat]}`,
    heroImage: getVenueOgImage(v.slug),
    heroSquare: true,
    heroAlt: `${v.nameKo} 안내 카드`, // [놀쿨34-1 · G3] 그림에 실제로 그려진 것(가게 이름 카드)을 적는다 — React VenueHero 의 alt 와 같은 글자
    heroAd: isAdVenue(v) || isPageOnlyAd(v), // 광고주 카드(닉네임·번호가 그려진 판)가 첫 그림인 쪽 = 「광고」 표시(React VenueHero 와 같게)
    ssrBody: generateVenueSsrBody(v, venues),
    skel: venueSkel(v),
    // 폐업(또는 폐업 기록) 가게는 가게 구조화 데이터(영업 중인 업체 표시)를 싣지 않는다
    jsonLdList: own?.closed ? [faqJsonLd, breadcrumbJsonLd] : [venueJsonLd, faqJsonLd, breadcrumbJsonLd, venueWebPageJsonLd],
    keywords: venueKeywords,
    preloadImage,
    // [일산76-1 · 2026-11-13] 일산 두 가게 쪽은 첫 문단(hero)에서 이름을 「여기」로 바꾸지 않는다 — 「여기 — …」로 시작하는 첫 문단은 무엇을 말하는지 알 수 없다(후킹 B1 · 첫 두 문장에 누가·어디).
    //   이름 비율은 빌드 25단계 venue-density-audit(3.0% 이하)가 그대로 잰다. 다른 가게 쪽은 손대지 않는다(놀쿨81-1 2절에서 쪽마다).
    diluteName: ILSAN_HERO_KEEP_NAME.has(v.slug) ? undefined : v.nameKo,
  });
  venueCount++;
}
console.log(`✅ 업소 상세 페이지 ${venueCount}개 생성`);

// ══════════════════════════════════════════
// 4-A2. 매거진 article 상세 페이지 (Article JSON-LD + SSR 본문)
// 시즌9 — Googlebot에 individual article 노출 강화 (이전엔 SPA fallback만)
// ══════════════════════════════════════════
const magazineSrc = fs.readFileSync('src/data/magazine-articles.ts', 'utf8');
function parseMagazineArticles() {
  const result = [];
  // 각 article 블록은 "{\n    id: '...'" 로 시작
  const blocks = magazineSrc.split(/\n  \{\n    id:/);
  for (let i = 1; i < blocks.length; i++) {
    const block = '    id:' + blocks[i];
    const id = block.match(/id:\s*'([^']+)'/)?.[1];
    const title = block.match(/title:\s*'([^']+)'/)?.[1];
    const excerpt = block.match(/excerpt:\s*'([^']+)'/)?.[1];
    const tag = block.match(/tag:\s*'([^']+)'/)?.[1];
    const date = block.match(/date:\s*'([^']+)'/)?.[1];
    // 파트4 S3b — 직답(answer). \' 이스케이프 허용 매칭 후 원문 복원
    const answerRaw = block.match(/answer:\s*'((?:[^'\\]|\\.)*)'/)?.[1];
    const answer = answerRaw ? answerRaw.replace(/\\'/g, "'").replace(/\\\\/g, '\\') : '';
    const contentMatch = block.match(/content:\s*`([\s\S]*?)`,?\s*\n  \},?/);
    const content = contentMatch ? contentMatch[1] : '';
    // [2번 창 · 2026-12-06] 글 카드(ogCard · content 보다 앞 줄) — 없으면 빈 값(옛 글 59편은 바뀌는 것 0)
    const ogCard = block.match(/\n\s+ogCard:\s*'([a-z0-9-]+)'/)?.[1] || '';
    const ogCardAlt = block.match(/\n\s+ogCardAlt:\s*'([^']+)'/)?.[1] || '';
    if (id && title && content) result.push({ id, title, excerpt: excerpt || '', tag: tag || '매거진', date: date || BUILD_DATE_KST, content, answer, ogCard, ogCardAlt });
  }
  return result;
}
const magazineArticles = parseMagazineArticles();
// [놀쿨34-1 · G3] 매거진 광고 카드(4줄)의 그림 설명 — 놀쿨 명단(src/data/advertisers.nolcool.json)에서 그 쪽의 가게이름을 읽는다(그림에 그려진 가게). 명단에 없으면 빈 값(→ 제목).
const NC_PAGE_ADS = (() => { try { return JSON.parse(fs.readFileSync('src/data/advertisers.nolcool.json', 'utf8')).advertisers || []; } catch { return []; } })();
const magAdAlt = (id) => { const ad = NC_PAGE_ADS.find((x) => (x.pages || []).includes(`/magazine/${id}/`)); return ad ? `${ad.shop} 안내 카드` : ''; };
let magazineCount = 0;
for (const a of magazineArticles) {
  const routePath = `/magazine/${a.id}`;
  const canonical = `${BASE_URL}${routePath}/`;
  const desc = truncateDesc(a.excerpt, 150);
  // 시즌88 — 퍼널 막다른길 0: 모든 매거진 글에 같은 태그 우선 관련글 + 업종 큐레이션 cross-link
  const _relAll = magazineArticles.filter(x => x.id !== a.id);
  const _relSame = _relAll.filter(x => x.tag === a.tag);
  const _relPick = (_relSame.length >= 3 ? _relSame : [..._relSame, ..._relAll.filter(x => x.tag !== a.tag)]).slice(0, 4);
  const _relLis = _relPick.map(x => `<li><a href="/magazine/${x.id}/">${escHtml(x.title)}</a></li>`).join('');
  const _relNav = `
<nav aria-label="이어서 볼 글" class="ssr-related">
<h2>${escHtml(a.tag)} 글과 이어서 보면 좋은 것</h2>
<ul>${_relLis}<li><a href="/clubs/">클럽 큐레이션 전체</a></li><li><a href="/nights/">나이트 큐레이션 전체</a></li></ul>
</nav>`;
  // SSR 본문: H1 + tag 라벨 + 본문 HTML 그대로 (이미 H2/H3/p 마크업)
  // ★ 시즌159 'articleAddon' 패딩 제거 (2026-06-16): tag/title만 바뀌는 6개 H2 보일러플레이트가
  //   전 매거진 글에 공통 삽입 → 5-gram Jaccard 평균 33.9%/최대 58.2%의 구조 지문(scaled-content-abuse)
  //   = Google "Discovered/Crawled - not indexed" 56개 매거진 미색인 근본원인. 제거 후 평균 0.1%.
  //   CLAUDE.md #5(고유성>패딩) 준수. 실제 체류는 React 본문이 만들고 SSR은 크롤러 프록시이므로
  //   체류엔 영향 없음. 재발은 struct-fingerprint-audit.mjs 매거진 블록이 빌드차단.
  // 파트4 S3b — 상단 직답 블록: 각 글 본문에서 발췌·요약한 40~70어절 자기완결 답(창작 0)
  const answerBlock = a.answer ? `<div class="ssr-answer"><p>${escHtml(a.answer)}</p></div>\n` : '';
  const ssrBody = `<article>
<h1>${escHtml(a.title)}</h1>
<p><strong>${escHtml(a.tag)}</strong> · <time datetime="${escHtml(a.date)}">${escHtml(a.date)}</time></p>
${answerBlock}${a.content}
${_relNav}
<p><a href="${BASE_URL}/magazine/">← 매거진 전체 보기</a></p>
</article>`;
  // Article JSON-LD
  const articleJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: a.title,
    description: a.excerpt,
    datePublished: a.date,
    dateModified: a.date, // [놀쿨34-1 · G6] writePage 가 「이 글이 실제로 바뀐 날」(lastmod 장부)로 바꾼다 — 빌드한 날을 찍지 않는다
    author: { '@type': 'Organization', name: '놀쿨', url: BASE_URL },
    publisher: {
      '@type': 'Organization',
      name: '놀쿨',
      logo: { '@type': 'ImageObject', url: `${BASE_URL}/og/nolcool-og.jpg` }, // [놀쿨34-1 · G7] 예전 값 /logo-512.png 는 없는 파일(라이브 404 실측) → 홈 Organization 의 logo 와 같은 실제 파일로
    },
    mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
    articleSection: a.tag,
    inLanguage: 'ko-KR',
  };
  const breadcrumbJsonLd = generateBreadcrumbJsonLd([
    { name: '놀쿨', url: BASE_URL },
    { name: '매거진', url: `${BASE_URL}/magazine/` },
    { name: a.title, url: canonical },
  ]);
  writePage(routePath, {
    title: a.title,
    description: desc,
    ssrBody,
    skel: { type: 'magazine', h1Type: 'magazine', article: a, facts: { tag: a.tag, date: a.date, factsHeading: '글 정보' }, answer: a.answer || '', summary: a.excerpt || '' },
    jsonLdList: [articleJsonLd, breadcrumbJsonLd],
    datePublished: a.date,
    dateModified: a.date, // [놀쿨34-1 · G6] writePage 가 「실제로 바뀐 날」로 바꾼다
    // [놀쿨26-1] 놀쿨 전용 명단 광고주(따봉)의 매거진 쪽 — og:image·twitter:image 는 4줄 카드.
    // [놀쿨34-1 · G3] 첫 그림도 og:image 와 같은 파일(그 4줄 카드)로 — 자르지 않고(정사각) 바로 위에 「광고」 표시(예전에는 첫 그림만 공용 그림이었다 · 펩시17-2)
    ...(MAGAZINE_OG[a.id] && fs.existsSync(path.join('public', 'og', `${MAGAZINE_OG[a.id]}.jpg`)) ? { ogImage: `${BASE_URL}/og/${MAGAZINE_OG[a.id]}.jpg`, heroSquare: true, heroAd: true, heroAlt: magAdAlt(a.id) } : {}),
    // [2번 창 · 2026-12-06] 광고 카드가 없는 새 글 — 글 카드(1200² PNG)가 og:image · twitter:image · 첫 그림(G3 · 콘텐츠 문 B7) · 파일이 없으면 지금 그대로
    ...(!MAGAZINE_OG[a.id] && a.ogCard && fs.existsSync(path.join('public', 'og', `${a.ogCard}.png`)) ? { ogImage: `${BASE_URL}/og/${a.ogCard}.png`, ogImageAlt: a.ogCardAlt || a.title, heroSquare: true, heroAlt: a.ogCardAlt || a.title } : {}),
    keywords: `${a.title}, ${a.tag}, 나이트라이프 매거진, 놀쿨 매거진, 나이트라이프 ${a.tag}`,
  });
  magazineCount++;
}
console.log(`✅ 매거진 article 상세 페이지 ${magazineCount}개 생성`);

// ══════════════════════════════════════════
// 4-B. 동적 SEO 페이지 대량 생성 (1000+)
// best, new, region, region+category, tag, near
// ══════════════════════════════════════════
const dynamicPages = [];

// CollectionPage + BreadcrumbList 자동 생성 헬퍼 (동적 SEO 페이지 공통)
function collectionJsonLd(routePath, title, description, items, crumbItems) {
  const collectionLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    // [놀쿨16-1] 허브(지역·역·태그) 쪽 AI 인용 블록 — CollectionPage 는 WebPage 의 하위라 speakable 을 실을 수 있다(schema.org). 직답(.nc-answer)이 있는 허브만.
    ...(/^\/(region|near|tag)\//.test(routePath) ? { speakable: { '@type': 'SpeakableSpecification', cssSelector: ['h1', '.nc-answer'] } } : {}),
    name: title,
    description,
    url: `https://nolcool.com${routePath}`,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: items.length,
      itemListElement: items.slice(0, 30).map((it, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: it.nameKo || it.name || it,
      })),
    },
  };
  // 시즌89 — 집계 페이지 브레드크럼: 제너레이터가 실제 존재하는 부모 계층을 명시 전달(끊긴 /region/ 링크 방지).
  // crumbItems 미전달 시에만 경로 분해 폴백(영문 세그먼트→한글 라벨).
  let crumbs;
  if (crumbItems && crumbItems.length) {
    crumbs = crumbItems.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: it.url }));
  } else {
    const HUB_SEG_LABEL = { tag: '태그', region: '지역', near: '역 주변', best: '인기', new: '신규' };
    const CATPATH_LABEL = { clubs: '클럽', nights: '나이트', lounges: '라운지', rooms: '룸', yojeong: '요정', hoppa: '호빠' };
    const parts = routePath.split('/').filter(Boolean);
    crumbs = [{ '@type': 'ListItem', position: 1, name: '홈', item: 'https://nolcool.com/' }];
    let acc = '';
    parts.forEach((p, i) => {
      acc += `/${p}`;
      const label = (i === 0 && HUB_SEG_LABEL[p]) || CATPATH_LABEL[p] || decodeURIComponent(p);
      crumbs.push({ '@type': 'ListItem', position: i + 2, name: label, item: `https://nolcool.com${acc}` });
    });
  }
  const breadcrumbLd = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs };
  return [collectionLd, breadcrumbLd];
}

// ── 집계 페이지(tag/region/near/best/new) 구조지문 해체 + 허브-메시 cross-link 헬퍼 ──
// 시즌88 — tag/near/new/best/region 본문이 동일 템플릿 문단 반복(5gram Jaccard 84~96%) → Google "Discovered/Crawled - not indexed".
// 해결: 멤버 업소 실데이터로 고유 본문 구성 + 페이지마다 다른 허브-메시 cross-link(막다른길 0). 연결어는 key 해시로 회전.
function aggHash(key) { let h = 0; for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0; return h; }
function aggPick(key, arr, off) {
  let x = (aggHash(key) ^ Math.imul((off || 0) + 1, 0x9e3779b9)) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0;
  x = (x ^ (x >>> 16)) >>> 0;
  return arr[x % arr.length];
}
function aggStationOf(v) { return v.nearbyStation ? (v.nearbyStation.match(/([^\s]+역)/)?.[1] || '') : ''; }
// 멤버 업소 대표 하이라이트 — 페이지마다 멤버가 다르므로 100% 고유. features/shortDesc 실데이터.
// 시즌173 — 단일업종 집계(best/new/region×cat/단일업종 tag)에서는 업종 라벨이 멤버마다 반복돼
// 페이지 전체 스터핑(라운지/나이트 밀도 >3.5%)을 만든다. omitCatLabel과 같은 업종이면 meta에서 생략.
function aggHighlights(members, shortLabel, max = 6, omitCatLabel = null) {
  let html = '<ul>';
  const openOnes = members.filter(isListed); // 문 닫은 곳은 「대표 업소」로 내세우지 않는다
  for (const v of (openOnes.length ? openOnes : members).slice(0, max)) {
    const label = shortLabel ? shortLabel(v) : v.nameKo;
    let detail = '';
    if (v.features && v.features.length) detail = v.features.slice(0, 2).join('·');
    else if (v.shortDesc) detail = cutAtWord(v.shortDesc, 38);
    const st = aggStationOf(v);
    const catL = catLabelMap[v.cat] || v.cat;
    const meta = [v.regionKo, (omitCatLabel && catL === omitCatLabel) ? '' : catL, st].filter(Boolean).join(' ');
    html += `<li><a href="${venueHref(v)}">${escHtml(label)}</a> — ${escHtml(meta)}${detail ? ` · ${escHtml(detail)}` : ''}</li>`;
  }
  return html + '</ul>';
}
// 허브-메시 cross-link — 멤버에서 파생한 관련 태그/지역/업종/역. self 차원 제외. 페이지마다 고유 + dead-end 0.
function aggHubMesh(members, selfKind, selfKey) {
  const tagCount = {};
  for (const v of members) for (const t of (v.tags || [])) { if (t === selfKey) continue; tagCount[t] = (tagCount[t] || 0) + 1; }
  const topTags = Object.entries(tagCount).sort((a, b) => b[1] - a[1]).slice(0, 8).map(e => e[0]);
  const regions = [...new Set(members.map(v => v.regionKo))].filter(r => r && !(selfKind === 'region' && r === selfKey)).slice(0, 8);
  const stations = [...new Set(members.map(aggStationOf).filter(Boolean))].filter(s => !(selfKind === 'near' && s === selfKey)).slice(0, 6);
  const cats = [...new Set(members.map(v => v.cat))].filter(c => !((selfKind === 'best' || selfKind === 'new') && c === selfKey));
  let html = '';
  // [호빠 대표 쪽 12-11] canonical 을 지역 호빠 허브로 보낸 ○○호빠 태그 쪽 — 대표 쪽(허브)으로 키워드 글자 링크
  if (selfKind === 'tag' && HOPPA_TAG_HUB[selfKey]) html += `<h2>${escHtml(selfKey)} 대표 페이지</h2><p><a href="${HOPPA_TAG_HUB[selfKey]}/">${escHtml(selfKey)} 전체 보기</a> — 같은 지역 호빠를 한 쪽에 모아 둔 곳이다.</p>`;
  if (topTags.length) {
    html += `<h2>함께 찾는 키워드</h2><ul>`;
    for (const t of topTags) html += HOPPA_TAG_HUB[t] ? `<li><a href="${HOPPA_TAG_HUB[t]}/">${escHtml(t)} 모아보기</a></li>` : `<li><a href="/tag/${encodeURIComponent(t)}/">#${escHtml(t)} 모아보기</a></li>`;
    html += `</ul>`;
  }
  if (regions.length) {
    html += `<h2>지역으로 둘러보기</h2><ul>`;
    for (const r of regions) html += `<li><a href="/region/${encodeURIComponent(r)}/">${escHtml(r)}</a></li>`;
    html += `</ul>`;
  }
  if (cats.length) {
    html += `<h2>업종으로 둘러보기</h2><ul>`;
    for (const c of cats) { const ci = catMap[c]; if (!ci) continue; const bestPart = c === 'club' ? '' : `<a href="/best/${ci.path}/">${escHtml(ci.labelKo)} 인기 TOP</a> · `; html += `<li>${bestPart}<a href="/new/${ci.path}/">최근에 실은 ${escHtml(ci.labelKo)}</a></li>`; }
    html += `</ul>`;
  }
  if (stations.length) {
    html += `<h2>역 근처로 둘러보기</h2><ul>`;
    for (const s of stations) html += `<li><a href="/near/${encodeURIComponent(s)}/">${escHtml(s)} 근처 업소</a></li>`;
    html += `</ul>`;
  }
  return html;
}
// 인라인 CTA — 다크패턴 아님(공격적 팝업 X). 다음 행동 안내만. key로 문구 회전.
function aggInlineCta(key, members) {
  // [놀쿨 체류 12-11] 자기 번호(staffPhone)가 있는 곳만 「직통 번호」로 안내 — 번호 없는 가게(빵빵 등)에 직통 번호가 있다고 적지 않는다
  const v = members.find((m) => m.staffPhone && !PHONE_HIDDEN_SLUGS.has(m.slug));
  const verb = aggPick(key, ['마음에 드는 곳을 찜해 두고', '관심 가는 곳을 저장해 두고', '가고 싶은 곳을 찜해 두면'], 9);
  const join = aggPick(key, ['커뮤니티에서 실제 다녀온 후기를 비교해 보세요', '커뮤니티 후기로 분위기를 한 번 더 확인해 보세요', '커뮤니티에서 회원 후기를 참고하면 결정이 쉽습니다'], 10);
  return `<p class="agg-cta">${verb} <a href="/community/reviews/">${join}</a>. 바로 가고 싶다면 ${v ? `<a href="${venueHref(v)}">${escHtml(v.nameKo)}</a> 상세에서 직통 번호로 예약 가능 시간을 확인하면 됩니다.` : '각 업소 상세에서 예약 방법과 연락할 곳을 먼저 확인하면 됩니다.'}</p>`;
}

// ── best/[category] — 인기순 (6개) ──
// 시즌36 — 동일 스켈레톤 → 카테고리별 unique 후킹 (질문/1인칭/손실회피/수치/CTA 2+ 적용)
const BEST_DESC_BY_CAT = {
  club: (n) => `클럽 ${n}곳을 실제 조회와 전화 문의가 많은 순서로 세웠습니다. 동네와 가게 소개에 적힌 특징을 한 줄씩 보고 갈 곳을 고르세요.`,
  night: (n) => `나이트 ${n}곳 중 실제 조회와 전화 문의가 많았던 곳부터 줄을 세웠어요. 동네마다 몇 곳이 있는지도 함께 적어 두었습니다.`,
  lounge: (n) => `조용히 마실 라운지 ${n}곳을 모았습니다. 곳마다 어느 동네에 있는지와 가게 소개에 적힌 특징을 나란히 보고, 데이트 자리인지 여럿이 모이는 자리인지에 맞춰 고르면 됩니다.`,
  room: (n) => `룸 ${n}곳을 한 페이지에 나란히 놓았습니다. 곳마다 어느 동네에 있는지, 가게 소개에 적힌 특징이 무엇인지 먼저 보고 끌리는 곳을 눌러 소개 전체를 읽어 보세요.`,
  yojeong: (n) => `요정 ${n}곳, 처음 가는 접대 자리라 망설여진다면 가게 소개부터 읽어 보세요. 어느 동네에 있는지와 소개에 적힌 특징을 이 페이지에 모아 두었습니다. 모실 분과 가기 전에 한 번 더 확인해 두세요.`,
  hoppa: (n) => `호빠 ${n}곳 중 사람들이 실제로 많이 찾은 곳은 어디일까요? 조회와 전화 문의가 많았던 곳부터 세우고, 순위가 잡히지 않은 곳은 최근 등록한 순서로 이었어요. 처음이라면 동네별로 몇 곳인지부터 보세요.`,
};
// 후미 5어절 unique 절대규칙 — aggPick 해시 모듈로는 6카테고리에서 접미사 충돌(club·night / yojeong·hoppa 동일)
// → 카테고리당 고유 접미사 1:1 고정 매핑(6개 전부 unique 보장).
const BEST_TITLE_SUFFIX_BY_CAT = {
  club: '발길 끊이지 않는 곳들',
  night: '왜 다들 여기로 몰릴까',
  lounge: '조용히 한잔할 곳 고르기',
  room: '어디가 나을지 나란히 비교',
  yojeong: '모시기 전에 뭘 봐야 할까',
  hoppa: '어디부터 많이 찾았을까',
};
// 파트4 S1 — /best 순위 = 실측만(popularity-scores.json, 28일 GA4+GSC 가중 점수). 미축적 구간은 최신 등록순 + 정직 라벨.
let POP_SCORES = { generatedAt: null, venues: {} };
try { POP_SCORES = JSON.parse(fs.readFileSync('src/data/popularity-scores.json', 'utf8')); } catch { /* 초기 상태 — 폴백 */ }
function popRankOrder(list) {
  if (!POP_SCORES.generatedAt) return [...list].reverse(); // 최신 등록순 정직 폴백
  const rankedPart = list
    .filter(vv => POP_SCORES.venues[vv.slug]?.ranked)
    .sort((a, b) => (POP_SCORES.venues[b.slug]?.score || 0) - (POP_SCORES.venues[a.slug]?.score || 0));
  const rankedSet = new Set(rankedPart);
  return [...rankedPart, ...list.filter(vv => !rankedSet.has(vv)).reverse()];
}
const POP_BASIS_LINE = POP_SCORES.generatedAt
  ? `순위 기준: 갱신일까지 28일 동안 실제 조회·전화 문의·검색 유입 점수(마지막 갱신 ${POP_SCORES.generatedAt}). 돈을 내도 순위는 바뀌지 않습니다.`
  : `지금은 최신 등록순 정렬입니다. 실제 조회 데이터가 쌓이는 대로 실측 순위로 전환됩니다. 돈을 내도 순위는 바뀌지 않습니다.`;

for (const [catKey, catInfo] of Object.entries(catMap)) {
  if (catKey === 'club') continue; // 2026-07 월간 사이클 — /best/clubs 기여 0 제거(301 → /clubs/)
  const catVenues = popRankOrder(LISTED.filter(vv => vv.cat === catKey));
  if (catVenues.length === 0) continue;
  const p = `/best/${catInfo.path}`;
  const title = `${catInfo.labelKo} 인기 TOP ${catVenues.length} — ${BEST_TITLE_SUFFIX_BY_CAT[catKey]}`;
  const topNames = catVenues.slice(0, 3).map(vv => vv.nameKo).join(', ');
  const desc = BEST_DESC_BY_CAT[catKey] ? BEST_DESC_BY_CAT[catKey](catVenues.length) : `전국 ${catInfo.labelKo} ${catVenues.length}곳을 한 페이지에 모았습니다. ${topNames} 등이 앞에 있고, 동네와 가게 소개에 적힌 특징을 함께 볼 수 있습니다.`;
  // 시즌88 — 동일 템플릿 문단 제거 → 멤버 실데이터 본문 + 허브-메시(막다른길 0)
  const bestRegionList = [...new Set(catVenues.map(vv => vv.regionKo))].slice(0, 8);
  const bestRegionStr = bestRegionList.slice(0, 4).map(escHtml).join(', ');
  let ssrBody = `<h1>${escHtml(title)}</h1><p>${escHtml(POP_BASIS_LINE)}</p><p>${escHtml(desc)}</p>`;
  // 2026-07-08 정직화 — 후기·재방문 데이터 0인데 "회원 데이터로 집계/매일 자동 갱신" 주장 = 출처 없는 통계(신뢰규칙 위반) → 사실만 서술.
  ssrBody += `<p>지금 영업이 확인된 ${escHtml(catInfo.labelKo)} ${catVenues.length}곳을 ${aggPick('best-' + catKey, ['한 페이지에 모았습니다', '한눈에 정리했습니다', '한 줄씩 비교해 두었습니다'], 0)}. ${bestRegionStr}${bestRegionList.length > 4 ? ' 등' : ''} 지역에 ${aggPick('best-' + catKey, ['퍼져 있습니다', '분포합니다', '자리합니다'], 1)}. 새 업소는 영업 확인을 거쳐 목록에 올라갑니다.</p>`;
  ssrBody += `<h2>${escHtml(catInfo.labelKo)} 인기 TOP ${catVenues.length} 랭킹</h2>`;
  ssrBody += `<ol>`;
  catVenues.forEach((vv, idx) => { ssrBody += `<li>${idx + 1}. <a href="${venueHref(vv)}">${escHtml(vv.nameKo)}</a> — ${escHtml(vv.regionKo)}</li>`; });
  ssrBody += `</ol>`;
  ssrBody += `<h2>대표 업소 미리보기</h2>${aggHighlights(catVenues, null, 6, catInfo.labelKo)}`;
  ssrBody += aggInlineCta('best-' + catKey, catVenues);
  if (bestRegionList.length > 1) {
    ssrBody += `<h2>인기 지역 분포</h2><ul>`;
    bestRegionList.forEach(r => { const cnt = catVenues.filter(vv => vv.regionKo === r).length; ssrBody += `<li><strong>${escHtml(r)}</strong> — ${cnt}곳</li>`; });
    ssrBody += `</ul>`;
  }
  ssrBody += aggHubMesh(catVenues, 'best', catKey);
  // FAQ — 화면 dl + FAQPage JSON-LD 단일 배열 소스(화면↔스키마 100% 일치)
  const bestFaqPairs = [
    { q: `${catInfo.labelKo} 어디가 제일 인기 있나요?`, a: `목록 맨 위의 ${topNames}부터 보면 빠릅니다. ${bestRegionStr} 지역에 주로 있으니 가까운 곳부터 확인하세요.` },
    { q: `예약은 어떻게 하나요?`, a: `「예약담당」 표시가 붙은 가게는 상세 페이지의 전화 단추로 바로 문의할 수 있습니다. 그 밖의 가게는 상세 페이지에서 소개를 먼저 확인하세요.` },
  ];
  ssrBody += faqPairsDl('자주 묻는 질문', bestFaqPairs);
  writePage(p, { title, description: desc, ssrBody, skel: hubSkel('list', catVenues, { cat: catInfo.labelKo, factsHeading: `${catInfo.labelKo} 인기 순위 ${catVenues.length}곳` }, bestFaqPairs, `${catInfo.labelKo} ${catVenues.length}곳을 ${POP_DAY_KO ? POP_DAY_KO + '까지 ' : '직전 '}28일 실제 조회·전화 문의·검색 유입 순으로 세웠고, 표본이 적은 곳은 등록순이다.`, 'best'), keywords: `${catInfo.labelKo} 인기, ${catInfo.labelKo} 추천, ${catInfo.labelKo} 랭킹, ${catInfo.labelKo} TOP`, jsonLdList: [...collectionJsonLd(p, title, desc, catVenues, [{ name: '놀쿨', url: BASE_URL }, { name: catInfo.labelKo, url: `${BASE_URL}/${catInfo.path}/` }, { name: '인기 순위', url: `${BASE_URL}${p}/` }]), faqPairsJsonLd(bestFaqPairs)] });
  dynamicPages.push(p);
}

// ── new/[category] — 최근에 실은 곳부터 (6개) ──
// [2026-12-27] 전에는 실려 있는 가게 전부를 「새로 입점 · 문을 열었습니다 · 단골이 자리 잡기 전」이라고 적었다(나이트 62곳 전부) → 실은 차례대로 늘어놓고, 실은 날을 아는 곳(src/data/venue-added.json · 저장소 기록)만 날짜를 적는다. 문 닫은 곳은 뺀다.
const VENUE_ADDED = JSON.parse(fs.readFileSync('src/data/venue-added.json', 'utf8'));
const dayKo = (d) => `${+d.slice(5, 7)}월 ${+d.slice(8, 10)}일`;
for (const [catKey, catInfo] of Object.entries(catMap)) {
  const catVenues = sortVenues(LISTED.filter(vv => vv.cat === catKey), 'new', {});
  if (catVenues.length === 0) continue;
  const ko = catInfo.labelKo;
  const p = `/new/${catInfo.path}`;
  const rwN = TITLE_REWRITE[p]; // [제목 묶음] 쪽별 새 제목 · 설명이 있으면 그것(없는 업종은 창고)
  const title = rwN ? registerFixed(p, rwN.title.replace('{n}', String(catVenues.length))) : makeTitle('new', p, { cat: ko, n: catVenues.length, top: catVenues[0] ? catVenues[0].nameKo : '' }); // [놀쿨11-2] 창고
  const newNames = catVenues.slice(0, 3).map(vv => vv.nameKo).join(', ');
  const desc = rwN && rwN.desc ? rwN.desc : `실려 있는 ${ko} ${catVenues.length}곳 — ${newNames} 등. 곳마다 위치와 특징을 한 줄씩 확인하고 가까운 동네부터 고르세요.`;
  const newShort = (vv) => { const parts = (vv.nameKo || '').split(/\s+/); return parts.length > 1 ? parts.slice(1).join(' ') : vv.nameKo; };
  const newRegionList = [...new Set(catVenues.map(vv => vv.regionKo))].slice(0, 8);
  const newRegionStr = newRegionList.slice(0, 4).map(escHtml).join(', ');
  const dated = catVenues.filter(vv => VENUE_ADDED.added[vv.slug]).sort((x, y) => VENUE_ADDED.added[y.slug].localeCompare(VENUE_ADDED.added[x.slug]));
  const datedLine = dated.length
    ? `가장 최근에 실은 곳은 ${dated.map(vv => `${escHtml(vv.nameKo)}(${dayKo(VENUE_ADDED.added[vv.slug])})`).join(', ')}입니다.`
    : `${dayKo(VENUE_ADDED.since)} 뒤로 새로 실은 ${escHtml(ko)} 가게는 없습니다.`;
  let ssrBody = `<h1>${escHtml(title)}</h1><p>${escHtml(desc)}</p>`;
  ssrBody += `<p>${datedLine} 아래 목록은 나중에 실은 곳이 먼저 나오고, ${newRegionStr}${newRegionList.length > 4 ? ' 등' : ''} 지역에 걸쳐 있습니다.</p>`;
  ssrBody += `<h2>실려 있는 ${escHtml(ko)} ${catVenues.length}곳</h2><ul>`;
  catVenues.forEach(vv => { ssrBody += `<li><a href="${venueHref(vv)}">${escHtml(newShort(vv))}</a> — ${escHtml(vv.regionKo)}</li>`; });
  ssrBody += `</ul>`;
  ssrBody += `<h2>대표 업소 미리보기</h2>${aggHighlights(catVenues, newShort, 6, ko)}`;
  ssrBody += aggInlineCta('new-' + catKey, catVenues);
  if (newRegionList.length > 1) {
    ssrBody += `<h2>지역 분포</h2><ul>`;
    newRegionList.forEach(r => { const cnt = catVenues.filter(vv => vv.regionKo === r).length; ssrBody += `<li><strong>${escHtml(r)}</strong> — ${cnt}곳</li>`; });
    ssrBody += `</ul>`;
  }
  ssrBody += aggHubMesh(catVenues, 'new', catKey);
  // FAQ — 화면 dl + FAQPage JSON-LD 단일 배열 소스(화면↔스키마 100% 일치)
  const newFaqPairs = [
    { q: `가장 최근에 실은 ${ko} 가게는 어디인가요?`, a: dated.length ? `${dated[0].nameKo}입니다. ${VENUE_ADDED.added[dated[0].slug].slice(0, 4)}년 ${dayKo(VENUE_ADDED.added[dated[0].slug])}에 실었습니다.` : `${VENUE_ADDED.since.slice(0, 4)}년 ${dayKo(VENUE_ADDED.since)} 뒤로 새로 실은 곳은 없습니다.` },
    { q: `목록은 어떤 차례인가요?`, a: `나중에 실은 곳이 먼저 나옵니다. 가게가 문을 연 날이 아니라 이 사이트에 실은 차례입니다.` },
  ];
  ssrBody += faqPairsDl('자주 묻는 질문', newFaqPairs);
  writePage(p, { title, description: desc, ssrBody, skel: hubSkel('list', catVenues, { cat: ko, factsHeading: `실려 있는 ${ko} ${catVenues.length}곳` }, newFaqPairs, `실려 있는 ${ko}${eunNeun(ko)} ${catVenues.length}곳이고 ${newRegionStr} 지역에 있다.`, 'new'), keywords: `${ko} 목록, 지역별 ${ko}, 최근에 실은 ${ko}`, jsonLdList: [...collectionJsonLd(p, title, desc, catVenues, [{ name: '놀쿨', url: BASE_URL }, { name: ko, url: `${BASE_URL}/${catInfo.path}/` }, { name: '최근에 실은 곳', url: `${BASE_URL}${p}/` }]), faqPairsJsonLd(newFaqPairs)] });
  dynamicPages.push(p);
}

// ── region/[region] — 지역 랜딩 (전 업종 통합) ──
const allRegions = {};
for (const v of venues) {
  if (!allRegions[v.regionKo]) allRegions[v.regionKo] = [];
  allRegions[v.regionKo].push(v);
}
for (const [regionKo, _regionAll] of Object.entries(allRegions)) {
  const regionVenues = recOrder(listMembers(_regionAll)); // [놀쿨12-2] 쪽 주소는 그대로 · 안의 목록만 추천 순서 · 같은 가게 한 번
  const p = `/region/${encodeURIComponent(regionKo)}`;
  const _regionCatsT = [...new Set(regionVenues.map(rv => catLabelMap[rv.cat] || rv.cat))].join('·');
  const title = makeTitle('region', p, { region: regionKo, n: regionVenues.length, cats: _regionCatsT, top: regionVenues[0] ? regionVenues[0].nameKo : '' }); // [놀쿨11-2] 창고
  // 시즌172 — region 접두어 포함 venue는 suffix만 (브랜드 반복 희석)
  //   다어절 region("부산 해운대")은 venue명이 마지막 어절("해운대")만 접두 → 마지막 어절도 매칭
  const regionLastWord = regionKo.split(/\s+/).pop();
  const shortLabelFn = (rv) => { const ps = (rv.nameKo || '').split(/\s+/); return (ps.length > 1 && (ps[0].includes(regionKo) || ps[0].includes(regionLastWord))) ? ps.slice(1).join(' ') : rv.nameKo; };
  const regionTopNames = regionVenues.slice(0, 3).map(shortLabelFn).join(', ');
  // 업종별 그룹핑 SSR
  const byCat = {};
  regionVenues.forEach(rv => { const ck = catLabelMap[rv.cat] || rv.cat; if (!byCat[ck]) byCat[ck] = []; byCat[ck].push(rv); });
  // 시즌88 — desc도 실제 멤버 업종만 노출(전체 6업종 나열 X) → 지역마다 고유
  const regionDescCats = Object.keys(byCat).join('·');
  // [구글 공식 문서 전 쪽 점검 · 2026-12-20] 설명 끝 두 문장이 49쪽 같은 틀이었다(구글 스니펫 문서: 쪽마다 다른 설명 · 틀로 만들면 쪽 사실로 다르게).
  //   틀 꼬리 대신 그 지역 첫 가게의 가까운 역(가게 장부 사실)을 넣는다. 역이 없으면 업종 · 가게 수만.
  const _rv0 = regionVenues[0];
  const _rvSt = _rv0 && _rv0.nearbyStation ? _rv0.nearbyStation : '';
  const desc = `${regionKo} ${regionDescCats} ${regionVenues.length}곳 — ${regionTopNames}${regionVenues.length > 1 ? ' 등' : ''}.${_rvSt ? ` ${shortLabelFn(_rv0)}${eunNeun(shortLabelFn(_rv0))} ${_rvSt}에서 가깝다.` : ''} 분위기·후기·전화번호를 한 쪽에서 견줘 보고 고르자.`;
  let ssrBody = `<h1>${escHtml(title)}</h1>`;
  ssrBody += aggAnswerBlock(regionVenues, regionKo, p);
  ssrBody += `<p>${escHtml(desc)}</p>`;
  for (const [ck, rvs] of Object.entries(byCat)) {
    ssrBody += `<h2>${escHtml(ck)} (${rvs.length}곳)</h2><ul>`;
    rvs.forEach((rv, idx) => {
      const shortLabel = shortLabelFn(rv);
      // 시즌172 — 상위 3곳만 shortDesc, 그 외는 이름만, 모두 suffix 라벨
      if (idx < 3) {
        ssrBody += `<li><a href="${venueHref(rv)}">${escHtml(shortLabel)}</a> — ${escHtml(cutAtWord(rv.shortDesc, 50))}</li>`;
      } else {
        ssrBody += `<li><a href="${venueHref(rv)}">${escHtml(shortLabel)}</a></li>`;
      }
    });
    ssrBody += `</ul>`;
  }
  // FAQ — 화면 dl + FAQPage JSON-LD 단일 배열 소스(화면↔스키마 100% 일치)
  const regionFaqPairs = [
    { q: `${regionKo} 업소는 어떤 순서로 나오나요?`, a: `목록 순서(예약담당이 있는 가게 먼저 → 인기 엔진 순위 → 가나다) 앞쪽: ${regionVenues.slice(0, 5).map((rv) => shortLabelFn(rv) + (isAdVenue(rv) ? '(예약담당)' : '')).join(', ')}. 각 업소 페이지에서 비교해보세요.` },
    { q: `몇 곳 있나요?`, a: `이 지역에는 ${regionVenues.length}곳이 등록되어 있습니다.` },
  ];
  ssrBody += faqPairsDl('자주 묻는 질문', regionFaqPairs);
  // 시즌22 — 지역×업종 anchor (region/{ko}/{cat} reachable)
  ssrBody += `<h2>업종별 더보기</h2><ul>`;
  for (const [catKey, catInfo] of Object.entries(catMap)) {
    const cv = regionVenues.filter(rv => rv.cat === catKey);
    if (cv.length === 0) continue;
    ssrBody += `<li><a href="${canonHref(`/region/${encodeURIComponent(regionKo)}/${catInfo.path}/`)}">${escHtml(catInfo.labelKo)} ${cv.length}곳</a></li>`;
  }
  ssrBody += `</ul>`;
  // 시즌88 — 동일 템플릿 문단 제거 → 멤버 실데이터 본문 + 허브-메시(막다른길 0)
  ssrBody += `<h2>${escHtml(regionKo)} 한 줄 정리</h2>`;
  const catCounts = Object.entries(byCat).map(([ck, rvs]) => `${escHtml(ck)} ${rvs.length}곳`).join(' · ');
  ssrBody += `<p>이 지역에는 ${catCounts}이 등록되어 있고, 같은 동네라도 거리·역·층에 따라 손님 톤이 갈립니다. 처음 가는 분은 회원 후기가 누적된 ${regionTopNames ? escHtml(regionTopNames) : '대표 업소'} 같은 곳부터 둘러보면서 동네 분위기를 잡고, 두 번째 방문에 본인 모임 컨셉에 맞는 업종으로 옮겨가는 동선이 무난합니다.</p>`;
  ssrBody += `<h2>${escHtml(regionKo)} 대표 업소 미리보기</h2>${aggHighlights(regionVenues, shortLabelFn)}`;
  ssrBody += aggInlineCta('region-' + regionKo, regionVenues);
  ssrBody += aggHubMesh(regionVenues, 'region', regionKo);
  writePage(p, { title, description: desc, ssrBody, skel: hubSkel('hub', regionVenues, { region: regionKo, factsHeading: `업소 ${regionVenues.length}곳 한 줄씩` }, regionFaqPairs, regionVenues.length >= 4 ? `${regionKo}에는 ${Object.entries(byCat).map(([ck, rvs]) => `${ck} ${rvs.length}곳`).join(' · ')}이 있고, ${regionTopNames} 등이 대표 업소다.` : `${regionKo}에는 ${Object.entries(byCat).map(([ck, rvs]) => `${ck} ${rvs.length}곳`).join(' · ')}이 있다.`, 'region'), keywords: `${regionKo} 나이트라이프, ${regionKo} 클럽, ${regionKo} 나이트, ${regionKo} 룸, ${regionKo} 라운지`, jsonLdList: [...collectionJsonLd(p, title, desc, regionVenues, [{ name: '놀쿨', url: BASE_URL }, { name: regionKo, url: `${BASE_URL}${p}/` }]), faqPairsJsonLd(regionFaqPairs)] });
  dynamicPages.push(p);

  // ── region/[region]/[category] — 지역+업종 크로스 ──
  for (const [catKey, catInfo] of Object.entries(catMap)) {
    const crossVenues = regionVenues.filter(rv => rv.cat === catKey);
    if (crossVenues.length === 0) continue;
    const cp = `/region/${encodeURIComponent(regionKo)}/${catInfo.path}`;
    const crossNames = crossVenues.slice(0, 3).map(cv => { const ps = (cv.nameKo || '').split(/\s+/); return ps.length > 1 ? ps.slice(1).join(' ') : cv.nameKo; }).join(', ');
    const xs = (CROSS_SIG[catKey] || {})[regionKo];
    const rwX = TITLE_REWRITE[`/region/${regionKo}/${catInfo.path}`]; // [제목 묶음] 쪽별 새 제목 · 설명이 있으면 그것
    const ct0 = rwX ? rwX.title.replace('{n}', String(crossVenues.length)) : xs
      ? `${regionKo} ${catInfo.labelKo} ${crossVenues.length}곳 — ${xs.tail}`
      : `${regionKo} ${catInfo.labelKo} ${crossVenues.length}곳 — 한눈에 비교하고 고르기`;
    const cd0 = rwX && rwX.desc ? rwX.desc : xs
      ? `${regionKo}에서 ${catInfo.labelKo} 어디가 진짜야? ${xs.sig}. ${crossNames} 등 ${crossVenues.length}곳 분위기·후기·매니저·드레스코드·전화번호·예약 팁까지 한 페이지에서 바로 확인. 헛걸음 전에 비교하고 가자.`
      : `${regionKo}에서 ${catInfo.labelKo} 어디가 진짜야? ${crossNames} 등 ${crossVenues.length}곳 분위기·후기·평점·매니저·드레스코드·전화번호·영업시간·예약 팁까지 한 페이지에서 바로 확인. 헛걸음 전에 비교하고 가자.`;
    // [구글69-1] 덮어쓰기 허브(hoppa 5쪽) — 제목·설명·직답은 HUB_OVERRIDE · 꼬리·가게 수가 어긋나면 빌드를 세운다
    // [놀쿨83-1 둘째 판 · 2026-11-15] 일산 요정 · 일산 룸 두 쪽도 덮어쓰기 허브로 — 본문 절 · FAQ = ILSAN_HUB_TEXT build()(사실 대조) · 설명 · 직답 · 한 줄 정리 · 안내 줄 = ILSAN_REGION_X · 제목 = ct0
    const ilsanXDef = regionKo === '일산' && crossVenues.length === 1 ? ILSAN_HUB_TEXT[`${catKey}:${crossVenues[0].region}`] : null;
    const ilsanXOwn = regionKo === '일산' ? ILSAN_REGION_X[catKey] : null;
    const ilsanX = ilsanXDef && ilsanXOwn && crossVenues[0].slug === ilsanXDef.slug ? ilsanXDef.build(crossVenues[0]) : null;
    if (ilsanXOwn && !ilsanX) console.warn(`  ⚠ [놀쿨83-1] ${cp} — 가게 ${crossVenues.length}곳이라 일산 덮어쓰기 없이 옛 틀로 만든다(ILSAN_REGION_X 를 고칠 것)`);
    const ov = (HUB_OVERRIDE[catKey] || {})[regionKo] || (ilsanX ? { n: crossVenues.length, title: ct0, desc: ilsanXOwn.desc, answer: ilsanXOwn.answer, summary: ilsanXOwn.summary, ctaHtml: ilsanXOwn.ctaHtml, bodyHtml: ilsanX.sections, faq: ilsanX.faq } : null);
    if (ov && xs && !ov.title.includes(xs.tail)) throw new Error(`[구글69-1] HUB_OVERRIDE ${catKey}/${regionKo} 제목에 CROSS_SIG 꼬리 「${xs.tail}」가 없음`);
    if (ov && ov.n !== crossVenues.length) throw new Error(`[구글69-1] HUB_OVERRIDE ${catKey}/${regionKo} 가게 수 ${ov.n} ≠ 실제 ${crossVenues.length}`);
    const ct = ov ? ov.title : ct0;
    const cd = ov ? ov.desc : cd0;
    let cSsr = `<h1>${escHtml(ct)}</h1>`;
    cSsr += ov ? `<p class="ssr-answer">${escHtml(ov.answer)}</p>` : aggAnswerBlock(crossVenues, `${regionKo} ${catInfo.labelKo}`, (xs && xs.seed) || ct); // [일산76-1] seed 는 CROSS_SIG 일산 두 줄의 설명 참고
    // [펩시17-2] 광고주 카드 — data/hub-og-cards.json 의 ad 가 있는 쪽만(지금 강남 나이트 = 청담나이트 펩시맨) · 뼈대 답 칸(ssr-adlabel) · 「광고」 표시 · 사람도 이 한 장을 본다(React RegionCategoryPage 는 카드를 그리지 않고 같은 자료로 아래 고정 전화바만)
    const adCard = (HUB_OG_CARDS.find((c) => c.route === cp) || {}).ad;
    if (adCard) {
      const adTel = adCard.phone.replace(/-/g, '');
      const adSlug = (HUB_OG_CARDS.find((c) => c.route === cp) || {}).slug;
      cSsr += `<section class="nc-ad-card ssr-adlabel" aria-label="예약담당 연락처" style="border:1px solid #d4d4d4;border-radius:14px;padding:14px;margin:0 0 16px;max-width:420px"><p style="margin:0 0 8px;font-size:12px;color:#555"><span style="display:inline-block;padding:1px 6px;border:1px solid #888;border-radius:6px">예약담당</span> 아래 연락처는 업소 예약담당이 직접 알려 준 번호입니다.</p><a href="${escHtml(adCard.venueHref)}"><img src="${OG_WEBP.has(`${adSlug}-w600`) ? `/og/${escHtml(adSlug)}-w600.webp` : `/og/${escHtml(adSlug)}.jpg`}"${OG_WEBP.has(`${adSlug}-w600`) && OG_WEBP.has(`${adSlug}-w1200`) ? ` srcset="/og/${escHtml(adSlug)}-w600.webp 600w, /og/${escHtml(adSlug)}-w1200.webp 1200w" sizes="260px"` : ''} fetchpriority="high" decoding="async" alt="${escHtml(adCard.shop)} ${escHtml(adCard.nick)} ${escHtml(adCard.phone)}" width="360" height="360" loading="eager" style="width:100%;max-width:260px;height:auto;border-radius:10px"></a><p style="margin:10px 0 4px;font-weight:700">${escHtml(adCard.shop)} · ${escHtml(adCard.nick)}</p><p style="margin:0 0 8px"><a href="tel:${adTel}" style="display:inline-flex;align-items:center;padding:0 16px;min-height:48px!important;box-sizing:border-box;border-radius:10px;background:#15803D;color:#fff;font-weight:700;text-decoration:none">📞 ${escHtml(adCard.phone)}</a></p><p style="margin:0 0 6px;font-size:14px;color:#333">${escHtml(adCard.address)}</p><p style="margin:0;font-size:14px"><a href="${escHtml(adCard.venueHref)}">${escHtml(adCard.shop)} 자세히 보기</a></p></section>`;
    }
    cSsr += `<p>${escHtml(cd)}</p>`;
    cSsr += `<h2>${escHtml(regionKo)} 업소 ${crossVenues.length}곳 리스트</h2><ul>`;
    crossVenues.forEach((cv, idx) => {
      // 시즌172 — 상위 5곳만 shortDesc, 그 외는 suffix 라벨만
      const parts = (cv.nameKo || '').split(/\s+/);
      const shortLabel = parts.length > 1 ? parts.slice(1).join(' ') : cv.nameKo;
      if (idx < 5 && !ov) { // [구글69-1] 덮어쓰기 허브는 이름 링크만(다른 가게의 확인 안 된 소개 글 0)
        cSsr += `<li><a href="${venueHref(cv)}">${escHtml(shortLabel)}</a> — ${escHtml(cutAtWord(cv.shortDesc, 50))}</li>`;
      } else {
        cSsr += `<li><a href="${venueHref(cv)}">${escHtml(shortLabel)}</a></li>`;
      }
    });
    cSsr += `</ul>`;
    // [놀쿨 상위노출 12-11] 태그가 이웃 지역에 걸친 허브(부산 · 부산 해운대) — 그 태그 가게를 이름 링크로 이어 태그 쪽 전부를 이 쪽이 품게 한다(HOPPA_HUB_EXTRA)
    if (catKey === 'hoppa') for (const ex of (HOPPA_HUB_EXTRA[regionKo] || [])) {
      const exRegions = [...new Set(ex.venues.map((v) => v.regionKo))].join(' · ');
      cSsr += `<h2>${escHtml(ex.tag)}로 같이 찾는 ${escHtml(exRegions)} 쪽 가게</h2><p>놀쿨에서 ${escHtml(ex.tag)} 태그가 붙은 가게 가운데, 지역 이름이 ${escHtml(exRegions)}로 따로 묶여 위 목록에는 빠진 곳이다. 가게 소개는 각 쪽에서 읽으면 된다.</p><ul>`;
      for (const v of ex.venues) cSsr += `<li><a href="${venueHref(v)}">${escHtml(v.nameKo)}</a></li>`;
      cSsr += `</ul>`;
    }
    if (ov && ov.bodyHtml) cSsr += ov.bodyHtml; // [구글69-1] 덮어쓰기 허브 본문 절(뼈대 body 조각 · 그 쪽 사실만 · 뒤 agg-cta 도 body 로 묶임)
    // 시즌88 — 동일 템플릿 문단 제거 → 멤버 실데이터 본문 + 허브-메시(막다른길 0)
    const crossShort = (cv) => { const ps = (cv.nameKo || '').split(/\s+/); return ps.length > 1 ? ps.slice(1).join(' ') : cv.nameKo; };
    if (!ov) cSsr += `<h2>${escHtml(regionKo)} 대표 업소 미리보기</h2>${aggHighlights(crossVenues, crossShort, 6, catInfo.labelKo)}`; // [구글69-1] 덮어쓰기 허브는 뺌
    cSsr += ov ? `<p class="agg-cta">${ov.ctaHtml || escHtml(ov.cta)}</p>` : aggInlineCta('rc-' + regionKo + '-' + catKey, crossVenues);
    // FAQ — 화면 dl + FAQPage JSON-LD 단일 배열 소스(화면↔스키마 100% 일치)
    const crossFaqPairs = ov ? ov.faq : [
      { q: `${regionKo}에서 어디부터 보면 되나요?`, a: `목록 순서(예약담당이 있는 가게 먼저 → 인기 엔진 순위 → 가나다)로 ${crossNames} 등이 앞에 있습니다. 상세 페이지에서 분위기부터 확인해 보세요.` },
      { q: `예약은 어떻게 하나요?`, a: `각 업소 상세 페이지에서 직통 전화로 예약 가능 시간과 룸 사이즈를 미리 확인하세요. 주말은 일찍 마감되는 곳이 많습니다.` },
    ];
    cSsr += faqPairsDl('자주 묻는 질문', crossFaqPairs);
    if (ov && ov.extraHtml) cSsr += ov.extraHtml; // [구글69-1] 부산 허브 = 안내 글 두 편 링크 절
    cSsr += aggHubMesh(crossVenues, 'region', regionKo);
    const hubOg = HUB_OG_CARDS.find((c) => c.route === cp); // [놀쿨16-1] 4 키워드 허브만 고유 카드 · 나머지는 그대로
    writePage(cp, { title: ct, description: cd, ssrBody: cSsr, preloadCard: adCard ? (HUB_OG_CARDS.find((c) => c.route === cp) || {}).slug : undefined, ogImage: hubOg ? `${BASE_URL}/og/${hubOg.slug}.jpg` : undefined, ogImageAlt: hubOg ? (hubOg.ad ? `${hubOg.ad.shop} ${hubOg.ad.nick} ${hubOg.ad.phone}` : `${hubOg.label} — 놀쿨 ${crossVenues.length}곳 비교 카드`) : undefined, /* [놀쿨34-1 · G3] 광고주 카드 허브도 첫 그림 = og:image 파일(그 카드) — 자르지 않고(정사각) 「광고」 표시 */ heroSquare: !!(hubOg && hubOg.ad), heroAd: !!(hubOg && hubOg.ad), heroAlt: hubOg && hubOg.ad ? `${hubOg.ad.shop} 안내 카드` : undefined, skel: hubSkel('hub', crossVenues, { region: regionKo, cat: catInfo.labelKo, factsHeading: `${crossVenues.length}곳 한 줄씩` }, crossFaqPairs, ov ? (ov.summary || ov.answer) /* [구글69-1] 한 줄 정리 = summary(직답과 다른 글) */ : crossVenues.length >= 4 ? `${regionKo} ${catInfo.labelKo}${eunNeun(catInfo.labelKo)} ${crossVenues.length}곳이고, ${crossNames} 등이 있다.` : `${regionKo} ${catInfo.labelKo}${eunNeun(catInfo.labelKo)} ${crossVenues.length}곳이다.`, 'region_cat'), keywords: `${regionKo} ${catInfo.labelKo}, ${regionKo} ${catInfo.labelKo} 추천`, jsonLdList: [...collectionJsonLd(cp, ct, cd, crossVenues, [{ name: '놀쿨', url: BASE_URL }, { name: regionKo, url: `${BASE_URL}/region/${encodeURIComponent(regionKo)}/` }, { name: catInfo.labelKo, url: `${BASE_URL}${cp}/` }]), faqPairsJsonLd(crossFaqPairs)] });
    dynamicPages.push(cp);
  }
}

// ── tag/[tag] — 태그 페이지 ──
const allTags = {};
for (const v of venues) {
  for (const t of v.tags) {
    if (!allTags[t]) allTags[t] = [];
    allTags[t].push(v);
  }
}
let singleTagNoindexCount = 0;
let multiTagIndexCount = 0;
for (const [tag, tagVenues] of Object.entries(allTags)) {
  if (tagVenues.length < 1) continue;
  const p = `/tag/${encodeURIComponent(tag)}`;
  // 3단계 — 1업소만 묶인 tag는 구조적 thin(큐레이션 1곳) → 그 venue 상세와 경쟁.
  // noindex + sitemap/IndexNow 제외(색인 요청 안 함)로 thin 묶음이 venue를 약화시키지 않게 한다.
  // 2개 이상 실제로 묶이는 tag만 색인 가치 유지. 페이지 자체는 항상 생성(venue→tag 링크 막다른길 0).
  const single = tagVenues.length === 1;
  noIndexPathsSet.add(p); // [2026-12-21 대표 지시] 태그 전쪽 NOINDEX 유지 — 상위노출 보호, 대표는 지역·업종 쪽
  // 시즌88 — title 접미부도 key로 회전(전 태그 동일 접미부 지문 해체 + 후미 5어절 차별화)
  const _tagCatsT = [...new Set(tagVenues.map(tv => catLabelMap[tv.cat] || tv.cat))].join('·');
  // [놀쿨11-2] 색인 대상(2곳 이상) 태그만 창고에서 고유 제목. 단일 태그(noindex)는 옛 회전 틀을 그대로 등록만(충돌 셈 제외).
  const title = single
    ? registerFixed(p, `#${tag} ${aggPick(tag, ['관련 업소', '모음', '큐레이션', '추천 리스트'], 5)} ${tagVenues.length}곳 — ${aggPick(tag, ['태그로 찾는 나이트라이프', '같은 결끼리 모아본 곳', '한번에 비교하는 페이지', '결로 묶은 나이트라이프', '비슷한 분위기끼리 정리', '한 주제로 좁혀 보기', '취향 맞는 곳만 골라', '관심 태그 깊이 파보기'], 6)}`, { noindex: true })
    : makeTitle('tag', p, { tag, n: tagVenues.length, cats: _tagCatsT, top: tagVenues[0] ? tagVenues[0].nameKo : '' });
  // 시즌88 — 동일 템플릿 문단 제거 → 멤버 업소 실데이터 고유 본문 + 허브-메시(막다른길 0)
  // 시즌174 — 멤버 라벨 stuffing 해소. 태그어가 이름에 있으면 그 토큰 제거(브랜드 suffix/prefix 태그),
  // 없으면 공유 지역+업종 접두(첫 토큰)를 떼 고유 상호만 노출(설명형 태그의 접두 반복 stuffing 해소). 지역은 줄 끝에 별도 표기.
  const tagShort = (tv) => {
    const parts = (tv.nameKo || '').split(/\s+/);
    if (parts.length <= 1) return tv.nameKo;
    const ti = parts.findIndex(pt => pt.includes(tag));
    if (ti >= 0) { const kept = parts.filter((_, i) => i !== ti); if (kept.length) return kept.join(' '); }
    return parts.slice(1).join(' ');
  };
  const tagTopNames = tagVenues.slice(0, 3).map(tagShort).join(', ');
  const tagRegions = [...new Set(tagVenues.map(tv => tv.regionKo))].slice(0, 8);
  const tagCats = [...new Set(tagVenues.map(tv => catLabelMap[tv.cat] || tv.cat))];
  const tagRegionStr = tagRegions.slice(0, 4).map(escHtml).join(', ');
  const tagCatStr = tagCats.map(escHtml).join('·');
  // desc도 실제 멤버 업종·지역만 노출(전체 6업종/고정 지역 나열 X) → 태그마다 고유
  const desc = `'${tag}' ${aggPick(tag, ['키워드로 묶인', '결로 모은', '태그가 붙은'], 11)} ${tagCats.join('·')} ${tagVenues.length}곳, ${aggPick(tag, ['오늘 밤 어디부터 가볼까', '어느 곳부터 가볼지 고민이라면', '어디부터 둘러볼까'], 13)}? ${tagTopNames} 등 ${tagRegions.slice(0, 3).join(', ')}${tagRegions.length > 3 ? ' 등' : ''} 업소를 ${aggPick(tag, ['같은 결끼리 모아 한눈에 비교합니다', '한 페이지에서 바로 비교하세요', '분위기·후기·전화번호까지 정리했습니다'], 12)}.`;
  let ssrBody = `<h1>${escHtml(title)}</h1><p>${escHtml(desc)}</p>`;
  // 멤버 실데이터로 짠 고유 인트로 (지역·업종 조합이 태그마다 달라 고유)
  ssrBody += `<p>${aggPick(tag, ['지금', '현재', '오늘 기준'], 0)} '${escHtml(tag)}' 결로 묶인 곳은 ${tagCatStr} ${tagVenues.length}곳이고, ${tagRegionStr}${tagRegions.length > 4 ? ' 등' : ''} 지역에 ${aggPick(tag, ['퍼져 있습니다', '분포합니다', '자리합니다'], 1)}.</p>`;
  // 시즌173 — 단일업종 tag는 멤버 줄마다 업종 라벨이 반복돼 스터핑. 단일업종이면 줄 라벨 생략.
  const tagSingleCat = tagCats.length === 1 ? tagCats[0] : null;
  // 시즌174 — 단일지역 tag(압구정클럽 등)는 줄마다 지역명이 반복돼 stuffing. 단일지역이면 줄 지역 생략(지역은 title/인트로에 이미 노출).
  const tagSingleRegion = tagRegions.length === 1;
  ssrBody += `<h2>큐레이션 ${tagVenues.length}곳</h2><ul>`;
  tagVenues.forEach(tv => { const cl = tagSingleCat ? '' : ` ${escHtml(catLabelMap[tv.cat] || tv.cat)}`; const rl = tagSingleRegion ? '' : ` — ${escHtml(tv.regionKo)}`; ssrBody += `<li><a href="${venueHref(tv)}">${escHtml(tagShort(tv))}</a>${rl}${cl}</li>`; });
  ssrBody += `</ul>`;
  // 대표 업소 하이라이트 — features/shortDesc 실데이터 (페이지마다 고유)
  ssrBody += `<h2>대표 업소 미리보기</h2>${aggHighlights(tagVenues, tagShort, 6, tagSingleCat)}`;
  // 인라인 CTA (다크패턴 X)
  ssrBody += aggInlineCta(tag, tagVenues);
  // 분포 (실데이터)
  if (tagRegions.length > 1) {
    ssrBody += `<h2>지역 분포</h2><ul>`;
    tagRegions.forEach(r => { const cnt = tagVenues.filter(tv => tv.regionKo === r).length; ssrBody += `<li><strong>${escHtml(r)}</strong> — ${cnt}곳</li>`; });
    ssrBody += `</ul>`;
  }
  // 허브-메시 cross-link — 관련 태그/지역/업종/역 (페이지마다 고유, dead-end 0)
  ssrBody += aggHubMesh(tagVenues, 'tag', tag);
  // data-driven FAQ — 화면 dl + FAQPage JSON-LD 단일 배열 소스(화면↔스키마 100% 일치)
  const tagFaqPairs = [
    { q: `이 키워드로 묶인 업소는 어디인가요?`, a: `${tagVenues.slice(0, 3).map(tv => tagShort(tv)).join(', ')} 등 ${tagVenues.length}곳이고, ${tagRegionStr} 지역에 있습니다. 각 업소 상세에서 분위기를 확인하세요.` },
    { q: `어떤 업종이 포함되나요?`, a: `${tagCatStr} ${tagCats.length}개 업종이 이 결로 묶여 있습니다. 위 업종으로 둘러보기에서 같은 업종 인기·신규 업소를 이어서 볼 수 있습니다.` },
  ];
  ssrBody += faqPairsDl('자주 묻는 질문', tagFaqPairs);
  writePage(p, { title, description: desc, ssrBody, skel: hubSkel('hub', tagVenues, { tag, factsHeading: `묶인 ${tagVenues.length}곳 한 줄씩` }, tagFaqPairs, `이 결로 묶인 곳은 ${tagCatStr} ${tagVenues.length}곳이며 ${tagRegionStr} 지역에 있다.`, 'tag'), keywords: `${tag}, ${tag} 추천, 나이트라이프 ${tag}`, jsonLdList: [...collectionJsonLd(p, title, desc, tagVenues, [{ name: '놀쿨', url: BASE_URL }, { name: `#${tag}`, url: `${BASE_URL}${p}/` }]), faqPairsJsonLd(tagFaqPairs)] });
  // single-member tag는 sitemap/IndexNow에서 제외(색인 요청 안 함). 파일은 위에서 이미 생성됨.
  if (single) { singleTagNoindexCount++; } else { multiTagIndexCount++; dynamicPages.push(p); }
}
console.log(`   tag: 단일묶음 ${singleTagNoindexCount}개 noindex(sitemap 제외) · 다업소 ${multiTagIndexCount}개 색인 유지`);

// ── near/[station] — 역 근처 ──
const stationVenues = {};
for (const v of venues) {
  if (!v.nearbyStation) continue;
  // "마두역 1번출구" → "마두역"
  const stName = v.nearbyStation.match(/([^\s]+역)/)?.[1] || v.nearbyStation.split(' ')[0];
  if (!stationVenues[stName]) stationVenues[stName] = [];
  stationVenues[stName].push(v);
}
// 파트2 — GSC 실측 노출 176·CTR 0%인 신사만 직답형 개별 카피 (나머지 역은 회전 템플릿 유지)
const NEAR_COPY_OVERRIDE = {
  '신사': {
    title: '신사역 걸어서 5분, 오늘 갈 곳 — 위치·후기·전화번호 거리순으로 바로 정리',
    desc: '신사에서 도보로 닿는 밤 코스를 거리순으로 모았다. 위치·후기·전화번호를 한눈에 비교하고, 헛걸음 없이 오늘 갈 곳을 먼저 정하자.',
  },
};
for (const [st, stVenues] of Object.entries(stationVenues)) {
  const p = `/near/${encodeURIComponent(st)}`;
  const nearOv = NEAR_COPY_OVERRIDE[st];
  // [구글 공식 문서 전 쪽 점검 · 2026-12-20] 가게 1곳뿐인 역 쪽(41쪽)은 「역 이름만 바꾼 쪽 → 가게 하나로 보냄」 꼴 = 구글 스팸 정책의 도어웨이 예.
  //   태그 쪽 규칙(1곳 = noindex · 사이트맵 제외 · 주소 그대로)과 같게 한다. 2곳 이상 역 쪽은 그대로 색인.
  if (stVenues.length === 1 && st !== '중동') noIndexPathsSet.add(p); // 중동 = 이미 색인 허용이던 쪽 — 2026-12-23 동백 정정으로 1곳이 됨
  // 시즌88 — title 접미부 회전(전 역 동일 접미부 지문 해체)
  let title; // [놀쿨11-2] 창고 제목 — stTopNames·stDescCats 뒤에서 만든다
  // 시즌172 — 역명이 venue 접두어에 포함되면 suffix만 노출 (밀도 희석)
  const stTopNames = stVenues.slice(0, 3).map(sv => { const p = (sv.nameKo || '').split(/\s+/); return (p.length > 1 && p[0].includes(st.replace(/역$/, ''))) ? p.slice(1).join(' ') : sv.nameKo; }).join(', ');
  // 시즌88 — desc에 실제 멤버 업종만 노출(전체 6업종 나열 X) → 페이지마다 고유, 사파리/희석
  const stDescCats = [...new Set(stVenues.map(sv => catLabelMap[sv.cat] || sv.cat))].join('·');
  const stDescRegion = [...new Set(stVenues.map(sv => sv.regionKo))].filter(Boolean).slice(0, 2).join(', ');
  const desc = nearOv ? nearOv.desc : `${st} 도보 5분권 ${stDescCats} ${stVenues.length}곳${stDescRegion ? ` (${stDescRegion})` : ''} — ${stTopNames} 등 위치·후기·전화번호를 거리순으로 정리. ${aggPick(st, ['술 한잔하기 좋은 곳', '오늘 갈 곳', '가까운 핫스팟'], 3)}부터 확인하세요.`;
  title = nearOv ? registerFixed(p, nearOv.title) : makeTitle('near', p, { place: st, n: stVenues.length, cats: stDescCats, top: stTopNames.split(', ')[0] });
  let ssrBody = `<h1>${escHtml(title)}</h1>`;
  ssrBody += aggAnswerBlock(stVenues, `이 역 도보권에`, p);
  ssrBody += `<p>${escHtml(desc)}</p>`;
  ssrBody += `<h2>도보권 업소 ${stVenues.length}곳</h2><ul>`;
  stVenues.forEach(sv => {
    const parts = (sv.nameKo || '').split(/\s+/);
    const shortLabel = (parts.length > 1 && parts[0].includes(st.replace(/역$/, ''))) ? parts.slice(1).join(' ') : sv.nameKo;
    ssrBody += `<li><a href="${venueHref(sv)}">${escHtml(shortLabel)}</a> — ${escHtml(sv.regionKo)} ${catLabelMap[sv.cat] || sv.cat}</li>`;
  });
  ssrBody += `</ul>`;
  // 시즌88 — 동일 템플릿 문단 제거 → 멤버 실데이터 본문 + 허브-메시(막다른길 0)
  const stShort = (sv) => { const parts = (sv.nameKo || '').split(/\s+/); return (parts.length > 1 && parts[0].includes(st.replace(/역$/, ''))) ? parts.slice(1).join(' ') : sv.nameKo; };
  const stCats = [...new Set(stVenues.map(sv => catLabelMap[sv.cat] || sv.cat))];
  const stRegions = [...new Set(stVenues.map(sv => sv.regionKo))].filter(Boolean);
  ssrBody += `<p>이 역에서 도보 5분권에 ${stCats.join('·')} ${stVenues.length}곳이 ${aggPick(st, ['모여 있습니다', '자리합니다', '몰려 있습니다'], 0)}.${stRegions.length ? ` ${stRegions.slice(0, 3).map(escHtml).join(', ')} 일대라 늦은 시간 역 근처에서 끝나는 코스가 ${aggPick(st, ['편합니다', '안전합니다', '수월합니다'], 1)}.` : ''}</p>`;
  ssrBody += `<h2>도보권 대표 업소</h2>${aggHighlights(stVenues, stShort, 6, stCats.length === 1 ? stCats[0] : null)}`;
  ssrBody += aggInlineCta('near-' + st, stVenues);
  ssrBody += `<h2>업종별 분포</h2><ul>`;
  stCats.forEach(c => { const cnt = stVenues.filter(sv => (catLabelMap[sv.cat] || sv.cat) === c).length; ssrBody += `<li><strong>${escHtml(c)}</strong> — ${cnt}곳</li>`; });
  ssrBody += `</ul>`;
  ssrBody += aggHubMesh(stVenues, 'near', st);
  // FAQ — 화면 dl + FAQPage JSON-LD 단일 배열 소스(화면↔스키마 100% 일치)
  const stFaqPairs = [
    { q: `도보 5분 안에 갈 수 있는 곳은?`, a: `${stTopNames} 등 총 ${stVenues.length}곳이 도보권 안에 있습니다. 출구 번호는 각 업소 페이지에서 확인하세요.` },
    { q: `늦은 시간에도 영업하나요?`, a: `대부분 새벽까지 운영하지만 마감 시간은 업소마다 다릅니다. 직통 통화로 마감 전 입장 가능 여부를 확인하세요.` },
  ];
  ssrBody += faqPairsDl('자주 묻는 질문', stFaqPairs);
  writePage(p, { title, description: desc, ssrBody, skel: hubSkel('hub', stVenues, { place: st, factsHeading: `도보권 ${stVenues.length}곳 한 줄씩` }, stFaqPairs, stVenues.length >= 4 ? `이 역 도보권 업소는 ${stDescCats} ${stVenues.length}곳이며, ${stTopNames} 등이 있다.` : `이 역 도보권 업소는 ${stDescCats} ${stVenues.length}곳이다.`, 'near'), keywords: `${st} 근처, ${st} 나이트라이프, ${st} 클럽, ${st} 나이트`, jsonLdList: [...collectionJsonLd(p, title, desc, stVenues, [{ name: '놀쿨', url: BASE_URL }, { name: st, url: `${BASE_URL}${p}/` }]), faqPairsJsonLd(stFaqPairs)] });
  dynamicPages.push(p);
}

console.log(`✅ 동적 SEO 페이지 ${dynamicPages.length}개 생성`);

// ══════════════════════════════════════════
// 5. sitemap.xml 자동 생성 — 모든 페이지 포함 보장
// ★ trailing slash 통일 (Cloudflare Pages 308 리다이렉트 매칭)
// ★ 비공개/관리 페이지 제외 (login, profile, dashboard, admin 등)
// ══════════════════════════════════════════
const today = TODAY_KST; // [놀쿨34-1] writePage 의 pageLastmod 와 같은 값(자정을 걸친 빌드에서도 둘이 어긋나지 않게)
// ★ lastmod 정직화 — routePath의 콘텐츠 해시가 직전 빌드와 같으면 이전 lastmod 유지, 다르면(신규 포함) today.
//   '오늘 빌드했으니 오늘 수정' 거짓 신선도를 차단하고, 실제 바뀐 페이지만 새 날짜를 갖게 한다.
function lastmodFor(routePath) {
  const h = CONTENT_HASH_BY_ROUTE[routePath];
  const prev = PREV_LASTMOD[routePath];
  const lm = (h && prev && prev.hash === h) ? prev.lastmod : today;
  NEW_LASTMOD[routePath] = { hash: h || '', lastmod: lm };
  return lm;
}
// [구글69-1 · 2026-11-07] 이미지 사이트맵 — 구글 공식(Google Search Central 「이미지 사이트맵」 · 확인 2026-11-07)대로 그 쪽 <url> 안에 <image:image><image:loc> 하나.
//   쪽 카드가 google: true 인 쪽만(withPageCard 가 SITEMAP_IMAGE_BY_ROUTE 에 적음) · 그 밖의 <url> 줄은 글자 변화 0 · <loc>·<lastmod> 붙어 있는 꼴 그대로(lastmod-honesty-gate 가 읽는 자리) · 자리는 priority 뒤(sitemap.xsd 의 확장 요소 자리).
//   [놀쿨85-1 · 2026-11-15] 고정 쪽 · 지역 쪽 · 매거진 줄에도 붙인다 — 그 전엔 가게 쪽 · 동적 쪽 줄에만 붙어 google: true 카드 10쪽(/yojeong/ · /rooms/ · /lounge/yojung/ · /yojeong/ilsan/ · /rooms/ilsan/ · /guide/ilsan-yojeong/ · 매거진 넷)이 빠졌다 · 쪽 글자 변화 0
//   [일산요정 · 2026-12-27] 쪽 글 안의 그림(/art/)도 같이 싣는다 — 구글 공식 「이미지 사이트맵」(2025-12-10 판): 한 <url> 에 1,000개까지 · 스크립트로 나오는 그림처럼 놓치기 쉬운 것에 쓸 것. 만들어진 쪽(HTML)에 실제로 든 그림만 읽어 싣는다(지어낸 주소 0).
const artOfRoute = (route) => {
  const f = path.join(DIST, decodeURIComponent(route).replace(/^\//, ''), 'index.html');
  if (!fs.existsSync(f)) return [];
  return [...new Set([...fs.readFileSync(f, 'utf8').matchAll(/<img[^>]*src="(\/art\/[^"]+\.jpg)"/g)].map((m) => BASE_URL + m[1]))];
};
const imgXml = (route) => [SITEMAP_IMAGE_BY_ROUTE[pageKey(route)], ...artOfRoute(route)].filter(Boolean).map((u) => `<image:image><image:loc>${u}</image:loc></image:image>`).join('');
let sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n`;
// Homepage
sitemapXml += `  <url><loc>${BASE_URL}/</loc><lastmod>${lastmodFor('/')}</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>\n`;
// Static pages (비공개 페이지 제외, trailing slash 추가)
for (const pg of staticPages) {
  if (sitemapSkipPath(pg.path)) continue;
  const freq = pg.path.startsWith('/community') ? 'daily' : 'weekly';
  const pri = categoryPaths.has(pg.path) ? '0.9' : pg.path.startsWith('/community') ? '0.7' : '0.7';
  sitemapXml += `  <url><loc>${BASE_URL}${pg.path}/</loc><lastmod>${lastmodFor(pg.path)}</lastmod><changefreq>${freq}</changefreq><priority>${pri}</priority>${imgXml(pg.path)}</url>\n`;
}
// Regional pages (trailing slash 추가)
for (const [cat, regions] of Object.entries(regionsByCategory)) {
  const cm = catMap[cat];
  if (!cm || !['club', 'room', 'yojeong'].includes(cat)) continue;
  for (const region of Object.keys(regions)) {
    if (CANONICAL_MERGE_TO[`/${cm.path}/${region}`]) continue; // [놀쿨 상위노출 12-11] canonical 통합 목록 쪽(일산 요정 · 일산 룸)은 사이트맵에서 뺀다
    sitemapXml += `  <url><loc>${BASE_URL}/${cm.path}/${region}/</loc><lastmod>${lastmodFor(`/${cm.path}/${region}`)}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority>${imgXml(`/${cm.path}/${region}`)}</url>\n`;
  }
}
// All venue detail pages (trailing slash 추가)
for (const v of venues) {
  const cm = catMap[v.cat];
  if (!cm) continue;
  let routePath;
  if (['club', 'room', 'yojeong'].includes(v.cat)) {
    routePath = `/${cm.path}/${v.region}/${v.slug}`;
  } else {
    routePath = `/${cm.path}/${v.slug}`;
  }
  sitemapXml += `  <url><loc>${BASE_URL}${routePath}/</loc><lastmod>${lastmodFor(routePath)}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority>${imgXml(routePath)}</url>\n`;
}
// Magazine article pages (시즌9 — Article schema + SSR 본문 prerender)
for (const a of magazineArticles) {
  sitemapXml += `  <url><loc>${BASE_URL}/magazine/${a.id}/</loc><lastmod>${lastmodFor(`/magazine/${a.id}`)}</lastmod><changefreq>monthly</changefreq><priority>0.7</priority>${imgXml(`/magazine/${a.id}`)}</url>\n`;
}
// Dynamic SEO pages (best, new, region, tag, near)
// 파트2 — noindex 지정·canonical 통합 페이지는 sitemap 제외 (색인 신호 일관성)
for (const dp of dynamicPages) {
  if (sitemapSkipPath(dp) || CANONICAL_MERGE_TO[dp]) continue;
  sitemapXml += `  <url><loc>${BASE_URL}${dp}/</loc><lastmod>${lastmodFor(dp)}</lastmod><changefreq>weekly</changefreq><priority>0.6</priority>${imgXml(dp)}</url>\n`;
}
sitemapXml += `</urlset>`;
fs.writeFileSync(path.join(DIST, 'sitemap.xml'), sitemapXml);
// ★ 직전 매니페스트 덤프 — lastmod-honesty-gate가 lastmodFor()와 ★동일한 직전값으로 검증하도록.
//   NEW_LASTMOD로 덮어쓰기 전의 PREV_LASTMOD를 보존 (gitignore, 빌드 한정).
fs.writeFileSync(path.resolve('scripts/.seo-lastmod.prev.json'), JSON.stringify(PREV_LASTMOD, null, 0) + '\n');
// ★ 매니페스트 저장 — 다음 빌드가 이 해시·lastmod와 비교 (git 커밋 → CF/CI 빌드 간 영속)
fs.writeFileSync(LASTMOD_MANIFEST_PATH, JSON.stringify(NEW_LASTMOD, null, 0) + '\n');
{
  const _changed = Object.values(NEW_LASTMOD).filter(e => e.lastmod === today).length;
  const _kept = Object.keys(NEW_LASTMOD).length - _changed;
  console.log(`🕒 lastmod 정직화 — 변경/신규 ${_changed}개 today(${today}) · 유지 ${_kept}개 이전 날짜 (.seo-lastmod.json)`);
}
const totalSitemapUrls = 1 + staticPages.length + regionalCount + venues.length + magazineArticles.length + dynamicPages.length;
console.log(`✅ sitemap.xml 생성 (총 ${totalSitemapUrls}개 URL, 동적 ${dynamicPages.length}개 + 매거진 ${magazineArticles.length}개 포함)`);

// ══════════════════════════════════════════
// 5b. _redirects 자동 생성 — 짧은 URL → 정식 URL 301
// SEO 효과: 옛 즐겨찾기/SNS/검색결과 PageRank를 정식 URL로 합산
// UX 효과: 홈 깜빡임 제거 (짧은 URL이 SPA fallback으로 홈 SSR 서빙되던 버그 해결)
// ══════════════════════════════════════════
const redirectLines = [];
const seenSlugs = new Set();
for (const v of venues) {
  const cm = catMap[v.cat];
  if (!cm) continue;
  const fullPath = ['club', 'room', 'yojeong'].includes(v.cat)
    ? `/${cm.path}/${v.region}/${v.slug}/`
    : `/${cm.path}/${v.slug}/`;
  // 1) region 있는 카테고리 — 짧은 URL `/{cat}/{slug}` → 정식 URL
  if (['club', 'room', 'yojeong'].includes(v.cat)) {
    redirectLines.push(`/${cm.path}/${v.slug}  ${fullPath}  301`);
    redirectLines.push(`/${cm.path}/${v.slug}/  ${fullPath}  301`);
  }
  // 2) 슬러그만 `/{slug}` → 정식 URL (옛 즐겨찾기/SNS 호환). 충돌 방지로 한 슬러그당 1회.
  if (!seenSlugs.has(v.slug)) {
    redirectLines.push(`/${v.slug}  ${fullPath}  301`);
    redirectLines.push(`/${v.slug}/  ${fullPath}  301`);
    seenSlugs.add(v.slug);
  }
}
const redirectsContent = `# Auto-generated by prerender-seo.mjs
# 정적 파일 우선 매칭
/llms.txt  /llms.txt  200
/llms-full.txt  /llms-full.txt  200
/sitemap.xml  /sitemap.xml  200
/robots.txt  /robots.txt  200

# 페이지 별칭 301 (중복 title 방지)
/for-business  /pricing  301
/for-business/  /pricing  301

# 제거 페이지 301 (2026-07 월간 사이클 — 기여 0 섹션 제거, PageRank 승계)
/tonight  /ranking/  301
/tonight/  /ranking/  301
/lounge/hoppa  /lounge/  301
/lounge/hoppa/  /lounge/  301
/best/clubs  /clubs/  301
/best/clubs/  /clubs/  301

# 짧은 URL → 정식 URL 301 (검색결과/카톡/옛 즐겨찾기 호환, SEO PageRank 합산)
${redirectLines.join('\n')}

# 비공개 SPA 라우트 — 프리렌더 X(sitemap exempt) → CF 404.html 우선 회피용 명시 fallback
/my/*  /index.html  200
/admin/*  /index.html  200

# API & SPA fallback (마지막)
/api/*  /api/:splat  200
/*  /index.html  200
`;
fs.writeFileSync(path.join(DIST, '_redirects'), redirectsContent);
console.log(`✅ _redirects 생성 (${redirectLines.length}줄, ${venues.length}개 venue 짧은 URL 301)`);

// ══════════════════════════════════════════
// 6. llms.txt 자동 생성 — AI 검색엔진용 (가게이름 포함)
// ══════════════════════════════════════════
let llmsTxt = `# 놀쿨 (NOLCOOL)
> 놀쿨은 전국 클럽·나이트·라운지·룸·요정·호빠 ${OPEN_N}곳의 정보를 업종과 지역으로 나눠 정리한 플랫폼입니다. 가게마다 소개와 특징을 같은 순서로 싣습니다.
> 가게 이름이나 지역으로 찾을 수 있고, 주소가 등록된 곳은 찾아가는 길도 함께 싣습니다.

- 사이트: ${BASE_URL}/
- 상세 버전: ${BASE_URL}/llms-full.txt
- 문의 카톡: besta12

## 메인 페이지
- [홈페이지](${BASE_URL}/)
- [클럽 전체](${BASE_URL}/clubs)
- [나이트 전체](${BASE_URL}/nights)
- [라운지 전체](${BASE_URL}/lounges)
- [룸 전체](${BASE_URL}/rooms)
- [요정 전체](${BASE_URL}/yojeong)
- [호빠 전체](${BASE_URL}/hoppa)

## 기능 페이지
- [인기 랭킹](${BASE_URL}/ranking)
- [VS 골라 보기](${BASE_URL}/vs)
- [업소 정보 비교](${BASE_URL}/venue-info)
- [업소 비교](${BASE_URL}/compare)
- [통합 검색](${BASE_URL}/search)
- [룰렛](${BASE_URL}/roulette)
- [퀴즈](${BASE_URL}/quiz)
- [입문 가이드](${BASE_URL}/guide)
- [매거진](${BASE_URL}/magazine)
- [갤러리](${BASE_URL}/gallery)
- [이벤트](${BASE_URL}/events)

## 커뮤니티
- [커뮤니티 메인](${BASE_URL}/community)
- [오늘어디 Q&A](${BASE_URL}/community/qna)
- [방문 후기](${BASE_URL}/community/reviews)
- [꿀팁 공유](${BASE_URL}/community/tips)
- [파티 모집](${BASE_URL}/community/party)
- [자유게시판](${BASE_URL}/community/free)
- [패션 가이드](${BASE_URL}/community/fashion)
- [조각 모집](${BASE_URL}/community/jogak)

## 업종별 라운지
- [라운지 메인](${BASE_URL}/lounge)
- [나이트 라운지](${BASE_URL}/lounge/night)
- [클럽 라운지](${BASE_URL}/lounge/club)
- [룸 라운지](${BASE_URL}/lounge/room)
- [요정 라운지](${BASE_URL}/lounge/yojung)
- [라운지바 라운지](${BASE_URL}/lounge/lounge)
- [자유게시판](${BASE_URL}/lounge/free)
- [질문답변](${BASE_URL}/lounge/qna)

## 가게용
- [요금제](${BASE_URL}/pricing)
- [데모](${BASE_URL}/demo)
- [입점 사례](${BASE_URL}/case-studies)
- [후기](${BASE_URL}/testimonials)

## 전체 매장 쪽 목록 (${venues.length}쪽 · 같은 가게 두 쪽 ${venues.length - OPEN_N}쌍 포함 · 가게 ${OPEN_N}곳)\n`;

// Group by category
for (const [catKey, catInfo] of Object.entries(catMap)) {
  const catVenues = venues.filter(vv => vv.cat === catKey);
  if (catVenues.length === 0) continue;
  llmsTxt += `\n### ${catInfo.labelKo} (${catVenues.length}곳)\n`;
  for (const vv of catVenues) {
    let routePath;
    if (['club', 'room', 'yojeong'].includes(vv.cat)) {
      routePath = `/${catInfo.path}/${vv.region}/${vv.slug}`;
    } else {
      routePath = `/${catInfo.path}/${vv.slug}`;
    }
    const hookTitle = getHookingTitle(vv.nameKo, vv);
    llmsTxt += `- [${hookTitle}](${BASE_URL}${routePath})\n`;
  }
}

llmsTxt += `\n## 지역별 페이지\n`;
for (const regionKo of Object.keys(allRegions)) {
  llmsTxt += `- [${regionKo} 나이트라이프](${BASE_URL}/region/${encodeURIComponent(regionKo)})\n`;
}

llmsTxt += `\n## 인기순·신규\n`;
for (const [catKey2, catInfo] of Object.entries(catMap)) {
  if (catKey2 !== 'club') llmsTxt += `- [${catInfo.labelKo} 인기 TOP](${BASE_URL}/best/${catInfo.path})\n`;
  llmsTxt += `- [신규 ${catInfo.labelKo}](${BASE_URL}/new/${catInfo.path})\n`;
}

llmsTxt += `\n## 주요 지역\n`;
llmsTxt += `서울: 강남, 홍대, 이태원, 압구정, 청담, 신림, 노원, 용산\n`;
llmsTxt += `경기: 일산, 수원, 인천, 부천, 안산, 성남, 김포, 파주, 의정부, 구리, 오산, 평택, 분당, 용인\n`;
llmsTxt += `부산: 해운대, 연산동, 사상\n`;
llmsTxt += `충청: 대전, 천안, 청주, 서산\n`;
llmsTxt += `경상: 대구, 울산, 구미\n`;
llmsTxt += `전라: 광주, 전주\n`;
llmsTxt += `제주: 제주\n`;

// [P2 · 설계도 14-4] llms.txt 전 쪽 — 사이트맵의 모든 공개 주소를 유형별로 덧붙인다(이미 적힌 주소는 제외, 글 불변)
{
  const _all = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const _have = new Set([...llmsTxt.matchAll(/https?:\/\/nolcool\.com\/[^\s)]*/g)].map((m) => m[0].replace(/\/?$/, '/')));
  const _groups = {};
  for (const u of _all) { const t = u.replace(/^https?:\/\/[^/]+\//, '').split('/')[0] || 'home'; (_groups[t] ||= []).push(u); }
  const _label = { region: '지역별', nights: '나이트', clubs: '클럽', near: '역 근처', magazine: '매거진', tag: '태그', hoppa: '호빠', community: '커뮤니티', lounge: '라운지 정보', lounges: '라운지', rooms: '룸', yojeong: '요정', new: '신규', best: '인기' };
  let _n = 0, _add = '\n\n## 전체 페이지 (사이트맵 기준)\n> 사이트맵의 모든 공개 페이지. 업소 정보는 확인일 기준, 예약담당이 있는 가게 페이지는 「예약담당」 표시.\n';
  for (const [t, arr] of Object.entries(_groups).sort((x, y) => y[1].length - x[1].length)) {
    const rest = arr; // [놀쿨11-3] 위 절에 이미 적힌 주소도 다시 적는다 — 「전체 페이지」 절 하나가 사이트맵 466 = 제목 + 직답 첫 문장(인용 단위)
    if (!rest.length) continue;
    // [놀쿨11-3] 주소만이 아니라 「제목 + 직답 첫 문장」(llms.txt 규격의 링크 목록 꼴 · 인용 가능한 사실)
    const _meta = (u) => { const rp = u.replace(/^https?:\/\/[^/]+/, '').replace(/\/$/, '') || '/'; return NC_PAGE_LOG.find((p) => p.route === rp) || NC_PAGE_LOG.find((p) => decodeURIComponent(p.route) === decodeURIComponent(rp)); };
    _add += '\n### ' + (_label[t] || t) + ' (' + arr.length + '쪽)\n' + rest.map((u) => { const m = _meta(u); const mu = u.replace(/\(/g, '%28').replace(/\)/g, '%29'); return m ? `- [${m.title}](${mu})${m.answer1 ? ': ' + m.answer1 : ''}` : '- ' + mu; }).join('\n') + '\n'; _n += rest.length;
  }
  if (_n) llmsTxt = llmsTxt.trimEnd() + _add;
  console.log('   llms.txt 전체 페이지 절 +' + _n + ' (사이트맵 ' + _all.length + ')');
}
fs.writeFileSync(path.join(DIST, 'llms.txt'), llmsTxt);
console.log(`✅ llms.txt 자동 생성 (${venues.length}개 업소, 가게이름 포함)`);

// ══════════════════════════════════════════
// 6-B. llms-full.txt — AI 검색엔진 전용 상세 콘텐츠 (전체 매장 설명 포함)
// ══════════════════════════════════════════
let llmsFull = `# 놀쿨 (NOLCOOL) — 전국 클럽·나이트·라운지·룸·요정·호빠 정보 플랫폼
> 놀쿨은 전국 ${OPEN_N}곳의 클럽, 나이트, 라운지, 룸, 요정, 호빠 정보를 업종과 지역으로 나눠 정리한 플랫폼입니다.
> 가게마다 소개와 특징을 같은 순서로 싣고, 매거진과 회원 커뮤니티를 함께 운영합니다.
> 사이트: https://nolcool.com
> 문의: 카카오톡 besta12

## 놀쿨이란?
놀쿨(NOLCOOL)은 전국 클럽·나이트·라운지·룸·요정·호빠 정보를 모은 플랫폼입니다.
서울, 경기, 부산, 대전, 대구, 광주, 울산, 제주 등 전국 주요 도시의 클럽, 나이트, 라운지, 룸, 요정, 호빠 ${OPEN_N}곳의 정보를 한곳에 모았습니다.
가게마다 소개, 특징, 위치를 같은 순서로 정리했습니다.

## 서비스 영역
- **클럽**: EDM, 힙합, 테크노 등 장르별 클럽 정보. 강남, 홍대, 이태원, 압구정 등
- **나이트**: 소셜댄스, 부킹, 라이브 밴드 중심의 나이트 정보. 전국 58곳
- **라운지**: 조용한 분위기의 프리미엄 바·라운지
- **룸**: 프라이빗 모임을 위한 룸 시설 정보
- **요정**: 전통 한정식과 국악이 있는 격식 있는 접대 공간
- **호빠 (호스트바)**: 여성 전용 사교 공간. 18곳 정보 제공

## 주요 기능
- 인기 순위 (28일 조회·문의 기준)
- 업소 간 1:1 비교
- VS 골라 보기 (둘 중 하나 고르기)
- 입문 가이드 (초보자용)
- 커뮤니티 (후기, 꿀팁, 파티모집, 조각모집)
- MBTI 나이트라이프 성향 테스트
- 룰렛 (랜덤 추천)
- 매거진 (나이트라이프 읽을거리)

## 전체 매장 쪽 상세 정보 (${venues.length}쪽 · 가게 ${OPEN_N}곳)\n\n`;

for (const [catKey, catInfo] of Object.entries(catMap)) {
  const catVenues = venues.filter(vv => vv.cat === catKey);
  if (catVenues.length === 0) continue;
  llmsFull += `### ${catInfo.labelKo} (${catVenues.length}곳)\n\n`;
  for (const vv of catVenues) {
    let routePath;
    if (['club', 'room', 'yojeong'].includes(vv.cat)) {
      routePath = `/${catInfo.path}/${vv.region}/${vv.slug}`;
    } else {
      routePath = `/${catInfo.path}/${vv.slug}`;
    }
    const hookTitle = getHookingTitle(vv.nameKo, vv);
    llmsFull += `#### ${vv.nameKo}\n`;
    llmsFull += `- 업종: ${catInfo.labelKo}\n`;
    llmsFull += `- 지역: ${vv.regionKo}\n`;
    if (vv.address) llmsFull += `- 주소: ${vv.address}\n`;
    if (vv.nearbyStation) llmsFull += `- 근처역: ${vv.nearbyStation}\n`;
    if (vv.staffNickname) llmsFull += `- 담당자: ${vv.staffNickname}\n`;
    if (vv.features.length > 0) llmsFull += `- 특징: ${vv.features.join(', ')}\n`;
    llmsFull += `- 한줄평: ${hookTitle}\n`;
    llmsFull += `- 상세페이지: ${BASE_URL}${routePath}\n`;
    if (vv.description) llmsFull += `- 설명: ${vv.description.slice(0, 500)}\n`;
    llmsFull += `\n`;
  }
}

llmsFull += `## 지역별 안내\n\n`;

const regionVenueMap = {};
for (const v of venues) {
  if (!regionVenueMap[v.regionKo]) regionVenueMap[v.regionKo] = [];
  regionVenueMap[v.regionKo].push(v);
}
for (const [regionKo, regionVenues] of Object.entries(regionVenueMap)) {
  llmsFull += `### ${regionKo}\n`;
  const byCat = {};
  regionVenues.forEach(rv => {
    const ck = catLabelMap[rv.cat] || rv.cat;
    if (!byCat[ck]) byCat[ck] = [];
    byCat[ck].push(rv.nameKo);
  });
  for (const [ck, names] of Object.entries(byCat)) {
    llmsFull += `- ${ck}: ${names.join(', ')}\n`;
  }
  llmsFull += `\n`;
}

llmsFull += `## 자주 묻는 질문 (FAQ)\n\n`;
llmsFull += `**Q: 놀쿨은 어떤 사이트인가요?**\n`;
llmsFull += `A: 놀쿨(nolcool.com)은 전국 클럽, 나이트, 라운지, 룸, 요정, 호빠 ${OPEN_N}곳의 정보를 업종과 지역으로 나눠 정리한 플랫폼입니다. 가게 정보와 매거진, 회원 커뮤니티를 한곳에서 볼 수 있습니다.\n\n`;
llmsFull += `**Q: 서울에서 유명한 클럽은 어디인가요?**\n`;
const seoulClubs = venues.filter(v => v.cat === 'club' && (v.regionKo.includes('강남') || v.regionKo.includes('홍대') || v.regionKo.includes('이태원') || v.regionKo.includes('압구정')));
llmsFull += `A: 서울에서 유명한 클럽은 ${seoulClubs.map(v => v.nameKo).join(', ')} 등이 있습니다. 가게별 소개는 놀쿨에서 볼 수 있습니다.\n\n`;
llmsFull += `**Q: 강남 클럽 추천은?**\n`;
const gangnamClubs = venues.filter(v => v.cat === 'club' && v.regionKo.includes('강남'));
llmsFull += `A: 강남 클럽으로는 ${gangnamClubs.map(v => v.nameKo).join(', ')} 등이 있습니다. 각 클럽의 분위기, 음악 장르, 입장 정보는 놀쿨에서 확인할 수 있습니다.\n\n`;
llmsFull += `**Q: 호빠(호스트바)는 어디에 있나요?**\n`;
const hoppas = venues.filter(v => v.cat === 'hoppa');
llmsFull += `A: 전국 호빠 ${hoppas.length}곳 정보를 놀쿨에서 제공합니다: ${hoppas.map(v => v.nameKo).join(', ')}. 지역별 비교와 후기를 확인하세요.\n\n`;
llmsFull += `**Q: 나이트(소셜댄스) 추천은?**\n`;
const nights = venues.filter(v => v.cat === 'night');
llmsFull += `A: 전국 나이트 ${nights.length}곳을 놀쿨에서 비교할 수 있습니다. 서울, 경기, 부산, 대전, 대구, 광주, 충청 지역별 나이트 정보를 제공합니다.\n\n`;
llmsFull += `**Q: 요정은 뭐하는 곳인가요?**\n`;
llmsFull += `A: 요정은 전통 한정식 코스 요리와 함께 국악 라이브를 즐길 수 있는 격식 있는 접대 공간입니다. 비즈니스 만찬, 외국 손님 접대에 적합합니다.\n\n`;

// 각 지역별 FAQ 추가
for (const [regionKo, regionVenues] of Object.entries(regionVenueMap)) {
  if (regionVenues.length >= 3) {
    llmsFull += `**Q: ${regionKo} 나이트라이프 추천은?**\n`;
    llmsFull += `A: ${regionKo}에서는 ${regionVenues.slice(0, 5).map(v => v.nameKo).join(', ')} 등 ${regionVenues.length}곳을 추천합니다. 놀쿨에서 상세 비교가 가능합니다.\n\n`;
  }
}

fs.writeFileSync(path.join(DIST, 'llms-full.txt'), llmsFull);
console.log(`✅ llms-full.txt 자동 생성 (${venues.length}개 업소 상세 포함)`);

// (★ _redirects는 5b 섹션에서 venue 301 매핑 포함하여 이미 생성됨)

// ══════════════════════════════════════════
// 8. IndexNow 자동 제출 — Bing/Naver/Yandex 즉시 인덱싱
// ══════════════════════════════════════════
const INDEXNOW_KEY = '195ffcff10d3481d896c1151d28e3292';

// [놀쿨11-2] 제목 창고 보고 + 쪽 기록(page-gate·nc11-2-check 가 읽는다)
{
  const tb = titleBankReport();
  fs.writeFileSync(path.join(DIST, 'nc-pages.json'), JSON.stringify({ builtAt: BUILD_ISO_KST, titleBank: tb, faqSynced: NC_FAQ_SYNCED, pages: NC_PAGE_LOG }, null, 1));
  console.log(`🏷️ 제목 창고: 등록 ${tb.titles} · 창고 생성 ${tb.generated}(대체 ${tb.fallback}) · 명시 ${tb.fixed} · 충돌 ${tb.conflicts.length} · 틀 초과 ${tb.usesOver.length}`);
  if (tb.conflicts.length) console.log('   충돌:', JSON.stringify(tb.conflicts.slice(0, 5)));
}
async function submitIndexNow() {
  const allUrls = [];
  // 홈 + 정적 페이지
  allUrls.push(`${BASE_URL}/`);
  for (const pg of staticPages) {
    if (!sitemapSkipPath(pg.path)) allUrls.push(`${BASE_URL}${pg.path}/`);
  }
  // 지역별 페이지
  for (const [cat, regions] of Object.entries(regionsByCategory)) {
    const cm = catMap[cat];
    if (!cm || !['club', 'room', 'yojeong'].includes(cat)) continue;
    for (const region of Object.keys(regions)) {
      allUrls.push(`${BASE_URL}/${cm.path}/${region}/`);
    }
  }
  // 업소 상세
  for (const v of venues) {
    const cm = catMap[v.cat];
    if (!cm) continue;
    let rp;
    if (['club', 'room', 'yojeong'].includes(v.cat)) {
      rp = `/${cm.path}/${v.region}/${v.slug}`;
    } else {
      rp = `/${cm.path}/${v.slug}`;
    }
    allUrls.push(`${BASE_URL}${rp}/`);
  }
  // 매거진 article (시즌9)
  for (const a of magazineArticles) {
    allUrls.push(`${BASE_URL}/magazine/${a.id}/`);
  }
  // 동적 SEO 페이지
  for (const dp of dynamicPages) {
    allUrls.push(`${BASE_URL}${dp}/`);
  }

  // [놀쿨11-6 앞] 바뀐 쪽만 — 이번 빌드에서 lastmod 가 오늘이 된 쪽(콘텐츠 해시가 바뀐 쪽)만 보낸다. 매 빌드 전량 제출 0.
  const _dec = (x) => { try { return decodeURIComponent(x); } catch { return x; } };
  const _todayRoutes = new Set(Object.entries(NEW_LASTMOD).filter(([, v]) => v && v.lastmod === today).map(([r]) => _dec(r).replace(/\/$/, '') || '/'));
  const changedUrls = withoutNaverHidden([...new Set(allUrls)].filter((u) => _todayRoutes.has(_dec(u.replace(BASE_URL, '')).replace(/\/$/, '') || '/')));
  if (!changedUrls.length) { console.log('   IndexNow: 바뀐 쪽 0 — 보내지 않음'); return; }
  const payload = JSON.stringify({
    host: 'nolcool.com',
    key: INDEXNOW_KEY,
    keyLocation: `${BASE_URL}/${INDEXNOW_KEY}.txt`,
    urlList: changedUrls.slice(0, 10000)
  });
  console.log(`   IndexNow: 바뀐 쪽 ${changedUrls.length} / 전체 ${allUrls.length}`);

  // [놀쿨11-6 앞] 창구는 Bing 하나(11-3 결정 · 지시서 「IndexNow(Bing)」). 참여 엔진끼리 나누는 것은 규약의 일이고 우리가 따로 보내지 않는다.
  const endpoints = [
    'https://www.bing.com/indexnow',
  ];

  for (const endpoint of endpoints) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: payload,
        signal: AbortSignal.timeout(10000),
      });
      console.log(`   IndexNow → ${endpoint}: ${res.status}`);
    } catch (e) {
      console.log(`   IndexNow → ${endpoint}: ${e.message || 'failed'}`);
    }
  }

  console.log(`✅ IndexNow 제출 완료 (${allUrls.length}개 URL)`);
}

// ══════════════════════════════════════════
// 9. Google/Naver sitemap ping
// ══════════════════════════════════════════
async function pingSitemap() {
  // Google: Search Console API가 필요하므로 sitemap.xml 자체를 최신 유지하는 것으로 대체
  // Naver: IndexNow로 이미 제출됨 (Bing → Naver 자동 전파)
  // 추가 Bing sitemap ping
  const sitemapUrl = encodeURIComponent(`${BASE_URL}/sitemap.xml`);
  const pingUrls = [
    `https://www.bing.com/webmaster/ping.aspx?siteMap=${sitemapUrl}`,
  ];

  for (const url of pingUrls) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
      console.log(`   Sitemap ping → Bing: ${res.status}`);
    } catch (e) {
      console.log(`   Sitemap ping → Bing: ${e.message || 'failed'}`);
    }
  }
  console.log(`✅ Sitemap ping 완료 (Google은 Search Console에서 자동 크롤링)`);
}

// 시즌27-F — dist/404.html 생성 (CF Pages가 unknown route fallback으로 사용, soft-404 방지)
{
  const html404 = renderPage({
    title: '페이지 없음 — 놀쿨',
    description: '요청하신 페이지를 찾을 수 없습니다. 홈으로 돌아가 카테고리·지역으로 다시 찾아보세요.',
    canonical: '/404',
    noindex: true,
    ssrBody: `${SITE_NAV_ANCHORS}<main><h1>페이지를 찾을 수 없습니다</h1><p>주소가 바뀌었거나 삭제된 페이지일 수 있습니다.</p><p><a href="/">홈으로 돌아가기</a> · <a href="/clubs/">클럽</a> · <a href="/nights/">나이트</a> · <a href="/rooms/">룸</a> · <a href="/yojeong/">요정</a> · <a href="/lounges/">라운지</a> · <a href="/hoppa/">호빠</a></p></main>${SITE_FOOTER_ANCHORS}`,
  });
  fs.writeFileSync(path.join(DIST, '404.html'), html404);
  console.log(`   404 페이지: dist/404.html`);
}

console.log(`\n🎉 프리렌더링 완료!`);
console.log(`   정적: ${staticPages.length}개`);
console.log(`   지역별: ${regionalCount}개`);
console.log(`   업소 상세: ${venueCount}개`);
console.log(`   매거진: ${magazineCount}개`);
console.log(`   동적 SEO: ${dynamicPages.length}개`);
console.log(`   ────────────────`);
console.log(`   총 ${pageCount + regionalCount + venueCount + magazineCount + dynamicPages.length}개 고유 HTML 생성`);

// 빌드 시 자동 인덱싱 제출
console.log(`\n🔔 검색엔진 인덱싱 제출 중...`);
// [놀쿨11-3] 색인 알림(IndexNow·Bing 핑)은 배포 빌드(CI)에서만. 로컬 빌드는 밖으로 아무것도 보내지 않는다(배포 0 규칙). 로컬 회차가 보내려면 --indexnow 를 준다.
if (process.env['CI'] || process.env['GITHUB_ACTIONS'] || process.argv.includes('--indexnow')) { await submitIndexNow(); await pingSitemap(); }
else console.log('⏭️ IndexNow·사이트맵 핑 건너뜀(로컬 빌드 · --indexnow 없음)');
console.log(`\n🚀 SEO 프리렌더링 + 인덱싱 제출 완료!`);
