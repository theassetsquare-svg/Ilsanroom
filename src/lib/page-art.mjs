/**
 * [이미지 · 대표님 2026-12-11 01:04 · 01:12 「놀쿨 메인페이지 모든 페이지 그 페이지에 맞는 이미지를 넣으라고」]
 * 쪽마다 그 쪽에 맞는 그림 한 장(본문 첫 단락 묶음 바로 앞). 그림 안 글자 0 · 정사각 1200 · 가벼운 판 webp 600/1200.
 *  - 그림 = 무료 생성(vidIQ · 상업 사용 허용 약관 https://vidiq.com/terms/ · 확인 2026-12-11) — 실제 가게 사진이 아님을 그림 밑에 밝힌다.
 *  - 파일 이름은 바꾸지 않는다(새 그림 = 새 이름 · /art 도 30일 캐시).
 * 키 = pageKey(끝 / 하나) · 값 = { file, alt, caption }
 */
import { PAGE_SETS } from './page-art-sets.mjs';

export const PAGE_ART = {
  '/yojeong/ilsan/ilsanmyeongwolgwanyojeong/': {
    file: 'ilsan-myeongwolgwan-tea-v1',
    alt: '한옥 방에서 한복 입은 여성이 손님 상에 차를 따르는 수묵 담채 그림',
    caption: '코스 끝 순서인 다도를 떠올려 그린 그림입니다. 실제 가게 사진은 아닙니다.',
  },
  '/yojeong/ilsan/': {
    file: 'ilsan-yojeong-gate-v1',
    alt: '등불 켜진 한옥 마당 대문 앞에서 한복 입은 여성이 손님을 맞는 그림',
    caption: '저녁에 손님을 맞는 요정 마당을 그린 그림입니다. 실제 가게 사진은 아닙니다.',
  },
  '/nights/': {
    file: 'nights-lady-v1',
    alt: '보랏빛 무대 조명 아래 바 앞에서 잔을 든 검은 원피스 차림 여성의 수채 그림',
    caption: '나이트 바 앞 저녁 모습을 그린 그림입니다. 실제 가게 사진은 아닙니다.',
  },
  '/hoppa/': {
    file: 'hoppa-host-v1',
    alt: '금빛 조명 라운지에서 남색 정장을 입고 웃는 젊은 남성의 수채 그림',
    caption: '호빠 라운지의 손님 맞이 모습을 그린 그림입니다. 실제 가게 사진은 아닙니다.',
  },
};


/* [7개 키워드 1순위 · 대표님 2026-12-13 10:13 · 작업지 C1] 이 7쪽은 그 쪽만의 새 그림 4장(사람 = 한국 사람 · 글자 0 · 잔 · 불빛 · 미러볼 0).
 * 옛 공용 남자 그림 · mood-* 분위기 그림은 이 쪽에서 쓰지 않는다. 문의 안내 카드는 글자 그림이라 4장 셈에 넣지 않는다. */
