/**
 * [대표님 2026-12-11 10:17] 커뮤니티 「오늘 새 글 0 · 누적 글 9」가 날마다 떠서 처음 온 사람이 죽은 곳으로 보고 나감.
 * 적은 숫자는 숨기고(바꾸지 않음 · 가짜 숫자 0), 그 자리에는 놀쿨의 실측 활동(인기 엔진 GA4 집계)을 보여 준다.
 * 근거:
 *  - Discourse 공식 메타(토픽 지도 실험): 참여자 5명 이하 · 좋아요 5개 미만이면 숫자 숨김.
 *  - Bevy 공식 도움말: 0이거나 낮은 글 수 · 회원 수는 실제보다 조용해 보여 숨기는 기능 제공.
 *  - Telerik 디자인 글: 0에 멈춘 숫자는 방문자를 떠나게 함 → 숫자가 낮을 때는 빼고 행동 버튼만.
 */
export const SHOW_TODAY_POSTS_MIN = 6; // Discourse 「5 이하 숨김」 → 6부터 보임
export const SHOW_TOTAL_POSTS_MIN = 100;
export const SHOW_BOARD_COUNT_MIN = 10;

export function showCount(n: number | null | undefined, min: number): n is number {
  return typeof n === 'number' && n >= min;
}
