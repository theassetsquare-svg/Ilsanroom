#!/usr/bin/env node
// 놀쿨 dist HTML 감사 — vite build + prerender-seo 직후 실행
// 위반 시 exit 1로 빌드/배포 중단.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const ROOT = process.argv[2] || 'dist';
const stripHtml = (h) => h.replace(/<script[\s\S]*?<\/script>/gi, '')
  .replace(/<style[\s\S]*?<\/style>/gi, '')
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&[a-z#0-9]+;/gi, ' ')
  .replace(/\s+/g, ' ').trim();

function walk(dir, acc = []) {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    const s = statSync(p);
    if (s.isDirectory()) walk(p, acc);
    else if (e.endsWith('.html')) acc.push(p);
  }
  return acc;
}

const files = walk(ROOT);
console.log(`📂 ${ROOT} HTML ${files.length}개 감사 시작…`);

// ★ 위험단어(불법 연관·SEO 페널티) — dist 본문/타이틀 전수 차단 (재발 방지 게이트).
//   매핑 가이드: 밤문화/유흥→나이트라이프 · 노래방→가라오케 · 룸살롱/룸싸롱→프라이빗룸 · 초이스→셀렉션
// 2026-07-08: '밤 문화' 등 띄어쓰기 변형이 includes() 게이트를 우회해 라이브 유입 → regex로 전환.
const DANGEROUS = [
  { w: '밤문화', re: /밤\s?문화/ },
  { w: '유흥', re: /유흥/ },
  { w: '룸살롱', re: /룸\s?살롱/ },
  { w: '룸싸롱', re: /룸\s?싸롱/ },
  { w: '노래방', re: /노래\s?방(?!송)/ },
  { w: '초이스', re: /초이스/ },
];
// owner 승인 예외: { '/some/url/': ['초이스'] } 형태로 URL별 허용 단어 등록 (기본 0건 — dist는 깨끗해야 함).
const DANGEROUS_EXCEPTIONS = {};

// 문 닫은 곳(closed · unclear)은 영업 중인 가게라고 알리면 안 되므로 LocalBusiness 를 요구하지 않는다
const CLOSED_SLUGS = Object.entries(JSON.parse(readFileSync('src/data/venue-own-text.json', 'utf8')))
  .filter(([, v]) => v.closed).map(([slug]) => slug);
const issues = [];
const titleMap = new Map();

