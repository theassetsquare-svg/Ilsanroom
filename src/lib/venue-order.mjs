/**
 * [놀쿨12-2 · 대표님 13:18-1·2·4] 목록의 지역 2단 · 기본 정렬 · 「예약담당」 표시 · 같은 가게 한 번 — 한 자리.
 * 클라이언트(src/components/venue/VenueListClient.tsx 등)와 프리렌더(scripts/prerender-seo.mjs)가 같이 쓴다
 * → 두 곳의 순서·칩 숫자가 어긋나지 않는다(venue-file-ver.mjs 와 같은 방식).
 *
 * - 지역: 가게 주소(verified — 가게 장부·인허가 공개 자료로 채운 값)에서 시·도 / 시·군·구를 뽑는다. 이름으로 짐작 0.
 *   주소가 없는 가게는 「지역 확인 중」.
 * - 기본순: ① 예약담당이 있는 가게(명단 한 곳 src/data/manager-venues.mjs · 「예약담당」 표시)
 *           ② 인기 엔진 순위(src/data/popularity-scores.json ranked=true 점수순 · 실측값만) ③ 순위 없는 곳 가나다.
 * - 같은 가게 두 쪽: sameAs 가 있는 쪽은 목록·숫자에서 빠진다(쪽 주소는 그대로 · 본 쪽으로 링크).
 */

import { MANAGER_SLUGS } from '../data/manager-venues.mjs';

/**
 * [놀쿨26-1 · 대표님 2026-10-04 03:43] 놀쿨 전용 명단(src/data/advertisers.nolcool.json)의 가게 — 명단에 적힌 쪽에서만 광고주로 다룬다.
 * 목록·검색·비교 같은 다른 쪽에서는 닉네임·번호를 붙이지 않는다(「예약담당」 표시와 차례는 2026-12-27 부터 다른 담당 가게와 똑같이 — 아래 isAdVenue).
 * 명단 pages 와 이 목록이 같은지는 scripts/verify/nc26-check.mjs 가 본다.
 * [놀쿨33-1 · 대표님 2026-10-06 17:01] 신림그랑프리나이트(쌍코피) 더함 — 같은 방식(명단에 적힌 쪽에서만).
 * [놀쿨44-1 · 대표님 2026-10-11 18:09] 일산명월관요정 더함 → [일산74-1 · 대표님 2026-11-11 13:2x] 다시 뺌(일산 담당 광고 해지 — 담당 칸을 비웠다 · 광고문의 표준). 일산룸도 담당 칸이 비어 있다.
 *   옛 「일산 두 가게 쪽에만 두는 번호」 예외는 없앴다(그 번호는 이제 어느 쪽에도 없다 — scripts/page-gate.mjs 가 막는다).
 */
export const PAGE_ONLY_AD_SLUGS = new Set(['busanmulnight', 'busanyeonsandongmulnight', 'sinlimgrandprixnight']);
export function isPageOnlyAd(v) {
  return !!(v && v.staffPhone && PAGE_ONLY_AD_SLUGS.has(v.slug));
}

/**
 * 예약담당이 있는 가게인가 — 명단 한 곳(src/data/manager-venues.mjs · 빌드 맨 앞에서 만든다)만 본다.
 * [놀쿨 · 대표님 2026-12-27 05:54 「예약담당있는것은 예약담당있다고 적어놔 예약담당 적은것도 있고 않적은것도 있고 왜 그러는거야」]
 *   전에는 「가게 자료에 번호가 있고 쪽 한정이 아닌 가게」 4곳만 참이라 나머지 10쪽의 가게는 목록 어디에도 표시가 없었다.
 *   표시(「예약담당」 네 글자)는 이 답이 참인 모든 칸에 붙인다. 닉네임 · 번호는 여전히 명단에 적힌 쪽에서만(isPageOnlyAd · scripts/page-gate.mjs).
 *   「기본」 차례도 같은 답을 쓴다 → 표시가 붙은 가게가 전부 앞에 온다(정렬 설명 글과 같음).
 */
export function hasManagerSlug(slug) {
  return !!slug && MANAGER_SLUGS.has(slug);
}
export function isAdVenue(v) {
  return !!v && hasManagerSlug(v.slug);
}

