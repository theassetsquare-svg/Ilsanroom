#!/usr/bin/env node
/**
 * [놀쿨11-2] 쪽 게이트 하나 — dist 466쪽 전수. 위성 page-gate.mjs 와 이름을 맞췄다(규칙은 놀쿨 명세 11-1 4절).
 *
 *   막음(하나라도 걸리면 exit 1 = 배포 금지):
 *     T1 제목 없음 · T2 제목 동일 · T3 제목 3-gram 유사 0.8↑ · T4 후킹 부분 동일 4쪽 이상(같은 틀 3쪽까지) · T5 후킹 0(analyzeHook)
 *     H1 H1 1개가 아님 · (옛 H2 「H1 = 제목이면 막음」은 34-1 에서 G2 로 뒤집힘) · D1 설명 없음/제목과 같음
 *     S1 숨김 SSR(1px clip) · S2 완독 뼈대(조각·순서) · S3 FAQ 화면 dl ≠ FAQPage JSON-LD
 *     L1 내부 링크 새 창 · L2 canonical ≠ 주소 · A1 tel 링크 있는데 광고 라벨 없음
 *     W1 금칙어(가격 단어·자리표시) · N1 네이버 수집 코드 0(놀쿨은 구글+AI)
 *   [놀쿨11-3] J1 JSON-LD 파싱 오류 · J2 유형별 필수 마크업(가게 LocalBusiness류+Breadcrumb · 목록/허브 CollectionPage|ItemList+Breadcrumb · 매거진 Article+Breadcrumb · 홈 WebSite+Organization)
 *                 J3 사실 일치(가게 name=본문 이름 · telephone ⇒ tel 링크 · openingHours ⇒ 본문 영업시간 · Breadcrumb 마지막 = 이 주소) · J4 가짜 평점·후기 속성 0 · J5 DiscussionForumPosting 은 글 0 인 게시판에 0
 *                 O1 og:title·og:description·og:image · S4 세이프서치 안전(성적 묘사·성매매·노출 표현 0 · 위험어 미러) · L3 본문 내부 링크 ≥ 10 · L4 허브(지역·업종) 링크 있음
 *   [놀쿨12-2] A2 명단 밖 번호 · A3 금지 낱말(신실장·WT창민 · 흔한 낱말 천사·태양·둘리·따봉·수빈은 번호와 붙을 때만) · A4 일산 총책임자 두 쪽만 · A5 그림(판정표 밖 가게 사진 · 금지 그림 해시)
 *   [놀쿨26-1] 놀쿨 전용 광고주 명단(src/data/advertisers.nolcool.json · 따봉)은 명단에 적힌 쪽에서만 A2·A3 통과 — 그 밖의 쪽에서는 그대로 막음
 *   [놀쿨44-1 · 대표님 2026-10-11 18:09] 옛 A4(「일산 총책임자 번호는 두 가게 쪽에만」)를 뒤집음 — A4 010-4117-5556 은 어느 쪽에도 0(꼴 가리지 않음 · 스크립트·JSON-LD 포함)
 *                 A3 금지 낱말이 명단 닉네임이면 그 명단 쪽에서만 통과 · A6 제목(title · og:title · h1)에 명단 titleWords 가 든 쪽 = 명단 쪽이어야 하고 그 광고주의 광고 카드(등록된 카드 그림 · tel 링크 · 닉네임 · 「광고」 표시)가 있어야 함
 *                 A7 제목에 「일산명월관」·「일산요정」·「일산룸」이 든 쪽(과 쪽 카드 표의 광고문의 쪽) = 번호·tel 링크 0 · 등록된 광고문의 카드 그림 · A8 쪽 카드 표(src/lib/venue-file-ver.mjs PAGE_CARD)와 제목·명단이 어긋남
 *                 A2·A3·A4·A6·A7 은 사이트맵 밖 쪽(색인 제외 태그 · 합친 지역 쪽)까지 dist 전부를 본다
 *   [놀쿨70-1 · 대표님 2026-11-07 19:53 · 11-08 22:0x] 쪽으로만 묶인 광고 카드(명단 줄에 titleWords 없음 · 그 줄의 pages = 일산룸 가게 쪽 · 일산 지역 쪽) — 그 두 쪽은 A 갈래(A6 잣대 그대로)로 보고,
 *                 그 줄의 닉네임 줄·가게 이름+닉네임 글자(「일산룸 총책임자」)는 그 두 쪽에서만 A3·A4 통과 · 금지 번호 (BANNED_NUMBER_RE · BANNED_DIGITS 의 옛 번호) 은 어디든 그대로 막음
 *   [일산74-1 · 대표님 2026-11-11 13:2x] 일산 담당 광고 해지 — 명단에서 일산 두 줄이 빠졌다: 제목에 「일산명월관」·「일산요정」·「일산룸」이 든 쪽과 쪽 카드 표의 일산 쪽은 모두 A7(광고문의 카드 · 번호 0) · 그 닉네임은 금지 낱말 그대로라 어느 쪽에도 0(글 파일 묶음 js·txt·xml 도 A3)
 *   [일산76-1 · 대표님 2026-11-13 13:30 · 13:48] 일산 두 줄이 명단에 다시 들어왔다(새 번호 · 닉네임 줄 「일산룸 총책임자 …」·「일산요정 총책임자 …」): 그 열두 쪽은 A6(광고 카드) · 금지 낱말·옛 담당 줄 글자는 그 줄의 닉네임 줄 꼴 그대로, 그 줄의 쪽에서만 통과(닉네임 줄 밖 · 다른 쪽 · 글 파일은 그대로 막음) ·
 *                 옛 일산 담당 번호(뒤 여덟 자리 해시로 견줌)·옛 유튜브 이름은 일산 쪽을 포함해 어느 쪽·어느 글 파일에도 0 · 세 가게가 섞인 일산 지역 쪽은 명단 untitledPages 로 묶는다
 *   [놀쿨11-4] M1 「다음에 볼 곳」 모듈 안 같은 주소 2번 · M2 가게 쪽 모듈 7칸 미만 · M3 모듈 링크 새 창 · M4 저장 버튼 없는 가게 쪽
 *   [놀쿨34-1 · 노출34 연구표 G2~G7] G2 H1 = 제목 글자 그대로 · og:title = 제목(11-2 의 「H2 H1 = 제목이면 막음」을 뒤집음 — 충돌 C5 · 구글 title-link 「제목 글자를 첫 보이는 h1 에」)
 *                 G3 첫 그림 = og:image 와 같은 파일(data URI 아님 · 치수 속성 = 파일의 실제 치수 · 가로 1200 이상 · fetchpriority=high · alt 있음 · <picture> 로 감쌌으면 가벼운 판 = 같은 카드의 -w1200.webp 하나 · 있는 파일 · 같은 치수)
 *                 G4 hreflang 0 · nosnippet/data-nosnippet 0 · max-snippet 은 -1 만 · rating 메타 0 · max-image-preview:large
 *                 G6 「정보 확인: YYYY-MM-DD」는 가게 쪽에 0~1곳(출처 장부 fetchedAt 과 같은 날 · 장부에 없으면 0) · 빌드 날짜 문구 0 · 날짜 메타·매거진 수정일 = lastmod
 *                 G7 가게 LD 전화 +82-… · addressCountry KR · 자정 넘는 영업 spec 을 둘로 쪼개지 않음 · priceRange 100자 미만 · 맨 위 Organization 은 홈에만 · logo 는 있는 파일
 *   품질(경고만 · exit 0): Q1 제목 40자 초과 · Q2 본문 글자 하한(가게 1,700 · 목록/허브 2,000) · Q3 H2 5개 미만 · Q4 본문 내부 링크 12~25 밖(11-4 목표 · 실측 중앙 가게 16·허브 9)
 *
 *   순수 함수 gatePage(html, ctx) 를 nc11-2-check 가 그대로 쓴다. 파일을 쓰지 않는다(보고 JSON 은 --out=).
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { analyzeHook } from './lib/hook-detector.mjs';
import { normalize, grams3, jaccard, hookPart, SIM_LIMIT } from './lib/title-bank.mjs';
import { checkSkeleton } from './skeleton/index.mjs';
import { PAGE_CARD, pageKey, pageCardOf, ogVer, ogOwnVer, OG_OWN_PAGE_VER, OG_FILE_VER, MAGAZINE_OG } from '../src/lib/venue-file-ver.mjs'; // [놀쿨44-1] 쪽 카드 표 · 가게 카드 판 — 프리렌더와 같은 한 자리
import { HOME_AD_CARDS, venuePath } from '../src/lib/home-ad-cards.mjs'; // [놀쿨86-1 · 대표님 11-22 18:26] 홈 광고주 진열장 — 화면 · 프리렌더와 같은 한 자리
import { isAdVenue, isListCardAd, isListed } from '../src/lib/venue-order.mjs';
const CLOSED_SLUGS = new Set(Object.entries((() => { try { return JSON.parse(fs.readFileSync('src/data/venue-own-text.json', 'utf8')); } catch { return {}; } })())
  .filter(([, v]) => v.closed).map(([slug]) => slug));

const DIST = process.argv.find((a) => a.startsWith('--dist='))?.slice(7) || 'dist';
const OUT = process.argv.find((a) => a.startsWith('--out='))?.slice(6) || '';
const PRICE_WORDS = ['만원', '입장료', '가성비', '시세', '가격대'].map((w) => w); // 사이트 규칙: 가격 단어 전면 금지
// 「만원」은 저장소 nolcool-guard.mjs 와 같은 잣대 — 가격 노출 문맥(룸비·기본료·입장 N만원 …)만 막고 혜택 문맥(차비·쿠폰)은 둔다
const MANWON_PRICE_RE = /(룸비|기본료|보증금|세팅비|입장(?!\s*가능)|메뉴|요금|가격|코스)\s*[\d일이삼사오육칠팔구십백천]*만원|[\d일이삼사오육칠팔구십백천]+\s*만원\s*(부터|이상|이하|선|대|짜리|상당)|만원대(?![가-힣])/;
const PLACEHOLDER_RE = /\{\{|\bTODO\b|undefined|NaN|\[object Object\]|lorem ipsum/;
// [놀쿨12-2 R10 · 2026-09-27] 연락처 금지 목록 — 쪽에 나오는 전화번호는 가게 자료(src/data/venues.ts)의 staffPhone(= 광고주 명단 · StickyPhoneBar 와 같은 기준)
//   만 허용한다. 번호를 하나씩 막는 대신 허용 밖 번호를 전부 막는다(새 명단 밖 번호도 걸린다).
//   신실장 · WT창민 같은 옛 닉네임은 번호가 없어도 막는다. 흔한 낱말(천사·태양 등)은 막지 않는다.
//   [놀쿨44-1 · 대표님 2026-10-11 18:09] 금지 낱말이 놀쿨 명단(아래 PAGE_ONLY)의 닉네임이면 그 명단 쪽에서만 통과한다 · [일산74-1 · 대표님 2026-11-11 13:2x] 일산 담당 광고 해지로 그 닉네임은 명단에 없다 → 어느 쪽에서도 막힘. → [일산76-1 · 대표님 2026-11-13] 그 닉네임 줄이 명단에 다시 있다 — 닉네임 줄 꼴 그대로, 그 줄의 쪽에서만 통과(contactProblems 의 bare).
//   옛 「일산 총책임자」 번호는 허용 목록에서 뺐다 — 이제 어느 쪽에도 없어야 한다(아래 BANNED_NUMBER_RE).
const ALLOWED_PHONES = (() => {
  const set = new Set();
  try { for (const m of fs.readFileSync('src/data/venues.ts', 'utf8').matchAll(/staffPhone:\s*'([^']+)'/g)) set.add(m[1].replace(/\D/g, '')); } catch {}
  return set;
})();
const PHONE_RE = /(?<![\d.])(?:01[016789][-. ]?\d{3,4}[-. ]?\d{4}|0(?:2|[3-6][1-5]|70|50\d)[-. )]\d{3,4}[-. ]\d{4}|1[5-8]\d{2}[-. ]\d{4})(?![\d.])/g;
const FORBIDDEN_WORDS = ['신실장', 'WT창민', 'W.T창민'];
// [놀쿨44-1 · 대표님 2026-10-11 18:09] 금지 번호 — 옛 「일산룸 총책임자」 번호. 붙임·줄표·점·빈칸·+82 어느 꼴이든 쪽 어디에도 0(12-2 의 「두 가게 쪽에만」을 뒤집음)
const BANNED_NUMBER_RE = /4117[-. )]*5556/;
// [놀쿨44-1 · 새 맥락 검토 2026-10-11] 번호를 어떤 꼴로 써도(끊김 없는 빈칸 · 긴 줄표 · 가운뎃점 · 빗금 · 사이에 낀 태그 · 전각 숫자 · %2D) 한 덩이 숫자로 보게 —
//   숫자와 숫자 사이의 구분 글자만 걷어낸다(글자·쉼표·쌍점은 그대로라 날짜·좌표·값이 번호로 붙지 않는다). 박아 넣은 그림(data:)과 그림 경로 글(<svg>)은 뺀다.
const toAsciiDigits = (s) => String(s).replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/&#(4[89]|5[0-7]);/g, (_, n) => String.fromCharCode(+n)).replace(/&#x3([0-9]);/gi, '$1');
// [일산76-1 검토 C1] 눈에 안 보이는 글자(폭 없는 빈칸 U+200B~200D · U+2060 · U+FEFF · 부드러운 줄표 U+00AD)는 먼저 걷어낸다 · 전각 줄표·점·빗금·괄호(U+FF0D · FF0E · FF0F · FF08 · FF09)와 &shy; · &zwnj; · &zwj; 도 구분 글자로 본다.
const INVISIBLE_RE = /[\u200B-\u200D\u2060\uFEFF\u00AD]/g;
const DIGIT_SEP_RE = /(?<=\d)(?:<[^>]{0,200}>|&(?:nbsp|ndash|mdash|minus|middot|shy|zwnj|zwj|hyphen|dash|#x?[0-9a-fA-F]{2,6});|%2D|%20|[\s\-‐-―−·ㆍ./)(\uFF0D\uFF0E\uFF0F\uFF08\uFF09]){1,6}(?=\d)/gi;
//   그림 경로 값(d="M4 11.7 …" · points · viewBox — 화면에 글자로 보이지 않는다)은 숫자가 빈칸·점으로 이어져 우연히 번호 꼴이 될 수 있어 뺀다.
const PATH_NOISE_RE = /\b(?:d\s*[=:]\s*(?:"[Mm][^"]*"|'[Mm][^']*')|(?:points|viewBox)\s*[=:]\s*(?:"[^"]*"|'[^']*'))/g;
export const squashDigits = (html, opt = {}) => { const s = String(html || '').replace(INVISIBLE_RE, '').replace(/data:[a-z]+\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+/g, ' ').replace(PATH_NOISE_RE, ' '); return toAsciiDigits(opt.keepSvg ? s : s.replace(/<svg[\s\S]*?<\/svg>/gi, ' ')).replace(DIGIT_SEP_RE, ''); };
const BANNED_DIGITS = '41175556';
// [일산76-1 · 대표님 2026-11-13 13:30 · 13:48] 옛 일산 담당 번호(2026-11-11 해지 · 새 번호와 다른 번호) — 일산 쪽을 포함해 어느 쪽·어느 글 파일에도 0.
//   번호 글자를 이 저장소에 다시 적지 않으려고 뒤 여덟 자리의 SHA-256 만 둔다(숨기려는 것이 아니다 — 「어디에도 0」에는 저장소 글자도 든다).
//   숫자만 남긴 글(squashDigits)에서 「10 + 여덟 자리」 창마다 견준다 — 010… · +82 10… · 붙여 쓴 꼴 · 사이에 태그가 낀 꼴 모두.
const OLD_TAIL_SHA = '8b4f061cef6f703fb5b0890f06a6b9631b66cdb49d86583e93b35dc0027c6ab4';
const _oldTail = new Map();
const oldTailIn = (digits) => { for (const m of digits.matchAll(/(?=10(\d{8}))/g)) { let hit = _oldTail.get(m[1]); if (hit === undefined) { hit = crypto.createHash('sha256').update(m[1]).digest('hex') === OLD_TAIL_SHA; _oldTail.set(m[1], hit); } if (hit) return true; } return false; };
// [일산76-1 검토 C1] 둘째 훑기 — 숫자 사이에 낀 밑줄·물결·별표 같은 기호(글자·숫자·태그 글자·쉼표·쌍점이 아닌 것 1~3개)까지 걷어내고 한 번 더 견준다. 해시로 견주므로 다른 번호는 걸리지 않는다.
const ODD_GAP_RE = /(?<=\d)[^\d\p{L}\p{M}<>"'`=&;,:\\\r\n]{1,3}(?=\d)/gu;
export const hasOldNumber = (squashed) => { const s = String(squashed || ''); return oldTailIn(s) || oldTailIn(s.replace(ODD_GAP_RE, '')); };
// 옛 담당 줄 글자 — 「일산룸 총책임자」(사이에 빈칸·태그가 끼어도). 제목의 「일산룸 — 마두역 3분, 총책임자가 …」처럼 다른 말이 낀 것은 이 꼴이 아니다(제목은 바꾸지 않는다)
const OLD_PHRASE_RE = /일산룸(?:\s|&nbsp;|<[^>]{0,200}>)*총책임자/;
// [일산76-1] 옛 유튜브 채널 이름(금지 낱말 첫째 + TV · 티비 · 티브이 — 사이에 빈칸·태그·줄표가 끼어도) — 일산 쪽을 포함해 어디에도 0. 이름을 이어 붙인 글자로 적지 않으려고 조각으로 만든다.
const TV_SEP = '(?:\\s|&nbsp;|&#160;|&#xa0;|<[^>]{0,200}>|[-_./~()\\[\\]\\uFF08\\uFF09\\uFF0D\\uFF0E\\uFF0F\\uFF3F\\uFF5E\\u2010-\\u2015\\u2212\\u223C\\u301C\\u30FB·])*';
const OLD_TV_RE = new RegExp([...FORBIDDEN_WORDS[0]].join(TV_SEP) + TV_SEP + '(?:[TＴ]' + TV_SEP + '[VＶ]|티' + TV_SEP + '비|티' + TV_SEP + '브' + TV_SEP + '이)', 'i');
// [일산76-1 검토 C5] 사이에 낄 수 있는 글자를 넓혔다(괄호 · 대괄호 · 빗금 · 물결 · 전각 기호 · &#160;) · 눈에 안 보이는 글자는 먼저 걷어내고 본다.
export const hasOldTv = (text) => OLD_TV_RE.test(String(text || '').replace(INVISIBLE_RE, ''));
// [일산76-1 검토 C3] 명단(닉네임 줄 · 번호)이 실려도 되는 묶음 js 는 둘뿐이다 — 뿌리 묶음(index-<해시>.js · 명단 자료)과 매거진 글(magazine-articles-<해시>.js). 이름은 빌드가 붙이는 「<이름>-<해시>.js」 꼴.
//   [놀쿨83-1 검토 · 2026-11-15] 뿌리 묶음은 이름 꼴에 더해 dist/index.html 이 실제로 부르는 진입 script 여야 한다(아래 ENTRY_JS) — 「index-<해시>.js」 조각이 하나 더 생겨도 그 조각은 여느 글 파일처럼 본다(닫힌 쪽으로).
const ROSTER_JS_RE = /^(?:index|magazine-articles)-[\w-]+\.m?js$/i;
/** 쪽이 아닌 글 파일(js · css · json · txt · xml · svg)에서 금지 번호(꼴 가리지 않음)·옛 일산 담당 번호·옛 유튜브 이름·옛 담당 줄 글자 — 있으면 까닭, 없으면 ''
 *  bare = 명단 닉네임 줄 글자를 걷어낸 글(묶음 js 만 걷어낸다 — 옛 담당 줄 글자 판정에만 쓴다 · 번호·유튜브 이름은 걷어내지 않은 글에서 본다) */
