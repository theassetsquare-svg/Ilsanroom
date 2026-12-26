import NcH1 from '@/components/seo/NcH1';
import { Link } from '../../components/ui/SafeLink';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';

const sections = [
  {
    id: "basic-rules",
    icon: "📜",
    title: "기본 규칙",
    items: [
      "다른 회원을 존중하고 예의 바르게 소통합니다.",
      "건전한 토론 문화를 지향합니다. 의견이 다르더라도 상대방을 비하하지 않습니다.",
      "본인의 실제 경험에 기반한 세부내용를 공유합니다.",
      "게시판의 목적에 맞는 주제로 글을 작성합니다.",
      "동일하거나 유사한 내용을 반복 게시하지 않습니다.",
      "타인의 게시글이나 댓글을 무단으로 복제하지 않습니다.",
    ],
  },
  {
    id: "prohibited",
    icon: "🚫",
    title: "금지 콘텐츠",
    items: [
      "허위 후기: 방문하지 않은 장소에 대한 거짓 리뷰, 경쟁 장소를 폄하하기 위한 악성 평가는 즉시 삭제됩니다.",
      "스팸 및 홍보 글: 장소 홍보, 장삿속 글, 외부 링크 스팸은 허용되지 않습니다. 가게 운영진은 공식 채널을 활용해 주세요.",
      "성적/음란 콘텐츠: 선정적이거나 음란한 텍스트, 이미지, 링크는 즉시 삭제되며 계정이 정지될 수 있습니다.",
      "폭력 및 위협: 타인에 대한 폭력, 위협, 괴롭힘은 어떤 형태로든 금지됩니다.",
      "개인세부내용 노출: 타인의 실명, 연락처, 주소, 사진 등 개인세부내용를 동의 없이 게시하는 것은 금지됩니다.",
      "불법 행위 조장: 불법 약물, 도박, 기타 법률 위반 행위를 권유하거나 조장하는 콘텐츠는 금지됩니다.",
    ],
  },
  {
    id: "review-guide",
    icon: "✍️",
    title: "리뷰 작성 가이드",
    items: [
      "솔직한 경험을 바탕으로 작성합니다. 과장이나 축소 없이 실제 경험을 공유하면 다른 회원들에게 큰 도움이 됩니다.",
      "구체적인 세부내용를 포함합니다. 방문 시간대, 분위기, 서비스 수준, 음료 퀄리티 등 구체적인 세부내용가 좋은 후기를 만듭니다.",
      "사진 첨부를 권장합니다. 실제 현장 사진이 있으면 리뷰 신뢰도가 올라가고, 추가 XP도 받아요.",
      "별점은 공정하게 매깁니다. 1점과 5점만 남기기보다 실제 경험에 맞는 별점을 부여합니다.",
      "장소 관계자의 대리 후기는 금지됩니다. 적발 시 해당 평가 삭제 및 계정 정지 조치가 이루어집니다.",
      "후기 수정은 자유롭게 가능하지만, 삭제 후 재작성은 월 1회로 제한됩니다.",
    ],
  },
  {
    id: "report-process",
    icon: "⚖️",
    title: "신고 및 제재 절차",
    steps: [
      {
        step: "1단계: 신고 접수",
        description: "게시글이나 댓글의 '신고' 버튼을 거쳐 사유를 선택하고 제출합니다. 모든 신고는 익명으로 처리됩니다.",
      },
      {
        step: "2단계: 관리자 검토",
        description: "접수된 신고는 24시간 이내에 관리자가 검토합니다. 긴급 신고(폭력, 위협 등)는 즉시 처리됩니다.",
      },
      {
        step: "3단계: 조치",
        description: "검토 결과에 따라 경고, 콘텐츠 삭제, 일시 정지(7일/30일), 내지 영구 정지 조치가 이루어집니다.",
      },
      {
        step: "이의 제기",
        description: "조치에 이의가 있는 경우, 고객센터를 거쳐 소명하시면 됩니다. 조치일로부터 7일 안에 신청해 주세요.",
      },
    ],
  },
  {
    id: "level-system",
    icon: "🏆",
    title: "레벨 시스템",
    levels: [
      { name: "뉴비", range: "0 ~ 99 XP", color: "text-neon-text-muted", badge: "⬜" },
      { name: "클러버", range: "100 ~ 499 XP", color: "text-blue-400", badge: "🟦" },
      { name: "파티피플", range: "500 ~ 1,499 XP", color: "text-purple-400", badge: "🟪" },
      { name: "VIP", range: "1,500 ~ 4,999 XP", color: "text-neon-gold", badge: "🟨" },
      { name: "레전드", range: "5,000+ XP", color: "text-red-400", badge: "🟥" },
    ],
    xpRules: [
      { action: "게시글 작성", xp: "+10 XP" },
      { action: "댓글 작성", xp: "+3 XP" },
      { action: "리뷰 작성", xp: "+20 XP" },
      { action: "사진 포함 후기", xp: "+30 XP" },
      { action: "좋아요 받기", xp: "+2 XP" },
      { action: "채택된 답변", xp: "+15 XP" },
      { action: "연속 출석 (7일)", xp: "+50 XP" },
    ],
  },
  {
    id: "contact",
    icon: "📞",
    title: "문의 안내",
    content: true,
  },
];

