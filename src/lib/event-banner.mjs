/**
 * 행사 안내 그림 표 — [놀쿨92-1 · 대표님 2026-12-23 02:17 「…이미지로 만들어서 모든페이지에 넣어 한눈에 들어오게…」]
 *   - 명단(src/data/advertisers.nolcool.json)에서 event 칸이 있는 광고주의 쪽에만 싣는다(명단 pages 밖 쪽에는 0).
 *   - 쪽마다 다른 판(같은 그림 0 · 짜임과 바탕색이 다르다). 그림은 scripts/generate-event-banner.mjs 가 그린다.
 *   - 그림 글자(행사 문장 · 닉네임 · 번호)는 명단에서 읽는다. 이 파일에는 번호를 적지 않는다.
 *   - 대표 그림(og:image · twitter:image · JSON-LD image)은 그대로 쪽 카드다. 이 그림은 본문 그림으로만 쓴다.
 *   - 파일 = public/event/<file>.jpg(1200×800 · 3:2) + <file>-w600.webp + <file>-w1200.webp
 *   - 3:2 인 까닭: 휴대폰에서 그림 아래로 본문 첫 줄이 보여야 한다(레퍼런스 `docs/레퍼런스/백마_행사그림_고정전화바_레퍼런스_2026-12-23.md` 2절).
 */
import { pageKey } from './venue-file-ver.mjs';

export const EVENT_BANNER_DIR = '/event';
export const EVENT_BANNER_W = 1200;
export const EVENT_BANNER_H = 800;

/** 쪽 → 그림 판. layout = 짜임 이름(generate-event-banner.mjs 의 LAYOUTS) · hue = 바탕 색조 · shop = 그림 아랫줄 가게 이름(없으면 명단 event.shopLabel) */
export const EVENT_BANNER = {
  '/nights/busanyeonsandongmulnight/': { file: 'baekma-before-10pm-yeonsandong-mulnight-v1', layout: 'clockRight', hue: 222 },
  '/nights/busanmulnight/': { file: 'baekma-before-10pm-mulnight-v1', layout: 'halfPlate', hue: 165, shop: '부산물나이트' },
  '/magazine/busan-nightlife-roundup/': { file: 'baekma-before-10pm-nightlife-roundup-v1', layout: 'bandPlate', hue: 235 },
  '/magazine/busan-night-guide/': { file: 'baekma-before-10pm-night-guide-v1', layout: 'ticket', hue: 45 },
  '/region/부산/nights/': { file: 'baekma-before-10pm-region-busan-nights-v1', layout: 'timeline', hue: 15 },
  '/region/부산 연산동/nights/': { file: 'baekma-before-10pm-region-yeonsandong-nights-v1', layout: 'corner', hue: 190 },
  '/region/부산 연산동/': { file: 'baekma-before-10pm-region-yeonsandong-v1', layout: 'ghostClock', hue: 260 },
  '/tag/부산나이트/': { file: 'baekma-before-10pm-tag-busan-night-v1', layout: 'centerClock', hue: 300 },
  '/tag/부산 연산동나이트/': { file: 'baekma-before-10pm-tag-yeonsandong-night-v1', layout: 'goldField', hue: 130 },
};

export const eventBannerOf = (route) => EVENT_BANNER[pageKey(route)] || null;

/** 그림 주소 묶음(jpg + 가벼운 webp 두 벌) */
export const eventBannerSrc = (file) => ({
  jpg: `${EVENT_BANNER_DIR}/${file}.jpg`,
  w600: `${EVENT_BANNER_DIR}/${file}-w600.webp`,
  w1200: `${EVENT_BANNER_DIR}/${file}-w1200.webp`,
});

/** 그림 대신 읽히는 글 — 그림 뜻 한 문장(번호는 넣지 않는다 · 번호는 바로 옆 글과 전화 링크에 있다) */
export const eventBannerAlt = (event, nick, shop) =>
  `${event.head} ${event.lines.join(' ')} — ${shop || event.shopLabel} ${nick} 예약 전화 안내 그림`;

/** 그림 속 말을 글자로도 적는 한 문장(명단 event.head + event.lines 를 이은 것 — 그림과 같은 글자) */
export const eventSentence = (event) => `${event.head} ${event.lines.join(' ')}`;

/** 전화 표시(글자 대신 그리는 선 하나) — 행사 칸 단추와 닉네임 있는 고정 전화바가 같이 쓴다 */
export const PHONE_ICON_D = 'M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1l-2.3 2.2z';

/**
 * 첫 화면 행사 칸의 모양 — 프리렌더(scripts/prerender-seo.mjs)와 화면(PageEventBanner.tsx)이 같은 클래스를 쓴다(갈아끼울 때 흔들림 0).
 *   바깥 여백만 다르다: 프리렌더 첫 화면은 위 여백 88px 안에서, 화면은 main 위 여백(92px · PC 56px) 안에서 시작하므로 두 값이 같은 높이에 오게 맞췄다(휴대폰 104px · PC 68px).
 */
export const EVENT_CLS = {
  ssrWrap: 'mt-4 md:-mt-5 mb-4',
  wrap: 'mx-auto max-w-[1200px] px-4 pt-3',
  grid: 'mx-auto grid max-w-[980px] gap-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] sm:items-center sm:gap-6',
  imgLink: 'block',
  img: 'block h-auto w-full rounded-xl bg-[#1b1b1b] aspect-[3/2]',
  text: 'break-keep text-[17px] font-bold leading-relaxed text-[#111]',
  age: 'mt-1 text-sm text-[#444]',
  left: 'mt-1 h-6 text-sm leading-6 text-[#111]',
  btn: 'mt-1 flex min-h-[52px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#15803D] px-4 text-lg font-bold text-white hover:bg-[#166534]',
  icon: 'h-5 w-5 shrink-0',
};
export const EVENT_IMG_SIZES = '(max-width:640px) 100vw, 560px';
