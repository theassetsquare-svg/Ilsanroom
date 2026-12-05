// 네이버에 내지 않는 쪽 — 대표님 2026-11-29 03:15 「답십리미라클나이트 유재석 … 네이버에서 나오는것은 절대로 등록하지마」
// (02:17 「네이버에 않나오면 되고 구글/ai 에는 나오게」). 구글 · AI 에는 그대로 나온다.
// IndexNow 는 받은 주소를 참여 검색엔진끼리 나눠 갖는 규약이라 네이버에도 넘어간다.
// 그래서 IndexNow 로 주소를 보내는 스크립트는 보내기 직전에 이 목록을 뺀다.
// 네이버 봇(Yeti · NaverBot)은 public/robots.txt 에서 같은 주소를 막는다.

// [놀쿨88 · 대표님 2026-12-06 01:05 「답십리미라클나이트 광고주 유재석 … 네이버에 않나오게 하라고 했잖아 그거 다 취소하고 네이버/구글/ai에 전부다」]
//   목록을 비웠다(답십리 쪽 셋도 네이버 · 구글 · AI 모두 나온다 · robots.txt 의 네이버 막음도 걷음). 장치는 남겨 둔다 — 다시 막을 쪽이 생기면 여기에 적는다.
export const NAVER_HIDE_PATHS = [];

const 경로꼴 = (u) => {
  let p = String(u || '');
  try { p = new URL(p, 'https://nolcool.com').pathname; } catch { /* 경로만 온 경우 그대로 */ }
  try { p = decodeURIComponent(p); } catch { /* 깨진 퍼센트 꼴은 그대로 */ }
  return p.endsWith('/') ? p : p + '/';
};

const 숨김 = new Set(NAVER_HIDE_PATHS.map(경로꼴));

export const isNaverHidden = (u) => 숨김.has(경로꼴(u));

export function withoutNaverHidden(urls) {
  const list = Array.isArray(urls) ? urls : [];
  const kept = list.filter((u) => !isNaverHidden(u));
  if (kept.length !== list.length) console.log(`   IndexNow: 네이버에 내지 않는 쪽 ${list.length - kept.length}개 뺌`);
  return kept;
}