export const PAGE_ART_SETS = {
  '/region/강남/hoppa/': [
    { file: 'nolcool-region-gangnam-hoppa-1', alt: '강남역 사거리와 테헤란로 빌딩 야경 앞에서 웃는 정장 차림 한국 남자 그림', caption: '강남 밤거리에서 손님을 기다리는 호스트를 그린 그림입니다. 실제 가게 사진은 아닙니다.' },
    { file: 'nolcool-region-gangnam-hoppa-2', alt: '강남 호빠 룸 입구에서 손님을 맞는 정장 차림 한국 남자 그림', caption: '강남 호빠 룸 입구의 첫 인사를 그린 그림입니다. 실제 가게 사진은 아닙니다.' },
    { file: 'nolcool-region-gangnam-hoppa-3', alt: '룸에서 노래하는 한국 남자와 손뼉 치는 여자 손님들 그림', caption: '강남 호빠 룸에서 노래하며 자리를 띄우는 모습을 그린 그림입니다. 실제 가게 사진은 아닙니다.' },
    { file: 'nolcool-region-gangnam-hoppa-4', alt: '강남 밤 산책길에서 손님 일행에게 인사하며 배웅하는 정장 차림 한국 남자 그림', caption: '강남 호빠를 나서는 손님을 배웅하는 모습을 그린 그림입니다. 실제 가게 사진은 아닙니다.' },
  ],
  '/region/부산/hoppa/': [
    { file: 'nolcool-region-busan-hoppa-1', alt: '부산 서면 밤거리와 광안대교 앞에서 웃는 정장 차림 한국 남자 그림', caption: '부산 밤거리에서 손님을 기다리는 호스트를 그린 그림입니다. 실제 가게 사진은 아닙니다.' },
    { file: 'nolcool-region-busan-hoppa-2', alt: '부산 호빠 룸 입구에서 손님을 맞는 정장 차림 한국 남자 그림', caption: '부산 호빠 룸 입구의 첫 인사를 그린 그림입니다. 실제 가게 사진은 아닙니다.' },
    { file: 'nolcool-region-busan-hoppa-3', alt: '룸에서 노래하는 한국 남자와 손뼉 치는 여자 손님들 그림', caption: '부산 호빠 룸에서 노래하며 자리를 띄우는 모습을 그린 그림입니다. 실제 가게 사진은 아닙니다.' },
    { file: 'nolcool-region-busan-hoppa-4', alt: '부산 공원길에서 손을 흔들며 손님을 배웅하는 정장 차림 한국 남자 그림', caption: '부산 호빠를 나서는 손님을 배웅하는 모습을 그린 그림입니다. 실제 가게 사진은 아닙니다.' },
  ],
  '/region/의정부/hoppa/': [
    { file: 'nolcool-region-uijeongbu-hoppa-1', alt: '산 능선이 보이는 의정부 밤 광장에서 웃는 정장 차림 한국 남자 그림', caption: '의정부 밤 광장에서 손님을 기다리는 호스트를 그린 그림입니다. 실제 가게 사진은 아닙니다.' },
    { file: 'nolcool-region-uijeongbu-hoppa-2', alt: '의정부 호빠 룸 입구에서 손님을 맞는 정장 차림 한국 남자 그림', caption: '의정부 호빠 룸 입구의 첫 인사를 그린 그림입니다. 실제 가게 사진은 아닙니다.' },
    { file: 'nolcool-region-uijeongbu-hoppa-3', alt: '룸에서 노래하는 한국 남자와 손뼉 치는 여자 손님들 그림', caption: '의정부 호빠 룸에서 노래하며 자리를 띄우는 모습을 그린 그림입니다. 실제 가게 사진은 아닙니다.' },
    { file: 'nolcool-region-uijeongbu-hoppa-4', alt: '의정부 밤 골목에서 손님 일행에게 인사하며 배웅하는 한국 남자 그림', caption: '의정부 호빠를 나서는 손님을 배웅하는 모습을 그린 그림입니다. 실제 가게 사진은 아닙니다.' },
  ],
  '/region/부산 해운대/hoppa/': [
    { file: 'nolcool-region-haeundae-hoppa-1', alt: '해운대 해변 산책로 밤, 마린시티 불빛을 뒤로 웃는 정장 차림 한국 남자 그림', caption: '해운대 해변 산책로의 밤을 그린 그림입니다. 실제 가게 사진은 아닙니다.' },
    { file: 'nolcool-region-haeundae-hoppa-2', alt: '해운대 호빠 룸 문 앞에서 여자 손님 셋을 맞는 한국 남자 그림', caption: '해운대 호빠 룸 문 앞의 첫 인사를 그린 그림입니다. 실제 가게 사진은 아닙니다.' },
    { file: 'nolcool-region-haeundae-hoppa-3', alt: '룸에서 탬버린을 흔들며 노래하는 한국 남자와 웃는 여자 손님들 그림', caption: '해운대 호빠 룸에서 탬버린을 흔들며 노는 모습을 그린 그림입니다. 실제 가게 사진은 아닙니다.' },
    { file: 'nolcool-region-haeundae-hoppa-4', alt: '해운대 해변 산책로에서 손님 일행을 배웅하는 한국 남자 그림', caption: '해운대 해변 산책로에서 손님을 배웅하는 모습을 그린 그림입니다. 실제 가게 사진은 아닙니다.' },
  ],
  '/rooms/nowon/': [
    { file: 'nolcool-rooms-nowon-1', alt: '룸 테이블에 과일 안주를 놓는 블랙 터틀넥 원피스 차림 웨이브 머리 한국 여자 그림', caption: '노원 룸 테이블을 차리는 모습을 그린 그림입니다. 실제 가게 사진은 아닙니다.' },
    { file: 'nolcool-rooms-nowon-2', alt: '룸 입구에서 고개 숙여 인사하는 블랙 칵테일 드레스 차림 포니테일 한국 여자 그림', caption: '노원 룸 입구의 인사를 그린 그림입니다. 실제 가게 사진은 아닙니다.' },
    { file: 'nolcool-rooms-nowon-3', alt: '룸 문을 열고 손님을 안내하는 베이지 트위드 원피스 차림 올림머리 한국 여자 그림', caption: '노원 룸으로 손님을 안내하는 모습을 그린 그림입니다. 실제 가게 사진은 아닙니다.' },
    { file: 'nolcool-rooms-nowon-4', alt: '밤 공원 산책길을 친구와 나란히 걷는 와인색 니트 원피스 차림 한국 여자 그림', caption: '노원에서 모임을 마치고 걷는 밤길을 그린 그림입니다. 실제 가게 사진은 아닙니다.' },
  ],
  '/clubs/itaewon/': [
    { file: 'nolcool-clubs-itaewon-1', alt: '클럽 루프톱에서 야경을 보는 카키 트렌치 원피스 차림 단발머리 한국 여자 그림', caption: '이태원 클럽 루프톱의 밤을 그린 그림입니다. 실제 가게 사진은 아닙니다.' },
    { file: 'nolcool-clubs-itaewon-2', alt: '건물 입구 계단에서 친구에게 손을 흔드는 블랙 슬립 드레스 위 가죽 재킷 차림 웨이브 머리 한국 여자 그림', caption: '이태원 클럽 입구에서 친구를 만나는 모습을 그린 그림입니다. 실제 가게 사진은 아닙니다.' },
    { file: 'nolcool-clubs-itaewon-3', alt: '소파 자리에서 친구들과 웃으며 손뼉 치는 레드 블레이저 원피스 차림 포니테일 한국 여자 그림', caption: '이태원 클럽 자리에서 친구들과 노는 모습을 그린 그림입니다. 실제 가게 사진은 아닙니다.' },
    { file: 'nolcool-clubs-itaewon-4', alt: '이태원 언덕 계단길을 웃으며 걸어 내려오는 흰 셔츠 원피스와 롱부츠 차림 한국 여자 그림', caption: '이태원 언덕길의 밤을 그린 그림입니다. 실제 가게 사진은 아닙니다.' },
  ],
  '/clubs/hongdae/': [
    { file: 'nolcool-clubs-hongdae-1', alt: '클럽 입구 줄에서 친구와 웃는 카키 트렌치 원피스 차림 웨이브 머리 한국 여자 그림', caption: '홍대 클럽 입구 줄을 그린 그림입니다. 실제 가게 사진은 아닙니다.' },
    { file: 'nolcool-clubs-hongdae-2', alt: '클럽 계단에 기대어 웃는 블랙 슬립 드레스 위 가죽 재킷 차림 포니테일 한국 여자 그림', caption: '홍대 클럽 계단에서 쉬는 모습을 그린 그림입니다. 실제 가게 사진은 아닙니다.' },
    { file: 'nolcool-clubs-hongdae-3', alt: '친구들과 두 손을 들고 춤추는 레드 블레이저 원피스 차림 한국 여자 그림', caption: '홍대 클럽에서 춤추는 모습을 그린 그림입니다. 실제 가게 사진은 아닙니다.' },
    { file: 'nolcool-clubs-hongdae-4', alt: '공원 거리 공연을 구경하며 웃는 흰 셔츠 원피스와 롱부츠 차림 한국 여자 그림', caption: '홍대 공원의 거리 공연을 그린 그림입니다. 실제 가게 사진은 아닙니다.' },
  ],
};