/** 목록 카드(ogVer) 그림에 담당이 그려진 가게인가 — 가게 자료 번호가 있고 쪽 한정이 아닌 가게(그 밖의 목록 카드는 광고문의 석 줄 · scripts/page-gate.mjs H2) */
export function isListCardAd(v) {
  return !!(v && v.staffPhone && !PAGE_ONLY_AD_SLUGS.has(v.slug));
}

/** 프리렌더 글의 표시 한 꼴 — 화면 부품(src/components/venue/ManagerBadge.tsx)과 같은 class · 같은 글자 */
export const MANAGER_MARK = '<span class="nc-ad-mark">예약담당</span>';
/** 표시의 뜻 — 목록의 차례 설명 옆에 같이 적는다(공정위 전자상거래 소비자보호지침: 돈을 받고 앞에 놓은 사실을 알리지 않으면 기만 · 네 글자만으로는 그 뜻이 안 보인다) */
// [대표님 2026-12-27 06:47 「너무 길어 한눈에 보이게 짧게 넣어」 → 06:48 「사람들이 광고라고 하면 거부감을 느껴서 그래」] 「협찬」 = 공정위 경제적 이해관계 표시 안내서가 써도 된다고 든 낱말(korea.kr 2026-01-03)
export const MANAGER_NOTE = '예약담당 = 협찬 가게';

/** 목록·숫자에 드는가 — 영업 확인 + 같은 가게 둘째 쪽 아님 */
export function isListed(v) {
  return !!v && v.status !== 'closed_or_unclear' && !v.sameAs;
}

const SIDO = {
  서울: '서울', 서울특별시: '서울', 서울시: '서울',
  부산: '부산', 부산광역시: '부산', 대구: '대구', 대구광역시: '대구', 인천: '인천', 인천광역시: '인천',
  광주: '광주', 광주광역시: '광주', 대전: '대전', 대전광역시: '대전', 울산: '울산', 울산광역시: '울산',
  세종: '세종', 세종특별자치시: '세종',
  경기: '경기', 경기도: '경기', 강원: '강원', 강원도: '강원', 강원특별자치도: '강원',
  충북: '충북', 충청북도: '충북', 충남: '충남', 충청남도: '충남',
  전북: '전북', 전라북도: '전북', 전북특별자치도: '전북', 전남: '전남', 전라남도: '전남',
  경북: '경북', 경상북도: '경북', 경남: '경남', 경상남도: '경남',
  제주: '제주', 제주도: '제주', 제주특별자치도: '제주',
};
const METRO = new Set(['서울', '부산', '대구', '인천', '광주', '대전', '울산']);

/** 시·도 차례(네이버 지도 지역 목록과 같은 흔한 차례) */
export const SIDO_ORDER = ['서울', '경기', '인천', '부산', '대구', '대전', '광주', '울산', '세종', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'];

/**
 * 주소 → { sido, sgg } · 시·도를 못 찾으면 null(「지역 확인 중」).
 * 광역시·특별시는 구·군, 도는 시·군(고양시 일산동구 → 고양시). 구·군을 못 찾으면 sgg = null.
 */
export function adminArea(address) {
  const t = String(address || '').replace(/\([^)]*\)/g, ' ').split(/[\s,]+/).filter(Boolean);
  if (!t.length) return null;
  const si = t.findIndex((x) => SIDO[x]);
  if (si < 0) return null;
  const sido = SIDO[t[si]];
  let sgg = null;
  if (METRO.has(sido)) {
    sgg = t.find((x, i) => i !== si && /^[가-힣]{1,4}(구|군)$/.test(x)) || null;
  } else if (sido === '세종') {
    sgg = null;
  } else {
    sgg = t.find((x, i) => i !== si && /^[가-힣]{1,4}(시|군)$/.test(x) && !SIDO[x]) || null;
  }
  return { sido, sgg };
}

/** 가게 → 지역 열쇠 · 라벨 · 매개변수 값(?region=서울 · ?region=서울-강남구 · ?region=확인중) */
export const UNKNOWN_REGION = '확인중';
export function regionOf(v) {
  const a = adminArea(v && v.address);
  if (!a) return { sido: null, sgg: null, label: '지역 확인 중', key: UNKNOWN_REGION };
  return { sido: a.sido, sgg: a.sgg, label: a.sgg ? `${a.sido} ${a.sgg}` : a.sido, key: a.sgg ? `${a.sido}-${a.sgg}` : a.sido };
}

