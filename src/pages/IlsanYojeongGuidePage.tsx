import NcH1 from '@/components/seo/NcH1';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { Link } from '@/components/ui/SafeLink';
import { RouteMapGraphic, RoomLayoutGraphic, SeasonCourseGraphic } from '@/components/venue/IlsanYojeongGraphics';
import HelpfulVote from '@/components/community/HelpfulVote';
import CONFIRMED from '@/data/ilsanmyeongwolgwan-confirmed.json';
import ManagerBadge from '@/components/venue/ManagerBadge';

/* 일산요정 정보 가이드 — "일산요정" 검색의 구글·AI 최상위 인용 페이지.
   업소 확인 실데이터는 src/data/ilsanmyeongwolgwan-confirmed.json 단일 소스 참조.
   추정·과장·창작 0. 선정적 표현·호객·가격·평점·순위 주장 0. 사진 0(자체 SVG만). */

const VENUE_PATH = '/yojeong/ilsan/ilsanmyeongwolgwanyojeong';
const TITLE = '일산요정 첫 방문 가이드 — 15첩 상차림, 방 15개, 일요일 휴무까지'; // [놀쿨83-1 둘째 판 · 2026-11-15] = scripts/prerender-seo.mjs 의 /guide/ilsan-yojeong 제목 · h1
const SOURCE = CONFIRMED._provenance.source;

// H1 직후 핵심 요약 — 각 칸 한 줄 완결 (AI Overview 상단 인용 타깃)
const SUMMARY: { label: string; value: string }[] = [
  { label: '위치', value: CONFIRMED.address },
  { label: '가장 가까운 역', value: CONFIRMED.nearestStation },
  { label: '영업시간', value: CONFIRMED.hours },
  { label: '예약·문의', value: '일산명월관요정 쪽 연락처' }, // [놀쿨12-2 R12] 번호는 일산 두 가게 쪽에만
  { label: '주차', value: CONFIRMED.parking },
];

const TOC: { id: string; label: string }[] = [
  { id: 'what', label: '요정이란' },
  { id: 'location', label: '위치와 교통' },
  { id: 'course', label: '상차림과 국악' },
  { id: 'rooms', label: '룸 구성' },
  { id: 'booking', label: '예약·확인' },
  { id: 'order', label: '자리 순서' },
  { id: 'price', label: '가격 물어보기' },
  { id: 'faq', label: '자주 묻는 질문' },
];

// [일산요정 · 2026-12-27] 구글 자동완성(「일산명월관 가격」 · 「일산요정 명월관 후기」 · 「요정집 시스템」)에 답이 없던 것만 보탬 — 금액 숫자는 업소 확인 자료가 없어 적지 않는다 · scripts/prerender-seo.mjs 와 같은 글
const ORDER = [
  '인원에 맞춰 예약한 방에 앉는다. 여섯 명까지는 좌식 방, 열 명까지는 한실, 스무 명부터는 대연회장이다.',
  '계절 15첩 상을 받는다. 겨울이면 굴떡국이 오른다.',
  '먹는 동안 거문고와 해금 합주가 함께한다.',
  '마지막에 차 한 잔을 마시고 일어선다.',
];
const PRICE_ASKS = [
  '상차림 값이 한 사람 기준인지, 한 상 기준인지',
  '술과 국악 연주가 그 값에 들어 있는지',
  '방에 따라 값이 달라지는지, 최소 인원이 있는지',
  '예약금이 있는지, 취소하면 언제까지 돌려받는지',
];

const FAQS = [
  {
    q: '일산요정은 어떤 곳인가요?',
    a: '요정은 전통 한정식 정찬을 격식 있게 대접하는 접객 공간에서 유래한 업태로, 여러 첩의 한정식 코스와 국악 연주가 곁들여집니다. 일산명월관요정은 일산동구 장항동에 있는 요정입니다.',
  },
  {
    q: '일산명월관요정은 어디에 있고 어떻게 가나요?',
    a: `${CONFIRMED.address}에 있으며, ${CONFIRMED.nearestStation}이 가장 가깝고 ${CONFIRMED.parking}합니다.`,
  },
  {
    q: '예약과 문의는 어떻게 하나요?',
    a: `일산명월관요정 쪽에 적힌 연락처로 예약·문의하면 됩니다. 영업은 ${CONFIRMED.hours}입니다.`,
  },
  {
    q: '일산명월관 가격은 얼마인가요?',
    a: '업소가 확인해 준 가격이 없어 금액은 적지 않았습니다. 상차림 값이 한 사람 기준인지, 술과 연주가 들어 있는지, 예약금이 있는지를 전화로 물어보세요.',
  },
  {
    q: '후기를 볼 때 무엇을 먼저 보면 되나요?',
    a: '쓴 날짜와 인원부터 보세요. 상이 계절마다 바뀌고 방도 인원에 따라 달라서, 여름에 여섯 명이 다녀온 후기는 겨울 연회와 많이 다릅니다.',
  },
];

