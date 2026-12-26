/** 가게 쪽 주소(끝 빗금) 한 자리 — 클럽 · 룸 · 요정은 지역 칸이 들어간다(HomePage getCategoryHref 와 같은 꼴) */
const CAT_PATH = { club: 'clubs', night: 'nights', lounge: 'lounges', room: 'rooms', yojeong: 'yojeong', hoppa: 'hoppa' };
export function venuePath(cat, slug, region) {
  if (cat === 'club' || cat === 'room' || cat === 'yojeong') return `/${CAT_PATH[cat]}/${region}/${slug}/`;
  return `/${CAT_PATH[cat] || cat}/${slug}/`;
}