/** 칸에 적는 지역 이름 — 주소에서 뽑은 시·도 시·군·구, 주소가 아직 없으면 가게 자료의 지역(regionKo). 「지역 확인 중」은 지역 고르는 단추에만 쓴다 */
export function regionLabel(v) {
  const r = regionOf(v);
  return r.sido ? r.label : ((v && v.regionKo) || r.label);
}

/** 매개변수 값이 이 가게에 맞나(시·도 값이면 그 시·도 전부) */
export function inRegionKey(v, key) {
  if (!key || key === 'all') return true;
  const r = regionOf(v);
  if (key === UNKNOWN_REGION) return r.key === UNKNOWN_REGION;
  if (!r.sido) return false;
  return key === r.sido || key === `${r.sido}-${r.sgg}`;
}

/**
 * 목록 → 2단 칩 자료. 숫자는 목록에서 센다(칩 숫자 = 목록 수).
 * 반환: { total, sidos: [{ key, label, count, sggs: [{ key, label, count }] }], unknown }
 */
export function regionTree(list) {
  const by = new Map();
  let unknown = 0;
  for (const v of list) {
    const r = regionOf(v);
    if (!r.sido) { unknown++; continue; }
    if (!by.has(r.sido)) by.set(r.sido, { key: r.sido, label: r.sido, count: 0, sub: new Map(), noSgg: 0 });
    const s = by.get(r.sido);
    s.count++;
    if (r.sgg) s.sub.set(r.sgg, (s.sub.get(r.sgg) || 0) + 1);
    else s.noSgg++;
  }
  const order = (k) => { const i = SIDO_ORDER.indexOf(k); return i < 0 ? 99 : i; };
  const sidos = [...by.values()]
    .sort((a, b) => order(a.key) - order(b.key))
    .map((s) => ({
      key: s.key, label: s.label, count: s.count,
      sggs: [...s.sub.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko')).map(([g, n]) => ({ key: `${s.key}-${g}`, label: g, count: n })),
      noSgg: s.noSgg,
    }));
  return { total: list.length, sidos, unknown };
}

/** 정렬 칩(같은 주소의 ?sort= 만 바뀐다) */
export const SORT_KEYS = ['rec', 'pop', 'name', 'new'];
export const SORT_LABELS = { rec: '기본', pop: '인기', name: '가나다', new: '새로 입점' };

const byName = (a, b) => String(a.nameKo || '').localeCompare(String(b.nameKo || ''), 'ko');
const idNum = (v) => Number(String(v.id || '').replace(/\D/g, '')) || 0;

/** 인기 엔진 점수 표(popularity-scores.json 의 venues) → 순위가 있는 가게의 점수 */
export function popScoreOf(pop, slug) {
  const e = pop && pop[slug];
  return e && e.ranked ? Number(e.score) || 0 : 0;
}

/**
 * 정렬.
 *  rec  = 예약담당이 있는 가게(인기 점수순 → 가나다) → 인기 순위(점수순) → 순위 없는 곳 가나다
 *  pop  = 인기 순위(점수순) → 순위 없는 곳 가나다 (광고도 같은 잣대 · 「광고」 표시는 그대로)
 *  name = 가나다
 *  new  = 등록 차례 거꾸로(가장 나중에 들어온 가게 먼저)
 */
export function sortVenues(list, mode, pop) {
  const arr = [...list];
  const byPop = (a, b) => popScoreOf(pop, b.slug) - popScoreOf(pop, a.slug) || byName(a, b);
  if (mode === 'name') return arr.sort(byName);
  if (mode === 'new') return arr.sort((a, b) => idNum(b) - idNum(a) || byName(a, b));
  if (mode === 'pop') return arr.sort(byPop);
  const ads = arr.filter(isAdVenue).sort(byPop);
  const rest = arr.filter((v) => !isAdVenue(v));
  const ranked = rest.filter((v) => popScoreOf(pop, v.slug) > 0).sort(byPop);
  const others = rest.filter((v) => popScoreOf(pop, v.slug) <= 0).sort(byName);
  return [...ads, ...ranked, ...others];
}