export default function IlsanYojeongGuidePage() {
  useDocumentMeta(
    TITLE,
    '일산요정에 처음 가는 날 알아 둘 것만 모았다. 일산명월관요정은 마두역과 가까운 장항동 895-1 지하 1층에 있고 일요일은 쉰다. 상은 계절마다 바뀌는 15첩 궁중 상차림이고, 방은 6인부터 20인 이상까지 15개다.',
  );

  return (
    <div className="bg-neon-bg">
      {/* HERO — H1은 title과 완전히 동일한 문장 */}
      <header className="mx-auto max-w-3xl px-4 pt-6 pb-2 sm:px-6">
        <p className="mb-2 text-xs font-medium text-neon-text-muted">일산요정 · 정보 가이드</p>
        <NcH1 className="text-2xl font-bold leading-snug text-neon-text sm:text-3xl">{TITLE}</NcH1>
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-10 sm:px-6">
        {/* ★ 핵심 요약 표 — H1 직후, 첫 화면 안에 노출 */}
        <section aria-label="핵심 요약" className="mt-3">
          <table className="w-full border-collapse overflow-hidden rounded-xl border border-neon-border bg-neon-surface text-left text-[14px]">
            <caption className="sr-only">일산명월관요정 핵심 정보 요약</caption>
            <tbody>
              {SUMMARY.map((row) => (
                <tr key={row.label} className="border-b border-neon-border last:border-0">
                  <th scope="row" className="w-28 whitespace-nowrap bg-neon-bg px-3 py-2.5 align-top font-bold text-neon-text">{row.label}</th>
                  <td className="px-3 py-2.5 leading-snug text-neon-text">{row.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* 앵커 목차 */}
        <nav aria-label="목차" className="mt-4 flex flex-wrap gap-2">
          {TOC.map((t) => (
            <a key={t.id} href={`#${t.id}`} className="rounded-full border border-neon-border bg-neon-surface px-3 py-1.5 text-[13px] text-neon-text transition hover:border-neon-primary" style={{ minHeight: 44 }}>
              {t.label}
            </a>
          ))}
        </nav>

        <div className="mt-6 space-y-8">
          {/* 요정이란 */}
          <section id="what" className="scroll-mt-20">
            <h2 className="mb-3 text-lg font-bold text-neon-text">요정이란 — 전통 한정식 정찬과 접객 문화</h2>
            <p className="text-[15px] leading-[1.8] text-neon-text-muted">
              요정은 전통 한정식 정찬을 격식 있게 대접하는 접객 공간이다. 근대 요릿집 전통의 연장선에서
              자리 잡았다. 여러 첩의 한정식 코스와 국악 연주가 일반 음식점과 구분되는 지점이다.
            </p>
          </section>

          {/* 위치와 교통 + SVG① */}
          <section id="location" className="scroll-mt-20">
            <h2 className="mb-3 text-lg font-bold text-neon-text">위치와 교통 — 마두역이 가장 가깝다</h2>
            <p className="text-[15px] leading-[1.8] text-neon-text-muted">
              일산명월관요정은 {CONFIRMED.nearestStation}이 가장 가깝다. 2번 출구로 나와 우신프라자를 찾으면 된다.
              주소는 {CONFIRMED.address}이고, 내비게이션에는 새 주소 장백로 184를 넣으면 된다.
              자가용은 {CONFIRMED.parking}하다.
            </p>
            <RouteMapGraphic />
          </section>

          {/* 상차림과 국악 + SVG③ */}
          <section id="course" className="scroll-mt-20">
            <h2 className="mb-3 text-lg font-bold text-neon-text">상차림과 국악 — 계절 15첩 정찬</h2>
            <p className="text-[15px] leading-[1.8] text-neon-text-muted">
              {CONFIRMED.coursesNote}을 낸다. 봄에는 냉이된장국, 여름에는 전복삼계탕,
              가을에는 송이버섯전골, 겨울에는 굴떡국으로 첫 상이 바뀐다. 상에는 거문고·해금 합주가
              함께한다. 마지막에는 차 한 잔이 나온다.
            </p>
            <SeasonCourseGraphic />
          </section>

          {/* 룸 구성 + SVG② */}
          <section id="rooms" className="scroll-mt-20">
            <h2 className="mb-3 text-lg font-bold text-neon-text">룸 구성과 인원 — 6인부터 대연회장까지</h2>
            <p className="text-[15px] leading-[1.8] text-neon-text-muted">
              객실은 6인·10인·20인 이상 세 종류로 나뉜다. 6인 소형 좌식 방 8개, 10인 중형 한실 5개,
              20인 이상 대연회장 2개다. 인원과 목적에 맞는 방은 예약할 때 함께 정하면 된다.
            </p>
            <RoomLayoutGraphic />
          </section>

          {/* 예약·확인 */}
          <section id="booking" className="scroll-mt-20">
            <h2 className="mb-3 text-lg font-bold text-neon-text">예약·문의와 방문 전 확인 사항</h2>
            <p className="text-[15px] leading-[1.8] text-neon-text-muted">
              예약과 문의는 <Link to="/yojeong/ilsan/ilsanmyeongwolgwanyojeong/" className="underline">일산명월관요정 쪽</Link>에 적힌 연락처로 하면 된다.
            </p>
            <ul className="mt-2 space-y-2 text-[15px] leading-[1.8] text-neon-text-muted">
              <li>· 영업시간: {CONFIRMED.hours}</li>
              <li>· 주차: {CONFIRMED.parking}</li>
              <li>· 복장: 전통 정찬 자리인 만큼 단정한 차림이 무난하다</li>
            </ul>
          </section>

          {/* 자리 순서 */}
          <section id="order" className="scroll-mt-20">
            <h2 className="mb-3 text-lg font-bold text-neon-text">요정에서는 어떤 순서로 자리가 이어지나</h2>
            <p className="text-[15px] leading-[1.8] text-neon-text-muted">
              자리는 네 순서로 이어진다. 새벽 2시에 문을 닫으니, 도착 시간은 상과 연주를 다 누릴 만큼 넉넉히 잡자.
            </p>
            <ol className="mt-2 list-decimal space-y-2 pl-5 text-[15px] leading-[1.8] text-neon-text-muted">
              {ORDER.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ol>
          </section>

          {/* 가격 — 금액 숫자 0(업소 확인 자료 없음) · 물어볼 것만 */}
          <section id="price" className="scroll-mt-20">
            <h2 className="mb-3 text-lg font-bold text-neon-text">가격이 궁금하면 — 전화로 물어볼 네 가지</h2>
            <p className="text-[15px] leading-[1.8] text-neon-text-muted">
              업소가 확인해 준 가격표가 없어서 놀쿨에는 금액을 적지 않았다. 인터넷에 올라온 금액은 언제 어떤 상을 기준으로 적은 것인지 알기 어려우니, 전화할 때 아래 네 가지를 물어보는 편이 정확하다.
            </p>
            <ul className="mt-2 list-disc space-y-2 pl-5 text-[15px] leading-[1.8] text-neon-text-muted">
              {PRICE_ASKS.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </section>

          {/* FAQ — 질문마다 첫 문장 직답 */}
          <section id="faq" className="scroll-mt-20">
            <h2 className="mb-3 text-lg font-bold text-neon-text">자주 묻는 질문</h2>
            <dl className="space-y-4">
              {FAQS.map((f) => (
                <div key={f.q} className="rounded-xl border border-neon-border bg-neon-surface p-4">
                  <dt className="text-[15px] font-bold text-neon-text">Q. {f.q}</dt>
                  <dd className="mt-2 text-[15px] leading-[1.8] text-neon-text-muted">{f.a}</dd>
                </div>
              ))}
            </dl>
          </section>

          {/* 내부 링크 — 양방향 연결(고립 페이지 방지) */}
          <section>
            <h2 className="mb-3 text-lg font-bold text-neon-text">함께 보기</h2>
            <ul className="space-y-2 text-[15px]">
              <li>
                <ManagerBadge slug="ilsanmyeongwolgwanyojeong" /><Link to={VENUE_PATH} className="inline-flex min-h-[44px] items-center text-neon-primary underline underline-offset-2">일산명월관요정 상세 안내</Link>
              </li>
              <li>
                <Link to="/yojeong/ilsan" className="inline-flex min-h-[44px] items-center text-neon-primary underline underline-offset-2">일산 요정 방 고르기</Link>
              </li>
              <li>
                <Link to="/yojeong" className="inline-flex min-h-[44px] items-center text-neon-primary underline underline-offset-2">전국 요정 모아보기</Link>
              </li>
              <li>
                <Link to="/guide" className="inline-flex min-h-[44px] items-center text-neon-primary underline underline-offset-2">업종별 첫 방문 입문 가이드</Link>
              </li>
            </ul>
          </section>

          {/* 출처·기준일 1줄 */}
          <p className="text-xs leading-relaxed text-neon-text-muted">
            {SOURCE}. 본 정보는 만 19세 이상 성인을 대상으로 한 업소 안내입니다.
          </p>

          {/* 다음 행동 1개 */}
          <div>
            <Link
              to={VENUE_PATH}
              className="flex w-full items-center justify-center rounded-xl bg-neon-primary px-6 py-4 text-[15px] font-bold text-white transition hover:opacity-90"
              style={{ minHeight: 52 }}
            >
              <ManagerBadge slug="ilsanmyeongwolgwanyojeong" />&nbsp;일산명월관요정 상세 안내 보기
            </Link>
          </div>
        </div>

        {/* 도움 됐나요 👍/👎 — 익명 탭 집계 (파트4.5) */}
        <HelpfulVote contentKey="guide:ilsan-yojeong" />

        {/* 하단 고정 바에 마지막 콘텐츠가 가려지지 않도록 여백 (모바일+PC 공통 — PC도 전화바 표시) */}
        <div aria-hidden style={{ height: 'calc(64px + env(safe-area-inset-bottom))' }} />
      </main>

    </div>
  );
}