const key = (route) => { let r = String(route || ''); try { r = decodeURIComponent(r); } catch { /* 그대로 */ } return r === '/' ? '/' : r.replace(/\/*$/, '/'); };
export const pageArtOf = (route) => PAGE_ART[key(route)] || null;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** 본문에 넣을 그림 한 칸(HTML). 첫 화면 아래라 늦게 받는다(loading=lazy). */
export const pageArtHtml = (art, hero = false) => `<figure class="nc-page-art${hero ? ' nc-page-art-hero' : ''}" style="margin:0 0 20px;max-width:560px"><picture><source type="image/webp" srcset="/art/${art.file}-w600.webp 600w, /art/${art.file}-w1200.webp 1200w" sizes="(max-width:600px) 100vw, 560px"><img src="/art/${art.file}.jpg" alt="${esc(art.alt)}" width="1200" height="1200" loading="lazy" decoding="async" style="display:block;width:100%;height:auto;aspect-ratio:1/1;border-radius:14px;background:#1b1b1b"></picture><figcaption style="margin:6px 0 0;font-size:13px;color:#555;line-height:1.5">${esc(art.caption)}</figcaption></figure>`;

/* ───────────────────────────────────────────────────────────────────────────
 * [이미지 · 대표님 2026-12-11 13:03 · 13:05 「모든 페이지에 4개 이상 · 서론에 하나는 무조건」]
 * 쪽마다 그림 4장 이상: ① 서론(첫 본문 묶음 앞) 1장 ② 글 중간 1~2장 ③ 끝 그림 모음.
 * 레퍼런스(2026-12-11 확인): 「일산요정」 검색 1위 ilsan-room.com = 맨 위 그림 + 상차림 그림 2장,
 *   대표님이 고른 ilsan-yojeong.yeojido.io = 서론 1 + 상차림 1 + 모음 10 = 12장(「AI 생성 이미지」 표시).
 * 그림: 서론 = 업종에 맞는 사람 그림(vidIQ 생성 4장) · 나머지 = 분위기 그림(조명·잔·네온 · 사람 얼굴 0 · 글자 0, 직접 그림).
 *   대표님 컴퓨터 쪽 제미나이 작업이 다시 돌면(12-13 01:00 뒤) 쪽마다 맞는 그림으로 바꾼다 — 그때도 이 틀(서론 1 + 중간 + 모음) 그대로.
 * ─────────────────────────────────────────────────────────────────────────── */
const HERO = {
  nights: PAGE_ART['/nights/'],
  hoppa: PAGE_ART['/hoppa/'],
  yojeong: PAGE_ART['/yojeong/ilsan/'],
};
const MOTIF_TEXT = {
  beams: ['무대 위에서 쏟아지는 조명 아래 손을 든 사람들 실루엣', '무대 조명이 쏟아지는 밤 분위기'],
  bokeh: ['어둠 속에 번지는 둥근 불빛들', '흐릿하게 번지는 불빛 분위기'],
  glasses: ['번지는 불빛 앞 바 위에 놓인 잔 두 개', '잔을 부딪치기 전 바 위 분위기'],
  neon: ['어두운 벽에 켜진 두 겹 네온 아치', '네온 불빛 입구 분위기'],
  lasers: ['한 점에서 퍼지는 레이저 빛과 손 든 사람들 실루엣', '레이저 조명이 퍼지는 플로어 분위기'],
  disco: ['천장에 매달린 미러볼과 사방으로 퍼지는 빛', '미러볼 빛이 도는 밤 분위기'],
  sofa: ['펜던트 등 아래 긴 소파와 낮은 탁자', '조용히 앉는 자리 분위기'],
  skyline: ['불 켜진 빌딩 창문과 밤하늘 불빛', '불 켜진 도시의 밤 분위기'],
  lanterns: ['처마 아래 나란히 켜진 등불', '등불 켜진 한옥 처마 분위기'],
  moon: ['보름달 아래 창호에 불 켜진 한옥 지붕', '달 뜬 한옥의 밤 분위기'],
};
const THEME_MOTIFS = {
  nights: ['beams', 'disco', 'glasses', 'neon', 'bokeh', 'lasers'],
  clubs: ['lasers', 'beams', 'disco', 'neon', 'bokeh', 'glasses'],
  rooms: ['sofa', 'glasses', 'bokeh', 'neon', 'disco'],
  yojeong: ['lanterns', 'moon', 'bokeh', 'glasses'],
  hoppa: ['glasses', 'sofa', 'beams', 'neon', 'bokeh', 'disco'],
  lounges: ['sofa', 'glasses', 'bokeh', 'neon'],
  city: ['skyline', 'bokeh', 'neon', 'beams', 'glasses'],
  magazine: ['glasses', 'bokeh', 'neon', 'disco', 'skyline'],
};
/* [대표님 2026-12-13 06:09 「허락했어」 · 06:00 「이미지는 모두 한국사람으로」] PC 제미나이로 만드는 한국 사람 그림 묶음(약 40장) 자리.
 *  그림이 오면 종류별 배열에 { file, alt, caption } 를 더하기만 하면 된다 — 쪽마다 사람 그림이 분위기 그림보다 먼저 들어간다(한 쪽 안 같은 그림 0).
 *  계획: /mnt/project-files/nolcool-art/그림_채우기_계획_2026-12-13.md (나이트 여자 8 · 룸·요정 여자 6 · 호빠 남자 8 · 클럽 8 · 라운지 4 · 매거진 6). */
// [대표님 2026-12-13 07:03 「호빠니깐 한국남자 이미지로 넣어야지 그페이지하고 키워드에 맞는 이미지 … 지금같은 이미지는 절대로 넣지마」] 호빠 = 한국 남자 그림만.
export const PEOPLE_POOL = {
  nights: [],
  rooms: [],
  hoppa: [
    { file: 'hoppa-man-champagne-v1', alt: '금빛 조명 바 카운터에서 샴페인 잔을 들고 웃는 남색 정장 차림 한국 남자 호스트 그림', caption: '호빠 바 카운터에서 손님과 건배하는 모습을 그린 그림입니다. 실제 가게 사진은 아닙니다.' },
    { file: 'hoppa-man-welcome-v1', alt: '붉은 커튼 입구에서 손짓하며 손님을 맞는 검은 정장 차림 한국 남자 그림', caption: '호빠 입구에서 처음 온 손님을 맞는 모습을 그린 그림입니다. 실제 가게 사진은 아닙니다.' },
    { file: 'hoppa-man-karaoke-v1', alt: '붉은 소파 룸에서 마이크를 들고 노래하는 회색 정장 차림 한국 남자 그림', caption: '호빠 룸에서 노래하며 자리를 띄우는 모습을 그린 그림입니다. 실제 가게 사진은 아닙니다.' },
  ],
  clubs: [],
  lounges: [],
  magazine: [],
};
const POOL_OF = { nights: 'nights', clubs: 'clubs', rooms: 'rooms', yojeong: 'rooms', hoppa: 'hoppa', lounges: 'lounges', city: 'nights', magazine: 'magazine' };
const THEME_WORD = { nights: '나이트', clubs: '클럽', rooms: '룸', yojeong: '요정', hoppa: '호빠', lounges: '라운지', city: '밤거리', magazine: '밤' };

/** 주소로 업종(그림 색·장면) 고르기 */
export const artThemeOf = (route) => {
  let r = String(route || ''); try { r = decodeURIComponent(r); } catch { /* 그대로 */ }
  r = r.toLowerCase();
  if (/hoppa|호빠|호스트/.test(r)) return 'hoppa';
  if (/yojeong|yojung|요정|명월관/.test(r)) return 'yojeong';
  if (/\/clubs?\b|클럽/.test(r)) return 'clubs';
  if (/\/rooms?\b|룸|가라오케|karaoke/.test(r)) return 'rooms';
  if (/lounges?|라운지|bar\b|바\//.test(r)) return 'lounges';
  if (/nights?|나이트|night/.test(r)) return 'nights';
  if (/\/(region|near)\//.test(r)) return 'city';
  if (/\/(magazine|community|guide)\//.test(r)) return 'magazine';
  return 'nights';
};
const hashOf = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };
// 업종 색 없는 일반 쪽(약관 등)은 서론도 분위기 그림
const NO_TOP = /^\/(login|signup|register|my|mypage|admin|search|compare|bookmarks|favorites|notifications|settings|auth|logout|write|edit)(\/|$)/;
const PLAIN = /^\/(privacy|privacy-promise|terms|disclaimer|venue-terms|legal|status|help|pricing|demo|referral|welcome)\/$/;

/** 쪽 그림 묶음(4장 이상) — [0] = 서론, 나머지 = 중간 · 모음 */
// 받침이 있으면 '을', 없으면 '를'
const objJosa = (w) => { const c = (w || '').trim().slice(-1).charCodeAt(0); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? '을' : '를'; };
export const pageArtSetOf = (route) => {
  const k = key(route);
  if (PAGE_ART_SETS[k]) return PAGE_ART_SETS[k];
  // 쪽만의 사람 그림 4장이 올라온 쪽은 그것만 쓴다(분위기 그림 0 · 다른 쪽과 겹침 0)
  if (PAGE_SETS[k]) return PAGE_SETS[k];
  const theme = artThemeOf(k);
  const ms = THEME_MOTIFS[theme];
  const h = hashOf(k);
  const start = h % ms.length;
  const n = Math.min(ms.length, 5);
  const picked = Array.from({ length: n }, (_, i) => ms[(start + i) % ms.length]);
  const word = THEME_WORD[theme];
  const moods = picked.map((m) => ({
    file: `mood-${theme}-${m}-v1`,
    alt: `${MOTIF_TEXT[m][0]} — ${word} 분위기 그림`,
    caption: `${word} ${MOTIF_TEXT[m][1]}${objJosa(MOTIF_TEXT[m][1])} 그린 그림입니다. 실제 가게 사진은 아닙니다.`,
  }));
  const own = PAGE_ART[k];
  let hero = own || null;
  if (!hero && !PLAIN.test(k)) hero = HERO[theme] || (theme === 'clubs' || theme === 'rooms' || theme === 'lounges' || theme === 'city' || theme === 'magazine' ? HERO.nights : null);
  // 나이트 사람 그림을 다른 업종 쪽에 쓸 때 「나이트 바 앞」 설명이 틀리므로 업종 이름 없는 설명으로 바꾼다.
  if (hero && !own && theme !== 'nights' && hero === HERO.nights) hero = { ...hero, caption: '바 앞에서 잔을 든 손님의 저녁 모습을 그린 그림입니다. 실제 가게 사진은 아닙니다.' };
  // [놀쿨 12-11 14:07 말씀 「이런 이미지는 넣지말라고 … 당장삭제해」] 직접 그린 분위기 그림(잔 · 등불 · 달 · 불빛 동그라미)은 쓰지 않는다.
  // 사람 그림만 남긴다. 13일 01시 뒤 제미나이 사람 그림이 오면 여기에 더한다. moods 는 다시 쓰지 않는다.
  // [지역 키워드 7개 · 대표님 2026-12-13 03:07 「그려넣는분위기 그림도 넣어 페이지에 맞는 그림/이미지/사진이면 되는거야」] 이 쪽들은 분위기 그림을 다시 넣어 4장 이상(사람 그림 + 분위기 그림 4)
  // [대표님 2026-12-13 03:07 · 05:28 「작업안해??」] 지역 키워드 7개 쪽에서 먼저 켠 것을 홈 빼고 모든 쪽으로 넓힘 — 쪽마다 사람 그림 1 + 쪽 업종에 맞는 분위기 그림 4 = 5장(한 쪽 안 같은 그림 0).
  //   대표님 PC 제미나이 사람 그림이 오면 분위기 그림 자리를 사람 그림으로 바꾼다.
  if (k === '/') return hero ? [hero] : [];
  // 근처(/near/곳/) 쪽은 맨 위 그림 설명에 그 곳 이름을 넣어 쪽마다 다른 설명으로(같은 설명 반복 0)
  const nearAt = /^\/near\/([^/]+)\/$/.exec(k);
  if (hero && !own && nearAt) { let place = nearAt[1]; try { place = decodeURIComponent(place); } catch { /* 그대로 */ } hero = { ...hero, alt: `${place} 근처 ${hero.alt}`, caption: `${place} 근처 바 앞에서 잔을 든 손님의 저녁을 그린 그림입니다. 실제 가게 사진은 아닙니다.` }; }
  // 사람 그림 묶음이 있으면 쪽 주소로 정한 순서대로 먼저 넣고(맨 위 그림과 같은 파일 제외), 모자란 칸만 분위기 그림으로 채운다.
  const pool = (PEOPLE_POOL[POOL_OF[theme]] || []).filter((a) => !hero || a.file !== hero.file);
  const people = pool.length ? Array.from({ length: Math.min(pool.length, 4) }, (_, i) => pool[(h + i) % pool.length]) : [];
  // 사람 그림이 3장 이상이면 분위기 그림(잔 · 불빛 · 디스코 공)은 넣지 않는다 — 맨 위 그림 + 사람 그림 3장 이상 = 4장 이상.
  // [대표님 2026-12-13 07:31 「놀쿨에도 내가 넣지 말라는 이미지 넣은거 알지?」] 직접 그린 분위기 그림(잔 · 불빛 · 디스코 공 · 레이저 · 네온 · 등불)은
  //   어느 쪽에도 넣지 않는다(moods 는 만들기만 하고 쓰지 않음). 쪽마다 맞는 한국 사람 그림이 PC 제미나이에서 오면 그 쪽 그림으로 채운다.
  //   회원 · 관리 · 검색 · 약관 같은 일반 쪽은 그림 0.
  void moods;
  if (PLAIN.test(k) || NO_TOP.test(k)) return [];
  return hero ? [hero, ...people] : people;
};

/** 끝 그림 모음(2열) */
export const pageArtGalleryHtml = (arts) => `<section class="nc-art-gallery" aria-label="그림 모음" style="margin:24px 0"><h2 style="font-size:18px;margin:0 0 10px">${arts[0] && /^nolcool-/.test(arts[0].file) ? esc(arts[0].alt.split(' — ')[0]) + ' 그림 모음' : '그림 모음'}</h2><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">${arts.map((a) => `<figure style="margin:0"><picture><source type="image/webp" srcset="/art/${a.file}-w600.webp 600w, /art/${a.file}-w1200.webp 1200w" sizes="(max-width:600px) 50vw, 280px"><img src="/art/${a.file}.jpg" alt="${esc(a.alt)}" width="1200" height="1200" loading="lazy" decoding="async" style="display:block;width:100%;height:auto;aspect-ratio:1/1;border-radius:12px;background:#1b1b1b"></picture></figure>`).join('')}</div><p style="margin:8px 0 0;font-size:13px;color:#555;line-height:1.5">이 쪽에 맞게 그린 그림입니다. 실제 가게 사진은 아닙니다.</p></section>`;

/** 쪽 본문(ssrBody)에 그림 4장 이상 넣기: 서론 1 · 중간(본문 묶음 사이) · 끝 모음 */
export const insertPageArts = (body, route) => {
  if (!body) return body;
  const arts = pageArtSetOf(route);
  if (arts.length < 1) return body;
  const re = /<(section|div)\b[^>]*data-skel="body"/g;
  const pos = []; let m; while ((m = re.exec(body))) pos.push(m.index);
  if (!pos.length) return body;
  // 끝 모음 자리: 문답 · 요약 · 다음 쪽 앞, 없으면 article 끝, 없으면 맨 끝
  let endIdx = body.search(/<(section|div)\b[^>]*data-skel="(faq|summary)"|<nav\b[^>]*data-skel="next"/);
  if (endIdx < 0) endIdx = body.lastIndexOf('</article>');
  if (endIdx < 0 || endIdx < pos[0]) endIdx = body.length;
  const mids = pos.slice(1, 3).filter((p) => p < endIdx);
  // 서론 자리 = 첫 답(data-skel="answer") 묶음 바로 뒤(광고 카드가 있으면 그 뒤라 「첫 그림 = 광고 카드」는 그대로) · 없으면 첫 본문 묶음 앞
  let heroAt = pos[0];
  const ai = body.search(/<(section|div)\b[^>]*data-skel="answer"/);
  if (ai >= 0) { const tag = body.slice(ai + 1, ai + 4) === 'div' ? '</div>' : '</section>'; const ce = body.indexOf(tag, ai); if (ce > ai && ce < endIdx) heroAt = ce + tag.length; }
  // [7개 키워드 · 2026-12-13 · 작업지 C1 「첫 그림은 첫 문단 아래 · 문의 카드는 4장에 안 셈」] 7쪽은 첫 답의 첫 문단 바로 뒤(문의 카드 앞)
  if (pageFirstArtOf(route) && ai >= 0) { const pe = body.indexOf('</p>', ai); if (pe > ai && pe + 4 < heroAt) heroAt = pe + 4; }
  const hero = arts[0];
  const midArts = arts.slice(1, 1 + mids.length);
  const gal = arts.slice(1 + mids.length);
  const ins = [{ at: heroAt, html: pageArtHtml(hero, true) }, ...mids.filter((_, i) => midArts[i]).map((p, i) => ({ at: p, html: pageArtHtml(midArts[i]) }))];
  if (gal.length) ins.push({ at: endIdx, html: pageArtGalleryHtml(gal) });
  ins.sort((a, b) => b.at - a.at);
  let out = body; for (const x of ins) out = out.slice(0, x.at) + x.html + out.slice(x.at);
  return out;
};

// [놀쿨 12-11 13:52 말씀] 화면 맨 위(서론) 그림 — 사람 그림 1장 + 글자 없는 분위기 그림 3장.
// 글자 그림(가게 이름 카드)은 그림 수에 넣지 않는다. 홈 · 약관 같은 일반 쪽 · 회원 쪽은 그리지 않는다.
/** [7개 키워드 · 2026-12-13 · 작업지 C1 「첫 그림은 첫 문단 아래」] 7쪽은 맨 위 그림(PageTopArt) 대신 화면 첫 문단 바로 밑(FirstParaArt)에 첫 그림을 그린다. */
export const pageFirstArtOf = (route) => { const s = PAGE_ART_SETS[key(route)]; return Array.isArray(s) && s.length ? s[0] : null; };
export const pageTopArtOf = (route) => {
  const k = key(route);
  if (pageFirstArtOf(k)) return null;
  if (k === '/' || PLAIN.test(k) || NO_TOP.test(k)) return null;
  const set = pageArtSetOf(k);
  if (!set.length || !(PAGE_ART_SETS[k] || /((lady|host|gate|tea)-v1|^nolcool-.+-\d+)$/.test(set[0].file))) return null;
  return { hero: set[0], moods: [] };
};
