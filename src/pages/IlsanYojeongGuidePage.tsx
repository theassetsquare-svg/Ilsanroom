import NcH1 from '@/components/seo/NcH1';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { RouteMapGraphic, RoomLayoutGraphic, SeasonCourseGraphic } from '@/components/venue/IlsanYojeongGraphics';

/* 일산요정 정보 가이드 — 큰 제목과 자체 제작 그림 3종만 그린다.
   [2026-12-27] 글(위치 · 상차림 · 방 · 자리 순서 · 가격 물어볼 것 · 자주 묻는 질문)은 프리렌더 본문(scripts/prerender-seo.mjs 의 /guide/ilsan-yojeong)이
   바로 아래 SsrArticle 자리에 그대로 실린다. 전에는 같은 글을 여기서도 그려 한 쪽에 두 번 나왔다 → 글은 한 곳에만 둔다. */

const TITLE = '일산요정 첫 방문 가이드 — 15첩 상차림, 방 15개, 일요일 휴무까지'; // = scripts/prerender-seo.mjs 의 /guide/ilsan-yojeong 제목 · h1

export default function IlsanYojeongGuidePage() {
  useDocumentMeta(
    TITLE,
    '일산요정에 처음 가는 날 알아 둘 것만 모았다. 일산명월관요정은 마두역과 가까운 장항동 895-1 지하 1층에 있고 일요일은 쉰다. 상은 계절마다 바뀌는 15첩 궁중 상차림이고, 방은 6인부터 20인 이상까지 15개다.',
  );

  return (
    <div className="mx-auto max-w-3xl px-4 pt-6 pb-2 sm:px-6">
      <p className="mb-2 text-xs font-medium text-neon-text-muted">일산요정 · 정보 가이드</p>
      <NcH1 className="text-2xl font-bold leading-snug text-neon-text sm:text-3xl">{TITLE}</NcH1>
      <RoomLayoutGraphic />
      <SeasonCourseGraphic />
      <RouteMapGraphic />
    </div>
  );
}