export default function GuidelinesPage() {
  useDocumentMeta('이것만 지키면 된다, 커뮤니티 규칙', '딱 1가지만 알면 끝, 우리 동네 매너. 홍보 글·욕설·도배·암시 표현은 즉시 차단. 익명 보장하되 기본 매너만 지키면 자유. 신고·블락 1번 누르면 바로 처리.');
  return (
    <div className="min-h-screen bg-neon-bg text-neon-text">
      <div className="mx-auto max-w-4xl px-4 py-12">
        {/* Header */}
        <div className="mb-12 text-center">
          <NcH1 className="text-4xl font-bold">활용 규칙</NcH1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-neon-text-muted">
            모든 회원이 안전하고 즐겁게 소통할 수 있는 공간을 지향합니다.
            아래 규칙을 숙지하시고, 함께 건전한 문화를 만들어 가요.
          </p>
        </div>

        {/* Sections */}
        <div className="space-y-8">
          {/* Section 1: Basic Rules */}
          <section className="rounded-2xl border border-neon-border bg-neon-surface p-6">
            <div className="mb-4 flex items-center gap-3">
              <span className="text-2xl">📜</span>
              <h2 className="text-xl font-bold">기본 규칙</h2>
            </div>
            <ul className="space-y-3">
              {sections[0].items!.map((item, i) => (
                <li key={i} className="flex items-start gap-3 text-neon-text">
                  <span className="mt-1 block h-1.5 w-1.5 flex-shrink-0 rounded-full bg-neon-primary-light" />
                  <span className="text-sm leading-relaxed">{item}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Section 2: Prohibited Content */}
          <section className="rounded-2xl border border-neon-border bg-neon-surface p-6">
            <div className="mb-4 flex items-center gap-3">
              <span className="text-2xl">🚫</span>
              <h2 className="text-xl font-bold">금지 콘텐츠</h2>
            </div>
            <ul className="space-y-3">
              {sections[1].items!.map((item, i) => (
                <li key={i} className="flex items-start gap-3 text-neon-text">
                  <span className="mt-1 block h-1.5 w-1.5 flex-shrink-0 rounded-full bg-neon-red" />
                  <span className="text-sm leading-relaxed">{item}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Section 3: Review Guide */}
          <section className="rounded-2xl border border-neon-border bg-neon-surface p-6">
            <div className="mb-4 flex items-center gap-3">
              <span className="text-2xl">✍️</span>
              <h2 className="text-xl font-bold">리뷰 작성 가이드</h2>
            </div>
            <ul className="space-y-3">
              {sections[2].items!.map((item, i) => (
                <li key={i} className="flex items-start gap-3 text-neon-text">
                  <span className="mt-1 block h-1.5 w-1.5 flex-shrink-0 rounded-full bg-neon-green" />
                  <span className="text-sm leading-relaxed">{item}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Section 4: Report Process */}
          <section className="rounded-2xl border border-neon-border bg-neon-surface p-6">
            <div className="mb-4 flex items-center gap-3">
              <span className="text-2xl">⚖️</span>
              <h2 className="text-xl font-bold">신고 및 제재 절차</h2>
            </div>
            <div className="space-y-4">
              {sections[3].steps!.map((s, i) => (
                <div key={i} className="flex gap-4 rounded-xl border border-neon-border bg-neon-bg/50 p-4">
                  <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-neon-primary text-sm font-bold">
                    {i + 1}
                  </div>
                  <div>
                    <h3 className="font-semibold text-neon-text">{s.step}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-neon-text-muted">{s.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Section 5: Level System */}
          <section className="rounded-2xl border border-neon-border bg-neon-surface p-6">
            <div className="mb-4 flex items-center gap-3">
              <span className="text-2xl">🏆</span>
              <h2 className="text-xl font-bold">레벨 시스템</h2>
            </div>
            <p className="mb-6 text-sm text-neon-text-muted">
              활동을 거쳐 XP를 획득하고, 레벨을 올려보세요. 레벨이 올라갈수록 쏠쏠한 혜택이 따라와요.
            </p>

            {/* Level Table */}
            <div className="mb-6 overflow-hidden rounded-xl border border-neon-border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-neon-border bg-neon-bg/50">
                    <th className="px-4 py-3 text-left font-medium text-neon-text-muted">배지</th>
                    <th className="px-4 py-3 text-left font-medium text-neon-text-muted">등급</th>
                    <th className="px-4 py-3 text-left font-medium text-neon-text-muted">필요 XP</th>
                  </tr>
                </thead>
                <tbody>
                  {sections[4].levels!.map((level, i) => (
                    <tr key={i} className="border-b border-neon-border/50 last:border-0">
                      <td className="px-4 py-3">{level.badge}</td>
                      <td className={`px-4 py-3 font-medium ${level.color}`}>{level.name}</td>
                      <td className="px-4 py-3 text-neon-text">{level.range}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* XP Rules */}
            <h3 className="mb-3 font-semibold text-neon-text">XP 획득 방법</h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {sections[4].xpRules!.map((rule, i) => (
                <div key={i} className="flex items-center justify-between rounded-lg border border-neon-border bg-neon-bg/50 px-4 py-2.5">
                  <span className="text-sm text-neon-text">{rule.action}</span>
                  <span className="text-sm font-medium text-neon-primary-light">{rule.xp}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Section 6: Contact */}
          <section className="rounded-2xl border border-neon-border bg-neon-surface p-6">
            <div className="mb-4 flex items-center gap-3">
              <span className="text-2xl">📞</span>
              <h2 className="text-xl font-bold">문의 안내</h2>
            </div>
            <p className="mb-4 text-sm leading-relaxed text-neon-text">
              규칙에 대한 궁금한 점이나, 부당한 제재에 대한 이의 신청, 기타 관련 문의는
              아래 페이지에서 접수하면 돼요.
            </p>
            <Link
              to="/help"
              className="inline-flex items-center gap-2 rounded-xl bg-neon-primary px-6 py-3 text-sm font-medium transition hover:bg-neon-primary-light"
            >
              고객센터 바로가기
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </Link>
            <p className="mt-4 text-xs text-neon-text-muted">
              신고 처리 결과는 영업일 기준 1~3일 안에 알림으로 알려줘요.
            </p>
          </section>
        </div>

        {/* Footer Note */}
        <div className="mt-12 rounded-xl border border-neon-border bg-neon-surface/50 p-6 text-center">
          <p className="text-sm text-neon-text-muted">
            본 가이드라인은 2026년 3월 14일에 마지막으로 업데이트되었습니다.
            <br />
            환경 개선을 위해 규칙은 수시로 업데이트됩니다.
          </p>
        </div>
      </div>
    </div>
  );
}
