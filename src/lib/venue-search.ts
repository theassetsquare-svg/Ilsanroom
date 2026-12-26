import { venues as allVenues } from '@/data/venues';
import type { Venue } from '@/types';
import { sortVenues, isListed } from '@/lib/venue-order';
import { popularity } from '@/lib/popularity';
import guidePages from '@/data/guide-pages.json'; // scripts/gen-guide-pages.mjs 가 빌드 때 만든다

/**
 * [놀쿨 · 2026-12-27] 가게 찾기 한 자리 — 검색 쪽 · 돋보기 창 · 홈 검색칸이 모두 이것만 쓴다.
 *  대표님 2026-12-13 01:00 「사이트 검색은 친 키워드의 페이지만 나오게」.
 *  전에는 점수 함수가 셋으로 따로 있었고, 상관없는 가게가 끼었다(「강남클럽」에 전국 클럽 · 두 글자만 겹쳐도 나옴 · 밀어 주던 가게는 어떤 말을 쳐도 나옴).
 *  차례: ① 가게 이름 → ② 지역 + 업종 → ③ 동네 · 역 · 특징 → 없으면 빈 결과(지어서 채우지 않는다).
 */
export type SearchCategory = 'all' | Venue['category'];

const CAT_WORDS: [string, Venue['category']][] = [
  ['나이트클럽', 'night'], ['호스트바', 'hoppa'], ['칵테일바', 'lounge'], ['와인바', 'lounge'],
  ['나이트', 'night'], ['라운지', 'lounge'], ['한정식', 'yojeong'], ['클럽', 'club'], ['요정', 'yojeong'], ['호빠', 'hoppa'], ['룸', 'room'],
];
export const CATEGORY_KO: Record<string, string> = { club: '클럽', night: '나이트', lounge: '라운지', room: '룸', yojeong: '요정', hoppa: '호빠' };
// 뜻을 좁히지 않는 말 — 「강남 클럽 추천」은 「강남 클럽」과 같다
const FILLER = /추천|인기|근처|주변|순위|랭킹|베스트|가볼만한|좋은|유명한|후기|예약|전화번호|전화|번호|위치|주소|영업시간|어디/g;

export const normalizeQuery = (s: string) => (s || '').toLowerCase().replace(/[^\wㄱ-ㅎㅏ-ㅣ가-힣]/g, '');
const norm = normalizeQuery;

const REGIONS = [...new Set(allVenues.map((v) => v.regionKo).filter(Boolean))];
const place = (v: Venue) => norm([v.regionKo, v.address, v.nearbyStation].filter(Boolean).join(' '));
const lastWord = (r: string) => norm(r.split(/\s+/).pop() || '');
const words = (v: Venue) => [...(v.tags || []), ...(v.features || [])].map(norm);
const rec = (list: Venue[]) => sortVenues(list, 'rec', popularity.venues) as Venue[];

function parse(query: string) {
  let rest = norm(query);
  let cat: Venue['category'] | '' = '';
  for (const [w, c] of CAT_WORDS) if (rest.includes(w)) { cat = cat || c; rest = rest.replace(w, ''); }
  rest = rest.replace(FILLER, '');
  // 「부산 해운대」처럼 두 낱말인 지역은 뒤쪽 낱말만 쳐도 맞는다. 문장 속에 지역이 들어 있으면(「홍대 새벽까지 하는 곳」) 그 지역으로 본다
  const hit = (r: string) => { const n = norm(r); return n === rest || rest === lastWord(r) || n.startsWith(rest) || rest.startsWith(n); };
  let regions = rest.length >= 2 ? REGIONS.filter(hit) : [];
  if (!regions.length && rest.length >= 4) regions = REGIONS.filter((r) => rest.includes(norm(r)));
  return { cat, rest, regions };
}

export function searchVenues(query: string, category: SearchCategory = 'all'): Venue[] {
  const inCat = (v: Venue) => category === 'all' || v.category === category;
  const q = norm(query);
  if (!q) return rec(allVenues.filter((v) => isListed(v) && inCat(v)));
  const open = allVenues.filter((v) => v.status !== 'closed_or_unclear' && inCat(v));
  const { cat, rest, regions } = parse(query);

  // ① 가게 이름 — 이름만 친 것이면 그 가게만
  const onlyPlaceOrKind = !rest || regions.some((r) => norm(r) === rest || lastWord(r) === rest);
  if (!onlyPlaceOrKind) {
    const named = open.filter((v) => { const n = norm(v.nameKo); return n.includes(q) || (n.length >= 3 && q.includes(n)) || (norm(v.name).length >= 3 && norm(v.name) === q); });
    if (named.length) { const top = (v: Venue) => { const n = norm(v.nameKo); return n === q ? 0 : n.startsWith(q) ? 1 : 2; }; return rec(named).sort((a, b) => top(a) - top(b)); }
    if (rest.length >= 2) {
      const part = open.filter((v) => norm(v.nameKo).includes(rest) && (!cat || v.category === cat));
      if (part.length) return rec(part);
    }
  }

  const kind = cat ? open.filter((v) => v.category === cat) : open;
  if (!rest) return rec(kind.filter((v) => isListed(v)));

  // ② 지역(+ 업종)
  if (regions.length) {
    const here = kind.filter((v) => regions.includes(v.regionKo) || norm(v.nameKo).startsWith(rest)); // 「강남클럽」 = 이름이 강남으로 시작하는 청담 클럽도
    if (here.length) return rec(here);
  }
  if (rest.length < 2) return [];
  // ③ 동네 · 역 · 특징
  const near = kind.filter((v) => place(v).includes(rest));
  if (near.length) return rec(near);
  const byWord = kind.filter((v) => words(v).some((w) => w.includes(rest)));
  if (byWord.length) return rec(byWord);
  // 긴 말 + 업종(「혼자 가도 되는 라운지」) — 업종 목록. 짧은 말(「춘천나이트」)은 없는 곳이므로 비운다
  return cat && rest.length >= 5 ? rec(kind.filter((v) => isListed(v))) : [];
}

export type GuidePage = { region: string; cat: string; path: string };
/** 「지역 + 업종」 안내 쪽 — 등록된 가게가 없어도 글이 있는 쪽을 바로 잇는다 */
export function findGuide(query: string): GuidePage | null {
  const { cat, rest } = parse(query);
  if (!cat || rest.length < 2) return null;
  return (guidePages as GuidePage[]).find((g) => g.cat === cat && (norm(g.region) === rest || lastWord(g.region) === rest)) || null;
}

/** 검색칸 아래 도움말 — 실제로 결과가 나오는 말만 */
export function suggestQueries(query: string, max = 8): string[] {
  const q = norm(query);
  if (!q) return [];
  const out: string[] = [];
  const add = (s: string) => { if (out.length < max && !out.includes(s)) out.push(s); };
  allVenues.filter((v) => v.status !== 'closed_or_unclear' && norm(v.nameKo).includes(q)).forEach((v) => add(v.nameKo));
  for (const r of REGIONS) {
    const n = norm(r);
    if (!(n.includes(q) || (q.length >= 2 && q.startsWith(n)))) continue;
    for (const [c, ko] of Object.entries(CATEGORY_KO)) if (allVenues.some((v) => v.regionKo === r && v.category === c && isListed(v))) add(`${r} ${ko}`);
  }
  return out;
}