for (const f of files) {
  const html = readFileSync(f, 'utf8');
  /* ★ 2026-08-25 — 경로 구분자를 슬래시로 통일한다.
     윈도우에서는 relative() 가 "dist\index.html" 처럼 역슬래시를 준다.
     그러면 아래 isHome·is404 판정과 url 계산이 전부 어긋나,
     홈과 404 를 예외로 두는 규칙이 안 먹어 **정상인 페이지가 위반으로 잡힌다**.
     리눅스(배포 서버)에서는 통과하고 윈도우에서만 실패해 원인을 찾기 어렵다. */
  const rel = relative('.', f).split(sep).join('/');
  const isHome = rel === `${ROOT}/index.html` || rel === 'dist/index.html';
  const is404 = /\/404\.html$/.test(rel);
  const url = rel.replace(/^dist\//, '/').replace(/\/index\.html$/, '/').replace(/^\//, '/');
  const add = (sev, msg) => issues.push({ url, sev, msg });

  const titleM = html.match(/<title>([^<]*)<\/title>/);
  const title = titleM ? titleM[1].trim() : '';
  if (!title) add('ERR', 'title 누락');
  else {
    if (title.length > 60) add('WARN', `title ${title.length}\uc790 (60\uc790 \ud55c\uacc4)`);
    const tokens = title.replace(/[\u2014\-\u00b7,!?:|]/g, ' ').split(/\s+/).filter(t => t.length >= 2);
    const seen = new Map();
    for (const t of tokens) seen.set(t, (seen.get(t) || 0) + 1);
    const exactDup = [...seen.entries()].filter(([, n]) => n >= 2).map(([w]) => w);
    const standaloneShort = tokens.filter(t => /^[\uac00-\ud7a3]{2,3}$/.test(t));
    const longCompound = tokens.filter(t => /^[\uac00-\ud7a3]{4,}$/.test(t));
    const partialDup = [];
    for (const k of new Set(standaloneShort)) {
      if (longCompound.some(L => L.includes(k))) partialDup.push(k);
    }
    if (exactDup.length || partialDup.length) {
      add('ERR', `title \uc911\ubcf5\ub2e8\uc5b4 [${[...exactDup, ...partialDup].join(', ')}]`);
    }
    if (!isHome && !is404 && /\ub180\ucfe8/.test(title)) add('ERR', `title \ub0b4 "\ub180\ucfe8"`);
    titleMap.set(title, (titleMap.get(title) || []).concat(url));
  }

  // content 값에 single-quote가 들어가는 경우가 있어 같은 따옴표만 종결자로 사용
  const descM = html.match(/<meta\s+name=["']description["']\s+content="([^"]*)"/)
              || html.match(/<meta\s+name=["']description["']\s+content='([^']*)'/);
  const desc = descM ? descM[1].trim() : '';
  if (!desc) add('ERR', 'meta description \ub204\ub77d');
  else if (desc.length > 165) add('WARN', `description ${desc.length}\uc790`);

  const canon = html.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/);
  if (!canon) add('ERR', 'canonical \ub204\ub77d');
  else if (/ilsanroom\.pages\.dev/.test(canon[1])) add('ERR', `canonical \ud558\ub4dc\ucf54\ub4dc ilsanroom`);

  if (!/og:image/.test(html)) add('ERR', 'og:image \ub204\ub77d');

  const isVenueDetail = /\/(clubs|nights|rooms|yojeong|lounges|hoppa)\/[^/]+\/[^/]+\//.test(url)
    || /\/(nights|lounges|hoppa)\/[^/]+\//.test(url);
  if (isVenueDetail && !/application\/ld\+json/.test(html)) add('ERR', 'venue detail JSON-LD \ub204\ub77d');

  // venue detail: title 맨 앞 토큰이 H1 첫 단어와 일치해야 함 (가게이름 노출 우선순위)
  if (isVenueDetail && title) {
    const h1m = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    const h1 = h1m ? stripHtml(h1m[1]).trim() : '';
    const titleHead = title.split(/[\s\u2014\-\u00b7|:]+/)[0];
    const h1Head = h1.split(/[\s\u2014\-\u00b7|:(\(]+/)[0];
    if (titleHead && h1Head && titleHead !== h1Head && !h1Head.includes(titleHead) && !titleHead.includes(h1Head)) {
      add('WARN', `title \uba3c\uc55e "${titleHead}" \u2260 H1 \uba3c\uc55e "${h1Head}" (\uac00\uac8c\uc774\ub984 \ub178\ucd9c \ud655\uc778)`);
    }
  }

  if (!/<h1[\s>]/i.test(html)) add('ERR', 'H1 \ub204\ub77d');

  const body = stripHtml(html);
  // "\ub9cc\uc6d0"\uc740 \uac00\uaca9 \ub178\ucd9c \ucee8\ud14d\uc2a4\ud2b8\uc5d0\uc11c\ub9cc \ucc28\ub2e8. \ud61c\ud0dd(\ucc28\ube44/\uc774\ubca4\ud2b8) \ucee8\ud14d\uc2a4\ud2b8\ub294 \ud5c8\uc6a9 (\uc2dc\uc98c82)
  const PRICE = ['\uc785\uc7a5\ub8cc', '\uac00\uc131\ube44', '\uc2dc\uc138', '\uac00\uaca9\ub300'];
  for (const w of PRICE) if (body.includes(w)) add('ERR', `\ubcf8\ubb38 \uac00\uaca9\ub2e8\uc5b4 "${w}"`);
  const MANWON_PRICE_RE = /(\ub8f8\ube44|\uae30\ubcf8\ub8cc|\ubcf4\uc99d\uae08|\uc138\ud305\ube44|\uc785\uc7a5(?!\s*\uac00\ub2a5)|\uba54\ub274|\uc694\uae08|\uac00\uaca9|\ucf54\uc2a4)\s*[\d\uc77c\uc774\uc0bc\uc0ac\uc624\uc721\uce60\ud314\uad6c\uc2ed\ubc31\ucc9c]*\ub9cc\uc6d0|[\d\uc77c\uc774\uc0bc\uc0ac\uc624\uc721\uce60\ud314\uad6c\uc2ed\ubc31\ucc9c]+\s*\ub9cc\uc6d0\s*(\ubd80\ud130|\uc774\uc0c1|\uc774\ud558|\uc120|\ub300|\uc9dc\ub9ac|\uc0c1\ub2f9)|\ub9cc\uc6d0\ub300(?![\uac00-\ud7a3])/;
  if (MANWON_PRICE_RE.test(body)) add('ERR', `\ubcf8\ubb38 \uac00\uaca9 \ucee8\ud14d\uc2a4\ud2b8 "\ub9cc\uc6d0" \ub178\ucd9c`);

  const BANNED_RE = [
    /2\ucc28\s*(\uc11c\ube44\uc2a4|\ubaa8\uc784|\ucf5c|\uac00\ub2a5|\uac00\uaca9|\ube44\uc6a9|\uc9c4\ud589|\uc5f0\uacc4|\uc57d\uc18d|\uc7a5\uc18c)/,
    /\ubb34\ub8cc\s*\uccb4\ud5d8/, /\ubd80\ubaa8\ub2d8\s*\uc0dd\uc2e0/, /\uc0c1\uacac\ub840/,
    /\uac00\uc871\s*\ubaa8\uc784/, /\ub3cc\uc794\uce58/, /\uacb0\ud63c\s*\uae30\ub150\uc77c/
  ];
  for (const re of BANNED_RE) if (re.test(body)) add('ERR', `\ubcf8\ubb38 \uae08\uc9c0\ub2e8\uc5b4 /${re.source}/`);

  // ★ 위험단어 게이트 — owner 예외 외 1건이라도 dist 본문/타이틀에 있으면 배포 차단
  const allow = DANGEROUS_EXCEPTIONS[url] || [];
  for (const { w, re } of DANGEROUS) {
    if (re.test(body) && !allow.includes(w)) add('ERR', `본문 위험단어 "${w}" (불법 연관·SEO 페널티)`);
  }

  // ★ 출처 없는 랭킹 근거 게이트 (2026-07-08) — 후기·재방문·조회수 데이터 0인데
  //   "매일 자동 갱신 / 재방문 데이터·기준 / 조회수 기준" 주장 = 신뢰규칙 위반 → 배포 차단.
  //   "실시간 랭킹"은 실투표(venue_votes) 기반 /ranking 페이지에서만 허용.
  const FAKE_BASIS = [
    { w: '매일 자동 갱신', re: /매일\s?자동\s?갱신/ },
    { w: '재방문 데이터/기준', re: /재방문\s?(데이터|기준)/ },
    { w: '조회수 기준', re: /조회수\s?기준/ },
  ];
  for (const { w, re } of FAKE_BASIS) {
    if (re.test(body)) add('ERR', `출처 없는 랭킹 근거 "${w}" (가짜 신선도·통계 주장)`);
  }
  if (/실시간\s?랭킹/.test(body) && !/^\/ranking\/?$/.test(url)) add('ERR', '출처 없는 "실시간 랭킹" 주장 (/ranking 외 금지)');

  if (!isHome) {
    const cnt = (body.match(/\ub180\ucfe8/g) || []).length;
    if (cnt >= 12) add('WARN', `\ubcf8\ubb38 "\ub180\ucfe8" ${cnt}\ud68c`);
  }

  const iframes = html.match(/<iframe[^>]*src=["'][^"']+["'][^>]*>/g) || [];
  for (const i of iframes) {
    if (/(map\.kakao|map\.naver|maps\.google|kakao\.com\/map|naver\.com\/map)/.test(i)) {
      add('ERR', '\uc9c0\ub3c4 iframe'); break;
    }
  }

  if (/(thum\.io|microlink\.io|screenshotone)/.test(html)) add('ERR', '3rd-party \uc774\ubbf8\uc9c0');

  // 시즌55 — Google Rich Results "FAQPage/Organization/NightClub 중복" 회귀 차단
  // 별도 <script type="application/ld+json"> 블록에서 root @type이 2회 이상 등장하면 ERR.
  const ldRe = /<script\s+type=["']application\/ld\+json["']\s*>([\s\S]*?)<\/script>/gi;
  const rootTypeCounts = {};
  let fakeRating = false;
  let ldMatch;
  while ((ldMatch = ldRe.exec(html))) {
    // ★ 가짜 별점 게이트 — 검증된 실제 후기 없이 aggregateRating/ratingValue/reviewCount 박으면 Google fake-review 정책 위반.
    if (/"aggregateRating"|"ratingValue"|"reviewCount"/.test(ldMatch[1])) fakeRating = true;
    try {
      const parsed = JSON.parse(ldMatch[1]);
      const items = Array.isArray(parsed) ? parsed : [parsed];
      for (const it of items) {
        if (it && typeof it === 'object' && it['@type']) {
          const t = Array.isArray(it['@type']) ? it['@type'].join('+') : it['@type'];
          rootTypeCounts[t] = (rootTypeCounts[t] || 0) + 1;
        }
      }
    } catch {
      add('ERR', 'JSON-LD parse \uc2e4\ud328');
    }
  }
  for (const [t, c] of Object.entries(rootTypeCounts)) {
    if (c >= 2) add('ERR', `JSON-LD root @type "${t}" \uc911\ubcf5 ${c}\uac1c (Google Rich Results \uacbd\uace0)`);
  }
  if (fakeRating) add('ERR', '가짜 별점(aggregateRating/ratingValue) — 검증 후기 없이 평점 발행 금지');

  // ★ 렌더 아티팩트 게이트 (2026-06-06) — 미치환 템플릿 변수·자료형 누수가 사용자 본문에 노출되면 배포 차단.
  //   "[object Object]"·"${...}"·"{{...}}"·standalone undefined/NaN 은 published 한국어 카피에 절대 등장 X.
  //   <main> 가시 텍스트만 검사(스크립트/JSON-LD 노이즈 제외) → false-positive 0.
  {
    const mainM = html.match(/<main id="main-content">[\s\S]*?<\/main>/);
    const mainVis = mainM ? stripHtml(mainM[0]) : body;
    const ARTIFACTS = [
      [/\[object Object\]/, '[object Object]'],
      [/\$\{[^}]*\}/, '미치환 템플릿 리터럴 ${…}'],
      [/\{\{[^}]{0,40}\}\}/, '미치환 머스태시 {{…}}'],
      [/\bundefined\b/, 'undefined 누수'],
      [/\bNaN\b/, 'NaN 누수'],
    ];
    for (const [re, label] of ARTIFACTS) if (re.test(mainVis)) add('ERR', `렌더 아티팩트 "${label}"`);
  }

  // ★ 업소 상세 엔티티 게이트 — 신규 업소 자동 적용 (LocalBusiness·직답·FAQ 미달 시 배포 차단)
  if (isVenueDetail) {
    const LB = ['NightClub', 'BarOrPub', 'Restaurant', 'EntertainmentBusiness'];
    const isClosed = CLOSED_SLUGS.some(slug => url.endsWith(`/${slug}/`));
    if (!isClosed && !LB.some(t => rootTypeCounts[t])) add('ERR', 'venue LocalBusiness 스키마 누락 (NightClub/BarOrPub/Restaurant/EntertainmentBusiness)');
    if (!rootTypeCounts['FAQPage']) add('ERR', 'venue FAQPage 스키마 누락');
    if (!/class=["'][^"']*\bssr-answer\b[^"']*["']/.test(html)) add('ERR', 'venue 상단 직답 블록(.ssr-answer) 누락');
  }

  // ★ [D] 스키마↔화면 일치 게이트 (STEP 1) — 화면에 보이는 Q&A(visible <dl><dt><dd>)가 있으면
  //   반드시 동일 내용을 담은 FAQPage JSON-LD가 같이 있어야 한다(창작·불일치 0).
  //   화면엔 FAQ가 보이는데 FAQPage 스키마가 없으면 = AI/Google이 인용 못 하는 반쪽 → 배포 차단.
  //   지역/집계 페이지(/clubs/:region, /region/:r, /region/:r/:cat)에 단일 배열 소스로 둘 다 생성됨을 강제.
  {
    const hasVisibleFaq = /자주 묻는 질문/.test(body) && /<dt[\s>]/.test(html) && /<dd[\s>]/.test(html);
    if (hasVisibleFaq && !rootTypeCounts['FAQPage']) {
      add('ERR', '화면에 Q&A(자주 묻는 질문 dl)가 보이는데 FAQPage JSON-LD 누락 (스키마↔화면 불일치)');
    }
  }
}

for (const [t, urls] of titleMap) {
  if (urls.length >= 5 && t) {
    issues.push({ url: '(\ub2e4\uc218)', sev: 'WARN', msg: `\uc911\ubcf5 title ${urls.length}\ud398\uc774\uc9c0: ${t.slice(0, 40)}` });
  }
}

const errCnt = issues.filter(i => i.sev === 'ERR').length;
const warnCnt = issues.filter(i => i.sev === 'WARN').length;
console.log(`\n\ud83d\udcca \uacb0\uacfc: ${files.length} HTML / \ud83d\uded1 ERR ${errCnt} / \u26a0\ufe0f  WARN ${warnCnt}`);

if (issues.length) {
  const byUrl = new Map();
  for (const i of issues) {
    if (!byUrl.has(i.url)) byUrl.set(i.url, []);
    byUrl.get(i.url).push(i);
  }
  let printed = 0;
  for (const [u, list] of byUrl) {
    if (printed >= 50) { console.log(`\u2026 (+${byUrl.size - 50}\uac1c \ud398\uc774\uc9c0 \ub354)`); break; }
    console.log(`\n${u}`);
    for (const i of list) console.log(`  ${i.sev === 'ERR' ? '\ud83d\uded1' : '\u26a0\ufe0f'} ${i.msg}`);
    printed++;
  }
}

if (errCnt > 0) { console.error(`\n\u274c ERR ${errCnt}\uac74 \u2192 \ubc30\ud3ec \ucc28\ub2e8`); process.exit(1); }
console.log(`\n\u2705 dist \uac10\uc0ac \ud1b5\uacfc (WARN ${warnCnt}\uac74)`);
process.exit(0);