export const bannedInText = (text, bare = text) => {
  const sq = squashDigits(text, { keepSvg: true });
  if (BANNED_NUMBER_RE.test(text) || sq.includes(BANNED_DIGITS)) return '금지 번호 010-4117-5556';
  if (hasOldNumber(sq)) return '옛 일산 담당 번호';
  if (hasOldTv(text)) return '옛 유튜브 이름(닉네임 + TV)';
  return OLD_PHRASE_RE.test(bare) ? '옛 글자 「일산룸 총책임자」(명단 닉네임 줄 밖)' : '';
};
/** 꼴을 바꿔 쓴 전화번호(숫자만 남긴 글에서) — 휴대(010… · +82 10…) · 지역·대표 번호(02 · 031 · 070 · 080 · 050x) */
const LOOSE_PHONE_RES = [/(?<!\d)(?:\+?820?|0)1[016789]\d{7,8}(?!\d)/g, /(?<!\d)0(?:2|[3-6][1-5]|70|80|50\d)\d{7,8}(?!\d)/g, /\+820?(?:2|[3-6][1-5]|70|80|50\d)\d{7,8}(?!\d)/g];
export const loosePhones = (html) => { const sq = squashDigits(html); return [...new Set(LOOSE_PHONE_RES.flatMap((re) => sq.match(re) || []).map((m) => m.replace(/\D/g, '')))]; };
/** 낱말 사이에 빈칸·태그를 끼워 쓴 닉네임(신 실장 · 신<b>실장</b>)도 같은 낱말로 본다 — 앞 글자가 한글이면(당신 실장) 다른 말 */
const looseWordRe = (w) => new RegExp('(?<![가-힣])' + [...w].map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(?:\\s|&nbsp;|<[^>]{0,200}>)*'));
// 제목(title · og:title · 첫 h1 — 하나라도)에서 빈칸·「#」을 뺀 글자로 광고주 쪽(A)·광고문의 쪽(B)을 가른다 — [일산76-1 · 대표님 2026-11-13 13:30] 「일산명월관」·「일산요정」·「일산룸」은 다시 명단 titleWords(A · 광고 카드)다 · 제목 낱말만으로 B 가 되는 쪽은 지금 없다(쪽 카드 표의 광고문의 쪽만 B)
const squashTitle = (s) => String(s || '').replace(/[\s#]/g, '');
/** 제목 세 자리(title · og:title · 첫 h1)의 글자(빈칸·# 뺌) — [놀쿨61-1] 명단 titleWords 와 견주는 데도 쓴다 */
export function titleKeysOf(html) {
  const one = (re) => squashTitle(dec((html.match(re) || [])[1] || ''));
  return [one(/<title>([^<]*)<\/title>/), one(/<meta property="og:title" content="([^"]*)"/), squashTitle(strip((html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || ''))];
}
const ILSAN_INQUIRY_WORDS = []; // [일산74-1 → 일산76-1 · 대표님 2026-11-13 13:30] 세 낱말은 명단 titleWords 로 돌아갔다(A · 광고 카드) — 제목에 그 낱말이 든 쪽이 명단에 없으면 A6 가 막는다
export function ilsanKindOf(html) {
  const keys = titleKeysOf(html);
  const word = ILSAN_INQUIRY_WORDS.find((w) => keys.some((k) => k.includes(w))) || '';
  return { A: false, B: !!word, word };
}
// [놀쿨61-1 · 대표님 2026-10-25] 제목 낱말로 묶인 광고주 — 명단 줄의 titleWords(빈칸·# 뺀 글자)가 제목 세 자리 어디에든 들면 그 광고주의 쪽이다(예: 장안동호빠 = 큐브).
const titleHits = (keys, list) => list.filter((p) => p.titleWords.length && keys.some((k) => p.titleWords.some((w) => k.includes(w))));
const 낱말글 = (words) => words.map((w) => `「${w}」`).join('·');
// [놀쿨12-2 R10 · 13:18-9] 흔한 낱말(천사·태양·둘리·따봉·수빈)은 번호와 붙어 나올 때만 막는다(명단 밖 옛 닉네임+번호 꼴)
const NICK_NEAR_NUMBER_RE = /(천사|태양|둘리|따봉|수빈)[\s:·)]{0,4}0\d{1,2}[-. ]?\d{3,4}[-. ]?\d{4}/g;
// [놀쿨26-1 · 2026-10-04 · 대표님 03:43] 놀쿨 전용 광고주 명단(src/data/advertisers.nolcool.json) — 적힌 쪽(pages)에서만 그 닉네임·번호를 허용한다.
//   그 밖의 쪽에 그 번호가 나오면 지금처럼 A2 로 막는다(venues.ts staffPhone 에 있어도 쪽 밖이면 막음).
//   [놀쿨44-1] 쪽 주소는 풀어 쓴(한글) 꼴 + 끝 빗금으로 맞춰 견준다(명단에 한글 주소가 들어왔다 — /region/일산/yojeong/ · /tag/일산요정/).
// [구글69-1 · 2026-11-07] 명단 줄 하나 = 가게 하나(장안동호빠 큐브 · 건대호빠는 같은 실장·같은 번호라 두 줄) — 가게·titleWords·쪽은 줄마다 따로(ROSTER_ROWS),
//   번호 키 Map(PAGE_ONLY)은 같은 번호의 쪽을 합친다(pages 합집합 · nicks). 번호로만 키를 잡으면 뒤 줄이 앞 줄을 덮어 앞 가게 쪽이 「명단 밖 번호」로 막힌다(11-07 실측).
const ROSTER_ROWS = (() => {
  try { return (JSON.parse(fs.readFileSync('src/data/advertisers.nolcool.json', 'utf8')).advertisers || []).map((a) => ({ nick: a.nickname, shop: a.shop, phone: a.phone, titleWords: (Array.isArray(a.titleWords) ? a.titleWords : []).map((w) => squashTitle(w)).filter(Boolean), pages: new Set((a.pages || []).map(pageKey)), untitled: new Set((Array.isArray(a.untitledPages) ? a.untitledPages : []).map(pageKey)) })); } catch { return []; }
})();
const PAGE_ONLY = (() => {
  const map = new Map();
  for (const r of ROSTER_ROWS) {
    const k = String(r.phone).replace(/\D/g, '');
    const cur = map.get(k);
    if (!cur) { map.set(k, { nick: r.nick, nicks: new Set([r.nick]), shop: r.shop, phone: r.phone, titleWords: [...r.titleWords], pages: new Set(r.pages) }); continue; }
    cur.nicks.add(r.nick); for (const p of r.pages) cur.pages.add(p); for (const w of r.titleWords) if (!cur.titleWords.includes(w)) cur.titleWords.push(w);
  }
  return map;
})();
/** 이 쪽이 명단에 적힌 광고주(줄 기준 · 가게 하나) — 없으면 null */
const rosterOf = (route) => { const here = pageKey(route); return ROSTER_ROWS.find((p) => p.pages.has(here)) || null; };
// [놀쿨44-1 · 새 맥락 검토] 쪽 카드 표의 광고 카드(kind 'ad' · 가게 이름으로 명단과 잇는다) — 그 광고주의 명단 쪽에서만 부를 수 있다(닉네임·번호가 그려진 그림이 다른 쪽에 실리지 않게)
//   가게 자기 쪽 4줄 판(OG_OWN_PAGE_VER) · 매거진 광고 카드(MAGAZINE_OG)도 같은 잣대 — 그 쪽이 든 명단의 쪽에서만
const escRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const cardRe = (file) => new RegExp('/og/' + escRe(file) + '(?:-w\\d+|-i\\d+)?\\.(?:jpg|webp)');
const rosterList = ROSTER_ROWS; // [구글69-1] 가게(줄)마다 하나 — 같은 번호 두 가게도 각각
const AD_CARDS = [
  ...Object.values(PAGE_CARD).filter((c) => c.kind === 'ad').map((c) => { const p = rosterList.find((x) => x.shop === c.shop); return p ? { file: c.file, pages: p.pages, re: cardRe(c.file) } : null; }),
  ...Object.keys(OG_OWN_PAGE_VER).map((slug) => { const p = rosterList.find((x) => [...x.pages].some((k) => k.endsWith(`/${slug}/`))); return p ? { file: `${slug}${ogOwnVer(slug)}`, pages: p.pages, re: cardRe(`${slug}${ogOwnVer(slug)}`) } : null; }),
  ...Object.entries(MAGAZINE_OG).map(([slug, file]) => { const p = rosterList.find((x) => x.pages.has(`/magazine/${slug}/`)); return p ? { file, pages: p.pages, re: cardRe(file) } : null; }),
].filter(Boolean);
// 제목이 A 여야 하는 명단 닉네임 — 명단 쪽에 제목이 다른 쪽을 적어 넣어 닉네임·번호가 통과하는 것을 막는다
const TITLE_BOUND_NICKS = new Set(rosterList.filter((p) => p.titleWords.length).map((p) => p.nick)); // [놀쿨61-1] 명단 titleWords 가 있는 줄(유현재 실장 등)
// [놀쿨12-2 R7·R10] 그림 — ① 가게 사진(/venues/*)은 사진 판정표 여섯 가지를 넘은 것만(지금 0장 → 참조 0) ② 번호·신실장이 그려진 것으로 확인된 그림(해시 목록 scripts/forbidden-images.json) 참조 0
const FORBIDDEN_IMG = (() => { try { return JSON.parse(fs.readFileSync('scripts/forbidden-images.json', 'utf8')).sha1 || {}; } catch { return {}; } })();
const PHOTO_PASS = (() => { try { return new Set([...fs.readFileSync('src/data/venue-image-manifest.ts', 'utf8').matchAll(/^\s+'([^']+)',$/gm)].map((m) => m[1])); } catch { return new Set(); } })();
const _imgSha = new Map();
export function imageProblems(html, dist = DIST) {
  const refs = new Set();
  for (const m of html.matchAll(/(?:src|href|content|srcset)="([^"]+)"/g)) for (const part of m[1].split(',')) { const u = part.trim().split(/\s+/)[0]; if (/\.(jpe?g|png|webp|gif|avif)(\?|$)/i.test(u) && !u.startsWith('data:')) refs.add(u.replace(/^https?:\/\/(www\.)?nolcool\.com/, '').split('?')[0]); }
  const photos = [...refs].filter((u) => /^\/venues\//.test(u) && !PHOTO_PASS.has((u.match(/^\/venues\/(.+?)-\d+(?:-v\d+)?\./) || [])[1]));
  const bad = [];
  const shaOf = (f) => { if (!_imgSha.has(f)) { let h = null; try { h = crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex'); } catch { h = null; } _imgSha.set(f, h); } return _imgSha.get(f); };
  for (const u of refs) {
    if (!u.startsWith('/')) continue;
    // [놀쿨44-1] 카드의 축소판(<이름>-w600 · -w1200 · -i360.webp · 빌드가 og jpg 에서 만든다)은 원본 jpg 의 해시로도 본다 — 금지 그림을 축소판 이름으로 불러도 걸린다
    const cands = [u, ...(/^\/og\/.+-(?:w600|w1200|i360)\.webp$/.test(u) ? [u.replace(/-(?:w600|w1200|i360)\.webp$/, '.jpg')] : [])];
    for (const c of cands) { const h = shaOf(path.join(dist, decodeURIComponent(c))); if (h && FORBIDDEN_IMG[h]) { bad.push(`${u}(${FORBIDDEN_IMG[h]})`); break; } }
  }
  return { photos, bad };
}
// [놀쿨34-1 · G3] 그림 파일의 실제 가로·세로 — jpg(SOF 칸) · png(IHDR) · webp(VP8X·VP8·VP8L) 머리만 읽는다. 못 읽으면 null.
const _imgDim = new Map();
export function imageSize(file) {
  if (_imgDim.has(file)) return _imgDim.get(file);
  let out = null;
  try {
    const b = fs.readFileSync(file);
    if (b[0] === 0xFF && b[1] === 0xD8) {
      let i = 2;
      while (i + 9 < b.length) {
        if (b[i] !== 0xFF) { i++; continue; }
        const mk = b[i + 1];
        if (mk >= 0xC0 && mk <= 0xCF && mk !== 0xC4 && mk !== 0xC8 && mk !== 0xCC) { out = { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) }; break; }
        i += 2 + b.readUInt16BE(i + 2);
      }
    } else if (b.slice(1, 4).toString() === 'PNG') out = { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
    else if (b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP') {
      const k = b.slice(12, 16).toString();
      if (k === 'VP8X') out = { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
      else if (k === 'VP8 ') out = { w: b.readUInt16LE(26) & 0x3FFF, h: b.readUInt16LE(28) & 0x3FFF };
      else if (k === 'VP8L') { const n = b.readUInt32LE(21); out = { w: 1 + (n & 0x3FFF), h: 1 + ((n >> 14) & 0x3FFF) }; }
    }
  } catch { out = null; }
  _imgDim.set(file, out);
  return out;
}
// [놀쿨34-1 · G6] 출처 장부 — 「정보 확인」 날짜가 장부의 fetchedAt 과 같은지(지어낸 날짜 0) 본다
const PLACES_PROV = (() => { try { return JSON.parse(fs.readFileSync('src/data/places-provenance.json', 'utf8')); } catch { return {}; } })();
const sameOriginPath = (u) => String(u || '').replace(/^https?:\/\/(www\.)?nolcool\.com/, '').split(/[?#]/)[0];
/** [놀쿨34-1] 노출34 연구표 G2~G7 검사(순수 · 쪽 하나) — ctx: { route, type, dist, lastmod, today, prov } */
export function exposureProblems(html, ctx = {}) {
  const route = ctx.route || '/';
  const type = ctx.type || pageTypeOf(route);
  const dist = ctx.dist || DIST;
  const out = [];
  const one = (s) => dec(String(s || '')).replace(/\s+/g, ' ').trim();
  const title = one((html.match(/<title>([^<]*)<\/title>/) || [])[1]);
  const h1s = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/g)].map((m) => strip(m[1]));
  const metaOf = (re) => one((html.match(re) || [])[1]);
  const noindex = /<meta name="robots" content="[^"]*noindex/.test(html);
  // G2 — 제목 = h1 = og:title (글자 그대로 · 빈칸은 하나로 접어 견줌)
  if (h1s.length === 1 && title && h1s[0] !== title) out.push(`G2 H1 ≠ 제목 (「${h1s[0].slice(0, 30)}」)`);
  const ogTitle = metaOf(/<meta property="og:title" content="([^"]*)"/);
  if (ogTitle && title && ogTitle !== title) out.push('G2 og:title ≠ 제목');
  // G3 — 첫 그림 = og:image 파일
  const body = html.slice(Math.max(0, html.indexOf('<body')));
  const img = (body.match(/<img\b[^>]*>/) || [''])[0];
  const attr = (tag, k) => (tag.match(new RegExp(`\\s${k}="([^"]*)"`)) || [])[1];
  const og = sameOriginPath((html.match(/<meta property="og:image" content="([^"]*)"/) || [])[1]);
  if (!img) out.push('G3 첫 그림 없음');
  else {
    const src = attr(img, 'src') || '';
    if (/^data:/.test(src)) out.push('G3 첫 그림이 data URI(주소 있는 파일이 아님)');
    else if (!og || sameOriginPath(src) !== og) out.push(`G3 첫 그림 ≠ og:image 파일 (${sameOriginPath(src).slice(0, 50)})`);
    else {
      const real = imageSize(path.join(dist, decodeURIComponent(og)));
      const w = Number(attr(img, 'width')), h = Number(attr(img, 'height'));
      if (!real) out.push('G3 og:image 파일을 못 읽음');
      else {
        if (real.w < 1200) out.push(`G3 대표 그림 가로 ${real.w} < 1200`);
        if (!w || !h) out.push('G3 첫 그림 치수 속성 없음');
        else if (w !== real.w || h !== real.h) out.push(`G3 치수 속성 ${w}x${h} ≠ 파일 ${real.w}x${real.h}`);
      }
    }
    if (attr(img, 'fetchpriority') !== 'high') out.push('G3 첫 그림 fetchpriority=high 없음');
    if (/\sloading="lazy"/.test(img)) out.push('G3 첫 그림 lazy');
    if (!(attr(img, 'alt') || '').trim()) out.push('G3 첫 그림 alt 없음');
    // [놀쿨34-1 · G3 · 속도] 첫 그림을 <picture> 로 감쌌으면 — source 는 같은 카드의 가벼운 판(<og 이름>-w1200.webp) 하나뿐 · 있는 파일 · 치수 = og 파일
    //   (source 가 없는 파일이면 webp 를 아는 브라우저에서는 그림이 깨진다 — <img src> 로 물러나지 않는다)
    const picHead = (body.slice(Math.max(0, body.indexOf(img) - 600), body.indexOf(img)).match(/<picture>((?:\s*<source\b[^>]*>)+)\s*$/) || [])[1];
    if (picHead && og) {
      const srcs = [...picHead.matchAll(/<source\b[^>]*>/g)].map((m) => m[0]);
      const want = og.replace(/\.jpe?g$/i, '-w1200.webp');
      const ss = sameOriginPath((attr(srcs[0], 'srcset') || '').trim());
      if (srcs.length !== 1) out.push(`G3 첫 그림 가벼운 판 source ${srcs.length}개(1개만)`);
      else if (attr(srcs[0], 'type') !== 'image/webp' || ss !== want) out.push(`G3 첫 그림 가벼운 판 ≠ 같은 카드 (${ss.slice(0, 50)})`);
      else {
        const light = imageSize(path.join(dist, decodeURIComponent(want))), real = imageSize(path.join(dist, decodeURIComponent(og)));
        if (!light) out.push('G3 첫 그림 가벼운 판 파일 없음');
        else if (real && (light.w !== real.w || light.h !== real.h)) out.push(`G3 가벼운 판 치수 ${light.w}x${light.h} ≠ og 파일 ${real.w}x${real.h}`);
      }
    }
  }
  // G4 — AI 자격(스니펫을 막는 것 0) · hreflang 0
  const hl = (html.match(/<link[^>]*\shreflang=/g) || []).length;
  if (hl) out.push(`G4 hreflang ${hl}줄(한국어 한 판 — 0 이어야)`);
  const robots = (html.match(/<meta name="robots" content="([^"]*)"/) || [])[1] || '';
  if (/nosnippet/.test(robots) || /\sdata-nosnippet/.test(html)) out.push('G4 nosnippet');
  { const ms = robots.match(/max-snippet:\s*(-?\d+)/); if (ms && ms[1] !== '-1') out.push(`G4 max-snippet ${ms[1]}(-1 만)`); }
  if (/<meta name="rating"/i.test(html)) out.push('G4 rating 메타');
  if (!noindex && !/max-image-preview:large/.test(robots)) out.push('G4 max-image-preview:large 없음');
  // G6 — 날짜
  const visible = strip(body);
  const checked = [...visible.matchAll(/정보 확인\s*:\s*(\S{0,12})/g)].map((m) => m[1]); // 「정보 확인: 날짜」 꼴(쌍점 있는 표기)만 센다
  const slug = type === 'venue' ? (route.split('/').filter(Boolean).pop() || '') : ''; // 주소의 마지막 토막을 읽기만 한다(주소를 바꾸는 코드 아님)
  const prov = ctx.prov || PLACES_PROV;
  const today = ctx.today || new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
  const want = slug && prov[slug] && /^\d{4}-\d{2}-\d{2}$/.test(String(prov[slug].fetchedAt || '')) && String(prov[slug].fetchedAt) <= today ? String(prov[slug].fetchedAt) : '';
  if (checked.length > 1) out.push(`G6 「정보 확인」 ${checked.length}곳(쪽에 1곳)`);
  if (checked.length === 1 && !/^\d{4}-\d{2}-\d{2}$/.test(checked[0])) out.push(`G6 「정보 확인」 날짜 꼴 아님 (${checked[0]})`);
  if (checked.length >= 1 && /^\d{4}-\d{2}-\d{2}$/.test(checked[0])) {
    if (checked[0] > today) out.push(`G6 「정보 확인」 미래 날짜 ${checked[0]}`);
    if (!want) out.push('G6 「정보 확인」 날짜가 있는데 출처 장부에 확인일이 없음(지어낸 날짜)');
    else if (checked[0] !== want) out.push(`G6 「정보 확인」 ${checked[0]} ≠ 장부 ${want}`);
  }
  if (want && checked.length === 0) out.push(`G6 「정보 확인」 없음(장부 확인일 ${want})`);
  if (/콘텐츠 최근 갱신\s*\d{4}-\d{2}-\d{2}|마지막 업데이트\s*\d{4}-\d{2}-\d{2}/.test(visible)) out.push('G6 빌드 날짜 문구(「최근 갱신 <날짜>」)');
  const lds = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => { try { return JSON.parse(m[1]); } catch { return null; } }).filter(Boolean).flatMap((x) => (Array.isArray(x) ? x : (x['@graph'] || [x])));
  if (ctx.lastmod) {
    for (const k of ['last-modified', 'date']) { const v = (html.match(new RegExp(`<meta name="${k}" content="([^"]*)"`)) || [])[1]; if (v !== undefined && v !== ctx.lastmod) out.push(`G6 날짜 메타 ${k} ${v} ≠ lastmod ${ctx.lastmod}`); }
    for (const ld of lds) if (/Article/.test(String(ld['@type'])) && ld.dateModified) { const exp = ld.datePublished && String(ld.datePublished) > ctx.lastmod ? String(ld.datePublished) : ctx.lastmod; if (String(ld.dateModified) !== exp) out.push(`G6 dateModified ${ld.dateModified} ≠ 바뀐 날 ${exp}`); }
    const amt = (html.match(/<meta property="article:modified_time" content="([^"]*)"/) || [])[1];
    const apt = (html.match(/<meta property="article:published_time" content="([^"]*)"/) || [])[1];
    if (amt !== undefined) { const exp = apt && apt > ctx.lastmod ? apt : ctx.lastmod; if (amt !== exp) out.push(`G6 article:modified_time ${amt} ≠ 바뀐 날 ${exp}`); }
  }
  // G7 — 구조화 데이터
  const fileOk = (u) => { const p = sameOriginPath(u); if (!p.startsWith('/')) return true; try { return fs.existsSync(path.join(dist, decodeURIComponent(p))); } catch { return false; } };
  for (const ld of lds) {
    const t = String(ld['@type']);
    if (/NightClub|BarOrPub|EntertainmentBusiness|Restaurant|LocalBusiness/.test(t)) {
      if (ld.telephone !== undefined && !/^\+82-\d{1,2}-\d{3,4}-\d{4}$/.test(String(ld.telephone))) out.push(`G7 전화 국제 표기 아님 (${ld.telephone})`);
      if (ld.address && ld.address.addressCountry !== 'KR') out.push('G7 addressCountry ≠ KR');
      if (ld.priceRange !== undefined && String(ld.priceRange).length >= 100) out.push('G7 priceRange 100자 이상'); // 구글 local-business 원문: 100자 **미만**이어야 한다(「must be shorter than 100 characters」 · 100자부터 표시 안 함)
      const sp = Array.isArray(ld.openingHoursSpecification) ? ld.openingHoursSpecification : (ld.openingHoursSpecification ? [ld.openingHoursSpecification] : []);
      const late = sp.filter((s) => /^(23:59|24:00)$/.test(String(s.closes)) && String(s.opens) >= '12:00'), early = sp.filter((s) => String(s.opens) === '00:00' && String(s.closes) <= '12:00');
      if (late.length && early.length) out.push('G7 자정 넘는 영업을 둘로 쪼갬(spec 하나로)');
    }
    if (t === 'Organization' && route !== '/') out.push('G7 홈 밖 쪽의 Organization(맨 위 항목)');
    const logo = ld.logo ? (typeof ld.logo === 'string' ? ld.logo : ld.logo.url) : (ld.publisher && ld.publisher.logo ? (typeof ld.publisher.logo === 'string' ? ld.publisher.logo : ld.publisher.logo.url) : '');
    if (logo && !fileOk(logo)) out.push(`G7 logo 파일 없음 (${sameOriginPath(logo)})`);
  }
  return out;
}
export function contactProblems(html, route = '') {
  const noJs = html.replace(/<script(?![^>]*ld\+json)[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ');
  const nums = [...new Set([...noJs.matchAll(PHONE_RE)].map((m) => m[0].replace(/\D/g, '')))];
  const tels = [...new Set([...noJs.matchAll(/href="tel:([^"]+)"/g)].map((m) => m[1].replace(/\D/g, '')))];
  const here = pageKey(route); // [놀쿨44-1] 풀어 쓴 꼴 + 끝 빗금(한글 주소도 명단과 맞게)
  const pageOnlyOk = (n) => { const p = PAGE_ONLY.get(n); return !!p && p.pages.has(here); }; // [놀쿨26-1] 놀쿨 명단 번호는 적힌 쪽에서만
  const off = [...new Set([...nums, ...tels])].filter((n) => (PAGE_ONLY.has(n) ? !pageOnlyOk(n) : !ALLOWED_PHONES.has(n)));
  // [일산76-1 · 대표님 2026-11-13 13:48] 금지 낱말·옛 담당 줄 글자는 이 쪽을 적은 명단 줄의 닉네임 줄 꼴 그대로일 때만 통과 — 그 줄 글자를 걷어낸 나머지(bare)에 남아 있으면 막는다
  //   (일산룸 쪽에 실린 일산요정 닉네임 줄 · 닉네임 줄 밖의 낱말 · 사이에 태그가 낀 꼴은 그대로 막힘 — 닫힌 쪽으로). 명단에 없는 쪽은 걷어낼 것이 없어 낱말이 있으면 그대로 막힌다.
  const rowsHere = ROSTER_ROWS.filter((p) => p.pages.has(here));
  const bare = (s) => rowsHere.reduce((t, p) => (p.nick ? t.split(p.nick).join(' ') : t), s);
  // [놀쿨44-1 · 새 맥락 검토] 낱말 사이에 빈칸·태그를 낀 꼴 · 스크립트 속(ld+json 아닌 것 포함)까지 본다
  const noData = html.replace(/data:[a-z]+\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+/g, ' ');
  const bareNoJs = bare(noJs), bareNoData = bare(noData);
  const words = FORBIDDEN_WORDS.filter((w) => bareNoJs.includes(w) || looseWordRe(w).test(bareNoData));
  for (const m of noJs.matchAll(NICK_NEAR_NUMBER_RE)) {
    const n = m[0].replace(/\D/g, '');
    if (pageOnlyOk(n) && PAGE_ONLY.get(n).nicks.has(m[1])) continue; // 놀쿨 명단의 닉네임+번호 꼴은 그 쪽에서만 통과
    words.push(m[0]); break;
  }
  // [놀쿨44-1 · 새 맥락 검토] 명단 번호를 꼴을 바꿔(+82 · 끊김 없는 빈칸 · 긴 줄표 · 사이 태그 · 스크립트 속) 명단 밖 쪽에 쓴 것 — 숫자만 남긴 글에서 앞 0 을 뺀 열 자리로 찾는다
  const squashed = squashDigits(html);
  for (const [n, p] of PAGE_ONLY) if (!p.pages.has(here) && squashed.includes(n.slice(1)) && !off.includes(n)) off.push(n);
  // 명단 광고주의 광고 카드(닉네임·번호가 그려진 4줄 그림)를 명단 밖 쪽이 부르는 것
  const cards = AD_CARDS.filter((c) => !c.pages.has(here) && c.re.test(html)).map((c) => c.file);
  // [놀쿨44-1] 금지 번호 — 쪽 전체(스크립트·JSON-LD·속성 포함 · 박아 넣은 그림 data: 는 뺌)에서 본다 · 꼴을 바꿔 써도(숫자만 남긴 글)
  const banned = BANNED_NUMBER_RE.test(noData) || squashed.includes(BANNED_DIGITS);
  // 옛 담당 줄 글자 「일산룸 총책임자」 — [놀쿨70-1 → 일산76-1] 명단 줄의 닉네임 줄 꼴 그대로, 그 줄의 쪽에서만 통과(위 bare) · 그 밖은 그대로 막음 · 금지 번호(banned)는 어느 쪽이든 그대로
  const oldPhrase = OLD_PHRASE_RE.test(bareNoData);
  // [일산76-1] 옛 일산 담당 번호(꼴 가리지 않음) · 옛 유튜브 이름 — 일산 쪽을 포함해 어느 쪽에도 0(쪽 전체 · 스크립트·속성 포함)
  const oldNum = hasOldNumber(squashed);
  const oldTv = hasOldTv(noData);
  return { off, words, banned, oldPhrase, oldNum, oldTv, nums, tels, cards };
}
/**
 * [놀쿨44-1 · 대표님 2026-10-11 18:09] 제목 기준 일산 쪽 검사(순수 · 쪽 하나) — ctx: { route, type, dist }
 *   A(제목에 명단 titleWords 가 들거나 명단 pages 로 묶인 쪽) = 놀쿨 명단에 적힌 쪽 · 그 광고주의 광고 카드(등록된 카드 그림이 og:image · tel 링크 · 닉네임 · 「광고」 표시)
 *   B(쪽 카드 표의 광고문의 쪽 — [일산76-1] 일산 세 낱말은 명단 titleWords 로 돌아가 A 갈래 · 제목 낱말만으로 B 가 되는 쪽은 지금 없다) = 번호·tel 링크 0 · 등록된 광고문의 카드 그림이 og:image. A·B 둘 다면 광고 카드 + 본문 광고문의 카드(번호는 명단 번호만).
 *   쪽 카드 표(PAGE_CARD)에 적힌 쪽은 제목이 그 갈래여야 한다(표와 제목이 어긋나면 막음).
 */
export function ilsanProblems(html, ctx = {}) {
  const route = ctx.route || '/';
  const type = ctx.type || pageTypeOf(route);
  const dist = ctx.dist || DIST;
  const out = [];
  const kind = ilsanKindOf(html);
  const keys = titleKeysOf(html);
  const hits = titleHits(keys, rosterList); // [놀쿨61-1] 제목이 가리키는 명단 광고주(titleWords)
  if (hits.length) kind.A = true;
  const pc = pageCardOf(route);
  // [놀쿨70-1 · 대표님 2026-11-07 19:53] 쪽으로만 묶인 광고 카드 — 이 쪽을 적은 명단 줄에 titleWords 가 없고 그 줄의 가게가 표(PAGE_CARD)의 가게와 같으면
  //   제목 낱말 대신 쪽 주소로 A(광고 카드) 갈래를 탄다(놀쿨70-1 때 일산룸 가게 쪽 · 일산 지역 쪽 — [일산74-1] 그 명단 줄이 빠져 지금 이 갈래를 타는 쪽은 0 · 제목에 「일산룸」이 들어도 B(광고문의 · 번호 0) 잣대를 대지 않음). A6 잣대(카드 그림 · tel · 닉네임 · 「광고」 · 다른 번호 0)는 그대로
  const bound = rosterOf(route);
  // [일산76-1 · 대표님 2026-11-13 13:30] 명단 줄의 untitledPages = 제목에 그 줄의 낱말이 없어도 그 줄의 광고 카드 쪽으로 묶는 쪽(세 가게가 섞인 일산 지역 쪽 — 규칙 파일이 일산룸 닉네임 줄로 정함).
  //   그 쪽만 쪽 주소로 A 갈래를 탄다 · 쪽 카드 표에 그 가게 광고 카드가 없으면 막는다(카드 없이 닉네임·번호만 통과하는 길 0).
  const untitledHere = !!(bound && bound.untitled.has(pageKey(route)));
  const pageBound = !!(pc && pc.kind === 'ad' && bound && bound.shop === pc.shop && (!bound.titleWords.length || untitledHere));
  if (untitledHere && !pageBound) out.push(`A8 놀쿨 명단 untitledPages 쪽인데 쪽 카드 표에 「${bound.shop}」 광고 카드가 없음`);
  if (pc && pc.kind === 'ad' && !pageBound) {
    const owner = rosterList.find((p) => p.shop === pc.shop);
    // [일산74-1] 옛 기본값(일산 두 낱말)을 뺐다 — 표의 가게가 명단에 없거나(해지), 그 줄에 titleWords 가 없는데 이 쪽이 그 줄의 쪽이 아니면 그대로 막는다
    if (!owner) out.push(`A8 쪽 카드 표에는 「${pc.shop}」 광고 카드 쪽인데 놀쿨 명단에 그 가게가 없음`);
    else if (!owner.titleWords.length) out.push(`A8 쪽 카드 표에는 「${pc.shop}」 광고 카드 쪽인데 이 쪽이 명단의 그 가게 쪽(pages)에 없음`);
    else if (!keys.some((k) => owner.titleWords.some((w) => k.includes(w)))) out.push(`A8 쪽 카드 표에는 광고 카드 쪽인데 제목에 ${낱말글(owner.titleWords)}이 없음`);
  }
  // [구글69-1 · 2026-11-07] 광고문의 카드 쪽의 제목 낱말 = 표의 shop(일산룸 · 강남호빠 · 해운대호빠 · 부산호빠) — 제목(빈칸·# 뺀 글자)에 그 이름이 들면 B(광고문의 · 번호 0) 갈래로 일산룸과 같은 잣대를 댄다
  const bName = pc && pc.kind === 'inquiry' ? pc.shop : (kind.word || '일산룸');
  if (pc && pc.kind === 'inquiry' && keys.some((k) => k.includes(squashTitle(pc.shop)))) kind.B = true;
  if (pc && pc.kind === 'inquiry' && !kind.B) out.push(`A8 쪽 카드 표에는 광고문의 카드 쪽인데 제목에 「${bName}」이 없음`);
  // [놀쿨44-1 · 새 맥락 검토] 명단에 적힌 쪽이라도 제목이 A 가 아니면 그 닉네임·번호를 통과시키지 않는다(명단에 제목이 다른 쪽을 적어 넣는 길을 막음)
  if (bound && bound.titleWords.length && !untitledHere && !keys.some((k) => bound.titleWords.some((w) => k.includes(w)))) out.push(`A8 놀쿨 명단에는 「${bound.nick}」 쪽인데 제목에 ${낱말글(bound.titleWords)}이 없음`);
  if (pageBound) { kind.A = true; kind.B = false; } // [놀쿨70-1] 위 주석
  if (!kind.A && !kind.B) return out;
  const bodyImgOf = (p) => new RegExp(`<img\\b[^>]*\\ssrc="${escRe(p)}"`); // 본문 그림(<img src>) — 머리의 og:image 만 있고 본문 카드가 빠진 쪽을 잡는다
  const og = sameOriginPath((html.match(/<meta property="og:image" content="([^"]*)"/) || [])[1]);
  const tw = sameOriginPath((html.match(/<meta name="twitter:image" content="([^"]*)"/) || [])[1]);
  const slug = type === 'venue' ? (route.split('/').filter(Boolean).pop() || '') : ''; // 주소의 마지막 토막을 읽기만 한다
  const cp = contactProblems(html, route);
  const numsAll = [...new Set([...cp.nums, ...cp.tels])];
  const fileOk = (p) => { try { return !!p && fs.existsSync(path.join(dist, decodeURIComponent(p))); } catch { return false; } };
  if (kind.A) {
    const ad = rosterOf(route);
    if (!ad) out.push(`A6 제목에 ${낱말글([...new Set(hits.flatMap((p) => p.titleWords))])}이 든 쪽인데 놀쿨 명단에 없음(${hits.map((p) => p.nick).join('·')} 광고 카드 없음)`);
    else {
      const want = pc && pc.kind === 'ad' ? `/og/${pc.file}.jpg` : (slug && OG_OWN_PAGE_VER[slug] ? `/og/${slug}${ogOwnVer(slug)}.jpg` : '');
      if (!want) out.push('A6 이 쪽의 광고 카드 그림이 등록돼 있지 않음(PAGE_CARD · OG_OWN_PAGE_VER)');
      else if (og !== want || tw !== want) out.push(`A6 og:image·twitter:image ≠ 광고 카드 ${want} (${og || '없음'})`);
      else if (!fileOk(want)) out.push(`A6 광고 카드 파일 없음 ${want}`);
      const telDigits = String(ad.phone).replace(/\D/g, '');
      if (!cp.tels.includes(telDigits)) out.push(`A6 광고 카드의 tel 링크 없음(${ad.phone})`);
      if (!strip(html).includes(ad.nick)) out.push(`A6 광고주 닉네임 「${ad.nick}」 글자 없음`);
      if (!/ssr-adlabel|>예약담당</.test(html)) out.push('A6 「예약담당」 표시 없음');
      const other = numsAll.filter((n) => n !== telDigits);
      if (other.length) out.push(`A6 광고주 번호 말고 다른 번호 ${other.join(',')}`);
      // [놀쿨44-1 · 새 맥락 검토] 꼴을 바꿔 쓴 다른 번호(+82 · 080 · 붙여 쓴 지역번호 · 사이 태그) · 본문 카드 그림·카드 블록이 빠진 쪽
      const natl = (n) => (n.startsWith('82') ? `0${n.slice(2).replace(/^0/, '')}` : n); // +82 10… → 010…
      const loose = [...new Set(loosePhones(html).map(natl))].filter((n) => n !== telDigits);
      if (loose.length && !other.length) out.push(`A6 광고주 번호 말고 다른 번호(꼴 바꿈) ${loose.join(',')}`);
      if (want && !bodyImgOf(want).test(html)) out.push(`A6 본문에 광고 카드 그림 없음 ${want}`);
      if (pc && pc.kind === 'ad' && !/class="[^"]*\bnc-ad-card\b/.test(html)) out.push('A6 본문 광고 카드 블록 없음(nc-ad-card)');
    }
    if (kind.B && !/class="[^"]*\bnc-inq-card\b/.test(html)) out.push(`A7 「${bName}」도 든 쪽인데 본문 광고문의 카드 없음`);
  } else {
    // B 만
    if (numsAll.length) out.push(`A7 제목에 「${bName}」이 든 쪽에 번호 ${numsAll.join(',')}(광고문의 · 번호 0)`);
    if (/"telephone"\s*:/.test(html)) out.push(`A7 「${bName}」 쪽 구조화 데이터에 telephone`);
    const want = pc && pc.kind === 'inquiry' ? `/og/${pc.file}.jpg` : (slug ? `/og/${slug}${ogVer(slug)}.jpg` : '');
    if (!want) out.push('A7 이 쪽의 광고문의 카드 그림이 등록돼 있지 않음(PAGE_CARD)');
    else if (og !== want || tw !== want) out.push(`A7 og:image·twitter:image ≠ 광고문의 카드 ${want} (${og || '없음'})`);
    else if (!fileOk(want)) out.push(`A7 광고문의 카드 파일 없음 ${want}`);
    if (slug && OG_OWN_PAGE_VER[slug]) out.push(`A7 「${bName}」 가게에 광고주 판 카드가 등록돼 있음`);
    // [놀쿨44-1 · 새 맥락 검토] 꼴을 바꿔 쓴 번호(+82 · 080 · 붙여 쓴 지역번호 · 사이 태그 · 스크립트 속) · tel·sms 링크 · 명단 닉네임 글자 · 본문 카드 그림·카드 블록
    const loose = loosePhones(html);
    if (loose.length && !numsAll.length) out.push(`A7 제목에 「${bName}」이 든 쪽에 번호 꼴 ${loose.join(',')}(꼴 바꿈 포함 · 번호 0)`);
    if (/href="(?:tel|sms):/i.test(html) && !cp.tels.length) out.push(`A7 「${bName}」 쪽에 tel·sms 링크`);
    const noData = html.replace(/data:[a-z]+\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+/g, ' ');
    for (const w of TITLE_BOUND_NICKS) if (looseWordRe(w).test(noData) && !cp.words.includes(w)) out.push(`A7 「${bName}」 쪽에 「${w}」 글자`);
    if (want && !bodyImgOf(want).test(html)) out.push(`A7 본문에 광고문의 카드 그림 없음 ${want}`);
    if (pc && pc.kind === 'inquiry' && !/class="[^"]*\bnc-inq-card\b/.test(html)) out.push('A7 본문 광고문의 카드 블록 없음(nc-inq-card)');
  }
  return out;
}
/** [놀쿨44-1] 연락처 막음 묶음(A2 · A3 · A4 · A6 · A7 · A8) — 사이트맵 안팎 모든 쪽에 같은 잣대 */
export function contactBlocks(html, ctx = {}) {
  const route = ctx.route || '/';
  const block = [];
  const cp = contactProblems(html, route);
  if (cp.off.length) block.push(`A2 명단 밖 번호 ${cp.off.join(',')}`);
  if (cp.words.length) block.push(`A3 금지 낱말 ${cp.words.join(',')}`);
  if (cp.banned) block.push('A4 금지 번호 010-4117-5556(어느 쪽에도 0)');
  if (cp.oldPhrase) block.push('A4 옛 글자 「일산룸 총책임자」(명단 닉네임 줄 꼴 그대로 · 그 줄의 쪽에서만)');
  if (cp.oldNum) block.push('A4 옛 일산 담당 번호(어느 쪽에도 0)');
  if (cp.oldTv) block.push('A4 옛 유튜브 이름(닉네임 + TV · 어느 쪽에도 0)');
  if (cp.cards.length) block.push(`A8 명단 밖 쪽이 광고 카드 그림을 부름 ${cp.cards.join(',')}`);
  for (const b of ilsanProblems(html, ctx)) block.push(b);
  return block;
}
const NAVER_RE = /searchadvisor\.naver|naver\.com\/.*(request|submit)|Yeti.{0,20}Disallow/i;
// [놀쿨11-3] 세이프서치 안전 — 구글 「선정적인 콘텐츠」 기준(노골적 성적 콘텐츠·과도한 노출·성매매 알선)에 걸릴 표현 + 저장소 위험어(dist-audit DANGEROUS 미러)
const SAFESEARCH_RE = /성관계|성행위|(?<![가-힣])섹스(?![가-힣])|포르노|음란|야동|알몸|나체|누드|노출\s?사진|성인용품|(?<![가-힣])자위(?![가-힣])|매춘|성매매|출장\s?안마|조건\s?만남|(?<![가-힣])오피(?![가-힣스])|안마방|풀싸롱|텐프로|2차\s*(서비스|모임|콜|가능|가격|비용|진행|연계|약속|장소)|밤\s?문화|유흥|룸\s?살롱|룸\s?싸롱|노래\s?방(?!송)|초이스/;
const FAKE_PROPS_RE = /"(aggregateRating|review|reviewRating|ratingValue|reviewCount)"\s*:/;
const HUB_LINK_RE = /href="\/(region|near|tag|best|new)\/|href="\/(clubs|nights|lounges|rooms|yojeong|hoppa)\/?"/;
const dec = (s) => String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');
const strip = (h) => dec(h.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

export function pageTypeOf(route) {
  const p = route.replace(/\/$/, '') || '/';
  if (p === '/') return 'guide';
  if (/^\/(clubs|nights|rooms|yojeong|lounges|hoppa)\/[^/]+\/[^/]+$/.test(p) || /^\/(nights|hoppa|lounges)\/[^/]+$/.test(p)) return 'venue';
  if (/^\/(clubs|rooms|yojeong)\/[^/]+$/.test(p) || /^\/(clubs|nights|rooms|yojeong|lounges|hoppa)$/.test(p) || /^\/(best|new)\//.test(p)) return 'list';
  if (/^\/(region|near|tag)\//.test(p)) return 'hub';
  if (/^\/magazine\/./.test(p)) return 'magazine';
  if (/^\/community/.test(p) || /^\/lounge\//.test(p)) return 'community';
  return 'guide';
}

/** 한 쪽 검사(순수). ctx.registry = 다른 쪽 제목 목록 [{route,title,g,hook}] */
export function gatePage(html, ctx = {}) {
  const route = ctx.route || '/';
  const type = ctx.type || pageTypeOf(route);
  const block = [], quality = [];
  const title = dec((html.match(/<title>([^<]*)<\/title>/) || [])[1] || '').trim();
  const desc = dec((html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '').trim();
  const h1s = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/g)].map((m) => strip(m[1]));
  const canonical = (html.match(/<link rel="canonical" href="([^"]*)"/) || [])[1] || '';
  const noindex = /<meta name="robots" content="[^"]*noindex/.test(html);
  if (!title) block.push('T1 제목 없음');
  if (!analyzeHook(title).passed) block.push('T5 후킹 0');
  if (h1s.length !== 1) block.push(`H1 H1 ${h1s.length}개`);
  // [놀쿨34-1 · C5] 예전 규칙 「H2 H1 이 제목과 같으면 막음」은 없앴다 — 이제는 거꾸로 H1 = 제목이어야 한다(아래 exposureProblems 의 G2)
  if (!desc) block.push('D1 설명 없음'); else if (normalize(desc) === normalize(title)) block.push('D1 설명 = 제목');
  if (/class="ssr-seo"|clip:rect\(0,0,0,0\)/.test(html)) block.push('S1 숨김 SSR');
  const sk = checkSkeleton(html, type);
  if (!sk.ok) block.push(`S2 뼈대: ${sk.why}`);
  // FAQ dl ↔ FAQPage LD
  const lds = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => { try { return JSON.parse(m[1]); } catch { return null; } });
  const faqLd = lds.find((x) => x && x['@type'] === 'FAQPage');
  if (faqLd) {
    const qs = (faqLd.mainEntity || []).map((q) => normalize(q.name));
    const dts = [...html.matchAll(/<(?:dt|h3|h4)\b[^>]*>([\s\S]*?)<\/(?:dt|h3|h4)>/g)].map((m) => normalize(strip(m[1])));
    const missing = qs.filter((q) => !dts.includes(q));
    if (missing.length) block.push(`S3 FAQ LD 질문 ${missing.length}개가 화면에 없음`);
  }
  const anchors = [...html.matchAll(/<a\s+([^>]*)>/g)].map((m) => m[1]);
  const blankInternal = anchors.filter((a) => /target="_blank"/.test(a) && /href="(\/|https?:\/\/nolcool\.com)/.test(a)).length;
  if (blankInternal) block.push(`L1 내부 새 창 ${blankInternal}`);
  const want = 'https://nolcool.com' + (route === '/' ? '/' : route.replace(/\/$/, '') + '/');
  if (!noindex && ctx.canonicalMap && ctx.canonicalMap[route]) { /* 병합 canonical 은 허용 */ }
  else if (!noindex && decodeURIComponent(canonical) !== decodeURIComponent(want)) block.push(`L2 canonical ${canonical} ≠ ${want}`);
  const hasTel = /href="tel:/.test(html);
  if (hasTel && !/ssr-adlabel|>예약담당</.test(html)) block.push('A1 tel 링크 있는데 예약담당 라벨 없음');
  for (const b of contactBlocks(html, { route, type, dist: ctx.dist || DIST })) block.push(b); // [놀쿨44-1] A2 · A3 · A4(금지 번호) · A6 · A7 · A8
  { const ip = imageProblems(html, ctx.dist || DIST); if (ip.photos.length) block.push(`A5 판정표 밖 가게 사진 ${ip.photos.slice(0, 3).join(',')}`); if (ip.bad.length) block.push(`A5 금지 그림 ${ip.bad.slice(0, 3).join(',')}`); }
  const bodyText = strip((html.match(/<article id="nc-article"[\s\S]*?<\/article>/) || [html])[0]);
  for (const w of PRICE_WORDS) { const hit = w === '만원' ? (MANWON_PRICE_RE.test(bodyText) || MANWON_PRICE_RE.test(title)) : (bodyText.includes(w) || title.includes(w)); if (hit) { block.push(`W1 가격 단어 「${w}」`); break; } }
  if (PLACEHOLDER_RE.test(bodyText) || PLACEHOLDER_RE.test(title)) block.push('W1 자리표시 찌꺼기');
  if (NAVER_RE.test(html)) block.push('N1 네이버 수집 코드');
  // 레지스트리 대조
  if (ctx.registry) {
    const g = grams3(title); const hp = normalize(hookPart(title)); const hookSame = [];
    for (const r of ctx.registry) {
      if (r.route === route) continue;
      if (normalize(r.title) === normalize(title)) { block.push(`T2 제목 동일 ↔ ${r.route}`); break; }
      const s = jaccard(g, r.g); if (s >= SIM_LIMIT) { block.push(`T3 제목 유사 ${s.toFixed(2)} ↔ ${r.route}`); break; }
      if (hp.length >= 6 && r.hook === hp) { hookSame.push(r.route); if (hookSame.length >= 3) { block.push(`T4 후킹 부분 동일 4쪽 이상 ↔ ${hookSame.join(',')}`); break; } }
    }
  }
  // [놀쿨11-3] 구조화 데이터·노출 기반
  const rawLd = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  if (rawLd.some((x) => { try { JSON.parse(x); return false; } catch { return true; } })) block.push('J1 JSON-LD 파싱 오류');
  const ldTypes = lds.filter(Boolean).map((x) => String(x['@type']));
  const need = { venue: [/NightClub|BarOrPub|EntertainmentBusiness|Restaurant|LocalBusiness/, /BreadcrumbList/], list: [/CollectionPage|ItemList/, /BreadcrumbList/], hub: [/CollectionPage|ItemList/, /BreadcrumbList/], magazine: [/Article/, /BreadcrumbList/], community: [/CollectionPage|WebPage/, /BreadcrumbList/], guide: [route === '/' ? /WebSite/ : /WebPage|CollectionPage|FAQPage|Restaurant/, route === '/' ? /Organization/ : /BreadcrumbList/] };
  // 문 닫은 곳(venue-own-text.json 의 closed)은 영업 중인 가게라고 알리면 안 되므로 가게 마크업을 요구하지 않는다
  const closedShop = type === 'venue' && CLOSED_SLUGS.has(String(route).replace(/\/+$/, '').split('/').pop());
  for (const re of (need[type] || [])) if (!(closedShop && re.source.includes('LocalBusiness')) && !ldTypes.some((t) => re.test(t))) block.push(`J2 마크업 없음 ${re.source.slice(0, 30)}`);
  const pageText = strip(html);
  for (const ld of lds.filter(Boolean)) {
    if (/NightClub|BarOrPub|EntertainmentBusiness|Restaurant/.test(String(ld['@type']))) {
      if (ld.name && !pageText.includes(ld.name)) block.push(`J3 LD name 「${ld.name}」 본문에 없음`);
      if (ld.telephone && !hasTel && !pageText.includes(String(ld.telephone).replace(/^\+82-?/, '0'))) block.push('J3 LD telephone 이 본문(tel 링크·번호 글자)에 없음');
      if (ld.openingHoursSpecification && !/영업시간|영업 시간|24시간/.test(pageText)) block.push('J3 LD 영업시간 있는데 본문에 영업시간 없음');
      if (ld.address && ld.address.streetAddress && !pageText.includes(String(ld.address.streetAddress).slice(0, 8))) block.push('J3 LD 주소가 본문에 없음');
    }
    if (String(ld['@type']) === 'BreadcrumbList') { const last = (ld.itemListElement || []).slice(-1)[0]; if (last && last.item && decodeURIComponent(String(last.item).replace(/\/$/, '')) !== decodeURIComponent(want.replace(/\/$/, ''))) block.push(`J3 Breadcrumb 마지막 ≠ 주소 (${last.item})`); }
    if (String(ld['@type']) === 'DiscussionForumPosting' && !/data-nc-posts="[1-9]/.test(html)) block.push('J5 글 0 인 쪽에 DiscussionForumPosting');
  }
  if (rawLd.some((x) => FAKE_PROPS_RE.test(x))) block.push('J4 평점·후기 속성(가짜 0 규칙)');
  for (const k of ['og:title', 'og:description', 'og:image']) if (!new RegExp(`<meta property="${k}" content="[^"]+"`).test(html)) block.push(`O1 ${k} 없음`);
  // [놀쿨34-1] 노출34 연구표 G2~G7(제목 = h1 = og:title · 첫 그림 = og 파일 · hreflang 0 · 날짜 · 구조화 값)
  for (const b of exposureProblems(html, { route, type, dist: ctx.dist || DIST, lastmod: ctx.lastmod, today: ctx.today, prov: ctx.prov })) block.push(b);
  if (SAFESEARCH_RE.test(bodyText) || SAFESEARCH_RE.test(title) || SAFESEARCH_RE.test(desc)) block.push(`S4 세이프서치 위험 표현 「${(bodyText.match(SAFESEARCH_RE) || title.match(SAFESEARCH_RE) || desc.match(SAFESEARCH_RE) || [''])[0]}」`);
  const art = (html.match(/<article id="nc-article"[\s\S]*?<\/article>/) || [''])[0];
  const artLinks = new Set([...art.matchAll(/href="(\/[^"#?]*)"/g)].map((m) => m[1].replace(/\/$/, '')));
  // 링크 문턱은 유형별 — 가게·목록·허브 10(막음) · 매거진·커뮤니티·가이드 6(막음) · 허브 링크는 가게·목록·허브에서 막음, 나머지는 품질(「다음에 볼 곳」은 11-4 가 채운다)
  const linkMin = type === 'venue' ? 10 : 6; // 목록·허브는 업소 1~2곳짜리가 있어 6(「다음에 볼 곳」 채우기는 11-4)
  if (art && artLinks.size < linkMin) block.push(`L3 본문 내부 링크 ${artLinks.size} < ${linkMin}`);
  if (art && !HUB_LINK_RE.test(art)) { if (type === 'venue' || type === 'list' || type === 'hub') block.push('L4 허브(지역·업종) 링크 없음'); else quality.push('L4 허브 링크 없음(11-4 다음에 볼 곳)'); }
  // [놀쿨11-4] 다음에 볼 곳 모듈
  // 변형 엔진이 ul→ol·li→p·div 로 바꾸므로 닫는 태그로 자르지 않는다 — nav 안의 data-nc-module 항목을 직접 센다
  const nextNav = (art.match(/<nav[^>]*data-skel="next"[\s\S]*$/) || [''])[0];
  const modHrefs = [...nextNav.matchAll(/data-nc-module="[^"]*"[^>]*>\s*(?:<span[^>]*>예약담당<\/span>\s*)?<a[^>]*href="([^"#]+)"/g)].map((m) => m[1].replace(/\/$/, ''));
  const nextList = nextNav;
  if (new Set(modHrefs).size !== modHrefs.length) block.push('M1 다음에 볼 곳 안 같은 주소 2번');
  if (type === 'venue' && modHrefs.length < 7) block.push(`M2 가게 쪽 다음에 볼 곳 ${modHrefs.length}칸 < 7`);
  if (/<a\s[^>]*target="_blank"/.test(nextList)) block.push('M3 다음에 볼 곳 새 창');
  if (type === 'venue' && !/data-nc-save="/.test(art)) block.push('M4 가게 쪽 저장 버튼 없음');
  // 품질
  if (artLinks.size < 12 || artLinks.size > 25) quality.push(`Q4 본문 내부 링크 ${artLinks.size}(목표 12~25)`);
  if (title.length > 40) quality.push(`Q1 제목 ${title.length}자`);
  const chars = bodyText.replace(/\s/g, '').length;
  const min = type === 'venue' ? 1700 : (type === 'list' || type === 'hub') ? 2000 : 0;
  if (min && chars < min) quality.push(`Q2 본문 ${chars}자 < ${min}`);
  const h2n = (html.match(/<h2\b/g) || []).length;
  if (h2n < 5) quality.push(`Q3 H2 ${h2n}개`);
  return { route, type, title, h1: h1s[0] || '', block, quality, chars, noindex };
}

/**
 * [놀쿨86-1 · 대표님 2026-11-22 18:26 「놀쿨 홈화면에 있는 광고문의 썸네일이미지 보이지 않게 하고 광고주 썸네일이미지만 보이게 하라고」]
 *   홈의 가게 그림(진열장 · 가게 칸 · 오늘의 추천 · TOP8 · 이어 보기 · 최근 본 · 찜)은 src/lib/home-ad-cards.mjs 한 자리에서만 고른다.
 *   카드 그림은 화면(React)에만 실리고 홈 정적 판은 가게 이름 글자뿐이라, 위 A6(명단 광고 카드는 그 명단 쪽에서만)은 홈 정적 판을 그대로 본다.
 *   홈 화면에 명단 광고주의 넉 줄 카드가 실리는 것은 대표님 18:26 말씀으로 연 자리 하나다(번호 · 닉네임 글자는 그대로 명단 쪽에서만).
 *   그래서 이 칸이 진열장 자료를 본다 —
 *   막음  H1 가게 자료에 없음 · 업종 · 주소가 가게 쪽과 다름 · 목록에 안 드는 가게 · 같은 가게 두 번 · 진열장 0곳
 *         H2 광고주가 아닌 가게의 목록 카드(= 광고문의 석 줄 카드) · 홈 정적 판이 광고문의 석 줄 카드를 부름
 *         H3 명단 광고 카드로 등록 안 된 그림 · 그 카드의 명단 줄 쪽에 가게 쪽이 없음
 *         H4 그림 파일 없음(jpg · -w600.webp) · 금지 그림 해시 · 정사각 아님
 *   품질  H5 광고주(가게 자료 번호가 붙은 가게 · 놀쿨 명단 줄)가 진열장에 빠짐
 */
export function homeShowcaseProblems(dist = DIST) {
  const block = [], quality = [];
  let src = '';
  try { src = fs.readFileSync('src/data/venues.ts', 'utf8'); } catch { return { block: ['H1 가게 자료(src/data/venues.ts)를 못 읽음'], quality }; }
  const venues = [];
  for (const b of src.split(/\n  \{/)) { // scripts/prerender-seo.mjs parseVenues 와 같은 자르기
    const slug = b.match(/slug:\s*'([^']+)'/)?.[1];
    if (!slug) continue;
    venues.push({ slug, cat: b.match(/category:\s*'([^']+)'/)?.[1] || '', region: b.match(/region:\s*'([^']+)'/)?.[1] || '', staffPhone: b.match(/staffPhone:\s*'([^']+)'/)?.[1] || '', status: b.match(/status:\s*'([^']+)'/)?.[1] || '', sameAs: b.match(/\n\s+sameAs:\s*'([^']+)'/)?.[1] || '' });
  }
  const bySlug = new Map();
  for (const v of venues) if (!bySlug.has(v.slug)) bySlug.set(v.slug, v);
  if (!HOME_AD_CARDS.length) block.push('H1 홈 광고주 진열장이 0곳');
  const seenSlug = new Set(), seenFile = new Set();
  for (const c of HOME_AD_CARDS) {
    if (seenSlug.has(c.slug) || seenFile.has(c.file)) block.push(`H1 진열장에 같은 가게 · 같은 그림 두 번(${c.slug})`);
    seenSlug.add(c.slug); seenFile.add(c.file);
    const v = bySlug.get(c.slug);
    if (!v) { block.push(`H1 가게 자료에 없는 가게(${c.slug})`); continue; }
    if (v.cat !== c.cat) block.push(`H1 업종이 가게 자료와 다름(${c.slug} · ${c.cat} ≠ ${v.cat})`);
    if (pageKey(venuePath(v.cat, v.slug, v.region)) !== pageKey(c.href)) block.push(`H1 주소가 가게 쪽과 다름(${c.slug})`);
    if (!isListed(v)) block.push(`H1 목록에 안 드는 가게(닫힘 · 같은 가게 둘째 쪽 · ${c.slug})`);
    if (c.listCard) {
      if (!isListCardAd(v)) block.push(`H2 광고주가 아닌 가게의 목록 카드 = 광고문의 석 줄 카드(${c.file})`);
    } else {
      const ads = AD_CARDS.filter((a) => a.file === c.file);
      if (!ads.length) block.push(`H3 명단 광고 카드로 등록 안 된 그림(${c.file})`);
      else if (!ads.some((a) => a.pages.has(pageKey(c.href)))) block.push(`H3 그 카드의 명단 줄 쪽에 가게 쪽이 없음(${c.file} · ${c.href})`);
    }
    const jpg = path.join(dist, 'og', `${c.file}.jpg`), webp = path.join(dist, 'og', `${c.file}-w600.webp`);
    if (!fs.existsSync(jpg) || !fs.existsSync(webp)) { block.push(`H4 그림 파일 없음(${c.file} · jpg 또는 -w600.webp)`); continue; }
    for (const f of [jpg, webp]) { let h = null; try { h = crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex'); } catch { h = null; } if (h && FORBIDDEN_IMG[h]) block.push(`H4 금지 그림(${path.basename(f)} · ${FORBIDDEN_IMG[h]})`); }
    const d = imageSize(jpg);
    if (!d || d.w !== d.h) block.push(`H4 정사각이 아님(${c.file}.jpg · ${d ? `${d.w}×${d.h}` : '크기 못 읽음'})`);
  }
  // 홈 정적 판이 부르는 그림 — 가게 목록 카드(광고주 아닌 가게 = 광고문의 석 줄)는 0
  let home = '';
  try { home = fs.readFileSync(path.join(dist, 'index.html'), 'utf8'); } catch { block.push('H2 홈 정적 판(dist/index.html)을 못 읽음'); }
  const listFile = new Map(venues.filter((v) => !isListCardAd(v)).map((v) => [`${v.slug}${ogVer(v.slug)}`, v.slug]));
  for (const m of home.matchAll(/\/og\/([A-Za-z0-9._-]+?)(?:-w\d+|-i\d+)?\.(?:jpg|webp|png)/g)) if (listFile.has(m[1])) block.push(`H2 홈 정적 판이 광고문의 석 줄 카드를 부름(${m[1]})`);
  // 빠진 광고주 — 가게 자료 번호가 붙은 가게(목록에 드는 것) · 놀쿨 명단 줄
  for (const v of venues) if (isListed(v) && isAdVenue(v) && !seenSlug.has(v.slug)) quality.push(`H5 광고주 가게가 홈 진열장에 없음(${v.slug})`);
  for (const r of ROSTER_ROWS) if (!HOME_AD_CARDS.some((c) => r.pages.has(pageKey(c.href)))) quality.push(`H5 명단 광고주가 홈 진열장에 없음(${r.shop})`);
  return { block: [...new Set(block)], quality };
}

/* ── CLI ── */
const isMain =process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
if (isMain) {
  const xml = fs.readFileSync(path.join(DIST, 'sitemap.xml'), 'utf8');
  const routes = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(/^https?:\/\/[^/]+/, '')).map((r) => (r === '/' ? '/' : r.replace(/\/$/, '')));
  const pages = [];
  for (const r of routes) {
    const f = path.join(DIST, ...r.split('/').filter(Boolean).map((s) => { try { return decodeURIComponent(s); } catch { return s; } }), 'index.html');
    if (!fs.existsSync(f)) { pages.push({ route: r, missing: true }); continue; }
    pages.push({ route: r, html: fs.readFileSync(f, 'utf8') });
  }
  const registry = pages.filter((p) => p.html).map((p) => { const t = dec((p.html.match(/<title>([^<]*)<\/title>/) || [])[1] || ''); return { route: p.route, title: t, g: grams3(t), hook: normalize(hookPart(t)) }; });
  // [놀쿨34-1 · G6] 쪽마다의 lastmod(사이트맵) — 머리 날짜 메타·매거진 수정일이 이 값과 같은지 본다
  const lastmodOf = new Map([...xml.matchAll(/<url><loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod>/g)].map((m) => { const r = m[1].replace(/^https?:\/\/[^/]+/, ''); return [r === '/' ? '/' : r.replace(/\/$/, ''), m[2]]; }));
  const results = pages.map((p) => (p.missing ? { route: p.route, block: ['F0 파일 없음'], quality: [] } : gatePage(p.html, { route: p.route, registry, lastmod: lastmodOf.get(p.route) })));
  // [놀쿨44-1] 사이트맵 밖 쪽(색인 제외 태그 · 합친 지역 쪽 등)도 연락처 막음(A2 · A3 · A4 · A6 · A7 · A8)은 본다 — dist 의 index.html 전부
  {
    const inMap = new Set(routes.map((r) => pageKey(r)));
    const walk = (dir, acc = []) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const f = path.join(dir, e.name); if (e.isDirectory()) walk(f, acc); else if (e.name === 'index.html') acc.push(f); } return acc; };
    let extra = 0;
    for (const f of walk(DIST)) {
      const rel = path.relative(DIST, path.dirname(f)).split(path.sep).join('/');
      const route = rel ? `/${rel}` : '/';
      if (inMap.has(pageKey(route))) continue;
      const b = contactBlocks(fs.readFileSync(f, 'utf8'), { route });
      extra++;
      if (b.length) results.push({ route, block: b, quality: [] });
    }
    console.log(`   · 사이트맵 밖 ${extra}쪽 연락처 검사(A2·A3·A4·A6·A7·A8)`);
    // [놀쿨44-1 · 새 맥락 검토] 쪽(index.html)만 보면 놓치는 자리 — index.html 이 아닌 html(404.html 등)에도 연락처 막음 ·
    //   dist 의 글 파일 전부(js · css · json · txt · xml · svg · webmanifest)에서 금지 번호(꼴 가리지 않음)·옛 글자 「일산룸 총책임자」 0
    {
      const TEXT_EXT = /\.(?:m?js|css|json|txt|xml|svg|webmanifest|map)$/i;
      // [놀쿨83-1 검토 · 2026-11-15] 진입 script 이름 — dist/index.html 의 <script src> 에서 읽는다(없으면 빈 묶음 = 어느 index-*.js 도 명단 묶음으로 치지 않는다)
      const ENTRY_JS = new Set([...(fs.existsSync(path.join(DIST, 'index.html')) ? fs.readFileSync(path.join(DIST, 'index.html'), 'utf8') : '').matchAll(/<script\b[^>]*\bsrc="[^"]*?([^"/]+\.m?js)"/gi)].map((m) => m[1]));
      const walkAll = (dir, acc = []) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const f = path.join(dir, e.name); if (e.isDirectory()) walkAll(f, acc); else acc.push(f); } return acc; };
      let texts = 0, htmls = 0;
      for (const f of walkAll(DIST)) {
        const rel = `/${path.relative(DIST, f).split(path.sep).join('/')}`;
        if (/\.html?$/i.test(f)) {
          if (path.basename(f) === 'index.html') continue; // 위에서 봤다
          htmls++;
          const b = contactBlocks(fs.readFileSync(f, 'utf8'), { route: rel });
          if (b.length) results.push({ route: rel, block: b, quality: [] });
        } else if (TEXT_EXT.test(f)) {
          texts++;
          const txt = fs.readFileSync(f, 'utf8');
          // [일산76-1 · 대표님 2026-11-13] 묶음 js 에는 명단(닉네임 줄 · 번호)과 매거진 글이 실린다 → js 만 명단 닉네임 줄 글자를 걷어낸 나머지에서 금지 낱말·옛 담당 줄 글자를 본다(닉네임 줄 밖에 남으면 막음).
          //   그 밖의 글 파일(llms txt · xml · json · css …)은 걷어내지 않는다 — 일산 쪽 밖이라 그 낱말·명단에만 있는 번호가 0 이어야 한다. 금지 번호 · 옛 일산 담당 번호 · 옛 유튜브 이름은 어느 파일이든 0.
          const isJs = /\.m?js$/i.test(f);
          // [일산76-1 검토 C3] 명단이 실려도 되는 묶음(ROSTER_JS_RE) 밖의 묶음 js(가게 자료 venues- 포함)는 일산 쪽 밖에서도 그려질 수 있다 → 여느 글 파일처럼 본다(닉네임 줄을 걷어내지 않고 · 명단에만 있는 번호도 0).
          const rosterJs = isJs && ROSTER_JS_RE.test(path.basename(f)) && (ENTRY_JS.has(path.basename(f)) || /^magazine-articles-/i.test(path.basename(f)));
          const bareTxt = rosterJs ? ROSTER_ROWS.reduce((t, p) => (p.nick ? t.split(p.nick).join(' ') : t), txt) : txt;
          const why = bannedInText(txt, bareTxt);
          if (why) results.push({ route: rel, block: [`A4 ${why}(글 파일 · 어디에도 0)`], quality: [] });
          // [일산74-1 → 일산76-1] 금지 낱말은 글 파일에도 0 — 묶음 js 는 명단 닉네임 줄을 걷어낸 나머지에서(위 bareTxt), 그 밖의 글 파일은 있는 그대로 · svg 는 바로 아래 칸이 본다
          if (!/\.svg$/i.test(f)) {
            const fw = FORBIDDEN_WORDS.filter((x) => bareTxt.includes(x) || looseWordRe(x).test(bareTxt));
            if (fw.length) results.push({ route: rel, block: [`A3 금지 낱말 ${fw.join(',')}(글 파일 · 명단 닉네임 줄 밖 0)`], quality: [] });
            // [일산76-1] 명단에만 있는 번호(가게 자료 staffPhone 이 아닌 번호)는 그 명단 쪽에서만 — 쪽이 아닌 글 파일(묶음 js 빼고 · llms txt · xml · json …)에는 0
            if (!rosterJs) { const sqT = squashDigits(txt, { keepSvg: true }); const pn = [...PAGE_ONLY.keys()].filter((k) => !ALLOWED_PHONES.has(k) && sqT.includes(k.slice(1))); if (pn.length) results.push({ route: rel, block: [`A2 명단 번호 ${pn.join(',')}(글 파일 · 명단 쪽 밖)`], quality: [] }); }
          }
          // 글자가 그려지는 그림(svg)은 쪽이 아니라 어느 쪽에서든 불릴 수 있다 — 명단 닉네임·번호 0(4줄 카드는 쪽 카드 표의 jpg 만)
          if (/\.svg$/i.test(f)) {
            const sq = squashDigits(txt, { keepSvg: true });
            const w = FORBIDDEN_WORDS.filter((x) => looseWordRe(x).test(txt));
            const n = [...PAGE_ONLY.keys()].filter((k) => sq.includes(k.slice(1)));
            if (w.length) results.push({ route: rel, block: [`A3 금지 낱말 ${w.join(',')}(그림 글자 · 쪽 밖)`], quality: [] });
            if (n.length) results.push({ route: rel, block: [`A2 명단 번호 ${n.join(',')}(그림 글자 · 쪽 밖)`], quality: [] });
          }
        }
      }
      console.log(`   · 그 밖의 html ${htmls}개 연락처 검사 · 글 파일 ${texts}개 금지 번호·옛 일산 번호·옛 유튜브 이름·옛 글자(A4) · 금지 낱말(A3) · 명단 번호(A2) 검사`);
    }
    // 쪽 카드 표에 적힌 쪽은 dist 에 있어야 한다(표만 있고 쪽이 없으면 막음)
    const have = new Set([...routes.map((r) => pageKey(r)), ...walk(DIST).map((f) => { const rel = path.relative(DIST, path.dirname(f)).split(path.sep).join('/'); return pageKey(rel ? `/${rel}` : '/'); })]);
    for (const k of Object.keys(PAGE_CARD)) if (!have.has(pageKey(k))) results.push({ route: k, block: ['A8 쪽 카드 표에 적힌 쪽이 dist 에 없음'], quality: [] });
    // 쪽마다 다른 그림(같은 그림 재사용 0) — 쪽 카드 표의 카드와 가게 카드(자기 쪽 판 · 따로 올린 목록 판)의 바이트가 서로 달라야 한다.
    //   같은 글자의 카드는 바탕 색조만 다르다 → 색조가 가까우면 같은 그림이 된다(10-11 실측: 가게 쪽 카드 = 매거진 쪽 카드). 그때는 PAGE_CARD 의 hue 를 적어 새 이름으로 다시 그린다.
    const cardFiles = [...new Set([...Object.values(PAGE_CARD).map((c) => c.file), ...Object.keys(OG_OWN_PAGE_VER).map((s) => `${s}${ogOwnVer(s)}`), ...Object.keys(OG_FILE_VER).map((s) => `${s}${ogVer(s)}`)])];
    const bySha = new Map();
    for (const c of cardFiles) { let h = ''; try { h = crypto.createHash('sha1').update(fs.readFileSync(path.join(DIST, 'og', `${c}.jpg`))).digest('hex'); } catch { h = ''; } if (!h) { results.push({ route: `/og/${c}.jpg`, block: ['A8 등록된 카드 그림 파일 없음'], quality: [] }); continue; } bySha.set(h, [...(bySha.get(h) || []), c]); }
    for (const same of bySha.values()) if (same.length > 1) results.push({ route: `/og/${same[0]}.jpg`, block: [`A8 카드 그림이 서로 같음(쪽마다 다른 그림이어야): ${same.join(' = ')}`], quality: [] });
  }
  // [놀쿨86-1 · 대표님 11-22 18:26] 홈 광고주 진열장 자료(H1~H5) — 홈 그림은 광고주 넉 줄 카드만
  {
    const hs = homeShowcaseProblems(DIST);
    console.log(`   · 홈 광고주 진열장 ${HOME_AD_CARDS.length}곳 자료 검사(H1~H5) — 막음 ${hs.block.length} · 품질 ${hs.quality.length}`);
    if (hs.block.length || hs.quality.length) results.push({ route: '/ (홈 광고주 진열장)', block: hs.block, quality: hs.quality });
  }
  const blocked = results.filter((r) => r.block.length);
  const q = results.filter((r) => r.quality.length);
  const summary = { pages: results.length, blocked: blocked.length, quality: q.length, byBlock: {}, byQuality: {} };
  for (const r of blocked) for (const b of r.block) { const k = b.split(' ')[0]; summary.byBlock[k] = (summary.byBlock[k] || 0) + 1; }
  for (const r of q) for (const b of r.quality) { const k = b.split(' ')[0]; summary.byQuality[k] = (summary.byQuality[k] || 0) + 1; }
  console.log(`🚧 page-gate: ${summary.pages}쪽 · 막음 ${summary.blocked}쪽 ${JSON.stringify(summary.byBlock)} · 품질 경고 ${summary.quality}쪽 ${JSON.stringify(summary.byQuality)}`);
  for (const r of blocked.slice(0, 25)) console.log('   ✖', r.route, '—', r.block.join(' | '));
  if (OUT) fs.writeFileSync(OUT, JSON.stringify({ summary, results }, null, 1));
  if (blocked.length) { console.error('✖ page-gate 실패 — 미통과 = 배포 금지'); process.exit(1); }
  console.log('✅ page-gate 통과 (품질 경고는 위 숫자대로 회차마다 줄인다)');
}
